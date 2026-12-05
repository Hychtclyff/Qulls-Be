import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateSocialBody,
  SocialIdParams,
  UpdateSocialBody,
} from "./social.schema.js";
import { socialService } from "./social.service.js";

export const socialController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await socialService.list();
    return res200(reply, "Social links fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: SocialIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await socialService.getById(request.params.id);
    return res200(reply, "Social link fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateSocialBody }>,
    reply: FastifyReply,
  ) => {
    const data = await socialService.create(request.body);
    return res201(reply, "Social link created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: SocialIdParams;
      Body: UpdateSocialBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await socialService.update(request.params.id, request.body);
    return res200(reply, "Social link updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: SocialIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await socialService.remove(request.params.id);
    return res200(reply, "Social link deleted successfully", data);
  },
};
