import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";

const rootResponseSchema = z.object({
  status: z.string(),
  message: z.string(),
  version: z.string(),
  timestamp: z.string(),
});

export const rootRoute = async (app: FastifyInstance) => {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/",
    {
      schema: {
        tags: ["Root"],
        summary: "Health check endpoint",
        response: {
          200: rootResponseSchema,
        },
      },
    },
    async () => {
      return {
        status: "ok",
        message: "Qulls Porto Server is running!",
        version: "1.0.0",
        timestamp: new Date().toISOString(),
      };
    },
  );
};
