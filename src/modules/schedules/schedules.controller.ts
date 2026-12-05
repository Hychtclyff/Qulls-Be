import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateScheduleBody,
  ScheduleIdParams,
  UpdateScheduleBody,
} from "./schedules.schema.js";
import { schedulesService } from "./schedules.service.js";
import { googleCalendarSyncService } from "./googleCalendarSync.service.js";

export const schedulesController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await schedulesService.list();
    return res200(reply, "Schedules fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: ScheduleIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await schedulesService.getById(request.params.id);
    return res200(reply, "Schedule fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateScheduleBody }>,
    reply: FastifyReply,
  ) => {
    const data = await schedulesService.create(request.body);
    return res201(reply, "Schedule created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: ScheduleIdParams;
      Body: UpdateScheduleBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await schedulesService.update(request.params.id, request.body);
    return res200(reply, "Schedule updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: ScheduleIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await schedulesService.remove(request.params.id);
    return res200(reply, "Schedule deleted successfully", data);
  },

  syncGoogleCalendar: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await googleCalendarSyncService.syncFromGoogleCalendar();
    return res200(reply, "Google Calendar synced successfully", data);
  },
};
