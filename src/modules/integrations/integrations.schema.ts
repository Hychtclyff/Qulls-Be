import { z } from "zod";

export const integrationProviderParamsSchema = z.object({
  provider: z.enum([
    "github",
    "odoo",
    "gitlab",
    "uploadthing",
    "email",
    "gemini",
    "discord",
    "google_calendar",
  ]),
});

export type IntegrationProviderParams = z.infer<
  typeof integrationProviderParamsSchema
>;

export const upsertIntegrationBodySchema = z.object({
  isEnabled: z.boolean().optional(),
  baseUrl: z.string().trim().max(300).nullable().optional(),
  username: z.string().trim().max(160).nullable().optional(),
  database: z.string().trim().max(160).nullable().optional(),
  apiKey: z.string().trim().max(500).nullable().optional(),
});

export type UpsertIntegrationBody = z.infer<typeof upsertIntegrationBodySchema>;

export const integrationOutputSchema = z.object({
  id: z.number(),
  provider: z.string(),
  isEnabled: z.boolean(),
  baseUrl: z.string().nullable(),
  username: z.string().nullable(),
  database: z.string().nullable(),
  hasApiKey: z.boolean(),
  apiKeyPreview: z.string().nullable(),
  lastSyncedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export const listIntegrationsSchema = {
  tags: ["Integrations"],
  summary: "List integration settings (masked secrets)",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(integrationOutputSchema),
    }),
  },
};

export const upsertIntegrationSchema = {
  tags: ["Integrations"],
  summary: "Update GitHub or Odoo integration settings",
  security: [{ bearerAuth: [] }],
  params: integrationProviderParamsSchema,
  body: upsertIntegrationBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: integrationOutputSchema,
    }),
  },
};

export const testOdooSchema = {
  tags: ["Integrations"],
  summary: "Test Odoo JSON-RPC server connectivity",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        connected: z.boolean(),
        serverVersion: z.string().optional(),
        message: z.string(),
      }),
    }),
  },
};

export const testGeminiSchema = {
  tags: ["Integrations"],
  summary: "Test Google Gemini AI Studio API key connectivity",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        connected: z.boolean(),
        model: z.string().optional(),
        message: z.string(),
      }),
    }),
  },
};

export const testDiscordSchema = {
  tags: ["Integrations"],
  summary: "Send a test notification to configured Discord webhook",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        connected: z.boolean(),
        message: z.string(),
      }),
    }),
  },
};

export const testGoogleCalendarSchema = {
  tags: ["Integrations"],
  summary: "Test Google Calendar private ICS feed URL connectivity",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        connected: z.boolean(),
        eventCount: z.number().optional(),
        message: z.string(),
      }),
    }),
  },
};
