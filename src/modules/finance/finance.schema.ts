import { z } from "zod";

export const financeIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createAccountBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["bank", "ewallet", "cash"]).default("bank"),
  provider: z.string().trim().min(1).max(60),
  accountNumber: z.string().trim().max(60).nullable().optional(),
  aliases: z.array(z.string().trim().min(1)).default([]),
  balance: z.number().default(0),
  isDefault: z.boolean().default(false),
  includeInAnalytics: z.boolean().default(true),
});

export type CreateAccountBody = z.infer<typeof createAccountBodySchema>;
export const updateAccountBodySchema = createAccountBodySchema.partial();
export type UpdateAccountBody = z.infer<typeof updateAccountBodySchema>;

export const createTransactionBodySchema = z.object({
  type: z.enum(["income", "expense", "transfer"]).default("expense"),
  pillar: z
    .enum([
      "survival",
      "optional",
      "culture",
      "unexpected",
      "income",
      "neutral",
    ])
    .default("survival"),
  amount: z.number().positive(),
  description: z.string().trim().min(1).max(500),
  transactionDate: z.coerce.date().optional(),
  sourceAccountId: z.number().int().positive().nullable().optional(),
  destAccountId: z.number().int().positive().nullable().optional(),
});

export type CreateTransactionBody = z.infer<typeof createTransactionBodySchema>;
export const updateTransactionBodySchema =
  createTransactionBodySchema.partial();
export type UpdateTransactionBody = z.infer<typeof updateTransactionBodySchema>;

export const quickParseBodySchema = z.object({
  text: z.string().trim().min(2).max(500),
});

export type QuickParseBody = z.infer<typeof quickParseBodySchema>;

export const importStatementBodySchema = z.object({
  accountId: z.number().int().positive().nullable().optional(),
  sourceLabel: z.enum(["gopay", "bsi", "bank", "other"]).default("other"),
  rows: z
    .array(
      z.object({
        date: z.string().min(4),
        description: z.string().trim().min(1).max(500),
        amount: z.number().positive(),
        type: z.enum(["income", "expense", "transfer"]).default("expense"),
        externalRef: z.string().trim().max(160).nullable().optional(),
        accountId: z.number().int().positive().nullable().optional(),
        pillar: z
          .enum([
            "survival",
            "optional",
            "culture",
            "unexpected",
            "income",
            "neutral",
          ])
          .optional(),
      }),
    )
    .min(1)
    .max(500),
});

export type ImportStatementBody = z.infer<typeof importStatementBodySchema>;

export const parseStatementPdfBodySchema = z.object({
  fileBase64: z.string().min(10),
  sourceLabel: z.enum(["gopay", "bsi", "bank", "other"]).default("bsi"),
});

export type ParseStatementPdfBody = z.infer<typeof parseStatementPdfBodySchema>;

export const createWishlistBodySchema = z.object({
  itemName: z.string().trim().min(1).max(160),
  estimatedPrice: z.number().positive(),
  pillar: z
    .enum(["survival", "optional", "culture", "unexpected"])
    .default("optional"),
  status: z.enum(["pending", "approved", "cancelled"]).default("pending"),
});

export type CreateWishlistBody = z.infer<typeof createWishlistBodySchema>;
export const updateWishlistBodySchema = createWishlistBodySchema.partial();
export type UpdateWishlistBody = z.infer<typeof updateWishlistBodySchema>;

export const createRecurringBodySchema = z.object({
  name: z.string().trim().min(1).max(160),
  amount: z.number().positive(),
  pillar: z
    .enum(["survival", "optional", "culture", "unexpected"])
    .default("survival"),
  dueDay: z.number().int().min(1).max(31).default(1),
  accountId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export type CreateRecurringBody = z.infer<typeof createRecurringBodySchema>;
export const updateRecurringBodySchema = createRecurringBodySchema.partial();
export type UpdateRecurringBody = z.infer<typeof updateRecurringBodySchema>;
