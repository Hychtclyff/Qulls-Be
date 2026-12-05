import { z } from "zod";

export const certificationIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type CertificationIdParams = z.infer<typeof certificationIdParamsSchema>;

export const createIssuerBodySchema = z.object({
  name: z.string().min(2),
  logoUrl: z.string().url().nullable().optional(),
});

export type CreateIssuerBody = z.infer<typeof createIssuerBodySchema>;

export const updateIssuerBodySchema = createIssuerBodySchema.partial();

export type UpdateIssuerBody = z.infer<typeof updateIssuerBodySchema>;

export const issuerOutputSchema = z.object({
  id: z.number(),
  name: z.string(),
  logoUrl: z.string().nullable(),
});

export const createCertificationBodySchema = z.object({
  name: z.string().min(2),
  issuerId: z.coerce.number().int().positive().nullable().optional(),
  year: z.string().nullable().optional(),
  url: z.string().url().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  credentialId: z.string().nullable().optional(),
  descId: z.string().nullable().optional(),
  descEn: z.string().nullable().optional(),
});

export type CreateCertificationBody = z.infer<
  typeof createCertificationBodySchema
>;

export const updateCertificationBodySchema =
  createCertificationBodySchema.partial();

export type UpdateCertificationBody = z.infer<
  typeof updateCertificationBodySchema
>;

export const certificationOutputSchema = z.object({
  id: z.number(),
  name: z.string(),
  issuerId: z.number().nullable(),
  issuer: z.string(),
  year: z.string().nullable(),
  url: z.string().nullable(),
  imageUrl: z.string().nullable(),
  credentialId: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getCertificationsSchema = {
  tags: ["Certifications"],
  summary: "List all certifications",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(certificationOutputSchema),
    }),
  },
};

export const getCertificationDetailSchema = {
  tags: ["Certifications"],
  summary: "Get certification by ID",
  params: certificationIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: certificationOutputSchema,
    }),
  },
};

export const postCertificationSchema = {
  tags: ["Certifications"],
  summary: "Create a certification",
  security: [{ bearerAuth: [] }],
  body: createCertificationBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: certificationOutputSchema,
    }),
  },
};

export const patchCertificationSchema = {
  tags: ["Certifications"],
  summary: "Update a certification",
  security: [{ bearerAuth: [] }],
  params: certificationIdParamsSchema,
  body: updateCertificationBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: certificationOutputSchema,
    }),
  },
};

export const deleteCertificationSchema = {
  tags: ["Certifications"],
  summary: "Delete a certification",
  security: [{ bearerAuth: [] }],
  params: certificationIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: certificationOutputSchema,
    }),
  },
};

export const getIssuersSchema = {
  tags: ["Certifications"],
  summary: "List all certificate issuers",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(issuerOutputSchema),
    }),
  },
};

export const postIssuerSchema = {
  tags: ["Certifications"],
  summary: "Create a certificate issuer",
  security: [{ bearerAuth: [] }],
  body: createIssuerBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: issuerOutputSchema,
    }),
  },
};

export const patchIssuerSchema = {
  tags: ["Certifications"],
  summary: "Update a certificate issuer",
  security: [{ bearerAuth: [] }],
  params: certificationIdParamsSchema,
  body: updateIssuerBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: issuerOutputSchema,
    }),
  },
};

export const deleteIssuerSchema = {
  tags: ["Certifications"],
  summary: "Delete a certificate issuer",
  security: [{ bearerAuth: [] }],
  params: certificationIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: issuerOutputSchema,
    }),
  },
};
