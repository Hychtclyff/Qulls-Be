import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { profileController } from "./profile.controller.js";
import {
  deleteProfileSchema,
  getProfileDetailSchema,
  getProfileSchema,
  patchProfileSchema,
  postProfileSchema,
} from "./profile.schema.js";

export async function profileRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get("/profile", { schema: getProfileSchema }, profileController.index);

  server.get(
    "/profile/:id",
    { schema: getProfileDetailSchema },
    profileController.show,
  );

  server.post(
    "/profile",
    {
      preHandler: [requireAuth],
      schema: postProfileSchema,
    },
    profileController.add,
  );

  server.patch(
    "/profile/:id",
    {
      preHandler: [requireAuth],
      schema: patchProfileSchema,
    },
    profileController.update,
  );

  server.delete(
    "/profile/:id",
    {
      preHandler: [requireAuth],
      schema: deleteProfileSchema,
    },
    profileController.destroy,
  );
}
