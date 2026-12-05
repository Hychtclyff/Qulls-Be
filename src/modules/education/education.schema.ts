import { z } from "zod";

export const educationIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type EducationIdParams = z.infer<typeof educationIdParamsSchema>;

export const createEducationBodySchema = z.object({
  school: z.string().min(2),
  degreeId: z.string().min(2),
  degreeEn: z.string().min(2),
  logoUrl: z.string().url().nullable().optional(),
  period: z.string().nullable().optional(),
  descId: z.string().nullable().optional(),
  descEn: z.string().nullable().optional(),
  researchUrl: z.string().url().nullable().optional(),
});

export type CreateEducationBody = z.infer<typeof createEducationBodySchema>;

export const updateEducationBodySchema = createEducationBodySchema.partial();

export type UpdateEducationBody = z.infer<typeof updateEducationBodySchema>;

export const educationOutputSchema = z.object({
  id: z.number(),
  school: z.string(),
  degreeId: z.string(),
  degreeEn: z.string(),
  logoUrl: z.string().nullable(),
  period: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  researchUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getEducationsSchema = {
  tags: ["Education"],
  summary: "List all education entries",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(educationOutputSchema),
    }),
  },
};

export const getEducationDetailSchema = {
  tags: ["Education"],
  summary: "Get education entry by ID",
  params: educationIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: educationOutputSchema,
    }),
  },
};

export const postEducationSchema = {
  tags: ["Education"],
  summary: "Create an education entry",
  security: [{ bearerAuth: [] }],
  body: createEducationBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: educationOutputSchema,
    }),
  },
};

export const patchEducationSchema = {
  tags: ["Education"],
  summary: "Update an education entry",
  security: [{ bearerAuth: [] }],
  params: educationIdParamsSchema,
  body: updateEducationBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: educationOutputSchema,
    }),
  },
};

export const deleteEducationSchema = {
  tags: ["Education"],
  summary: "Delete an education entry",
  security: [{ bearerAuth: [] }],
  params: educationIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: educationOutputSchema,
    }),
  },
};
