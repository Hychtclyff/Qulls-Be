import { prisma } from "../../lib/db.js";
import { AppError } from "../../utils/AppError.js";
import { integrationsService } from "../integrations/integrations.service.js";

export interface ParsedPdfStatementRow {
  date: string;
  description: string;
  amount: number;
  type: "income" | "expense" | "transfer";
  externalRef?: string | null;
  accountId?: number | null;
  accountName?: string | null;
}

interface OwnedAccountLite {
  id: number;
  name: string;
  provider: string;
  accountNumber: string | null;
  aliases: string[];
}

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  mei: "05",
  may: "05",
  jun: "06",
  jul: "07",
  agu: "08",
  aug: "08",
  sep: "09",
  okt: "10",
  oct: "10",
  nov: "11",
  des: "12",
  dec: "12",
};

function normalizeDateToken(raw: string): string | null {
  const trimmed = raw.trim();
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(trimmed);
  if (ymd) {
    return `${ymd[1]}-${ymd[2]!.padStart(2, "0")}-${ymd[3]!.padStart(2, "0")}`;
  }
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(trimmed);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`;
  }
  const dMonY =
    /^(\d{1,2})\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*\s+(\d{4})/i.exec(
      trimmed,
    );
  if (dMonY) {
    const mon = MONTH_MAP[dMonY[2]!.toLowerCase()];
    if (mon) {
      return `${dMonY[3]}-${mon}-${dMonY[1]!.padStart(2, "0")}`;
    }
  }
  return null;
}

function parseMonetaryToken(token: string): number {
  const cleaned = token
    .replace(/rp|idr/gi, "")
    .replace(/\s+/g, "")
    .replace(/[.,]\d{2}$/, "")
    .replace(/[^0-9]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function matchOwnedAccountInLine(
  line: string,
  accounts: OwnedAccountLite[],
  sourceLabel?: "gopay" | "bsi" | "bank" | "other",
): OwnedAccountLite | null {
  const lower = line.toLowerCase();
  const digitsOnly = line.replace(/\D/g, "");

  const scopedAccounts =
    sourceLabel === "bsi"
      ? accounts.filter(
          (a) =>
            a.provider.toLowerCase().includes("bsi") ||
            a.name.toLowerCase().includes("bsi"),
        )
      : sourceLabel === "gopay"
        ? accounts.filter(
            (a) =>
              a.provider.toLowerCase().includes("gopay") ||
              a.name.toLowerCase().includes("gopay"),
          )
        : accounts;
  const candidates = scopedAccounts.length > 0 ? scopedAccounts : accounts;

  // Pass 1: match by account number (full or masked last-4) before name matching
  for (const acc of candidates) {
    const cleanNum = (acc.accountNumber ?? "").replace(/\D/g, "");
    if (cleanNum.length >= 4) {
      const last4 = cleanNum.slice(-4);
      if (
        (cleanNum.length >= 6 && digitsOnly.includes(cleanNum)) ||
        new RegExp(`(?:\\*{2,}|x{2,}|rek\\.?|no\\.?)\\s*${last4}\\b`, "i").test(
          lower,
        )
      ) {
        return acc;
      }
    }
  }

  // Pass 2: match by specific account name
  for (const acc of candidates) {
    const nameLower = acc.name.trim().toLowerCase();
    if (nameLower.length >= 4 && lower.includes(nameLower)) {
      return acc;
    }
  }
  return null;
}

const PAGE_NOISE_REGEX =
  /(?:--\s*\d+\s+of\s+\d+\s*--|^(?:halaman|page)\s+\d+|www\.bankbsi\.co\.id|bank syariah indonesia|otoritas jasa keuangan|peserta penjaminan|ringkasan transaksi|saldo bulan lalu|saldo awal|saldo akhir|date\s*&\s*time|detail transaksi|no\.?\s*reff|tanggal transaksi\s+id transaksi|metode pembayaran\s+jumlah)/i;

function parsePdfLinesHeuristic(
  text: string,
  ownedAccounts: OwnedAccountLite[],
  sourceLabel: "gopay" | "bsi" | "bank" | "other",
): ParsedPdfStatementRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const dateLineStart =
    /^(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+\d{4})\b(.*)$/i;

  let currentAccount: OwnedAccountLite | null = null;
  let inPageFooter = false;
  const grouped: {
    date: string;
    body: string;
    account: OwnedAccountLite | null;
  }[] = [];

  for (const line of lines) {
    const detectedAcc = matchOwnedAccountInLine(
      line,
      ownedAccounts,
      sourceLabel,
    );
    if (detectedAcc && !dateLineStart.test(line)) {
      currentAccount = detectedAcc;
    }

    if (PAGE_NOISE_REGEX.test(line)) {
      inPageFooter = true;
      continue;
    }

    const m = dateLineStart.exec(line);
    if (m) {
      inPageFooter = false;
      const normalized = normalizeDateToken(m[1]!);
      if (normalized) {
        grouped.push({
          date: normalized,
          body: (m[2] ?? "").trim(),
          account: detectedAcc ?? currentAccount,
        });
        continue;
      }
    }

    if (!inPageFooter && grouped.length > 0) {
      grouped[grouped.length - 1]!.body += ` ${line}`;
    }
  }

  const rows: ParsedPdfStatementRow[] = [];
  // Match formatted currency amounts including 0.00 / 0,00 so 3-column [Debit, Kredit, Saldo] rows are parsed positionally.
  const moneyRegex =
    /(?:(?:rp|idr)\.?\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2}))|(?<![\d.,])(\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}[.,]\d{2}|\d{1,3}(?:[.,]\d{3})+)(?![\d.,]))/gi;

  for (const entry of grouped) {
    const cleanedBody = entry.body
      .split(/--\s*\d+\s+of\s+\d+\s*--/i)[0]!
      .trim();
    if (!cleanedBody) continue;
    if (
      /^(saldo awal|saldo akhir|saldo bulan lalu|total )/i.test(cleanedBody)
    ) {
      continue;
    }

    const allAmounts = [...cleanedBody.matchAll(moneyRegex)].map((m) =>
      parseMonetaryToken(m[1] ?? m[2] ?? ""),
    );

    let amount = 0;
    let detectedType: "income" | "expense" | null = null;

    // 3-column BSI format: [Debit, Kredit, Saldo] -> ignore Saldo (last column)
    if (sourceLabel !== "gopay" && allAmounts.length >= 3) {
      const debit = allAmounts[allAmounts.length - 3]!;
      const credit = allAmounts[allAmounts.length - 2]!;
      if (debit >= 100 && credit === 0) {
        amount = debit;
        detectedType = "expense";
      } else if (credit >= 100 && debit === 0) {
        amount = credit;
        detectedType = "income";
      }
    }

    if (amount < 100) {
      const nonZero = allAmounts.filter((n) => n >= 100);
      if (nonZero.length === 0) continue;
      // GoPay reports end with [Jumlah] (no Saldo column); bank statements end with [Amount, Saldo]
      amount =
        sourceLabel === "gopay"
          ? nonZero[nonZero.length - 1]!
          : nonZero.length >= 2
            ? nonZero[nonZero.length - 2]!
            : nonZero[0]!;
    }

    const isCredit =
      detectedType !== null
        ? detectedType === "income"
        : (/\+\s*(?:rp|idr)/i.test(cleanedBody) ||
            /\b(cr|credit|kredit|masuk|setor|bunga|bagi hasil|terima|top\s*up|isi saldo|cashback|refund)\b/i.test(
              cleanedBody,
            )) &&
          !/-\s*(?:rp|idr)/i.test(cleanedBody) &&
          !/\b(db|debit|debet|keluar|tarik|pemindahbukuan)\b/i.test(
            cleanedBody,
          );

    const description = cleanedBody
      .replace(moneyRegex, "")
      .replace(/\b(DB|CR|DEBIT|KREDIT|0\.00|0,00)\b/gi, "")
      .replace(/\b\d{2}:\d{2}(?::\d{2})?\b/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 480);

    const refMatch =
      /\b(FT[A-Z0-9]{6,}|GP[-A-Z0-9]{6,}|TRX[-A-Z0-9]{6,})\b/i.exec(
        cleanedBody,
      );
    const externalRef = refMatch
      ? `${sourceLabel}:${refMatch[1]!.toUpperCase()}:${isCredit ? "in" : "out"}:${amount}`
      : null;

    if (description.length >= 2 && amount >= 100) {
      rows.push({
        date: entry.date,
        description,
        amount,
        type: isCredit ? "income" : "expense",
        externalRef,
        accountId: entry.account?.id ?? null,
        accountName: entry.account?.name ?? null,
      });
    }
  }

  return rows;
}

async function parseWithGeminiFallback(
  text: string,
  sourceLabel: string,
  ownedAccounts: OwnedAccountLite[],
): Promise<ParsedPdfStatementRow[]> {
  const geminiCfg = await integrationsService.getGeminiConfig();
  if (!geminiCfg.isEnabled || !geminiCfg.apiKey) return [];

  const accountsCompact = ownedAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    provider: a.provider,
    accountNumber: a.accountNumber,
  }));

  const prompt = `Extract bank/e-wallet transactions from this Indonesian ${sourceLabel.toUpperCase()} e-statement text into JSON array.
Owned accounts: ${JSON.stringify(accountsCompact)}
Rules:
- Ignore headers, opening/closing balance lines, and running balances.
- If the statement has multiple accounts/sections, match each transaction to the corresponding owned account's "accountId" (or null if unknown).
- For each transaction return {"date":"YYYY-MM-DD","description":string,"amount":number,"type":"income"|"expense","accountId":number|null}.
Text:
${text.slice(0, 12000)}`;

  try {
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
    if (!res.ok) return [];
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ParsedPdfStatementRow[];
    if (!Array.isArray(parsed)) return [];
    const accountMap = new Map(ownedAccounts.map((a) => [a.id, a.name]));
    return parsed
      .filter(
        (r) =>
          r && typeof r.amount === "number" && r.amount >= 100 && r.description,
      )
      .map((r) => {
        const matchedAccId =
          typeof r.accountId === "number" && accountMap.has(r.accountId)
            ? r.accountId
            : null;
        return {
          date:
            normalizeDateToken(String(r.date)) ??
            new Date().toISOString().slice(0, 10),
          description: String(r.description).trim().slice(0, 480),
          amount: Math.round(r.amount),
          type: r.type === "income" ? "income" : "expense",
          accountId: matchedAccId,
          accountName: matchedAccId
            ? (accountMap.get(matchedAccId) ?? null)
            : null,
        };
      });
  } catch {
    return [];
  }
}

export const statementPdfService = {
  async parseBase64Pdf(
    fileBase64: string,
    sourceLabel: "gopay" | "bsi" | "bank" | "other",
  ): Promise<{
    rows: ParsedPdfStatementRow[];
    extractedChars: number;
    parserMode: "heuristic" | "gemini";
  }> {
    const cleanB64 = fileBase64.replace(/^data:application\/pdf;base64,/i, "");
    const buffer = Buffer.from(cleanB64, "base64");
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      throw new AppError("Ukuran file PDF tidak valid (maks 10 MB)", 400);
    }

    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    let text = "";
    try {
      const result = await parser.getText();
      text = result.text ?? "";
    } finally {
      await parser.destroy().catch(() => undefined);
    }

    if (!text.trim()) {
      throw new AppError(
        "Teks tidak terbaca dari PDF (pastikan PDF bukan hasil scan gambar)",
        400,
      );
    }

    const ownedAccounts = await prisma.financeAccount.findMany({
      select: {
        id: true,
        name: true,
        provider: true,
        accountNumber: true,
        aliases: true,
      },
    });

    let parserMode: "heuristic" | "gemini" = "heuristic";
    let rows = parsePdfLinesHeuristic(text, ownedAccounts, sourceLabel);
    if (rows.length === 0) {
      rows = await parseWithGeminiFallback(text, sourceLabel, ownedAccounts);
      if (rows.length > 0) {
        parserMode = "gemini";
      }
    }

    return {
      rows,
      extractedChars: text.length,
      parserMode,
    };
  },
};
