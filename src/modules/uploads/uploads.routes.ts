import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { uploadsController } from "./uploads.controller.js";
import {
  uploadFilenameParamsSchema,
  uploadImageSchema,
} from "./uploads.schema.js";

const prefix = "/uploads";

export async function uploadsRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.post(
    `${prefix}/image`,
    {
      preHandler: [requireAuth],
      schema: uploadImageSchema,
    },
    uploadsController.uploadImage,
  );

  server.get(
    `${prefix}/:filename`,
    {
      schema: {
        tags: ["Uploads"],
        summary: "Serve locally uploaded image",
        params: uploadFilenameParamsSchema,
      },
    },
    uploadsController.getImage,
  );
}
