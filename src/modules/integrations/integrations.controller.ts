import type { FastifyReply, FastifyRequest } from "fastify";
import { res200 } from "../../utils/response.js";
import type {
  IntegrationProviderParams,
  UpsertIntegrationBody,
} from "./integrations.schema.js";
import { integrationsService } from "./integrations.service.js";

export const integrationsController = {
  list: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await integrationsService.list();
    return res200(reply, "Integrations fetched", data);
  },

  upsert: async (
    request: FastifyRequest<{
      Params: IntegrationProviderParams;
      Body: UpsertIntegrationBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await integrationsService.upsert(
      request.params.provider,
      request.body,
    );
    return res200(reply, "Integration settings saved", data);
  },

  testOdoo: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await integrationsService.testOdooConnection();
    return res200(reply, "Odoo connection test completed", data);
  },

  testGemini: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await integrationsService.testGeminiConnection();
    return res200(reply, "Gemini connection test completed", data);
  },

  testDiscord: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await integrationsService.testDiscordConnection();
    return res200(reply, "Discord webhook test completed", data);
  },

  testGoogleCalendar: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await integrationsService.testGoogleCalendarConnection();
    return res200(reply, "Google Calendar connection test completed", data);
  },
};
