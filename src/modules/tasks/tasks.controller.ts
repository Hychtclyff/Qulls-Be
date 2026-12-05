import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateTaskBody,
  TaskIdParams,
  UpdateTaskBody,
} from "./tasks.schema.js";
import { tasksService } from "./tasks.service.js";
import { odooSyncService } from "./odooSync.service.js";

export const tasksController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await tasksService.list();
    return res200(reply, "Tasks fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: TaskIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await tasksService.getById(request.params.id);
    return res200(reply, "Task fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateTaskBody }>,
    reply: FastifyReply,
  ) => {
    const data = await tasksService.create(request.body);
    return res201(reply, "Task created", data);
  },

  update: async (
    request: FastifyRequest<{ Params: TaskIdParams; Body: UpdateTaskBody }>,
    reply: FastifyReply,
  ) => {
    const data = await tasksService.update(request.params.id, request.body);
    return res200(reply, "Task updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: TaskIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await tasksService.remove(request.params.id);
    return res200(reply, "Task deleted successfully", data);
  },

  syncOdoo: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await odooSyncService.syncTasksFromOdoo();
    return res200(reply, "Odoo tasks synced successfully", data);
  },
};
