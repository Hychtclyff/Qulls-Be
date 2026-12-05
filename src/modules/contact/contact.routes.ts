import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { contactController } from "./contact.controller.js";
import {
  createContactSchema,
  deleteContactSchema,
  listContactsSchema,
  updateContactSchema,
} from "./contact.schema.js";

const prefix = "/contact";

export async function contactRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.post(
    prefix,
    { schema: createContactSchema },
    contactController.create,
  );

  server.get(
    prefix,
    {
      preHandler: [requireAuth],
      schema: listContactsSchema,
    },
    contactController.list,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: updateContactSchema,
    },
    contactController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteContactSchema,
    },
    contactController.remove,
  );
}
