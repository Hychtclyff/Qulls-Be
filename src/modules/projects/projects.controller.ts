import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CreateProjectBody,
  ListProjectsQuery,
  ProjectIdParams,
  UpdateProjectBody,
} from "./projects.schema.js";
import { projectsService } from "./projects.service.js";

export const projectsController = {
  index: async (
    request: FastifyRequest<{ Querystring: ListProjectsQuery }>,
    reply: FastifyReply,
  ) => {
    const data = await projectsService.list(request.query);
    return res200(reply, "Projects fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: ProjectIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await projectsService.getById(request.params.id);
    return res200(reply, "Project fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateProjectBody }>,
    reply: FastifyReply,
  ) => {
    const data = await projectsService.create(request.body);
    return res201(reply, "Project created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: ProjectIdParams;
      Body: UpdateProjectBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await projectsService.update(request.params.id, request.body);
    return res200(reply, "Project updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: ProjectIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await projectsService.remove(request.params.id);
    return res200(reply, "Project deleted successfully", data);
  },
};
