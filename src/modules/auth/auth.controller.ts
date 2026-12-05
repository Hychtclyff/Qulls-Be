import type { FastifyReply, FastifyRequest } from "fastify";
import { res200 } from "../../utils/response.js";
import type { LoginBody } from "./auth.schema.js";
import { authService } from "./auth.service.js";

export const authController = {
  login: async (
    request: FastifyRequest<{ Body: LoginBody }>,
    reply: FastifyReply,
  ) => {
    const { username, password } = request.body;
    const user = authService.verifyCredentials(
      username,
      password,
      request.server.config,
    );
    const token = await reply.jwtSign(user);

    return res200(reply, "Login successful", {
      token,
      user,
    });
  },

  me: async (request: FastifyRequest, reply: FastifyReply) => {
    return res200(reply, "Authenticated", {
      username: request.user.username,
      role: request.user.role,
    });
  },
};
