import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateExperienceBody,
  ExperienceIdParams,
  UpdateExperienceBody,
} from "./experiences.schema.js";
import { experiencesService } from "./experiences.service.js";

export const experiencesController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await experiencesService.list();
    return res200(reply, "Experiences fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: ExperienceIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await experiencesService.getById(request.params.id);
    return res200(reply, "Experience fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateExperienceBody }>,
    reply: FastifyReply,
  ) => {
    const data = await experiencesService.create(request.body);
    return res201(reply, "Experience created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: ExperienceIdParams;
      Body: UpdateExperienceBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await experiencesService.update(
      request.params.id,
      request.body,
    );
    return res200(reply, "Experience updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: ExperienceIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await experiencesService.remove(request.params.id);
    return res200(reply, "Experience deleted successfully", data);
  },
};
