import { z } from "zod";

export const contactIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ContactIdParams = z.infer<typeof contactIdParamsSchema>;

export const createContactBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(160),
  message: z.string().trim().min(3).max(4000),
});

export type CreateContactBody = z.infer<typeof createContactBodySchema>;

export const updateContactBodySchema = z.object({
  status: z.enum(["unread", "read", "replied", "archived"]).optional(),
  adminNote: z.string().max(1000).nullable().optional(),
});

export type UpdateContactBody = z.infer<typeof updateContactBodySchema>;

export const contactMessageOutputSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  message: z.string(),
  status: z.string(),
  adminNote: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const createContactSchema = {
  tags: ["Contact"],
  summary: "Submit direct contact message from portfolio",
  body: createContactBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: contactMessageOutputSchema,
    }),
  },
};

export const listContactsSchema = {
  tags: ["Contact"],
  summary: "List contact messages (admin)",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(contactMessageOutputSchema),
    }),
  },
};

export const updateContactSchema = {
  tags: ["Contact"],
  summary: "Update contact message status or note",
  security: [{ bearerAuth: [] }],
  params: contactIdParamsSchema,
  body: updateContactBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: contactMessageOutputSchema,
    }),
  },
};

export const deleteContactSchema = {
  tags: ["Contact"],
  summary: "Delete contact message",
  security: [{ bearerAuth: [] }],
  params: contactIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({ id: z.number() }),
    }),
  },
};
