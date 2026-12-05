import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateSkillBody,
  CreateSkillCategoryBody,
  SkillIdParams,
  UpdateSkillBody,
  UpdateSkillCategoryBody,
} from "./skills.schema.js";
import { skillsService } from "./skills.service.js";

export const skillsController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await skillsService.list();
    return res200(reply, "Skills fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: SkillIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.getById(request.params.id);
    return res200(reply, "Skill fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateSkillBody }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.create(request.body);
    return res201(reply, "Skill created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: SkillIdParams;
      Body: UpdateSkillBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.update(request.params.id, request.body);
    return res200(reply, "Skill updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: SkillIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.remove(request.params.id);
    return res200(reply, "Skill deleted successfully", data);
  },

  listCategories: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await skillsService.listCategories();
    return res200(reply, "Skill categories fetched", data);
  },

  addCategory: async (
    request: FastifyRequest<{ Body: CreateSkillCategoryBody }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.createCategory(request.body);
    return res201(reply, "Skill category created", data);
  },

  updateCategory: async (
    request: FastifyRequest<{
      Params: SkillIdParams;
      Body: UpdateSkillCategoryBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.updateCategory(
      request.params.id,
      request.body,
    );
    return res200(reply, "Skill category updated successfully", data);
  },

  destroyCategory: async (
    request: FastifyRequest<{ Params: SkillIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await skillsService.removeCategory(request.params.id);
    return res200(reply, "Skill category deleted successfully", data);
  },
};
