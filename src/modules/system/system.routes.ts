import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { requireAuth } from "../../plugins/auth.js";
import { systemController } from "./system.controller.js";
import {
  exportConfigResponseSchema,
  importConfigSchema,
  systemConfigResponseSchema,
  systemHealthResponseSchema,
  triggerMigrationResponseSchema,
} from "./system.service.js";

export const systemRoutes = async (app: FastifyInstance) => {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get("/system/health", {
    preHandler: [requireAuth],
    schema: systemHealthResponseSchema,
    handler: systemController.health,
  });

  server.get("/system/config", {
    preHandler: [requireAuth],
    schema: systemConfigResponseSchema,
    handler: systemController.config,
  });

  server.get("/system/config/export", {
    preHandler: [requireAuth],
    schema: exportConfigResponseSchema,
    handler: systemController.exportConfig,
  });

  server.post("/system/config/import", {
    preHandler: [requireAuth],
    schema: importConfigSchema,
    handler: systemController.importConfig,
  });

  server.post("/system/migrate", {
    preHandler: [requireAuth],
    schema: triggerMigrationResponseSchema,
    handler: systemController.migrate,
  });

  server.post("/system/cache/clear", {
    preHandler: [requireAuth],
    handler: systemController.clearCache,
  });

  server.post("/system/cron/:id/run", {
    preHandler: [requireAuth],
    schema: {
      params: z.object({ id: z.string().min(1) }),
    },
    handler: systemController.runCron,
  });
};
