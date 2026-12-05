import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  ListVisitorLogsQuery,
  TrackVisitorBody,
} from "./visitorLogs.schema.js";
import { visitorLogsService } from "./visitorLogs.service.js";

export const visitorLogsController = {
  track: async (
    request: FastifyRequest<{ Body: TrackVisitorBody }>,
    reply: FastifyReply,
  ) => {
    const forwarded = request.headers["x-forwarded-for"];
    const ip =
      (Array.isArray(forwarded)
        ? forwarded[0]
        : typeof forwarded === "string"
          ? forwarded.split(",")[0]?.trim()
          : undefined) || request.ip;
    const ua = request.headers["user-agent"] ?? null;
    const data = await visitorLogsService.track(request.body, ip ?? null, ua);
    return res201(reply, "Visitor tracked", data);
  },

  list: async (
    request: FastifyRequest<{ Querystring: ListVisitorLogsQuery }>,
    reply: FastifyReply,
  ) => {
    const data = await visitorLogsService.list(request.query);
    return res200(reply, "Visitor logs fetched", data);
  },

  clear: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await visitorLogsService.clear();
    return res200(reply, "Visitor logs cleared", data);
  },
};
