import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateEducationBody,
  EducationIdParams,
  UpdateEducationBody,
} from "./education.schema.js";
import { educationService } from "./education.service.js";

export const educationController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await educationService.list();
    return res200(reply, "Education entries fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: EducationIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await educationService.getById(request.params.id);
    return res200(reply, "Education entry fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateEducationBody }>,
    reply: FastifyReply,
  ) => {
    const data = await educationService.create(request.body);
    return res201(reply, "Education entry created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: EducationIdParams;
      Body: UpdateEducationBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await educationService.update(request.params.id, request.body);
    return res200(reply, "Education entry updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: EducationIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await educationService.remove(request.params.id);
    return res200(reply, "Education entry deleted successfully", data);
  },
};
