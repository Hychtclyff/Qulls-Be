import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { authController } from "./auth.controller.js";
import { getMeSchema, postLoginSchema } from "./auth.schema.js";

export async function authRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.post(
    "/auth/login",
    {
      schema: postLoginSchema,
    },
    authController.login,
  );

  server.get(
    "/auth/me",
    {
      preHandler: [requireAuth],
      schema: getMeSchema,
    },
    authController.me,
  );
}
