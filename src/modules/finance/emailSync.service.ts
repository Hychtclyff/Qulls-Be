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
  status?: "SUCCESS" | "FAILED";
  txCategory?: "QRIS_PAYMENT" | "E_WALLET_TOPUP" | "BANK_TRANSFER" | "OTHER";
  type?: "income" | "expense" | "transfer";
  pillar?: CreateTransactionBody["pillar"];
  amount?: number;
  adminFee?: number;
  externalRef?: string | null;
  description?: string;
  sourceAccountId?: number | null;
  destAccountId?: number | null;
}

interface OwnedAccountEmailLite {
  id: number;
  name: string;
  type: string;
  provider: string;
  accountNumber: string | null;
  aliases: string[];
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/h[1-6])[^>]*>/gi, "\n")
    .replace(/<\/td>/gi, " | ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function parseIndoCurrency(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw
    .trim()
    .replace(/[.,]\d{2}$/, "")
    .replace(/[^0-9]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function extractLabeledField(
  text: string,
  labelPattern: string,
): string | null {
  const re = new RegExp(
    `(?:^|\\n)\\s*(?:${labelPattern})\\s*[:\\-|]\\s*([^\\n]+)`,
    "i",
  );
  const m = re.exec(text);
  return m?.[1]?.trim() || null;
}

function extractAmountFromEmail(text: string): number {
  const nominalRaw = extractLabeledField(
    text,
    "nominal\\s+transaksi|nominal\\s+top-?up|nominal\\s+transfer|nominal|jumlah|amount|sebesar",
  );
  if (nominalRaw) {
    const val = parseIndoCurrency(nominalRaw);
    if (val >= 100) return val;
  }
  const rpMatch =
    /(?:rp|idr)\.?\s*([0-9][0-9.,]*)(?:\s*,-)?|(?:nominal|jumlah|total|amount|sebesar)\s*[:-]?\s*(?:rp|idr)?\.?\s*([0-9][0-9.,]+)/i.exec(
      text,
    );
  const raw = rpMatch?.[1] ?? rpMatch?.[2];
  if (raw) {
    const num = parseIndoCurrency(raw);
    if (num >= 100) return num;
  }
  return 0;
}

function matchAccountByMaskedDigits(
  text: string,
  accounts: OwnedAccountEmailLite[],
  providerHint?: string | null,
): OwnedAccountEmailLite | null {
  const scoped = providerHint
    ? accounts.filter((a) =>
        a.provider.toLowerCase().includes(providerHint.toLowerCase()),
      )
    : accounts;
  const pool = scoped.length > 0 ? scoped : accounts;

  const maskedMatches = [
    ...text.matchAll(/(?:\*{2,}|x{2,}|rek\.?)\s*(\d{4})\b/gi),
  ].map((m) => m[1]!);

  for (const last4 of maskedMatches) {
    const found = pool.find((a) => {
      const digits = (a.accountNumber ?? "").replace(/\D/g, "");
      return digits.length >= 4 && digits.endsWith(last4);
    });
    if (found) return found;
  }

  const digitsOnly = text.replace(/\D/g, "");
  for (const acc of pool) {
    const cleanNum = (acc.accountNumber ?? "").replace(/\D/g, "");
    if (cleanNum.length >= 6 && digitsOnly.includes(cleanNum)) {
      return acc;
    }
  }
  return null;
}

function detectEwalletFromEmail(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\b(gopay|go-pay|gpy)\b/i.test(lower)) return "gopay";
  if (/\b(shopeepay|shopee pay|spay|shopee)\b/i.test(lower)) return "shopeepay";
  if (/\bdana\b(?!\s*(?:keluar|masuk))/i.test(lower)) return "dana";
  if (/\b(ovo|ovo cash)\b/i.test(lower)) return "ovo";
  if (/\b(linkaja|link aja)\b/i.test(lower)) return "linkaja";
  return null;
}

function isForeignPhoneInEmail(
  text: string,
  ewalletAcc: OwnedAccountEmailLite,
): boolean {
  const ownDigits = (ewalletAcc.accountNumber ?? "").replace(/\D/g, "");
  const ownCore = ownDigits.replace(/^(?:62|0)/, "");
  if (ownCore.length < 8) return false;

  const phoneMatches = [
    ...text.matchAll(
      /(?:^|[^0-9])(08\d{7,12}|628\d{7,12}|60808\d{7,12})(?=$|[^0-9])/g,
    ),
  ].map((m) => m[1]!);
  if (phoneMatches.length === 0) return false;
  return !phoneMatches.some((p) => p.endsWith(ownCore));
}

function parseStructuredEmailFields(
  fromAddr: string,
  subject: string,
  bodyText: string,
  ownedAccounts: OwnedAccountEmailLite[],
): {
  isFailed: boolean;
  txCategory: "QRIS_PAYMENT" | "E_WALLET_TOPUP" | "BANK_TRANSFER" | "OTHER";
  amount: number;
  adminFee: number;
  externalRef: string | null;
  sourceAccount: OwnedAccountEmailLite | null;
  destAccount: OwnedAccountEmailLite | null;
  type: "income" | "expense" | "transfer";
  pillar: CreateTransactionBody["pillar"];
  description: string | null;
} {
  const combined = `${subject}\n${bodyText}`;
  const statusVal = extractLabeledField(combined, "status");
  const isFailed = Boolean(
    statusVal &&
    /\b(gagal|failed|ditolak|batal|unsuccessful)\b/i.test(statusVal),
  );

  const isBsi =
    fromAddr.includes("bsi") ||
    /bank syariah indonesia|\bbsi\b/i.test(combined);
  const bankTag = isBsi ? "bsi" : "bank";

  const refMatch =
    /\b(FT[A-Z0-9]{6,}|GP[-A-Z0-9]{6,}|TRX[-A-Z0-9]{6,})\b/i.exec(combined);
  const rawRef = refMatch?.[1]?.toUpperCase() ?? null;

  const nominal = extractAmountFromEmail(combined);
  const feeRaw = extractLabeledField(
    combined,
    "biaya\\s+admin|biaya\\s+transfer|biaya\\s+transaksi|admin\\s+fee",
  );
  const adminFee = parseIndoCurrency(feeRaw ?? undefined);

  const sourceField = extractLabeledField(
    combined,
    "sumber\\s+dana|pengirim|rekening\\s+sumber|dari\\s+rekening",
  );
  const sourceAccount =
    matchAccountByMaskedDigits(
      `${sourceField ?? ""}\n${combined}`,
      ownedAccounts,
      isBsi ? "bsi" : null,
    ) ?? null;

  const isQris = /\bqris\b|\bmpan\b|\brrn\b|\bacquirer\b/i.test(combined);
  const isEwalletTopup =
    !isQris &&
    /\b(top-?up|isi saldo|pembelian saldo)\b/i.test(combined) &&
    Boolean(detectEwalletFromEmail(combined));
  const isBankTransfer =
    !isQris &&
    !isEwalletTopup &&
    /\b(transfer|bi-?fast|real-?time online|sesama bank|pemindahbukuan)\b/i.test(
      combined,
    );

  const isIncome =
    !isQris &&
    /\b(dana masuk|uang masuk|transfer masuk|kredit|credit|gaji|terima dana)\b/i.test(
      combined,
    ) &&
    !/\b(dana keluar|pembayaran berhasil|transfer berhasil)\b/i.test(combined);

  let txCategory:
    | "QRIS_PAYMENT"
    | "E_WALLET_TOPUP"
    | "BANK_TRANSFER"
    | "OTHER" = "OTHER";
  let type: "income" | "expense" | "transfer" = isIncome ? "income" : "expense";
  let pillar: CreateTransactionBody["pillar"] = isIncome
    ? "income"
    : "survival";
  let destAccount: OwnedAccountEmailLite | null = null;
  let description: string | null = null;

  if (isQris) {
    txCategory = "QRIS_PAYMENT";
    type = "expense";
    pillar = "survival";
    const merchant =
      extractLabeledField(combined, "merchant|nama\\s+merchant|toko") ??
      subject;
    const loc = extractLabeledField(combined, "lokasi|kota|location");
    description = `[${isBsi ? "BSI " : ""}QRIS] ${merchant}${loc ? ` (${loc})` : ""}${rawRef ? ` ${rawRef}` : ""}`;
  } else if (isEwalletTopup) {
    txCategory = "E_WALLET_TOPUP";
    const ewalletProv = detectEwalletFromEmail(combined);
    const recipientField =
      extractLabeledField(
        combined,
        "penerima\\s*/?\\s*no\\.?\\s*hp|penerima|tujuan\\s+top-?up|no\\.?\\s*handphone",
      ) ?? combined;
    const ewalletAcc = ewalletProv
      ? (ownedAccounts.find(
          (a) =>
            a.type === "ewallet" &&
            (a.provider.toLowerCase().includes(ewalletProv) ||
              a.name.toLowerCase().includes(ewalletProv)),
        ) ?? null)
      : null;

    if (ewalletAcc && !isForeignPhoneInEmail(recipientField, ewalletAcc)) {
      type = "transfer";
      pillar = "neutral";
      destAccount = ewalletAcc;
    } else {
      type = "expense";
      pillar = "survival";
    }
    description = `[${isBsi ? "BSI" : "Email"}] Top-Up ${(ewalletProv ?? "E-Wallet").toUpperCase()}${recipientField && recipientField !== combined ? ` - ${recipientField}` : ""}${rawRef ? ` ${rawRef}` : ""}`;
  } else if (isBankTransfer) {
    txCategory = "BANK_TRANSFER";
    const recipientField = extractLabeledField(
      combined,
      "penerima|rekening\\s+tujuan|bank\\s+tujuan",
    );
    const notesField = extractLabeledField(
      combined,
      "keterangan|berita\\s+transfer|berita|catatan",
    );
    if (recipientField) {
      const matchedDest = matchAccountByMaskedDigits(
        recipientField,
        ownedAccounts,
      );
      if (matchedDest && matchedDest.id !== sourceAccount?.id) {
        type = "transfer";
        pillar = "neutral";
        destAccount = matchedDest;
      }
    }
    description = `[${isBsi ? "BSI" : "Email"}] Transfer${recipientField ? ` ke ${recipientField}` : ""}${notesField ? ` (${notesField})` : ""}${rawRef ? ` ${rawRef}` : ""}`;
  }

  const externalRef =
    rawRef && nominal > 0
      ? `${bankTag}:${rawRef}:${type === "income" ? "in" : "out"}:${nominal}`
      : null;

  return {
    isFailed,
    txCategory,
    amount: nominal,
    adminFee,
    externalRef,
    sourceAccount: type === "income" ? null : sourceAccount,
    destAccount: type === "income" ? sourceAccount : destAccount,
    type,
    pillar,
    description: description ? description.replace(/\s+/g, " ").trim() : null,
  };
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
  ownedAccounts: OwnedAccountEmailLite[],
): Promise<Map<number, AiClassifiedEmail> | null> {
  const geminiCfg = await integrationsService.getGeminiConfig();
  if (!geminiCfg.isEnabled || !geminiCfg.apiKey || candidates.length === 0) {
    return null;
  }

  try {
    const accountsCompact = ownedAccounts.map((a) => {
      const cleanNum = (a.accountNumber ?? "").replace(/\D/g, "");
      return {
        id: a.id,
        name: a.name,
        type: a.type,
        provider: a.provider,
        last4: cleanNum.length >= 4 ? cleanNum.slice(-4) : null,
      };
    });
    const emailsCompact = candidates.map((c) => ({
      idx: c.idx,
      from: c.fromAddr,
      subject: c.subject.slice(0, 140),
      snippet: c.snippet.slice(0, 1200),
    }));

    const prompt = `Classify these Indonesian bank/e-wallet notification emails into JSON array.
Owned accounts (use "last4" to match masked accounts like ******8795): ${JSON.stringify(accountsCompact)}
Emails: ${JSON.stringify(emailsCompact)}
Rules:
- If promo/OTP/newsletter OR Status is Gagal/Failed, set "isTransaction":false (or "status":"FAILED").
- Classify txCategory as "QRIS_PAYMENT" | "E_WALLET_TOPUP" | "BANK_TRANSFER" | "OTHER".
- QRIS_PAYMENT is ALWAYS "type":"expense" (never transfer), include merchant name & location in description.
- For E_WALLET_TOPUP / BANK_TRANSFER, separate "amount" (nominal) and "adminFee" (biaya admin/transfer, 0 if none). Only set "type":"transfer" & "pillar":"neutral" if transferring/topping up to one of the user's own accounts (not another person's phone/bank).
- Extract "externalRef" (e.g. FT26337MKY7F) if present.
- Allowed pillars: "survival","optional","culture","unexpected","income","neutral".
Return ONLY a JSON array of objects:
[{"idx":number,"isTransaction":boolean,"status":"SUCCESS"|"FAILED","txCategory":string,"type":"income"|"expense"|"transfer","pillar":string,"amount":number,"adminFee":number,"externalRef":string|null,"description":string,"sourceAccountId":number|null,"destAccountId":number|null}]`;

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
            .replace(/[ \t]+/g, " ")
            .replace(/\n\s*\n+/g, "\n")
            .trim()
            .slice(0, 1600);
          const regexAmount = extractAmountFromEmail(`${subject}\n${bodyText}`);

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
        if (
          aiPick &&
          (aiPick.isTransaction === false || aiPick.status === "FAILED")
        ) {
          skipped += 1;
          continue;
        }

        const structured = parseStructuredEmailFields(
          item.fromAddr,
          item.subject,
          item.snippet,
          ownedAccounts,
        );
        if (structured.isFailed) {
          skipped += 1;
          continue;
        }

        const amount =
          aiPick?.amount && aiPick.amount > 0
            ? aiPick.amount
            : structured.amount > 0
              ? structured.amount
              : item.regexAmount;
        if (!amount || amount <= 0) {
          skipped += 1;
          continue;
        }

        const adminFee =
          aiPick?.adminFee && aiPick.adminFee > 0
            ? aiPick.adminFee
            : structured.adminFee;

        const txType =
          structured.txCategory === "QRIS_PAYMENT"
            ? "expense"
            : (aiPick?.type ?? structured.type);
        const txPillar =
          txType === "transfer"
            ? "neutral"
            : txType === "income"
              ? "income"
              : (aiPick?.pillar ?? structured.pillar);

        const rawRef = aiPick?.externalRef?.trim().toUpperCase() ?? null;
        const bankTag =
          item.fromAddr.includes("bsi") ||
          /bank syariah indonesia|\bbsi\b/i.test(item.snippet)
            ? "bsi"
            : "bank";
        const externalRef =
          structured.externalRef ??
          (rawRef
            ? `${bankTag}:${rawRef}:${txType === "income" ? "in" : "out"}:${amount}`
            : null);

        if (externalRef) {
          const dupByRef = await prisma.financeTransaction.findFirst({
            where: { externalRef },
            select: { id: true },
          });
          if (dupByRef) {
            skipped += 1;
            continue;
          }
        }

        const sourceAccountId =
          txType === "income"
            ? null
            : (aiPick?.sourceAccountId ?? structured.sourceAccount?.id ?? null);
        const destAccountId =
          txType === "income"
            ? (aiPick?.destAccountId ?? structured.destAccount?.id ?? null)
            : txType === "transfer"
              ? (aiPick?.destAccountId ?? structured.destAccount?.id ?? null)
              : null;

        const created = await financeService.createTransaction({
          type: txType,
          pillar: txPillar,
          amount,
          description: (
            aiPick?.description?.trim() ||
            structured.description ||
            `[Email] ${item.subject}`
          ).slice(0, 480),
          transactionDate: new Date(item.dateIso),
          sourceAccountId,
          destAccountId,
        });

        await prisma.financeTransaction.update({
          where: { id: created.id },
          data: {
            emailMessageId: item.messageId,
            ...(externalRef ? { externalRef } : {}),
          },
        });

        if (adminFee > 0 && sourceAccountId) {
          const feeRef = rawRef ? `${bankTag}:${rawRef}:out:${adminFee}` : null;
          const dupFee = feeRef
            ? await prisma.financeTransaction.findFirst({
                where: { externalRef: feeRef },
                select: { id: true },
              })
            : null;
          if (!dupFee) {
            const feeTx = await financeService.createTransaction({
              type: "expense",
              pillar: "unexpected",
              amount: adminFee,
              description: `Biaya Admin (${created.description.slice(0, 80)})`,
              transactionDate: new Date(item.dateIso),
              sourceAccountId,
              destAccountId: null,
            });
            if (feeRef) {
              await prisma.financeTransaction.update({
                where: { id: feeTx.id },
                data: { externalRef: feeRef },
              });
            }
          }
        }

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
