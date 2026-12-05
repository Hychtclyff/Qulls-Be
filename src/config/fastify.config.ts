import type { FastifyServerOptions } from "fastify";
import type { EnvType } from "./env.config.js";

export const fastifyConfig: FastifyServerOptions = {
  logger: {
    transport: {
      target: "pino-pretty",
    },
  },
};

export function getFastifyConfig(
  nodeEnv: EnvType["NODE_ENV"],
): FastifyServerOptions {
  if (nodeEnv === "test") {
    return { logger: false };
  }
  return fastifyConfig;
}
