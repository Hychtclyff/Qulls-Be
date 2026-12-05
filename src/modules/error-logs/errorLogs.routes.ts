import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { errorLogsController } from "./errorLogs.controller.js";
import {
  clearErrorLogsSchema,
  createClientErrorLogSchema,
  deleteErrorLogSchema,
  listErrorLogsSchema,
  resolveErrorLogSchema,
} from "./errorLogs.schema.js";

export const errorLogsRoutes = async (app: FastifyInstance) => {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get("/error-logs", {
    preHandler: [requireAuth],
    schema: listErrorLogsSchema,
    handler: errorLogsController.list,
  });

  server.post("/error-logs/client", {
    schema: createClientErrorLogSchema,
    handler: errorLogsController.createClientLog,
  });

  server.patch("/error-logs/:id/resolve", {
    preHandler: [requireAuth],
    schema: resolveErrorLogSchema,
    handler: errorLogsController.resolve,
  });

  server.delete("/error-logs/:id", {
    preHandler: [requireAuth],
    schema: deleteErrorLogSchema,
    handler: errorLogsController.delete,
  });

  server.delete("/error-logs", {
    preHandler: [requireAuth],
    schema: clearErrorLogsSchema,
    handler: errorLogsController.clear,
  });
};
