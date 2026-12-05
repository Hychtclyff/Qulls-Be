import { z } from "zod";

export const socialIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type SocialIdParams = z.infer<typeof socialIdParamsSchema>;

export const createSocialBodySchema = z.object({
  profileId: z.coerce.number().int().positive().default(1),
  name: z.string().min(2),
  handle: z.string().nullable().optional(),
  url: z.string().url(),
  iconName: z.string().min(1),
  bgColor: z
    .string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .nullable()
    .optional(),
});

export type CreateSocialBody = z.infer<typeof createSocialBodySchema>;

export const updateSocialBodySchema = createSocialBodySchema.partial();

export type UpdateSocialBody = z.infer<typeof updateSocialBodySchema>;

export const socialOutputSchema = z.object({
  id: z.number(),
  profileId: z.number(),
  name: z.string(),
  handle: z.string().nullable(),
  url: z.string(),
  iconName: z.string(),
  bgColor: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getSocialsSchema = {
  tags: ["Social"],
  summary: "List all social links",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(socialOutputSchema),
    }),
  },
};

export const getSocialDetailSchema = {
  tags: ["Social"],
  summary: "Get social link by ID",
  params: socialIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: socialOutputSchema,
    }),
  },
};

export const postSocialSchema = {
  tags: ["Social"],
  summary: "Create a social link",
  security: [{ bearerAuth: [] }],
  body: createSocialBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: socialOutputSchema,
    }),
  },
};

export const patchSocialSchema = {
  tags: ["Social"],
  summary: "Update a social link",
  security: [{ bearerAuth: [] }],
  params: socialIdParamsSchema,
  body: updateSocialBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: socialOutputSchema,
    }),
  },
};

export const deleteSocialSchema = {
  tags: ["Social"],
  summary: "Delete a social link",
  security: [{ bearerAuth: [] }],
  params: socialIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: socialOutputSchema,
    }),
  },
};
