import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { prisma } from "../../lib/db.js";
import { AppError } from "../../utils/AppError.js";
import { errorLogsService } from "../error-logs/errorLogs.service.js";
import { discordNotifier } from "../integrations/discordNotifier.service.js";
import { integrationsService } from "../integrations/integrations.service.js";
import type { CreateTransactionBody } from "./finance.schema.js";
import { financeService } from "./finance.service.js";

const BANK_DOMAINS = [
  "bca.co.id",
  "bcadigital.co.id",
  "blu.id",
  "bni.co.id",
  "bri.co.id",
  "mandiri.co.id",
  "bankmandiri.co.id",
  "btn.co.id",
  "bankbsi.co.id",
  "bsi.co.id",
  "seabank.co.id",
  "jago.com",
  "bankjago.com",
  "cimbniaga.co.id",
  "permata.co.id",
  "permatabank.com",
  "ocbc.id",
  "ocbcnisp.com",
  "jenius.com",
  "btpn.com",
  "danamon.co.id",
  "maybank.co.id",
  "bankmega.com",
  "allobank.com",
  "superbank.id",
  "linebank.co.id",
  "gojek.com",
  "gopay.co.id",
  "ovo.id",
  "shopee.co.id",
  "shopeepay.co.id",
  "dana.id",
  "linkaja.id",
  "flip.id",
  "google.com",
];

interface TempEmailCandidate {
  idx: number;
  messageId: string;
  fromAddr: string;
  subject: string;
  snippet: string;
  dateIso: string;
  regexAmount: number;
}

interface AiClassifiedEmail {
  idx: number;
  isTransaction?: boolean;
  type?: "income" | "expense" | "transfer";
  pillar?: CreateTransactionBody["pillar"];
  amount?: number;
  description?: string;
  sourceAccountId?: number | null;
  destAccountId?: number | null;
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/td>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractAmountFromEmail(text: string): number {
  const rpMatch =
    /(?:rp|idr)\.?\s*([0-9][0-9.,]*)(?:\s*,-)?|(?:nominal|jumlah|total|amount|sebesar)\s*[:-]?\s*(?:rp|idr)?\.?\s*([0-9][0-9.,]+)/i.exec(
      text,
    );
  const raw = rpMatch?.[1] ?? rpMatch?.[2];
  if (raw) {
    const cleaned = raw.replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "");
    const num = Number(cleaned);
    if (Number.isFinite(num) && num >= 100) return num;
  }
  return 0;
}

function toJakartaYmd(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function classifyBatchWithGemini(
  candidates: TempEmailCandidate[],
  ownedAccounts: {
    id: number;
    name: string;
    provider: string;
    accountNumber: string | null;
  }[],
): Promise<Map<number, AiClassifiedEmail> | null> {
  const geminiCfg = await integrationsService.getGeminiConfig();
  if (!geminiCfg.isEnabled || !geminiCfg.apiKey || candidates.length === 0) {
    return null;
  }

  try {
    const accountsCompact = ownedAccounts.map((a) => ({
      id: a.id,
      name: a.name,
      provider: a.provider,
    }));
    const emailsCompact = candidates.map((c) => ({
      idx: c.idx,
      from: c.fromAddr,
      subject: c.subject.slice(0, 140),
      snippet: c.snippet.slice(0, 900),
    }));

    const prompt = `Classify these Indonesian bank/e-wallet notification emails into JSON array.
Owned accounts: ${JSON.stringify(accountsCompact)}
Emails: ${JSON.stringify(emailsCompact)}
Rules:
- If an email is promo/OTP/newsletter (not a money transaction), set "isTransaction":false.
- If transferring/topup between two owned accounts, set "type":"transfer" and "pillar":"neutral".
- Allowed pillars: "survival","optional","culture","unexpected","income","neutral".
Return ONLY a JSON array of objects:
[{"idx":number,"isTransaction":boolean,"type":"income"|"expense"|"transfer","pillar":string,"amount":number,"description":string,"sourceAccountId":number|null,"destAccountId":number|null}]`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiCfg.model)}:generateContent?key=${encodeURIComponent(geminiCfg.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!res.ok) {
      const errBody = await res.text();
      errorLogsService.recordAsync({
        source: "email-sync",
        level: "warn",
        statusCode: res.status,
        path: "emailSync:geminiBatch",
        message: `Gemini batch classify HTTP ${res.status}: ${errBody.slice(0, 160)}`,
      });
      return null;
    }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AiClassifiedEmail[];
    if (!Array.isArray(parsed)) return null;

    const map = new Map<number, AiClassifiedEmail>();
    for (const item of parsed) {
      if (typeof item.idx === "number") {
        map.set(item.idx, item);
      }
    }
    return map;
  } catch (err) {
    errorLogsService.recordAsync({
      source: "email-sync",
      level: "warn",
      path: "emailSync:geminiBatch",
      message:
        err instanceof Error
          ? `Gemini email batch fallback: ${err.message}`
          : "Gemini email batch fallback",
      stack: err instanceof Error ? (err.stack ?? null) : null,
    });
    return null;
  }
}

export const emailSyncService = {
  async syncFromEmail(options?: {
    sinceDate?: string;
    untilDate?: string;
  }): Promise<{
    scanned: number;
    imported: number;
    skipped: number;
    internalTransfers: number;
    aiUsed: boolean;
  }> {
    const cfg = await integrationsService.getEmailConfig();
    if (!cfg.isEnabled || !cfg.user || !cfg.pass) {
      throw new AppError(
        "Email Tracker belum dikonfigurasi/diaktifkan di Integrations & Sync",
        400,
      );
    }

    const sinceYmd =
      options?.sinceDate ||
      toJakartaYmd(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
    const untilYmd = options?.untilDate;
    const sinceDateObj = new Date(`${sinceYmd}T00:00:00+07:00`);
    if (Number.isNaN(sinceDateObj.getTime())) {
      throw new AppError("Format tanggal mulai (sinceDate) tidak valid", 400);
    }

    const untilDateObj = untilYmd
      ? new Date(`${untilYmd}T23:59:59+07:00`)
      : undefined;

    const imap = new ImapFlow({
      host: cfg.host,
      port: cfg.port,
      secure: true,
      auth: { user: cfg.user, pass: cfg.pass },
      logger: false,
    });

    const tempFilePath = path.join(
      os.tmpdir(),
      `qulls-email-sync-${Date.now()}.json`,
    );

    let scanned = 0;
    let imported = 0;
    let skipped = 0;
    let internalTransfers = 0;
    let aiUsed = false;

    try {
      await imap.connect();
      const lock = await imap.getMailboxLock("INBOX");

      const candidates: TempEmailCandidate[] = [];

      try {
        // Expand IMAP date-only search by -1/+2 days to avoid UTC vs WIB+7 boundary misses,
        // then filter strictly by Asia/Jakarta date below. Searches both READ and UNREAD emails.
        const imapSince = new Date(
          sinceDateObj.getTime() - 24 * 60 * 60 * 1000,
        );
        const searchCriteria: { since: Date; before?: Date } = {
          since: imapSince,
        };
        if (untilDateObj && !Number.isNaN(untilDateObj.getTime())) {
          searchCriteria.before = new Date(
            untilDateObj.getTime() + 48 * 60 * 60 * 1000,
          );
        }

        const uids = await imap.search(searchCriteria, { uid: true });
        const recentUids = Array.isArray(uids) ? uids.slice(-150) : [];

        for await (const msg of imap.fetch(
          recentUids,
          { source: true, envelope: true, uid: true },
          { uid: true },
        )) {
          const fromAddr =
            msg.envelope?.from?.[0]?.address?.toLowerCase() ?? "";
          const isBankEmail = BANK_DOMAINS.some(
            (dom) => fromAddr.endsWith(dom) || fromAddr.includes(`@${dom}`),
          );
          if (!isBankEmail || !msg.source) continue;

          const parsed = await simpleParser(msg.source);
          const msgDate = parsed.date ?? new Date();
          const msgYmd = toJakartaYmd(msgDate);
          if (msgYmd < sinceYmd) continue;
          if (untilYmd && msgYmd > untilYmd) continue;

          scanned += 1;
          const messageId =
            parsed.messageId || `imap-${cfg.user}-${String(msg.uid)}`;

          // Dedup BEFORE staging for AI so read/already-synced emails never duplicate
          const exists = await prisma.financeTransaction.findUnique({
            where: { emailMessageId: messageId },
            select: { id: true },
          });
          if (exists) {
            skipped += 1;
            continue;
          }

          const bodyText =
            parsed.text?.trim() ||
            (typeof parsed.html === "string" ? htmlToText(parsed.html) : "");
          const subject = (parsed.subject ?? fromAddr).trim();
          const compactSnippet = bodyText
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 1200);
          const regexAmount = extractAmountFromEmail(`${subject} ${bodyText}`);

          candidates.push({
            idx: candidates.length,
            messageId,
            fromAddr,
            subject,
            snippet: compactSnippet,
            dateIso: msgDate.toISOString(),
            regexAmount,
          });
        }
      } finally {
        lock.release();
      }

      await imap.logout();

      // Write compact fetched candidates to temp staging file before AI processing
      await fs.writeFile(tempFilePath, JSON.stringify(candidates), "utf-8");
      const stagedRaw = await fs.readFile(tempFilePath, "utf-8");
      const stagedCandidates = JSON.parse(stagedRaw) as TempEmailCandidate[];

      const ownedAccounts = await prisma.financeAccount.findMany();

      // Batch process in chunks of 20 so AI token usage stays minimal
      const aiMap = new Map<number, AiClassifiedEmail>();
      for (let i = 0; i < stagedCandidates.length; i += 20) {
        const chunk = stagedCandidates.slice(i, i + 20);
        const batchResult = await classifyBatchWithGemini(chunk, ownedAccounts);
        if (batchResult) {
          aiUsed = true;
          for (const [k, v] of batchResult.entries()) {
            aiMap.set(k, v);
          }
        }
      }

      for (const item of stagedCandidates) {
        const aiPick = aiMap.get(item.idx);
        if (aiPick && aiPick.isTransaction === false) {
          skipped += 1;
          continue;
        }

        const amount =
          aiPick?.amount && aiPick.amount > 0
            ? aiPick.amount
            : item.regexAmount;
        if (!amount || amount <= 0) {
          skipped += 1;
          continue;
        }

        const lower = `${item.subject} ${item.snippet}`.toLowerCase();
        const isMerchantPayment =
          /\b(warung|rumah makan|resto|restoran|cafe|kafe|kopi|coffee|bakso|mie|nasi|ayam|soto|sate|gofood|grabfood|shopeefood|qris|merchant|indomaret|alfamart|supermarket|minimarket|toko|laundry|parkir|bensin|spbu|pertamina)\b/i.test(
            lower,
          ) &&
          !/\b(topup|top up|isi saldo|pindah saldo|rekening sendiri)\b/i.test(
            lower,
          );

        const matchedAccounts = ownedAccounts.filter((acc) => {
          const cleanNum = (acc.accountNumber ?? "").replace(/\D/g, "");
          const tokens = [
            acc.name.toLowerCase(),
            acc.provider.toLowerCase(),
            ...(cleanNum.length >= 4 ? [cleanNum, cleanNum.slice(-4)] : []),
            ...acc.aliases.map((a) => a.toLowerCase()),
          ];
          return tokens.some((tok) => {
            const clean = tok.trim();
            if (clean.length < 2) return false;
            const re = new RegExp(
              `(?:^|[^a-z0-9])${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`,
              "i",
            );
            return re.test(lower);
          });
        });

        const fallbackSource = matchedAccounts[0] ?? null;
        const fallbackDest =
          !isMerchantPayment && matchedAccounts.length >= 2
            ? matchedAccounts[1]
            : null;
        const isTransferHint =
          !isMerchantPayment &&
          /\b(transfer|topup|top up|isi saldo|berhasil kirim)\b/.test(lower) &&
          Boolean(fallbackDest);
        const isIncomeHint =
          !isTransferHint &&
          /\b(dana masuk|uang masuk|kredit|credit|gaji|terima dana)\b/.test(
            lower,
          );

        const txType =
          aiPick?.type ??
          (isTransferHint ? "transfer" : isIncomeHint ? "income" : "expense");
        const txPillar =
          aiPick?.pillar ??
          (txType === "transfer"
            ? "neutral"
            : txType === "income"
              ? "income"
              : "survival");

        const created = await financeService.createTransaction({
          type: txType,
          pillar: txPillar,
          amount,
          description: (
            aiPick?.description?.trim() || `[Email] ${item.subject}`
          ).slice(0, 480),
          transactionDate: new Date(item.dateIso),
          sourceAccountId:
            aiPick?.sourceAccountId ?? fallbackSource?.id ?? null,
          destAccountId: aiPick?.destAccountId ?? fallbackDest?.id ?? null,
        });

        await prisma.financeTransaction.update({
          where: { id: created.id },
          data: { emailMessageId: item.messageId },
        });

        imported += 1;
        if (created.isInternalTransfer) {
          internalTransfers += 1;
        }
      }

      if (imported > 0) {
        discordNotifier.sendAsync({
          category: "finance",
          title: "📧 Sync Email Transaksi Selesai",
          description: `${imported} transaksi baru tercatat dari ${scanned} email bank/e-wallet.`,
          color: 0x10b981,
          fields: [
            {
              name: "Transfer Internal",
              value: String(internalTransfers),
              inline: true,
            },
            {
              name: "AI Batch",
              value: aiUsed ? "Aktif" : "Fallback Regex",
              inline: true,
            },
          ],
        });
      }

      return { scanned, imported, skipped, internalTransfers, aiUsed };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        error instanceof Error
          ? `Gagal sync email IMAP: ${error.message}`
          : "Gagal terhubung ke server IMAP email",
        502,
      );
    } finally {
      await fs.unlink(tempFilePath).catch(() => undefined);
    }
  },
};
