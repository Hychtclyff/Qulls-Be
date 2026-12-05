import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { portfolioController } from "./portfolio.controller.js";
import { getSummarySchema } from "./portfolio.schema.js";

export async function portfolioRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/portofolio/summary",
    {
      schema: getSummarySchema,
    },
    portfolioController.summary,
  );
}
