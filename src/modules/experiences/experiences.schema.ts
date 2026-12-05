import { z } from "zod";

export const experienceIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ExperienceIdParams = z.infer<typeof experienceIdParamsSchema>;

export const createExperienceBodySchema = z.object({
  company: z.string().min(2),
  roleId: z.string().min(2),
  roleEn: z.string().min(2),
  period: z.string().min(2),
  jobType: z.string().nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  descId: z.string().nullable().optional(),
  descEn: z.string().nullable().optional(),
});

export type CreateExperienceBody = z.infer<typeof createExperienceBodySchema>;

export const updateExperienceBodySchema = createExperienceBodySchema.partial();

export type UpdateExperienceBody = z.infer<typeof updateExperienceBodySchema>;

export const experienceOutputSchema = z.object({
  id: z.number(),
  company: z.string(),
  roleId: z.string(),
  roleEn: z.string(),
  period: z.string(),
  jobType: z.string().nullable(),
  logoUrl: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getExperiencesSchema = {
  tags: ["Experiences"],
  summary: "List all experiences",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(experienceOutputSchema),
    }),
  },
};

export const getExperienceDetailSchema = {
  tags: ["Experiences"],
  summary: "Get experience by ID",
  params: experienceIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: experienceOutputSchema,
    }),
  },
};

export const postExperienceSchema = {
  tags: ["Experiences"],
  summary: "Create an experience",
  security: [{ bearerAuth: [] }],
  body: createExperienceBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: experienceOutputSchema,
    }),
  },
};

export const patchExperienceSchema = {
  tags: ["Experiences"],
  summary: "Update an experience",
  security: [{ bearerAuth: [] }],
  params: experienceIdParamsSchema,
  body: updateExperienceBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: experienceOutputSchema,
    }),
  },
};

export const deleteExperienceSchema = {
  tags: ["Experiences"],
  summary: "Delete an experience",
  security: [{ bearerAuth: [] }],
  params: experienceIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: experienceOutputSchema,
    }),
  },
};
