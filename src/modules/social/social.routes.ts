import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { socialController } from "./social.controller.js";
import {
  deleteSocialSchema,
  getSocialDetailSchema,
  getSocialsSchema,
  patchSocialSchema,
  postSocialSchema,
} from "./social.schema.js";

const prefix = "/social";

export async function socialRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(prefix, { schema: getSocialsSchema }, socialController.index);

  server.get(
    `${prefix}/:id`,
    { schema: getSocialDetailSchema },
    socialController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postSocialSchema,
    },
    socialController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchSocialSchema,
    },
    socialController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteSocialSchema,
    },
    socialController.destroy,
  );
}
