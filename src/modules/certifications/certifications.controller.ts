import type { FastifyReply, FastifyRequest } from "fastify";
import { res200, res201 } from "../../utils/response.js";
import type {
  CertificationIdParams,
  CreateCertificationBody,
  CreateIssuerBody,
  UpdateCertificationBody,
  UpdateIssuerBody,
} from "./certifications.schema.js";
import { certificationsService } from "./certifications.service.js";

export const certificationsController = {
  index: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await certificationsService.list();
    return res200(reply, "Certifications fetched", data);
  },

  show: async (
    request: FastifyRequest<{ Params: CertificationIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.getById(request.params.id);
    return res200(reply, "Certification fetched", data);
  },

  add: async (
    request: FastifyRequest<{ Body: CreateCertificationBody }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.create(request.body);
    return res201(reply, "Certification created", data);
  },

  update: async (
    request: FastifyRequest<{
      Params: CertificationIdParams;
      Body: UpdateCertificationBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.update(
      request.params.id,
      request.body,
    );
    return res200(reply, "Certification updated successfully", data);
  },

  destroy: async (
    request: FastifyRequest<{ Params: CertificationIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.remove(request.params.id);
    return res200(reply, "Certification deleted successfully", data);
  },

  listIssuers: async (_request: FastifyRequest, reply: FastifyReply) => {
    const data = await certificationsService.listIssuers();
    return res200(reply, "Certificate issuers fetched", data);
  },

  addIssuer: async (
    request: FastifyRequest<{ Body: CreateIssuerBody }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.createIssuer(request.body);
    return res201(reply, "Certificate issuer created", data);
  },

  updateIssuer: async (
    request: FastifyRequest<{
      Params: CertificationIdParams;
      Body: UpdateIssuerBody;
    }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.updateIssuer(
      request.params.id,
      request.body,
    );
    return res200(reply, "Certificate issuer updated successfully", data);
  },

  destroyIssuer: async (
    request: FastifyRequest<{ Params: CertificationIdParams }>,
    reply: FastifyReply,
  ) => {
    const data = await certificationsService.removeIssuer(request.params.id);
    return res200(reply, "Certificate issuer deleted successfully", data);
  },
};
