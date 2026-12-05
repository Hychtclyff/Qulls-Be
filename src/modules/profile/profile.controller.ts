import type { FastifyReply, FastifyRequest } from "fastify";
import { Error404 } from "../../utils/http-error.js";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateProfileBody,
  ProfileIdParams,
  UpdateProfileBody,
} from "./profile.schema.js";
import { profileService } from "./profile.service.js";

export const profileController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await profileService.read();
    if (!data) {
      return res200(reply, "No profile data yet", null);
    }
    return res200(reply, "Main profile fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: ProfileIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await profileService.read(request.params.id);
    if (!data) {
      throw new Error404("Profile not found");
    }
    return res200(reply, "Profile fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateProfileBody }>,
    reply: FastifyReply,
  ) => {
    const data = await profileService.add(request.body);
    return res201(reply, "Profile created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: ProfileIdParams;
      Body: UpdateProfileBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await profileService.update(request.params.id, request.body);
    return res200(reply, "Profile updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: ProfileIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await profileService.remove(request.params.id);
    return res200(reply, "Profile deleted successfully", data);
  },
};
