import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { integrationsController } from "./integrations.controller.js";
import {
  listIntegrationsSchema,
  testDiscordSchema,
  testGeminiSchema,
  testGoogleCalendarSchema,
  testOdooSchema,
  upsertIntegrationSchema,
} from "./integrations.schema.js";

const prefix = "/integrations";

export async function integrationsRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    prefix,
    {
      preHandler: [requireAuth],
      schema: listIntegrationsSchema,
    },
    integrationsController.list,
  );

  server.put(
    `${prefix}/:provider`,
    {
      preHandler: [requireAuth],
      schema: upsertIntegrationSchema,
    },
    integrationsController.upsert,
  );

  server.post(
    `${prefix}/odoo/test`,
    {
      preHandler: [requireAuth],
      schema: testOdooSchema,
    },
    integrationsController.testOdoo,
  );

  server.post(
    `${prefix}/gemini/test`,
    {
      preHandler: [requireAuth],
      schema: testGeminiSchema,
    },
    integrationsController.testGemini,
  );

  server.post(
    `${prefix}/discord/test`,
    {
      preHandler: [requireAuth],
      schema: testDiscordSchema,
    },
    integrationsController.testDiscord,
  );

  server.post(
    `${prefix}/google_calendar/test`,
    {
      preHandler: [requireAuth],
      schema: testGoogleCalendarSchema,
    },
    integrationsController.testGoogleCalendar,
  );
}
