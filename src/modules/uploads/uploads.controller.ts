import type { FastifyReply, FastifyRequest } from "fastify";
import { res201 } from "../../utils/response.js";
import type {
  UploadFilenameParams,
  UploadImageBody,
} from "./uploads.schema.js";
import { uploadsService } from "./uploads.service.js";

export const uploadsController = {
  uploadImage: async (
    request: FastifyRequest<{ Body: UploadImageBody }>,
    reply: FastifyReply,
  ) => {
    const protocol = request.protocol || "http";
    const host = request.headers.host || "localhost:8080";
    const originBaseUrl = `${protocol}://${host}`;
    const data = await uploadsService.uploadImage(request.body, originBaseUrl);
    return res201(reply, "Image uploaded", data);
  },

  getImage: async (
    request: FastifyRequest<{ Params: UploadFilenameParams }>,
    reply: FastifyReply,
  ) => {
    const { buffer, contentType } = await uploadsService.readLocalImage(
      request.params.filename,
    );
    return reply
      .header("Cross-Origin-Resource-Policy", "cross-origin")
      .header("Cache-Control", "public, max-age=31536000")
      .type(contentType)
      .send(buffer);
  },
};
