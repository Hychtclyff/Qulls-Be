import { z } from "zod";

export const repositoryTargetParamsSchema = z.object({
  target: z.string().min(1),
});

export type RepositoryTargetParams = z.infer<
  typeof repositoryTargetParamsSchema
>;

export const repositoryTypeQuerySchema = z.object({
  type: z.enum(["user", "org"]).default("user"),
});

export type RepositoryTypeQuery = z.infer<typeof repositoryTypeQuerySchema>;

export const repoDataOutputSchema = z.object({
  githubRepoId: z.string(),
  name: z.string(),
  owner: z.string(),
  description: z.string(),
  url: z.string(),
  homepage: z.string(),
  stars: z.number(),
  primaryLanguage: z.string(),
  allLanguages: z.array(z.string()),
  topics: z.array(z.string()),
  lastPushed: z.string().nullable(),
  forks: z.number(),
});

export const repositoryListOutputSchema = z.object({
  target: z.string(),
  type: z.enum(["user", "org"]),
  count: z.number(),
  repositories: z.array(repoDataOutputSchema),
});

export const githubOrgOutputSchema = z.object({
  id: z.string(),
  login: z.string(),
  description: z.string(),
  avatarUrl: z.string(),
  url: z.string(),
});

export const getRepositoriesSchema = {
  tags: ["Repository"],
  summary: "List GitHub repositories for a user or organization",
  security: [{ bearerAuth: [] }],
  params: repositoryTargetParamsSchema,
  querystring: repositoryTypeQuerySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: repositoryListOutputSchema,
    }),
  },
};

export const getGithubOrgsSchema = {
  tags: ["Repository"],
  summary: "List GitHub organizations for configured user",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(githubOrgOutputSchema),
    }),
  },
};

export const getAllRepositoriesSchema = {
  tags: ["Repository"],
  summary: "List all accessible GitHub repositories (personal + organizations)",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: repositoryListOutputSchema,
    }),
  },
};

export const getGithubContributionsSchema = {
  tags: ["Repository"],
  summary: "Get GitHub or GitLab contribution calendar for configured user",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        source: z.enum(["github", "gitlab", "fallback"]),
        username: z.string(),
        totalContributions: z.number(),
        days: z.array(
          z.object({
            date: z.string(),
            count: z.number(),
            level: z.union([
              z.literal(0),
              z.literal(1),
              z.literal(2),
              z.literal(3),
              z.literal(4),
            ]),
          }),
        ),
      }),
    }),
  },
};
