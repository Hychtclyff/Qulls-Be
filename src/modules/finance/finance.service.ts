import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import { errorLogsService } from "../error-logs/errorLogs.service.js";
import { discordNotifier } from "../integrations/discordNotifier.service.js";
import { integrationsService } from "../integrations/integrations.service.js";
import type {
  CreateAccountBody,
  CreateRecurringBody,
  CreateTransactionBody,
  CreateWishlistBody,
  ImportStatementBody,
  UpdateAccountBody,
  UpdateRecurringBody,
  UpdateTransactionBody,
  UpdateWishlistBody,
} from "./finance.schema.js";

const PROVIDER_ALIAS_PRESETS: Record<string, string[]> = {
  gopay: ["gopay", "go-pay", "gopay customer", "dompet gopay", "gpy"],
  ovo: ["ovo", "ovo cash"],
  dana: ["dana", "saldo dana", "dana indonesia"],
  shopeepay: ["shopeepay", "shopee pay", "spay", "shopeepayh2h"],
  linkaja: ["linkaja", "link aja"],
  bca: ["bca", "bank bca", "mbca", "blu"],
  mandiri: ["mandiri", "bank mandiri", "livin"],
  bri: ["bri", "bank bri", "brimo"],
  bni: ["bni", "bank bni", "wondr"],
  seabank: ["seabank", "sea bank"],
  jago: ["jago", "bank jago"],
  bsi: ["bsi", "bank syariah indonesia"],
};

const GENERIC_BANK_TOKENS = new Set([
  "bsi",
  "bank syariah indonesia",
  "bca",
  "bank bca",
  "mbca",
  "blu",
  "mandiri",
  "bank mandiri",
  "livin",
  "bri",
  "bank bri",
  "brimo",
  "bni",
  "bank bni",
  "wondr",
  "seabank",
  "sea bank",
  "jago",
  "bank jago",
  "bank",
]);

function buildAutoAccountAliases(
  provider: string,
  name: string,
  accountNumber: string | null | undefined,
  customAliases: string[] = [],
): string[] {
  const providerKey = provider.trim().toLowerCase();
  const preset = Object.entries(PROVIDER_ALIAS_PRESETS).find(([key]) =>
    providerKey.includes(key),
  )?.[1] ?? [providerKey];

  const cleanNum = (accountNumber ?? "").replace(/\D/g, "");
  const numberTokens =
    cleanNum.length >= 4 ? [cleanNum, cleanNum.slice(-4)] : [];

  return Array.from(
    new Set(
      [
        ...customAliases.map((a) => a.trim().toLowerCase()),
        name.trim().toLowerCase(),
        providerKey,
        ...preset,
        ...numberTokens,
      ].filter((t) => t.length >= 2),
    ),
  );
}

const MERCHANT_OR_FOOD_GUARD_REGEX =
  /\b(warung|rumah makan|resto|restoran|cafe|kafe|kopi|coffee|bakso|mie|nasi|ayam|soto|sate|gofood|grabfood|shopeefood|qris|merchant|indomaret|alfamart|supermarket|minimarket|toko|laundry|parkir|bensin|spbu|pertamina)\b/i;

const NON_TRANSFER_GUARD_REGEX =
  /\b(biaya|admin|administrasi|notifikasi sms|purchase|pembelian|pembayaran pokok|sewa musy|angsuran|cicilan|multiposting|uang saku|gaji|salary|tarik tunai|emoney|e-money|flazz|brizzi|tapcash)\b|\.fee\d+/i;

function stripSourceTagPrefix(text: string): string {
  return text.replace(/^\[[^\]]+\]\s*/g, "").trim();
}

function stripBankNoiseForKeyword(text: string): string {
  return stripSourceTagPrefix(text)
    .replace(/\bdana\s+(?:keluar|masuk)\s*\|?\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectEwalletProviderByKeyword(descLower: string): string | null {
  if (/\b(gopay|go-pay|gpy)\b/i.test(descLower)) return "gopay";
  if (
    /\b(shopeepay|shopee pay|spay|shopeepayh2h|shopeeh2h|shopee)\b/i.test(
      descLower,
    )
  ) {
    return "shopeepay";
  }
  if (
    /\b(dana\s*topup|dana\s*top\s*up|saldo\s*dana|dana\s*indonesia|top\s*up\s*dana|isi\s*saldo\s*dana)\b/i.test(
      descLower,
    ) ||
    /\bdana\b(?!\s*(?:keluar|masuk))/i.test(descLower)
  ) {
    return "dana";
  }
  if (/\b(ovo|ovo cash)\b/i.test(descLower)) return "ovo";
  if (/\b(linkaja|link aja)\b/i.test(descLower)) return "linkaja";
  return null;
}

function isForeignEwalletPhoneTopup(
  descLower: string,
  targetAcc: { type: string; accountNumber: string | null },
  allAccounts: { type: string; accountNumber: string | null }[] = [],
): boolean {
  if (targetAcc.type !== "ewallet") return false;
  const toCore = (raw: string | null | undefined) =>
    (raw ?? "").replace(/\D/g, "").replace(/^(?:62|0)/, "");

  const targetCore = toCore(targetAcc.accountNumber);
  const ownCores =
    targetCore.length >= 8
      ? [targetCore]
      : Array.from(
          new Set(
            allAccounts
              .filter((a) => a.type === "ewallet")
              .map((a) => toCore(a.accountNumber))
              .filter((c) => c.length >= 8),
          ),
        );

  if (ownCores.length === 0) return false;

  const phoneMatches = [
    ...descLower.matchAll(
      /(?:^|[^0-9])(08\d{7,12}|628\d{7,12}|60808\d{7,12})(?=$|[^0-9])/g,
    ),
  ].map((m) => m[1]!);

  if (phoneMatches.length === 0) return false;
  return !phoneMatches.some((p) => ownCores.some((core) => p.endsWith(core)));
}

function getStrictDestinationTokens(acc: {
  name: string;
  type: string;
  provider: string;
  accountNumber: string | null;
  aliases: string[];
}): string[] {
  const cleanNum = (acc.accountNumber ?? "").replace(/\D/g, "");
  const nameLower = acc.name.trim().toLowerCase();
  const specificAliases = acc.aliases
    .map((a) => a.trim().toLowerCase())
    .filter((a) => {
      if (a.length < 2) return false;
      if (acc.type === "ewallet") {
        // Never use phone numbers as e-wallet differentiators (same number is shared across GoPay/DANA/ShopeePay)
        return !/^\d+$/.test(a);
      }
      return !GENERIC_BANK_TOKENS.has(a) && !/^\d{1,5}$/.test(a);
    });

  const tokens = [
    ...(acc.type !== "ewallet" &&
    nameLower.length >= 4 &&
    !GENERIC_BANK_TOKENS.has(nameLower)
      ? [nameLower]
      : []),
    ...(acc.type !== "ewallet" && cleanNum.length >= 6 ? [cleanNum] : []),
    ...specificAliases,
  ];

  if (acc.type === "ewallet") {
    const providerKey = acc.provider.trim().toLowerCase();
    const preset = Object.entries(PROVIDER_ALIAS_PRESETS).find(([key]) =>
      providerKey.includes(key),
    )?.[1];
    if (preset) tokens.push(...preset);
  }

  return Array.from(new Set(tokens.filter((t) => t.length >= 2)));
}

const EXPLICIT_SELF_TOPUP_REGEX =
  /\b(topup|top up|isi saldo|pindah saldo|rekening sendiri)\b/i;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTokenWordIndex(textLower: string, token: string): number {
  const clean = token.trim().toLowerCase();
  if (clean.length < 2) return -1;
  const re = new RegExp(
    `(?:^|[^a-z0-9])${escapeRegExp(clean)}(?:$|[^a-z0-9])`,
    "i",
  );
  const match = re.exec(textLower);
  return match ? match.index : -1;
}

async function applyBalanceImpact(
  tx: Prisma.TransactionClient,
  record: {
    type: string;
    isInternalTransfer: boolean;
    amount: number;
    sourceAccountId: number | null;
    destAccountId: number | null;
  },
  direction: 1 | -1,
) {
  const delta = record.amount * direction;
  if (record.isInternalTransfer || record.type === "transfer") {
    if (record.sourceAccountId) {
      await tx.financeAccount.update({
        where: { id: record.sourceAccountId },
        data: { balance: { increment: -delta } },
      });
    }
    if (record.destAccountId) {
      await tx.financeAccount.update({
        where: { id: record.destAccountId },
        data: { balance: { increment: delta } },
      });
    }
  } else if (record.type === "income") {
    const targetAcc = record.destAccountId ?? record.sourceAccountId;
    if (targetAcc) {
      await tx.financeAccount.update({
        where: { id: targetAcc },
        data: { balance: { increment: delta } },
      });
    }
  } else if (record.type === "expense" && record.sourceAccountId) {
    await tx.financeAccount.update({
      where: { id: record.sourceAccountId },
      data: { balance: { increment: -delta } },
    });
  }
}

function parseAmountFromText(text: string): number {
  const lower = text.toLowerCase().replace(/\./g, "").replace(/,/g, "");
  const jtMatch = /(\d+(?:\.\d+)?)\s*(?:jt|juta)/.exec(lower);
  if (jtMatch) return Math.round(Number(jtMatch[1]) * 1_000_000);

  const rbMatch = /(\d+(?:\.\d+)?)\s*(?:rb|ribu|k)\b/.exec(lower);
  if (rbMatch) return Math.round(Number(rbMatch[1]) * 1_000);

  const numMatch = /\b(\d{3,12})\b/.exec(lower);
  return numMatch ? Number(numMatch[1]) : 0;
}

export const financeService = {
  async getSummary() {
    const [accounts, transactions] = await Promise.all([
      prisma.financeAccount.findMany({ orderBy: { id: "asc" } }),
      prisma.financeTransaction.findMany({
        orderBy: { transactionDate: "desc" },
      }),
    ]);

    const excludedAccountIds = new Set(
      accounts.filter((a) => !a.includeInAnalytics).map((a) => a.id),
    );
    const totalBalance = accounts
      .filter((a) => a.includeInAnalytics)
      .reduce((sum, a) => sum + a.balance, 0);

    let totalIncome = 0;
    let totalExpense = 0;
    let totalInternalTransfer = 0;
    const pillars: Record<string, number> = {
      survival: 0,
      optional: 0,
      culture: 0,
      unexpected: 0,
    };

    for (const tx of transactions) {
      if (
        tx.isInternalTransfer ||
        tx.type === "transfer" ||
        tx.pillar === "neutral"
      ) {
        const touchesExcluded =
          (tx.sourceAccountId && excludedAccountIds.has(tx.sourceAccountId)) ||
          (tx.destAccountId && excludedAccountIds.has(tx.destAccountId));
        if (!touchesExcluded) {
          totalInternalTransfer += tx.amount;
        }
        continue;
      }
      if (tx.type === "income") {
        if (tx.destAccountId && excludedAccountIds.has(tx.destAccountId)) {
          continue;
        }
        totalIncome += tx.amount;
      } else {
        if (tx.sourceAccountId && excludedAccountIds.has(tx.sourceAccountId)) {
          continue;
        }
        totalExpense += tx.amount;
        if (tx.pillar in pillars) {
          pillars[tx.pillar] = (pillars[tx.pillar] ?? 0) + tx.amount;
        }
      }
    }

    return {
      totalBalance,
      totalIncome,
      totalExpense,
      totalInternalTransfer,
      netCashflow: totalIncome - totalExpense,
      pillars,
      accountsCount: accounts.length,
      transactionsCount: transactions.length,
    };
  },

  async listAccounts() {
    return prisma.financeAccount.findMany({ orderBy: { id: "asc" } });
  },

  async createAccount(payload: CreateAccountBody) {
    const autoAliases = buildAutoAccountAliases(
      payload.provider,
      payload.name,
      payload.accountNumber,
      payload.aliases,
    );
    return prisma.financeAccount.create({
      data: {
        name: payload.name,
        type: payload.type,
        provider: payload.provider,
        accountNumber: payload.accountNumber ?? null,
        aliases: autoAliases,
        balance: payload.balance,
        isDefault: payload.isDefault,
        includeInAnalytics: payload.includeInAnalytics ?? true,
      },
    });
  },

  async updateAccount(id: number, payload: UpdateAccountBody) {
    const existing = await prisma.financeAccount.findUnique({ where: { id } });
    if (!existing) throw new Error404("Account not found");
    const nextProvider = payload.provider ?? existing.provider;
    const nextName = payload.name ?? existing.name;
    const nextNumber =
      payload.accountNumber !== undefined
        ? payload.accountNumber
        : existing.accountNumber;
    const nextAliases = buildAutoAccountAliases(
      nextProvider,
      nextName,
      nextNumber,
      payload.aliases ?? existing.aliases,
    );
    return prisma.financeAccount.update({
      where: { id },
      data: {
        ...omitUndefined(payload),
        aliases: nextAliases,
      },
    });
  },

  async deleteAccount(id: number) {
    const existing = await prisma.financeAccount.findUnique({ where: { id } });
    if (!existing) throw new Error404("Account not found");
    await prisma.financeAccount.delete({ where: { id } });
    return { id };
  },

  async listTransactions() {
    return prisma.financeTransaction.findMany({
      orderBy: [{ transactionDate: "desc" }, { id: "desc" }],
      include: {
        sourceAccount: {
          select: { id: true, name: true, type: true, provider: true },
        },
        destAccount: {
          select: { id: true, name: true, type: true, provider: true },
        },
      },
    });
  },

  async createTransaction(payload: CreateTransactionBody) {
    const allAccounts = await prisma.financeAccount.findMany();
    const sourceAccountId = payload.sourceAccountId ?? null;
    let destAccountId = payload.destAccountId ?? null;

    // Smart detection: if description mentions a destination owned e-wallet/bank on topup/transfer
    const lowerDesc = stripBankNoiseForKeyword(
      payload.description,
    ).toLowerCase();
    const isNonTransfer =
      NON_TRANSFER_GUARD_REGEX.test(lowerDesc) ||
      (MERCHANT_OR_FOOD_GUARD_REGEX.test(lowerDesc) &&
        !EXPLICIT_SELF_TOPUP_REGEX.test(lowerDesc));
    const isTransferKeyword =
      !isNonTransfer &&
      /\b(transfer|tf|topup|top up|isi saldo|pindah saldo)\b/.test(lowerDesc);

    if (!destAccountId && isTransferKeyword) {
      const ewalletKeyword = detectEwalletProviderByKeyword(lowerDesc);
      const isTopupAdminFee = Boolean(ewalletKeyword) && payload.amount <= 2500;
      const matchedEwallet =
        ewalletKeyword && !isTopupAdminFee
          ? allAccounts.find(
              (acc) =>
                acc.id !== sourceAccountId &&
                acc.type === "ewallet" &&
                (acc.provider.toLowerCase().includes(ewalletKeyword) ||
                  acc.name.toLowerCase().includes(ewalletKeyword)) &&
                !isForeignEwalletPhoneTopup(lowerDesc, acc, allAccounts),
            )
          : undefined;
      const matchedDest =
        matchedEwallet ??
        (ewalletKeyword
          ? undefined
          : allAccounts.find((acc) => {
              if (acc.id === sourceAccountId) return false;
              const tokens = getStrictDestinationTokens(acc);
              return tokens.some(
                (tok) => findTokenWordIndex(lowerDesc, tok) !== -1,
              );
            }));
      if (matchedDest) {
        destAccountId = matchedDest.id;
      }
    }

    // Prevent double-counting when moving funds between owned accounts/e-wallets
    const isOwnedTransfer =
      payload.type === "transfer" ||
      (sourceAccountId !== null &&
        destAccountId !== null &&
        sourceAccountId !== destAccountId) ||
      (isTransferKeyword && destAccountId !== null);

    const finalType = isOwnedTransfer ? "transfer" : payload.type;
    const finalPillar = isOwnedTransfer
      ? "neutral"
      : finalType === "income"
        ? "income"
        : payload.pillar;

    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.financeTransaction.create({
        data: {
          type: finalType,
          pillar: finalPillar,
          amount: payload.amount,
          description: payload.description,
          transactionDate: payload.transactionDate ?? new Date(),
          sourceAccountId,
          destAccountId,
          isInternalTransfer: isOwnedTransfer,
          status: "confirmed",
        },
        include: {
          sourceAccount: {
            select: { id: true, name: true, type: true, provider: true },
          },
          destAccount: {
            select: { id: true, name: true, type: true, provider: true },
          },
        },
      });

      await applyBalanceImpact(tx, created, 1);

      return created;
    });

    const formattedAmount = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(payload.amount);

    discordNotifier.sendAsync({
      category: "finance",
      title: result.isInternalTransfer
        ? "⇄ Transfer Internal (Netral)"
        : result.type === "income"
          ? "💰 Pemasukan Kakeibo"
          : "💸 Pengeluaran Kakeibo",
      description: result.description,
      color: result.isInternalTransfer
        ? 0x3b82f6
        : result.type === "income"
          ? 0x10b981
          : 0xf43f5e,
      fields: [
        { name: "Nominal", value: formattedAmount, inline: true },
        { name: "Pilar", value: result.pillar, inline: true },
      ],
    });

    return result;
  },

  async quickParseAndCreate(text: string) {
    const accounts = await prisma.financeAccount.findMany();
    const geminiCfg = await integrationsService.getGeminiConfig();

    if (geminiCfg.isEnabled && geminiCfg.apiKey) {
      try {
        const accountList = accounts
          .map((a) => `id=${a.id} name="${a.name}" provider="${a.provider}"`)
          .join("; ");
        const prompt = `Parse this Indonesian personal finance note into strict JSON (no markdown).
Owned accounts: [${accountList}]
Text: "${text}"
Return JSON: {"type":"income"|"expense"|"transfer","pillar":"survival"|"optional"|"culture"|"unexpected"|"income"|"neutral","amount":number,"description":string,"sourceAccountId":number|null,"destAccountId":number|null}`;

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

        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const raw = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (raw) {
            const parsed = JSON.parse(raw) as {
              type?: "income" | "expense" | "transfer";
              pillar?: CreateTransactionBody["pillar"];
              amount?: number;
              description?: string;
              sourceAccountId?: number | null;
              destAccountId?: number | null;
            };
            if (parsed.amount && parsed.amount > 0) {
              return this.createTransaction({
                type: parsed.type ?? "expense",
                pillar: parsed.pillar ?? "survival",
                amount: parsed.amount,
                description: parsed.description?.trim() || text,
                sourceAccountId: parsed.sourceAccountId ?? null,
                destAccountId: parsed.destAccountId ?? null,
              });
            }
          }
        }
      } catch (err) {
        errorLogsService.recordAsync({
          source: "integration",
          level: "warn",
          path: "finance:quickParse:gemini",
          message:
            err instanceof Error
              ? `Gemini quick-parse fallback: ${err.message}`
              : "Gemini quick-parse fallback",
          stack: err instanceof Error ? (err.stack ?? null) : null,
        });
        // Fall back to deterministic parser below
      }
    }

    const amount = parseAmountFromText(text);
    if (!amount || amount <= 0) {
      throw new Error404(
        "Nominal tidak terdeteksi dari teks (contoh: 50rb atau 150000)",
      );
    }

    const lower = text.toLowerCase();

    const findMentionedAccounts = () => {
      const matched: { id: number; idx: number }[] = [];
      for (const acc of accounts) {
        const tokens = [
          acc.name.toLowerCase(),
          acc.provider.toLowerCase(),
          ...(acc.accountNumber ? [acc.accountNumber.toLowerCase()] : []),
          ...acc.aliases.map((a) => a.toLowerCase()),
        ];
        let bestIdx = Number.POSITIVE_INFINITY;
        for (const tok of tokens) {
          if (tok.length < 2) continue;
          const idx = lower.indexOf(tok);
          if (idx !== -1 && idx < bestIdx) bestIdx = idx;
        }
        if (bestIdx < Number.POSITIVE_INFINITY) {
          matched.push({ id: acc.id, idx: bestIdx });
        }
      }
      return matched.sort((a, b) => a.idx - b.idx).map((m) => m.id);
    };

    const mentionedIds = findMentionedAccounts();
    const isTransfer =
      /\b(transfer|tf|topup|top up|isi saldo|pindah)\b/.test(lower) &&
      mentionedIds.length >= 2;
    const isIncome =
      !isTransfer &&
      /\b(gaji|pemasukan|income|bonus|masuk|dapat)\b/.test(lower);

    let sourceAccountId: number | null = null;
    let destAccountId: number | null = null;

    if (isTransfer) {
      // Check "dari X ke Y" vs "topup Y dari X"
      const dariMatch = /dari\s+([a-z0-9\s]+)/.exec(lower);
      const dariText = dariMatch?.[1];
      if (dariText) {
        const sourceMatch = accounts.find((acc) =>
          [
            acc.name.toLowerCase(),
            acc.provider.toLowerCase(),
            ...acc.aliases.map((a) => a.toLowerCase()),
          ].some((t) => t.length >= 2 && dariText.includes(t)),
        );
        if (sourceMatch) {
          sourceAccountId = sourceMatch.id;
          destAccountId =
            mentionedIds.find((id) => id !== sourceMatch.id) ?? null;
        }
      }
      if (!sourceAccountId) {
        sourceAccountId = mentionedIds[0] ?? null;
        destAccountId = mentionedIds[1] ?? null;
      }
    } else if (isIncome) {
      destAccountId =
        mentionedIds[0] ?? accounts.find((a) => a.isDefault)?.id ?? null;
    } else {
      sourceAccountId =
        mentionedIds[0] ?? accounts.find((a) => a.isDefault)?.id ?? null;
    }

    let pillar: CreateTransactionBody["pillar"] = "survival";
    if (isTransfer) pillar = "neutral";
    else if (isIncome) pillar = "income";
    else if (
      /\b(optional|kopi|nongkrong|hiburan|jajan|nonton|game)\b/.test(lower)
    )
      pillar = "optional";
    else if (/\b(culture|buku|kursus|udemy|ai|chatgpt|claude)\b/.test(lower))
      pillar = "culture";
    else if (/\b(unexpected|darurat|sakit|servis|ban)\b/.test(lower))
      pillar = "unexpected";

    return this.createTransaction({
      type: isTransfer ? "transfer" : isIncome ? "income" : "expense",
      pillar,
      amount,
      description: text,
      sourceAccountId,
      destAccountId,
    });
  },

  async updateTransaction(id: number, payload: UpdateTransactionBody) {
    const existing = await prisma.financeTransaction.findUnique({
      where: { id },
    });
    if (!existing) throw new Error404("Transaction not found");

    const nextType = payload.type ?? existing.type;
    const isInternalTransfer = nextType === "transfer";
    const nextPillar = isInternalTransfer
      ? "neutral"
      : nextType === "income"
        ? "income"
        : payload.pillar &&
            payload.pillar !== "neutral" &&
            payload.pillar !== "income"
          ? payload.pillar
          : existing.pillar === "neutral" || existing.pillar === "income"
            ? "survival"
            : existing.pillar;
    const nextAmount = payload.amount ?? existing.amount;
    const nextSourceId =
      payload.sourceAccountId !== undefined
        ? payload.sourceAccountId
        : existing.sourceAccountId;
    const nextDestId = isInternalTransfer
      ? payload.destAccountId !== undefined
        ? payload.destAccountId
        : existing.destAccountId
      : null;

    return prisma.$transaction(async (tx) => {
      await applyBalanceImpact(tx, existing, -1);

      const updated = await tx.financeTransaction.update({
        where: { id },
        data: {
          type: nextType,
          pillar: nextPillar,
          amount: nextAmount,
          description: payload.description ?? existing.description,
          transactionDate: payload.transactionDate ?? existing.transactionDate,
          sourceAccountId: nextSourceId,
          destAccountId: nextDestId,
          isInternalTransfer,
        },
        include: {
          sourceAccount: {
            select: { id: true, name: true, type: true, provider: true },
          },
          destAccount: {
            select: { id: true, name: true, type: true, provider: true },
          },
        },
      });

      await applyBalanceImpact(tx, updated, 1);

      return updated;
    });
  },

  async deleteTransaction(id: number) {
    const existing = await prisma.financeTransaction.findUnique({
      where: { id },
    });
    if (!existing) throw new Error404("Transaction not found");

    return prisma.$transaction(async (tx) => {
      await applyBalanceImpact(tx, existing, -1);
      await tx.financeTransaction.delete({ where: { id } });
      return { id };
    });
  },

  async resetTransactions() {
    const all = await prisma.financeTransaction.findMany();
    return prisma.$transaction(async (tx) => {
      for (const item of all) {
        await applyBalanceImpact(tx, item, -1);
      }
      const deleted = await tx.financeTransaction.deleteMany({});
      return { deletedCount: deleted.count };
    });
  },

  async analyzeInternalTransfers() {
    const [accounts, allTransactions] = await Promise.all([
      prisma.financeAccount.findMany({ orderBy: { id: "asc" } }),
      prisma.financeTransaction.findMany({
        orderBy: { transactionDate: "desc" },
      }),
    ]);

    const findMatchingDestinationAccounts = (descLower: string) => {
      const ewalletKeyword = detectEwalletProviderByKeyword(descLower);
      if (ewalletKeyword) {
        const keywordMatch = accounts.find(
          (acc) =>
            acc.type === "ewallet" &&
            (acc.provider.toLowerCase().includes(ewalletKeyword) ||
              acc.name.toLowerCase().includes(ewalletKeyword)),
        );
        if (keywordMatch) {
          return isForeignEwalletPhoneTopup(descLower, keywordMatch, accounts)
            ? []
            : [keywordMatch];
        }
        return [];
      }

      const hits: { acc: (typeof accounts)[number]; idx: number }[] = [];
      for (const acc of accounts) {
        let bestIdx = Number.POSITIVE_INFINITY;
        for (const tok of getStrictDestinationTokens(acc)) {
          const pos = findTokenWordIndex(descLower, tok);
          if (pos !== -1 && pos < bestIdx) bestIdx = pos;
        }
        if (bestIdx < Number.POSITIVE_INFINITY) {
          hits.push({ acc, idx: bestIdx });
        }
      }
      return hits
        .sort((a, b) => {
          if (a.acc.type === "ewallet" && b.acc.type !== "ewallet") return -1;
          if (a.acc.type !== "ewallet" && b.acc.type === "ewallet") return 1;
          return a.idx - b.idx;
        })
        .map((h) => h.acc);
    };

    const converted: {
      id: number;
      description: string;
      amount: number;
      fromAccount: string;
      toAccount: string;
    }[] = [];

    const transferKeywordRegex =
      /\b(transfer|tf|topup|top up|isi saldo|pindah|va|virtual account|pemindahbukuan|gpy|shopeepayh2h|shopeeh2h)\b/i;

    // 1. Audit & repair existing transfers in DB (fix wrong e-wallet destination & revert false transfers like Tarik Tunai / TRF to others)
    const existingTransfers = allTransactions.filter(
      (t) => t.isInternalTransfer || t.type === "transfer",
    );
    for (const item of existingTransfers) {
      // Keep standalone e-wallet top-up records (e.g. [GoPay] GoPay top up with no sourceAccountId)
      if (!item.sourceAccountId && item.destAccountId) continue;

      const descLower = stripBankNoiseForKeyword(
        item.description,
      ).toLowerCase();
      const isNonTransfer = NON_TRANSFER_GUARD_REGEX.test(descLower);
      const isTopupAdminFee =
        Boolean(detectEwalletProviderByKeyword(descLower)) &&
        item.amount <= 2500;
      const isMerchantPayment =
        MERCHANT_OR_FOOD_GUARD_REGEX.test(descLower) &&
        !EXPLICIT_SELF_TOPUP_REGEX.test(descLower);

      const sourceAcc =
        accounts.find((a) => a.id === item.sourceAccountId) ?? null;
      const currentDestAcc =
        accounts.find((a) => a.id === item.destAccountId) ?? null;
      const isBankToBankTransfer =
        sourceAcc !== null &&
        currentDestAcc !== null &&
        sourceAcc.id !== currentDestAcc.id &&
        sourceAcc.type !== "ewallet" &&
        currentDestAcc.type !== "ewallet";

      // Preserve valid bank-to-bank transfers (paired by same-FT-ref or manual) whose descriptions don't mention account nicknames
      if (
        isBankToBankTransfer &&
        !isNonTransfer &&
        !isTopupAdminFee &&
        !isMerchantPayment
      ) {
        continue;
      }

      const matched = findMatchingDestinationAccounts(descLower);
      const validDest = matched.find((m) => m.id !== sourceAcc?.id) ?? null;
      const sameAccountBroken =
        item.sourceAccountId !== null &&
        item.sourceAccountId === item.destAccountId;

      if (
        isNonTransfer ||
        isTopupAdminFee ||
        isMerchantPayment ||
        sameAccountBroken ||
        !validDest
      ) {
        if (sourceAcc) {
          const isFee =
            isTopupAdminFee ||
            /\b(biaya|admin|administrasi)\b|\.fee\d+/i.test(descLower);
          await prisma.$transaction(async (tx) => {
            await applyBalanceImpact(tx, item, -1);
            await tx.financeTransaction.update({
              where: { id: item.id },
              data: {
                type: "expense",
                pillar: isFee ? "unexpected" : "survival",
                isInternalTransfer: false,
                destAccountId: null,
              },
            });
            await applyBalanceImpact(
              tx,
              {
                type: "expense",
                amount: item.amount,
                isInternalTransfer: false,
                sourceAccountId: sourceAcc.id,
                destAccountId: null,
              },
              1,
            );
          });
        }
        continue;
      }

      if (sourceAcc && validDest && item.destAccountId !== validDest.id) {
        await prisma.$transaction(async (tx) => {
          await applyBalanceImpact(tx, item, -1);
          const updated = await tx.financeTransaction.update({
            where: { id: item.id },
            data: {
              type: "transfer",
              pillar: "neutral",
              isInternalTransfer: true,
              sourceAccountId: sourceAcc.id,
              destAccountId: validDest.id,
            },
          });
          await applyBalanceImpact(tx, updated, 1);
        });

        converted.push({
          id: item.id,
          description: item.description,
          amount: item.amount,
          fromAccount: sourceAcc.name,
          toAccount: validDest.name,
        });
      }
    }

    // 2. Scan non-transfer transactions for genuine internal transfers (keyword-first for e-wallets)
    const candidates = allTransactions.filter(
      (t) => !t.isInternalTransfer && t.type !== "transfer",
    );

    for (const item of candidates) {
      if (item.type === "income") continue;

      const descLower = stripBankNoiseForKeyword(
        item.description,
      ).toLowerCase();
      if (NON_TRANSFER_GUARD_REGEX.test(descLower)) continue;

      const isMerchantPayment =
        MERCHANT_OR_FOOD_GUARD_REGEX.test(descLower) &&
        !EXPLICIT_SELF_TOPUP_REGEX.test(descLower);
      if (isMerchantPayment) continue;

      const ewalletKeyword = detectEwalletProviderByKeyword(descLower);
      if (ewalletKeyword && item.amount <= 2500) continue;
      const hasTransferHint =
        transferKeywordRegex.test(descLower) || Boolean(ewalletKeyword);
      if (!hasTransferHint) continue;

      const matched = findMatchingDestinationAccounts(descLower);

      const sourceAcc =
        accounts.find((a) => a.id === item.sourceAccountId) ?? null;
      let destAcc = accounts.find((a) => a.id === item.destAccountId) ?? null;

      if (!sourceAcc) continue;

      if (!destAcc) {
        const otherMatch = matched.find((m) => m.id !== sourceAcc.id);
        if (otherMatch) {
          destAcc = otherMatch;
        }
      }

      if (sourceAcc && destAcc && sourceAcc.id !== destAcc.id) {
        await prisma.$transaction(async (tx) => {
          await applyBalanceImpact(tx, item, -1);
          const updated = await tx.financeTransaction.update({
            where: { id: item.id },
            data: {
              type: "transfer",
              pillar: "neutral",
              isInternalTransfer: true,
              sourceAccountId: sourceAcc.id,
              destAccountId: destAcc.id,
            },
          });
          await applyBalanceImpact(tx, updated, 1);
        });

        converted.push({
          id: item.id,
          description: item.description,
          amount: item.amount,
          fromAccount: sourceAcc.name,
          toAccount: destAcc.name,
        });
      }
    }

    // 3. Deduplicate standalone e-wallet top-up records (sourceAccountId === null) when a full bank -> e-wallet transfer already exists
    const refreshed = await prisma.financeTransaction.findMany({
      orderBy: { transactionDate: "desc" },
    });
    const standaloneTopups = refreshed.filter(
      (t) =>
        t.sourceAccountId === null &&
        t.destAccountId !== null &&
        (t.isInternalTransfer ||
          t.type === "transfer" ||
          t.type === "income") &&
        /\b(top\s*up|isi saldo|transfer masuk|gopay|dana|ovo|shopeepay|linkaja)\b/i.test(
          t.description,
        ),
    );
    const fullBankToEwalletTransfers = refreshed.filter(
      (t) =>
        t.sourceAccountId !== null &&
        t.destAccountId !== null &&
        (t.isInternalTransfer || t.type === "transfer"),
    );
    const usedBankTransferIds = new Set<number>();

    for (const standalone of standaloneTopups) {
      const sTime = standalone.transactionDate.getTime();
      const matchingBankTx = fullBankToEwalletTransfers.find(
        (b) =>
          !usedBankTransferIds.has(b.id) &&
          b.destAccountId === standalone.destAccountId &&
          b.amount === standalone.amount &&
          Math.abs(b.transactionDate.getTime() - sTime) <= 24 * 60 * 60 * 1000,
      );
      if (matchingBankTx) {
        usedBankTransferIds.add(matchingBankTx.id);
        await prisma.$transaction(async (tx) => {
          await applyBalanceImpact(tx, standalone, -1);
          await tx.financeTransaction.delete({ where: { id: standalone.id } });
        });
      }
    }

    // 4. Merge same-reference (e.g. FT26316FMBY5) inter-account expense + income pairs into 1 internal transfer
    const extractRefCode = (
      extRef: string | null | undefined,
      desc: string,
    ): string | null => {
      if (extRef) {
        const m = /(FT[A-Z0-9]{6,})/i.exec(extRef);
        if (m) return m[1]!.toUpperCase();
      }
      const dm = /\b(FT[A-Z0-9]{6,})\b/i.exec(desc);
      return dm ? dm[1]!.toUpperCase() : null;
    };

    const refreshedAfterTopup = await prisma.financeTransaction.findMany({
      where: { isInternalTransfer: false },
      orderBy: { transactionDate: "desc" },
    });
    const expWithRef = refreshedAfterTopup.filter(
      (t) =>
        t.type === "expense" &&
        t.sourceAccountId !== null &&
        !NON_TRANSFER_GUARD_REGEX.test(
          stripBankNoiseForKeyword(t.description).toLowerCase(),
        ),
    );
    const incWithRef = refreshedAfterTopup.filter(
      (t) => t.type === "income" && t.destAccountId !== null,
    );
    const mergedIncomeIds = new Set<number>();

    for (const exp of expWithRef) {
      const expRef = extractRefCode(exp.externalRef, exp.description);
      if (!expRef) continue;

      const matchInc = incWithRef.find((inc) => {
        if (mergedIncomeIds.has(inc.id)) return false;
        if (inc.destAccountId === exp.sourceAccountId) return false;
        if (inc.amount !== exp.amount) return false;
        const incRef = extractRefCode(inc.externalRef, inc.description);
        return incRef === expRef;
      });

      if (matchInc && exp.sourceAccountId && matchInc.destAccountId) {
        mergedIncomeIds.add(matchInc.id);
        await prisma.$transaction(async (tx) => {
          await applyBalanceImpact(tx, exp, -1);
          await applyBalanceImpact(tx, matchInc, -1);
          const updated = await tx.financeTransaction.update({
            where: { id: exp.id },
            data: {
              type: "transfer",
              pillar: "neutral",
              isInternalTransfer: true,
              sourceAccountId: exp.sourceAccountId,
              destAccountId: matchInc.destAccountId,
            },
          });
          await applyBalanceImpact(tx, updated, 1);
          await tx.financeTransaction.delete({ where: { id: matchInc.id } });
        });

        const fromName =
          accounts.find((a) => a.id === exp.sourceAccountId)?.name ?? "Unknown";
        const toName =
          accounts.find((a) => a.id === matchInc.destAccountId)?.name ??
          "Unknown";
        converted.push({
          id: exp.id,
          description: exp.description,
          amount: exp.amount,
          fromAccount: fromName,
          toAccount: toName,
        });
      }
    }

    // Detect potential same-amount expense + income pairs within 24 hours on different accounts
    const convertedIds = new Set(converted.map((c) => c.id));
    const remaining = refreshedAfterTopup.filter(
      (c) => !convertedIds.has(c.id) && !mergedIncomeIds.has(c.id),
    );
    const expenses = remaining.filter((c) => c.type === "expense");
    const incomes = remaining.filter((c) => c.type === "income");
    const potentialPairs: {
      expenseId: number;
      incomeId: number;
      amount: number;
      expenseDesc: string;
      incomeDesc: string;
    }[] = [];

    for (const exp of expenses) {
      const expTime = exp.transactionDate.getTime();
      const pair = incomes.find(
        (inc) =>
          inc.amount === exp.amount &&
          Math.abs(inc.transactionDate.getTime() - expTime) <=
            24 * 60 * 60 * 1000 &&
          (exp.sourceAccountId ?? exp.destAccountId) !==
            (inc.destAccountId ?? inc.sourceAccountId),
      );
      if (pair) {
        potentialPairs.push({
          expenseId: exp.id,
          incomeId: pair.id,
          amount: exp.amount,
          expenseDesc: exp.description,
          incomeDesc: pair.description,
        });
      }
    }

    return {
      scanned: candidates.length,
      convertedCount: converted.length,
      converted,
      potentialPairsCount: potentialPairs.length,
      potentialPairs,
    };
  },

  async importStatement(payload: ImportStatementBody) {
    const accounts = await prisma.financeAccount.findMany();
    const accountById = new Map(accounts.map((a) => [a.id, a]));

    if (payload.accountId && !accountById.has(payload.accountId)) {
      throw new Error404("Account not found");
    }

    const existing = await prisma.financeTransaction.findMany({
      select: {
        id: true,
        type: true,
        pillar: true,
        amount: true,
        description: true,
        transactionDate: true,
        sourceAccountId: true,
        destAccountId: true,
        isInternalTransfer: true,
        emailMessageId: true,
        externalRef: true,
      },
    });

    const existingRefs = new Set(
      existing
        .map((tx) => tx.externalRef)
        .filter((ref): ref is string => Boolean(ref)),
    );
    const dedupKeys = new Set(
      existing.map((tx) => {
        const ymd = tx.transactionDate.toISOString().slice(0, 10);
        return `${ymd}|${tx.amount}|${tx.description.trim().toLowerCase()}`;
      }),
    );

    let imported = 0;
    let skipped = 0;
    let internalTransfers = 0;
    let pairedTopups = 0;
    let crossSourceSkipped = 0;
    const usedPairedTransferIds = new Set<number>();

    const prefixTag =
      payload.sourceLabel === "gopay"
        ? "[GoPay] "
        : payload.sourceLabel === "bsi"
          ? "[BSI] "
          : payload.sourceLabel === "bank"
            ? "[Bank] "
            : "";

    const topupHintRegex =
      /\b(top\s*up|isi saldo|transfer masuk|pemindahbukuan|bca|bsi|mandiri|bri|bni|seabank|jago)\b/i;
    const bankTopupOutRegex =
      /\b(gopay|dana|ovo|shopeepay|linkaja|top\s*up|isi saldo|pemindahbukuan)\b/i;

    for (const row of payload.rows) {
      const targetAccountId = row.accountId ?? payload.accountId ?? null;
      const targetAccount = targetAccountId
        ? accountById.get(targetAccountId)
        : null;
      const parsedDate = new Date(row.date);
      const txDate = Number.isNaN(parsedDate.getTime())
        ? new Date()
        : parsedDate;
      const txTime = txDate.getTime();
      const ymd = txDate.toISOString().slice(0, 10);
      const desc = row.description.startsWith("[")
        ? row.description
        : `${prefixTag}${row.description}`;
      const key = `${ymd}|${row.amount}|${desc.trim().toLowerCase()}`;

      // 1. Strict externalRef dedup (allows 2 same-day identical purchases if ref differs)
      if (row.externalRef && existingRefs.has(row.externalRef)) {
        skipped += 1;
        continue;
      }

      // 2. Fallback exact content dedup when no unique externalRef is present
      if (!row.externalRef && dedupKeys.has(key)) {
        skipped += 1;
        continue;
      }

      // 3. Cross-source Email <-> Statement dedup (±24h, same account, same amount, same type)
      const emailDuplicate = existing.find((tx) => {
        if (!tx.emailMessageId) return false;
        const sameAccount =
          targetAccountId === null ||
          tx.sourceAccountId === targetAccountId ||
          tx.destAccountId === targetAccountId;
        const within24h =
          Math.abs(tx.transactionDate.getTime() - txTime) <=
          24 * 60 * 60 * 1000;
        return (
          sameAccount &&
          within24h &&
          tx.amount === row.amount &&
          tx.type === row.type
        );
      });
      if (emailDuplicate) {
        skipped += 1;
        crossSourceSkipped += 1;
        continue;
      }

      // 4. BSI Pivot Top-Up Pairing:
      // If importing an e-wallet income (Top Up / Isi Saldo), pair with BSI/bank expense (±24h, exact or <= Rp 2.500 admin fee)
      const isEwalletTopupIn =
        row.type === "income" &&
        targetAccount?.type === "ewallet" &&
        topupHintRegex.test(row.description);

      if (isEwalletTopupIn && targetAccountId) {
        const alreadyPairedTransfer = existing.find((tx) => {
          if (usedPairedTransferIds.has(tx.id)) return false;
          if (!tx.isInternalTransfer && tx.type !== "transfer") return false;
          if (!tx.sourceAccountId || tx.destAccountId !== targetAccountId) {
            return false;
          }
          const within24h =
            Math.abs(tx.transactionDate.getTime() - txTime) <=
            24 * 60 * 60 * 1000;
          return within24h && tx.amount === row.amount;
        });

        if (alreadyPairedTransfer) {
          usedPairedTransferIds.add(alreadyPairedTransfer.id);
          if (row.externalRef) existingRefs.add(row.externalRef);
          dedupKeys.add(key);
          skipped += 1;
          crossSourceSkipped += 1;
          continue;
        }

        const pivotMatch = existing.find((tx) => {
          if (tx.isInternalTransfer || tx.type !== "expense") return false;
          if (!tx.sourceAccountId || tx.sourceAccountId === targetAccountId) {
            return false;
          }
          const within24h =
            Math.abs(tx.transactionDate.getTime() - txTime) <=
            24 * 60 * 60 * 1000;
          const diff = tx.amount - row.amount;
          const validAmount = diff === 0 || (diff > 0 && diff <= 2500);
          return (
            within24h && validAmount && bankTopupOutRegex.test(tx.description)
          );
        });

        if (pivotMatch) {
          const adminFee = pivotMatch.amount - row.amount;
          await prisma.$transaction(async (tx) => {
            await applyBalanceImpact(tx, pivotMatch, -1);
            const updated = await tx.financeTransaction.update({
              where: { id: pivotMatch.id },
              data: {
                type: "transfer",
                pillar: "neutral",
                isInternalTransfer: true,
                amount: row.amount,
                destAccountId: targetAccountId,
              },
            });
            await applyBalanceImpact(tx, updated, 1);

            if (adminFee > 0) {
              const feeTx = await tx.financeTransaction.create({
                data: {
                  type: "expense",
                  pillar: "unexpected",
                  amount: adminFee,
                  description: `Biaya Admin Top-Up (${targetAccount.name})`,
                  transactionDate: txDate,
                  sourceAccountId: pivotMatch.sourceAccountId,
                  isInternalTransfer: false,
                  status: "confirmed",
                },
              });
              await applyBalanceImpact(tx, feeTx, 1);
            }
          });

          pivotMatch.isInternalTransfer = true;
          if (row.externalRef) existingRefs.add(row.externalRef);
          dedupKeys.add(key);
          pairedTopups += 1;
          internalTransfers += 1;
          continue;
        }
      }

      const created = await this.createTransaction({
        type: row.type,
        pillar:
          row.pillar ??
          (row.type === "income"
            ? "income"
            : row.type === "transfer"
              ? "neutral"
              : "survival"),
        amount: row.amount,
        description: desc,
        transactionDate: txDate,
        sourceAccountId: row.type === "income" ? null : targetAccountId,
        destAccountId: row.type === "income" ? targetAccountId : null,
      });

      if (row.externalRef) {
        await prisma.financeTransaction.update({
          where: { id: created.id },
          data: { externalRef: row.externalRef },
        });
        existingRefs.add(row.externalRef);
      }

      dedupKeys.add(key);
      existing.push({
        id: created.id,
        type: created.type,
        pillar: created.pillar,
        amount: created.amount,
        description: created.description,
        transactionDate: created.transactionDate,
        sourceAccountId: created.sourceAccountId,
        destAccountId: created.destAccountId,
        isInternalTransfer: created.isInternalTransfer,
        emailMessageId: null,
        externalRef: row.externalRef ?? null,
      });
      imported += 1;
      if (created.isInternalTransfer) {
        internalTransfers += 1;
      }
    }

    return {
      totalRows: payload.rows.length,
      imported,
      skipped,
      internalTransfers,
      pairedTopups,
      crossSourceSkipped,
    };
  },

  async listWishlists() {
    return prisma.financeWishlist.findMany({ orderBy: { id: "desc" } });
  },

  async createWishlist(payload: CreateWishlistBody) {
    return prisma.financeWishlist.create({ data: payload });
  },

  async updateWishlist(id: number, payload: UpdateWishlistBody) {
    const existing = await prisma.financeWishlist.findUnique({ where: { id } });
    if (!existing) throw new Error404("Wishlist item not found");
    return prisma.financeWishlist.update({
      where: { id },
      data: omitUndefined(payload),
    });
  },

  async deleteWishlist(id: number) {
    const existing = await prisma.financeWishlist.findUnique({ where: { id } });
    if (!existing) throw new Error404("Wishlist item not found");
    await prisma.financeWishlist.delete({ where: { id } });
    return { id };
  },

  async listRecurring() {
    return prisma.financeRecurring.findMany({
      orderBy: { dueDay: "asc" },
      include: {
        account: { select: { id: true, name: true, provider: true } },
      },
    });
  },

  async createRecurring(payload: CreateRecurringBody) {
    return prisma.financeRecurring.create({
      data: {
        name: payload.name,
        amount: payload.amount,
        pillar: payload.pillar,
        dueDay: payload.dueDay,
        accountId: payload.accountId ?? null,
        isActive: payload.isActive,
      },
    });
  },

  async updateRecurring(id: number, payload: UpdateRecurringBody) {
    const existing = await prisma.financeRecurring.findUnique({
      where: { id },
    });
    if (!existing) throw new Error404("Recurring bill not found");
    return prisma.financeRecurring.update({
      where: { id },
      data: omitUndefined(payload),
    });
  },

  async payRecurring(id: number) {
    const bill = await prisma.financeRecurring.findUnique({ where: { id } });
    if (!bill) throw new Error404("Recurring bill not found");

    const tx = await this.createTransaction({
      type: "expense",
      pillar: (bill.pillar as CreateTransactionBody["pillar"]) || "survival",
      amount: bill.amount,
      description: `Tagihan Rutin: ${bill.name}`,
      sourceAccountId: bill.accountId ?? null,
    });

    await prisma.financeRecurring.update({
      where: { id },
      data: { lastPaidAt: new Date() },
    });

    return tx;
  },

  async deleteRecurring(id: number) {
    const existing = await prisma.financeRecurring.findUnique({
      where: { id },
    });
    if (!existing) throw new Error404("Recurring bill not found");
    await prisma.financeRecurring.delete({ where: { id } });
    return { id };
  },
};
