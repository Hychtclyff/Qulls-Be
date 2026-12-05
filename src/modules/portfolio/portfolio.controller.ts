import type { FastifyReply, FastifyRequest } from "fastify";
import { res200 } from "../../utils/response.js";
import { portfolioService } from "./portfolio.service.js";

export const portfolioController = {
  summary: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await portfolioService.getSummary();
    return res200(reply, "Summary fetched successfully", data);
  },
};
