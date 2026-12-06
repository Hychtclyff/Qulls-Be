import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { financeController } from "./finance.controller.js";
import {
  createAccountBodySchema,
  createRecurringBodySchema,
  createTransactionBodySchema,
  createWishlistBodySchema,
  financeIdParamsSchema,
  importStatementBodySchema,
  parseStatementPdfBodySchema,
  quickParseBodySchema,
  updateAccountBodySchema,
  updateRecurringBodySchema,
  updateTransactionBodySchema,
  updateWishlistBodySchema,
} from "./finance.schema.js";

const prefix = "/finance";

export async function financeRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    `${prefix}/summary`,
    { preHandler: [requireAuth] },
    financeController.getSummary,
  );

  // Accounts (Bank & E-Wallet)
  server.get(
    `${prefix}/accounts`,
    { preHandler: [requireAuth] },
    financeController.listAccounts,
  );
  server.post(
    `${prefix}/accounts`,
    { preHandler: [requireAuth], schema: { body: createAccountBodySchema } },
    financeController.createAccount,
  );
  server.patch(
    `${prefix}/accounts/:id`,
    {
      preHandler: [requireAuth],
      schema: { params: financeIdParamsSchema, body: updateAccountBodySchema },
    },
    financeController.updateAccount,
  );
  server.delete(
    `${prefix}/accounts/:id`,
    { preHandler: [requireAuth], schema: { params: financeIdParamsSchema } },
    financeController.deleteAccount,
  );

  // Transactions (with Smart Internal Transfer anti-double-counting)
  server.get(
    `${prefix}/transactions`,
    { preHandler: [requireAuth] },
    financeController.listTransactions,
  );
  server.post(
    `${prefix}/transactions`,
    {
      preHandler: [requireAuth],
      schema: { body: createTransactionBodySchema },
    },
    financeController.createTransaction,
  );
  server.post(
    `${prefix}/transactions/quick-parse`,
    { preHandler: [requireAuth], schema: { body: quickParseBodySchema } },
    financeController.quickParse,
  );
  server.post(
    `${prefix}/transactions/analyze-internal`,
    { preHandler: [requireAuth] },
    financeController.analyzeInternalTransfers,
  );
  server.post(
    `${prefix}/transactions/import-statement`,
    { preHandler: [requireAuth], schema: { body: importStatementBodySchema } },
    financeController.importStatement,
  );
  server.post(
    `${prefix}/transactions/parse-statement-pdf`,
    {
      preHandler: [requireAuth],
      schema: { body: parseStatementPdfBodySchema },
    },
    financeController.parseStatementPdf,
  );
  server.patch(
    `${prefix}/transactions/:id`,
    {
      preHandler: [requireAuth],
      schema: {
        params: financeIdParamsSchema,
        body: updateTransactionBodySchema,
      },
    },
    financeController.updateTransaction,
  );
  server.delete(
    `${prefix}/transactions`,
    { preHandler: [requireAuth] },
    financeController.resetTransactions,
  );
  server.delete(
    `${prefix}/transactions/:id`,
    { preHandler: [requireAuth], schema: { params: financeIdParamsSchema } },
    financeController.deleteTransaction,
  );

  // Wishlists
  server.get(
    `${prefix}/wishlists`,
    { preHandler: [requireAuth] },
    financeController.listWishlists,
  );
  server.post(
    `${prefix}/wishlists`,
    { preHandler: [requireAuth], schema: { body: createWishlistBodySchema } },
    financeController.createWishlist,
  );
  server.patch(
    `${prefix}/wishlists/:id`,
    {
      preHandler: [requireAuth],
      schema: { params: financeIdParamsSchema, body: updateWishlistBodySchema },
    },
    financeController.updateWishlist,
  );
  server.delete(
    `${prefix}/wishlists/:id`,
    { preHandler: [requireAuth], schema: { params: financeIdParamsSchema } },
    financeController.deleteWishlist,
  );

  // Recurring Bills
  server.get(
    `${prefix}/recurring`,
    { preHandler: [requireAuth] },
    financeController.listRecurring,
  );
  server.post(
    `${prefix}/recurring`,
    { preHandler: [requireAuth], schema: { body: createRecurringBodySchema } },
    financeController.createRecurring,
  );
  server.patch(
    `${prefix}/recurring/:id`,
    {
      preHandler: [requireAuth],
      schema: {
        params: financeIdParamsSchema,
        body: updateRecurringBodySchema,
      },
    },
    financeController.updateRecurring,
  );
  server.post(
    `${prefix}/recurring/:id/pay`,
    { preHandler: [requireAuth], schema: { params: financeIdParamsSchema } },
    financeController.payRecurring,
  );
  server.delete(
    `${prefix}/recurring/:id`,
    { preHandler: [requireAuth], schema: { params: financeIdParamsSchema } },
    financeController.deleteRecurring,
  );

  server.post(
    `${prefix}/sync-email`,
    { preHandler: [requireAuth] },
    financeController.syncEmail,
  );
}
