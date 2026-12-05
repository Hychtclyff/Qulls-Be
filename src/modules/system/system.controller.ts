import type { FastifyReply, FastifyRequest } from "fastify";
import { Error404 } from "../../utils/http-error.js";
import { cacheService } from "../../utils/cache.js";
import { cronScheduler } from "../../utils/cron.js";
import { res200 } from "../../utils/response.js";
import { systemService, type ImportConfigBody } from "./system.service.js";

export const systemController = {
  health: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await systemService.getHealth();
    return res200(reply, "System health checked", data);
  },

  config: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await systemService.getSafeConfig();
    return res200(reply, "Admin config fetched", data);
  },

  exportConfig: async (
    request: FastifyRequest<{ Querystring: { includeSecrets: boolean } }>,
    reply: FastifyReply,
  ) => {
    const data = await systemService.exportConfig(
      Boolean(request.query.includeSecrets),
    );
    return res200(reply, "Admin config exported", data);
  },

  importConfig: async (
    request: FastifyRequest<{ Body: ImportConfigBody }>,
    reply: FastifyReply,
  ) => {
    const data = await systemService.importConfig(request.body);
    return res200(
      reply,
      `${data.importedCount} integration config(s) imported`,
      data,
    );
  },

  migrate: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await systemService.runManualMigration();
    return res200(
      reply,
      data.ok ? "Migration completed" : "Migration finished with errors",
      data,
    );
  },

  clearCache: async (_request: FastifyRequest, reply: FastifyReply) => {
    await cacheService.delByPrefix("");
    return res200(reply, "Cache cleared", cacheService.getStats());
  },

  runCron: async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ) => {
    const result = await cronScheduler.runJobNow(request.params.id);
    if (!result) {
      throw new Error404("Cron job not found");
    }
    return res200(reply, "Cron job executed", result);
  },
};
