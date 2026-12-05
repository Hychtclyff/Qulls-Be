import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  ClientErrorLogBody,
  ErrorLogParams,
  ErrorLogQuery,
  ResolveErrorLogBody,
} from "./errorLogs.schema.js";
import { errorLogsService } from "./errorLogs.service.js";

export const errorLogsController = {
  list: async (
    request: FastifyRequest<{ Querystring: ErrorLogQuery }>,
    reply: FastifyReply,
  ) => {
    const data = await errorLogsService.list(request.query);
    return res200(reply, "Error logs fetched", data);
  },

  createClientLog: async (
    request: FastifyRequest<{ Body: ClientErrorLogBody }>,
    reply: FastifyReply,
  ) => {
    const data = await errorLogsService.record({
      source: request.body.source ?? "frontend",
      level: request.body.level ?? "error",
      statusCode: request.body.statusCode ?? null,
      method: request.body.method ?? null,
      path: request.body.path ?? null,
      message: request.body.message,
      stack: request.body.stack ?? null,
      context: request.body.context ?? null,
    });
    return res201(reply, "Error log recorded", data);
  },

  resolve: async (
    request: FastifyRequest<{
      Params: ErrorLogParams;
      Body: ResolveErrorLogBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await errorLogsService.setResolved(
      request.params.id,
      request.body.resolved,
    );
    return res200(reply, "Error log updated", data);
  },

  delete: async (
    request: FastifyRequest<{ Params: ErrorLogParams }>,
    reply: FastifyReply,
  ) => {
    await errorLogsService.delete(request.params.id);
    return res200(reply, "Error log deleted");
  },

  clear: async (
    request: FastifyRequest<{
      Querystring: { onlyResolved?: "true" | "false" };
    }>,
    reply: FastifyReply,
  ) => {
    const data = await errorLogsService.clear(
      request.query.onlyResolved === "true",
    );
    return res200(reply, "Error logs cleared", data);
  },
};
