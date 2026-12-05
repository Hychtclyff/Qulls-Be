import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { certificationsController } from "./certifications.controller.js";
import {
  deleteCertificationSchema,
  deleteIssuerSchema,
  getCertificationDetailSchema,
  getCertificationsSchema,
  getIssuersSchema,
  patchCertificationSchema,
  patchIssuerSchema,
  postCertificationSchema,
  postIssuerSchema,
} from "./certifications.schema.js";

const prefix = "/certifications";

export async function certificationsRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    `${prefix}/issuers`,
    { schema: getIssuersSchema },
    certificationsController.listIssuers,
  );

  server.post(
    `${prefix}/issuers`,
    {
      preHandler: [requireAuth],
      schema: postIssuerSchema,
    },
    certificationsController.addIssuer,
  );

  server.patch(
    `${prefix}/issuers/:id`,
    {
      preHandler: [requireAuth],
      schema: patchIssuerSchema,
    },
    certificationsController.updateIssuer,
  );

  server.delete(
    `${prefix}/issuers/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteIssuerSchema,
    },
    certificationsController.destroyIssuer,
  );

  server.get(
    prefix,
    { schema: getCertificationsSchema },
    certificationsController.index,
  );

  server.get(
    `${prefix}/:id`,
    { schema: getCertificationDetailSchema },
    certificationsController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postCertificationSchema,
    },
    certificationsController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchCertificationSchema,
    },
    certificationsController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteCertificationSchema,
    },
    certificationsController.destroy,
  );
}
