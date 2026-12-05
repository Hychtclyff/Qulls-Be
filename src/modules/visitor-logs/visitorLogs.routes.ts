import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { visitorLogsController } from "./visitorLogs.controller.js";
import {
  clearVisitorLogsSchema,
  listVisitorLogsSchema,
  trackVisitorSchema,
} from "./visitorLogs.schema.js";

export const visitorLogsRoutes = async (app: FastifyInstance) => {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.post("/visitor-logs/track", {
    schema: trackVisitorSchema,
    handler: visitorLogsController.track,
  });

  server.get("/visitor-logs", {
    preHandler: [requireAuth],
    schema: listVisitorLogsSchema,
    handler: visitorLogsController.list,
  });

  server.delete("/visitor-logs", {
    preHandler: [requireAuth],
    schema: clearVisitorLogsSchema,
    handler: visitorLogsController.clear,
  });
};
