import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { tasksController } from "./tasks.controller.js";
import {
  deleteTaskSchema,
  getTaskDetailSchema,
  getTasksSchema,
  patchTaskSchema,
  postTaskSchema,
} from "./tasks.schema.js";

const prefix = "/tasks";

export async function tasksRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    prefix,
    {
      preHandler: [requireAuth],
      schema: getTasksSchema,
    },
    tasksController.index,
  );

  server.get(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: getTaskDetailSchema,
    },
    tasksController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postTaskSchema,
    },
    tasksController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchTaskSchema,
    },
    tasksController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteTaskSchema,
    },
    tasksController.destroy,
  );

  server.post(
    `${prefix}/sync-odoo`,
    {
      preHandler: [requireAuth],
    },
    tasksController.syncOdoo,
  );
}
