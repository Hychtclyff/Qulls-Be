import { z } from "zod";

export const trackVisitorBodySchema = z.object({
  path: z.string().trim().max(300).optional(),
  referrer: z.string().trim().max(500).nullable().optional(),
  locale: z.string().trim().max(20).nullable().optional(),
});

export type TrackVisitorBody = z.infer<typeof trackVisitorBodySchema>;

export const listVisitorLogsQuerySchema = z.object({
  device: z.string().trim().max(30).optional(),
  limit: z.coerce.number().int().min(1).max(250).optional(),
});

export type ListVisitorLogsQuery = z.infer<typeof listVisitorLogsQuerySchema>;

export const visitorLogOutputSchema = z.object({
  id: z.number(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  device: z.string(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  path: z.string(),
  referrer: z.string().nullable(),
  locale: z.string().nullable(),
  createdAt: z.string(),
});

export const trackVisitorSchema = {
  tags: ["VisitorLogs"],
  summary: "Record a public portfolio visitor access log",
  body: trackVisitorBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: visitorLogOutputSchema,
    }),
  },
};

export const listVisitorLogsSchema = {
  tags: ["VisitorLogs"],
  summary: "List portfolio visitor logs and analytics summary",
  security: [{ bearerAuth: [] }],
  querystring: listVisitorLogsQuerySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        items: z.array(visitorLogOutputSchema),
        summary: z.object({
          totalVisits: z.number(),
          uniqueVisitors: z.number(),
          todayVisits: z.number(),
          desktopCount: z.number(),
          mobileCount: z.number(),
          topPaths: z.array(
            z.object({
              path: z.string(),
              count: z.number(),
            }),
          ),
        }),
      }),
    }),
  },
};

export const clearVisitorLogsSchema = {
  tags: ["VisitorLogs"],
  summary: "Clear all recorded visitor logs",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({ deletedCount: z.number() }),
    }),
  },
};
