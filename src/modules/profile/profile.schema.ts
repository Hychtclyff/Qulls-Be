import { z } from "zod";

export const profileIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ProfileIdParams = z.infer<typeof profileIdParamsSchema>;

export const createProfileBodySchema = z.object({
  id: z.number().int().positive().optional(),
  fullName: z.string().min(1),
  roleId: z.string().min(1),
  roleEn: z.string().min(1),
  email: z.string().email(),
  level: z.string().nullable().optional(),
  aboutId: z.string().nullable().optional(),
  aboutEn: z.string().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  location: z.string().nullable().optional(),
  cvUrl: z.string().url().nullable().optional(),
});

export type CreateProfileBody = z.infer<typeof createProfileBodySchema>;

export const updateProfileBodySchema = createProfileBodySchema
  .omit({ id: true })
  .partial();

export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;

const socialLinkOutputSchema = z.object({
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

export const profileOutputSchema = z.object({
  id: z.number(),
  fullName: z.string(),
  roleId: z.string(),
  roleEn: z.string(),
  level: z.string().nullable(),
  aboutId: z.string().nullable(),
  aboutEn: z.string().nullable(),
  imageUrl: z.string().nullable(),
  email: z.string(),
  location: z.string().nullable(),
  cvUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  socialLinks: z.array(socialLinkOutputSchema).optional(),
});

export const getProfileSchema = {
  tags: ["Profile"],
  summary: "Get singleton profile",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: profileOutputSchema.nullable(),
    }),
  },
};

export const getProfileDetailSchema = {
  tags: ["Profile"],
  summary: "Get profile by ID",
  params: profileIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: profileOutputSchema,
    }),
  },
};

export const postProfileSchema = {
  tags: ["Profile"],
  summary: "Create singleton profile (id = 1)",
  security: [{ bearerAuth: [] }],
  body: createProfileBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: profileOutputSchema,
    }),
  },
};

export const patchProfileSchema = {
  tags: ["Profile"],
  summary: "Update profile by ID",
  security: [{ bearerAuth: [] }],
  params: profileIdParamsSchema,
  body: updateProfileBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: profileOutputSchema,
    }),
  },
};

export const deleteProfileSchema = {
  tags: ["Profile"],
  summary: "Delete profile by ID",
  security: [{ bearerAuth: [] }],
  params: profileIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: profileOutputSchema,
    }),
  },
};
