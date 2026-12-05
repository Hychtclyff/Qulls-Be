import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  ContactIdParams,
  CreateContactBody,
  UpdateContactBody,
} from "./contact.schema.js";
import { contactService } from "./contact.service.js";

export const contactController = {
  create: async (
    request: FastifyRequest<{ Body: CreateContactBody }>,
    reply: FastifyReply,
  ) => {
    const data = await contactService.create(request.body);
    return res201(reply, "Message sent successfully", data);
  },

  list: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await contactService.list();
    return res200(reply, "Contact messages fetched", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: ContactIdParams;
      Body: UpdateContactBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await contactService.update(request.params.id, request.body);
    return res200(reply, "Contact message updated", data);
  },

  remove: async (
    request: FastifyRequest<{ Params: ContactIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await contactService.remove(request.params.id);
    return res200(reply, "Contact message deleted", data);
  },
};
