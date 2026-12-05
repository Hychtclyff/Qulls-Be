import { z } from "zod";

export const errorLogQuerySchema = z.object({
  source: z.string().trim().max(40).optional(),
  level: z.string().trim().max(20).optional(),
  resolved: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export type ErrorLogQuery = z.infer<typeof errorLogQuerySchema>;

export const errorLogParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ErrorLogParams = z.infer<typeof errorLogParamsSchema>;

export const clientErrorLogBodySchema = z.object({
  source: z.enum(["frontend", "integration", "upload"]).optional(),
  level: z.enum(["error", "warn", "critical"]).optional(),
  statusCode: z.number().int().min(100).max(599).nullable().optional(),
  method: z.string().trim().max(16).nullable().optional(),
  path: z.string().trim().max(500).nullable().optional(),
  message: z.string().trim().min(1).max(2000),
  stack: z.string().max(8000).nullable().optional(),
  context: z.string().max(4000).nullable().optional(),
});

export type ClientErrorLogBody = z.infer<typeof clientErrorLogBodySchema>;

export const resolveErrorLogBodySchema = z.object({
  resolved: z.boolean(),
});

export type ResolveErrorLogBody = z.infer<typeof resolveErrorLogBodySchema>;

export const errorLogOutputSchema = z.object({
  id: z.number(),
  source: z.string(),
  level: z.string(),
  statusCode: z.number().nullable(),
  method: z.string().nullable(),
  path: z.string().nullable(),
  message: z.string(),
  stack: z.string().nullable(),
  context: z.string().nullable(),
  resolved: z.boolean(),
  createdAt: z.string(),
});

export const listErrorLogsSchema = {
  tags: ["ErrorLogs"],
  summary: "List recorded application error logs",
  security: [{ bearerAuth: [] }],
  querystring: errorLogQuerySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        items: z.array(errorLogOutputSchema),
        summary: z.object({
          total: z.number(),
          unresolved: z.number(),
          backend: z.number(),
          frontend: z.number(),
          integration: z.number(),
        }),
      }),
    }),
  },
};

export const createClientErrorLogSchema = {
  tags: ["ErrorLogs"],
  summary: "Record a frontend or client-side error log",
  body: clientErrorLogBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: errorLogOutputSchema.nullable(),
    }),
  },
};

export const resolveErrorLogSchema = {
  tags: ["ErrorLogs"],
  summary: "Mark an error log as resolved or unresolved",
  security: [{ bearerAuth: [] }],
  params: errorLogParamsSchema,
  body: resolveErrorLogBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: errorLogOutputSchema,
    }),
  },
};

export const deleteErrorLogSchema = {
  tags: ["ErrorLogs"],
  summary: "Delete a single error log",
  security: [{ bearerAuth: [] }],
  params: errorLogParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
    }),
  },
};

export const clearErrorLogsSchema = {
  tags: ["ErrorLogs"],
  summary: "Clear resolved or all error logs",
  security: [{ bearerAuth: [] }],
  querystring: z.object({
    onlyResolved: z.enum(["true", "false"]).optional(),
  }),
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({ deletedCount: z.number() }),
    }),
  },
};
