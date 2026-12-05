import type { FastifyReply, FastifyRequest } from "fastify";
import { res200 } from "../../utils/response.js";
import { integrationsService } from "../integrations/integrations.service.js";
import type {
  RepositoryTargetParams,
  RepositoryTypeQuery,
} from "./repository.schema.js";
import { repositoryService } from "./repository.service.js";

export const repositoryController = {
  listByTarget: async (
    request: FastifyRequest<{
      Params: RepositoryTargetParams;
      Querystring: RepositoryTypeQuery;
    }>,
    reply: FastifyReply,
  ) => {
    const creds = await integrationsService.getGithubCredentials(
      request.server.config.GITHUB_USERNAME,
      request.server.config.GITHUB_TOKEN,
    );
    const data = await repositoryService.listByTarget(
      request.params.target,
      request.query.type,
      creds.token,
    );
    return res200(reply, "Repositories fetched", data);
  },

  listAll: async (request: FastifyRequest, reply: FastifyReply) => {
    const creds = await integrationsService.getGithubCredentials(
      request.server.config.GITHUB_USERNAME,
      request.server.config.GITHUB_TOKEN,
    );
    const data = await repositoryService.listAllAccessible(
      creds.username,
      creds.token,
    );
    return res200(reply, "All accessible repositories fetched", data);
  },

  listOrgs: async (request: FastifyRequest, reply: FastifyReply) => {
    const creds = await integrationsService.getGithubCredentials(
      request.server.config.GITHUB_USERNAME,
      request.server.config.GITHUB_TOKEN,
    );
    const data = await repositoryService.listOrgs(creds.username, creds.token);
    return res200(reply, "Organizations fetched", data);
  },

  getContributions: async (request: FastifyRequest, reply: FastifyReply) => {
    const creds = await integrationsService.getGithubCredentials(
      request.server.config.GITHUB_USERNAME,
      request.server.config.GITHUB_TOKEN,
    );
    const data = await repositoryService.getContributions(
      creds.username,
      creds.token,
    );
    return res200(reply, "GitHub contributions fetched", data);
  },

  getGitlabContributions: async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const creds = await integrationsService.getGitlabCredentials();
    const data = await repositoryService.getGitlabContributions(
      creds.baseUrl,
      creds.username,
      creds.token,
    );
    return res200(reply, "GitLab contributions fetched", data);
  },
};
