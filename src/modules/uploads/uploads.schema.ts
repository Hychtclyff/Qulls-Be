import { z } from "zod";

export const uploadImageBodySchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.enum([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "application/pdf",
  ]),
  dataBase64: z.string().min(10),
});

export type UploadImageBody = z.infer<typeof uploadImageBodySchema>;

export const uploadFilenameParamsSchema = z.object({
  filename: z.string().regex(/^[a-zA-Z0-9._-]+$/),
});

export type UploadFilenameParams = z.infer<typeof uploadFilenameParamsSchema>;

export const uploadImageSchema = {
  tags: ["Uploads"],
  summary:
    "Upload image to configured Cloud Image (UploadThing) or local fallback",
  security: [{ bearerAuth: [] }],
  body: uploadImageBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        url: z.string().url(),
        provider: z.enum(["uploadthing", "local"]),
      }),
    }),
  },
};
