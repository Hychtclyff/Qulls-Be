import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { repositoryController } from "./repository.controller.js";
import {
  getAllRepositoriesSchema,
  getGithubContributionsSchema,
  getGithubOrgsSchema,
  getRepositoriesSchema,
} from "./repository.schema.js";

const prefix = "/repository";

export async function repositoryRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    `${prefix}/contributions`,
    {
      schema: getGithubContributionsSchema,
    },
    repositoryController.getContributions,
  );

  server.get(
    `${prefix}/gitlab/contributions`,
    {
      schema: getGithubContributionsSchema,
    },
    repositoryController.getGitlabContributions,
  );

  server.get(
    `${prefix}/all`,
    {
      preHandler: [requireAuth],
      schema: getAllRepositoriesSchema,
    },
    repositoryController.listAll,
  );

  server.get(
    `${prefix}/orgs`,
    {
      preHandler: [requireAuth],
      schema: getGithubOrgsSchema,
    },
    repositoryController.listOrgs,
  );

  server.get(
    `${prefix}/:target`,
    {
      preHandler: [requireAuth],
      schema: getRepositoriesSchema,
    },
    repositoryController.listByTarget,
  );
}
