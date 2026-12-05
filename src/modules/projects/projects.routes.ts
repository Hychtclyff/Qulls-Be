import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { projectsController } from "./projects.controller.js";
import {
  deleteProjectSchema,
  getProjectDetailSchema,
  getProjectsSchema,
  patchProjectSchema,
  postProjectSchema,
} from "./projects.schema.js";

const prefix = "/projects";

export async function projectsRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(prefix, { schema: getProjectsSchema }, projectsController.index);

  server.get(
    `${prefix}/:id`,
    { schema: getProjectDetailSchema },
    projectsController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postProjectSchema,
    },
    projectsController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchProjectSchema,
    },
    projectsController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteProjectSchema,
    },
    projectsController.destroy,
  );
}
