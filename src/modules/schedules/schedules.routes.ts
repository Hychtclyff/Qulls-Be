import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { schedulesController } from "./schedules.controller.js";
import {
  deleteScheduleSchema,
  getScheduleDetailSchema,
  getSchedulesSchema,
  patchScheduleSchema,
  postScheduleSchema,
} from "./schedules.schema.js";

const prefix = "/schedules";

export async function schedulesRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    prefix,
    {
      preHandler: [requireAuth],
      schema: getSchedulesSchema,
    },
    schedulesController.index,
  );

  server.get(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: getScheduleDetailSchema,
    },
    schedulesController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postScheduleSchema,
    },
    schedulesController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchScheduleSchema,
    },
    schedulesController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteScheduleSchema,
    },
    schedulesController.destroy,
  );

  server.post(
    `${prefix}/sync-google`,
    {
      preHandler: [requireAuth],
    },
    schedulesController.syncGoogleCalendar,
  );
}
