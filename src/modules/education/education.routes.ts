import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { educationController } from "./education.controller.js";
import {
  deleteEducationSchema,
  getEducationDetailSchema,
  getEducationsSchema,
  patchEducationSchema,
  postEducationSchema,
} from "./education.schema.js";

const prefix = "/education";

export async function educationRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    prefix,
    { schema: getEducationsSchema },
    educationController.index,
  );

  server.get(
    `${prefix}/:id`,
    { schema: getEducationDetailSchema },
    educationController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postEducationSchema,
    },
    educationController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchEducationSchema,
    },
    educationController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteEducationSchema,
    },
    educationController.destroy,
  );
}
