import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { experiencesController } from "./experiences.controller.js";
import {
  deleteExperienceSchema,
  getExperienceDetailSchema,
  getExperiencesSchema,
  patchExperienceSchema,
  postExperienceSchema,
} from "./experiences.schema.js";

const prefix = "/experiences";

export async function experiencesRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    prefix,
    { schema: getExperiencesSchema },
    experiencesController.index,
  );

  server.get(
    `${prefix}/:id`,
    { schema: getExperienceDetailSchema },
    experiencesController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postExperienceSchema,
    },
    experiencesController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchExperienceSchema,
    },
    experiencesController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteExperienceSchema,
    },
    experiencesController.destroy,
  );
}
