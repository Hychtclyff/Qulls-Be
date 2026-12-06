import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateAccountBody,
  CreateRecurringBody,
  CreateTransactionBody,
  CreateWishlistBody,
  ImportStatementBody,
  ParseStatementPdfBody,
  QuickParseBody,
  UpdateAccountBody,
  UpdateRecurringBody,
  UpdateTransactionBody,
  UpdateWishlistBody,
} from "./finance.schema.js";
import { financeService } from "./finance.service.js";
import { statementPdfService } from "./statementPdf.service.js";
import { emailSyncService } from "./emailSync.service.js";

export const financeController = {
  getSummary: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.getSummary();
    return res200(reply, "Finance summary fetched", data);
  },

  listAccounts: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.listAccounts();
    return res200(reply, "Finance accounts fetched", data);
  },

  createAccount: async (
    request: FastifyRequest<{ Body: CreateAccountBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.createAccount(request.body);
    return res201(reply, "Finance account created", data);
  },

  updateAccount: async (
    request: FastifyRequest<{
      Params: { id: number };
      Body: UpdateAccountBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.updateAccount(
      request.params.id,
      request.body,
    );
    return res200(reply, "Finance account updated", data);
  },

  deleteAccount: async (
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.deleteAccount(request.params.id);
    return res200(reply, "Finance account deleted", data);
  },

  listTransactions: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.listTransactions();
    return res200(reply, "Finance transactions fetched", data);
  },

  createTransaction: async (
    request: FastifyRequest<{ Body: CreateTransactionBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.createTransaction(request.body);
    return res201(reply, "Transaction recorded", data);
  },

  quickParse: async (
    request: FastifyRequest<{ Body: QuickParseBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.quickParseAndCreate(request.body.text);
    return res201(reply, "Transaction parsed and recorded", data);
  },

  analyzeInternalTransfers: async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const data = await financeService.analyzeInternalTransfers();
    return res200(reply, "Existing transactions analyzed", data);
  },

  importStatement: async (
    request: FastifyRequest<{ Body: ImportStatementBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.importStatement(request.body);
    return res201(reply, "Statement imported", data);
  },

  parseStatementPdf: async (
    request: FastifyRequest<{ Body: ParseStatementPdfBody }>,
    reply: FastifyReply,
  ) => {
    const data = await statementPdfService.parseBase64Pdf(
      request.body.fileBase64,
      request.body.sourceLabel,
    );
    return res200(reply, "PDF statement parsed", data);
  },

  updateTransaction: async (
    request: FastifyRequest<{
      Params: { id: number };
      Body: UpdateTransactionBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.updateTransaction(
      request.params.id,
      request.body,
    );
    return res200(reply, "Transaction updated", data);
  },

  deleteTransaction: async (
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.deleteTransaction(request.params.id);
    return res200(reply, "Transaction deleted", data);
  },

  resetTransactions: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.resetTransactions();
    return res200(reply, "All transactions reset", data);
  },

  listWishlists: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.listWishlists();
    return res200(reply, "Wishlists fetched", data);
  },

  createWishlist: async (
    request: FastifyRequest<{ Body: CreateWishlistBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.createWishlist(request.body);
    return res201(reply, "Wishlist created", data);
  },

  updateWishlist: async (
    request: FastifyRequest<{
      Params: { id: number };
      Body: UpdateWishlistBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.updateWishlist(
      request.params.id,
      request.body,
    );
    return res200(reply, "Wishlist updated", data);
  },

  deleteWishlist: async (
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.deleteWishlist(request.params.id);
    return res200(reply, "Wishlist deleted", data);
  },

  listRecurring: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await financeService.listRecurring();
    return res200(reply, "Recurring bills fetched", data);
  },

  createRecurring: async (
    request: FastifyRequest<{ Body: CreateRecurringBody }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.createRecurring(request.body);
    return res201(reply, "Recurring bill created", data);
  },

  updateRecurring: async (
    request: FastifyRequest<{
      Params: { id: number };
      Body: UpdateRecurringBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.updateRecurring(
      request.params.id,
      request.body,
    );
    return res200(reply, "Recurring bill updated", data);
  },

  payRecurring: async (
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.payRecurring(request.params.id);
    return res201(reply, "Recurring bill paid", data);
  },

  deleteRecurring: async (
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply,
  ) => {
    const data = await financeService.deleteRecurring(request.params.id);
    return res200(reply, "Recurring bill deleted", data);
  },

  syncEmail: async (
    request: FastifyRequest<{
      Body?: { sinceDate?: string; untilDate?: string };
    }>,
    reply: FastifyReply,
  ) => {
    const data = await emailSyncService.syncFromEmail(request.body);
    return res200(reply, "Email transactions synced", data);
  },
};
