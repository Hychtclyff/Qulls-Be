import { z } from "zod";

export const skillIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type SkillIdParams = z.infer<typeof skillIdParamsSchema>;

export const createSkillCategoryBodySchema = z.object({
  name: z.string().min(2),
  iconName: z.string().nullable().optional(),
});

export type CreateSkillCategoryBody = z.infer<
  typeof createSkillCategoryBodySchema
>;

export const updateSkillCategoryBodySchema =
  createSkillCategoryBodySchema.partial();

export type UpdateSkillCategoryBody = z.infer<
  typeof updateSkillCategoryBodySchema
>;

export const skillCategoryOutputSchema = z.object({
  id: z.number(),
  name: z.string(),
  iconName: z.string().nullable(),
});

export const createSkillBodySchema = z.object({
  name: z.string().min(1),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  iconName: z.string().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  proficiency: z.coerce.number().int().min(0).max(100).default(0),
});

export type CreateSkillBody = z.infer<typeof createSkillBodySchema>;

export const updateSkillBodySchema = createSkillBodySchema.partial();

export type UpdateSkillBody = z.infer<typeof updateSkillBodySchema>;

export const skillOutputSchema = z.object({
  id: z.number(),
  name: z.string(),
  categoryId: z.number().nullable(),
  category: z.string(),
  iconName: z.string().nullable(),
  imageUrl: z.string().nullable(),
  proficiency: z.number(),
});

export const getSkillsSchema = {
  tags: ["Skills"],
  summary: "List all skills",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(skillOutputSchema),
    }),
  },
};

export const getSkillDetailSchema = {
  tags: ["Skills"],
  summary: "Get skill by ID",
  params: skillIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillOutputSchema,
    }),
  },
};

export const postSkillSchema = {
  tags: ["Skills"],
  summary: "Create a skill",
  security: [{ bearerAuth: [] }],
  body: createSkillBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillOutputSchema,
    }),
  },
};

export const patchSkillSchema = {
  tags: ["Skills"],
  summary: "Update a skill",
  security: [{ bearerAuth: [] }],
  params: skillIdParamsSchema,
  body: updateSkillBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillOutputSchema,
    }),
  },
};

export const deleteSkillSchema = {
  tags: ["Skills"],
  summary: "Delete a skill",
  security: [{ bearerAuth: [] }],
  params: skillIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillOutputSchema,
    }),
  },
};

export const getSkillCategoriesSchema = {
  tags: ["Skills"],
  summary: "List all skill categories",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(skillCategoryOutputSchema),
    }),
  },
};

export const postSkillCategorySchema = {
  tags: ["Skills"],
  summary: "Create a skill category",
  security: [{ bearerAuth: [] }],
  body: createSkillCategoryBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillCategoryOutputSchema,
    }),
  },
};

export const patchSkillCategorySchema = {
  tags: ["Skills"],
  summary: "Update a skill category",
  security: [{ bearerAuth: [] }],
  params: skillIdParamsSchema,
  body: updateSkillCategoryBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillCategoryOutputSchema,
    }),
  },
};

export const deleteSkillCategorySchema = {
  tags: ["Skills"],
  summary: "Delete a skill category",
  security: [{ bearerAuth: [] }],
  params: skillIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: skillCategoryOutputSchema,
    }),
  },
};
