import { z } from "zod";

export const projectIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ProjectIdParams = z.infer<typeof projectIdParamsSchema>;

export const listProjectsQuerySchema = z.object({
  publicOnly: z.coerce.boolean().optional(),
  featuredOnly: z.coerce.boolean().optional(),
});

export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const projectRepositoryItemSchema = z.object({
  label: z.string().trim().min(1).max(60),
  repoUrl: z.string().url(),
  githubRepoId: z.string().nullable().optional(),
  stars: z.number().int().min(0).default(0),
  forks: z.number().int().min(0).default(0),
  language: z.string().nullable().optional(),
  topics: z.array(z.string()).default([]),
  lastPushedAt: z.string().nullable().optional(),
});

export const createProjectBodySchema = z.object({
  titleId: z.string().min(1),
  titleEn: z.string().min(1),
  descId: z.string().nullable().optional(),
  descEn: z.string().nullable().optional(),
  articleContent: z.string().nullable().optional(),
  keywords: z.array(z.string().min(1)).default([]),
  imageUrl: z.string().url().nullable().optional(),
  galleryImages: z.array(z.string().url()).max(3).default([]),
  demoUrl: z.string().url().nullable().optional(),
  demoVideoUrl: z.string().url().nullable().optional(),
  experienceId: z.number().int().positive().nullable().optional(),
  developmentMethods: z.array(z.string().min(1)).default([]),
  repoUrl: z.string().url().nullable().optional(),
  repositories: z.array(projectRepositoryItemSchema).optional(),
  githubRepoId: z.string().nullable().optional(),
  githubStars: z.number().int().min(0).default(0),
  githubForks: z.number().int().min(0).default(0),
  githubLanguage: z.string().nullable().optional(),
  githubTopics: z.array(z.string()).default([]),
  lastPushedAt: z.coerce.date().nullable().optional(),
  isOpenSource: z.boolean().default(true),
  status: z.string().default("Active"),
  progress: z.number().int().min(0).max(100).default(0),
  priority: z.string().default("Medium"),
  isFeatured: z.boolean().default(false),
  public: z.boolean().default(true),
  skillIds: z.array(z.number().int().positive()).optional(),
});

export type CreateProjectBody = z.infer<typeof createProjectBodySchema>;

export const updateProjectBodySchema = createProjectBodySchema.partial();

export type UpdateProjectBody = z.infer<typeof updateProjectBodySchema>;

export const projectTechStackItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  iconName: z.string().nullable(),
  imageUrl: z.string().nullable(),
});

export const projectOutputSchema = z.object({
  id: z.number(),
  titleId: z.string(),
  titleEn: z.string(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  articleContent: z.string().nullable(),
  keywords: z.array(z.string()),
  imageUrl: z.string().nullable(),
  galleryImages: z.array(z.string()).default([]),
  demoUrl: z.string().nullable(),
  demoVideoUrl: z.string().nullable(),
  repoUrl: z.string().nullable(),
  repositories: z.array(projectRepositoryItemSchema).default([]),
  experienceId: z.number().nullable(),
  developmentMethods: z.array(z.string()),
  githubRepoId: z.string().nullable(),
  githubStars: z.number(),
  githubForks: z.number(),
  githubLanguage: z.string().nullable(),
  githubTopics: z.array(z.string()),
  lastPushedAt: z.string().nullable(),
  isOpenSource: z.boolean(),
  status: z.string(),
  progress: z.number(),
  priority: z.string(),
  isFeatured: z.boolean(),
  public: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  techStack: z.array(projectTechStackItemSchema),
});

export const getProjectsSchema = {
  tags: ["Projects"],
  summary: "List projects",
  querystring: listProjectsQuerySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(projectOutputSchema),
    }),
  },
};

export const getProjectDetailSchema = {
  tags: ["Projects"],
  summary: "Get project by ID",
  params: projectIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: projectOutputSchema,
    }),
  },
};

export const postProjectSchema = {
  tags: ["Projects"],
  summary: "Create project",
  security: [{ bearerAuth: [] }],
  body: createProjectBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: projectOutputSchema,
    }),
  },
};

export const patchProjectSchema = {
  tags: ["Projects"],
  summary: "Update project",
  security: [{ bearerAuth: [] }],
  params: projectIdParamsSchema,
  body: updateProjectBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: projectOutputSchema,
    }),
  },
};

export const deleteProjectSchema = {
  tags: ["Projects"],
  summary: "Delete project",
  security: [{ bearerAuth: [] }],
  params: projectIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: projectOutputSchema,
    }),
  },
};
