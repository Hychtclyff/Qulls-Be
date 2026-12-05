import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { loadEnv } from "./env.config.js";
import { getFastifyConfig } from "./fastify.config.js";
import { swaggerConfig, swaggerUiConfig } from "./swagger.js";
import { authPlugin } from "../plugins/auth.js";
import { globalErrorHandler } from "../utils/error-handler.js";
import { publicRateLimitHook } from "../utils/rate-limit.js";
import { apiRouter } from "../routes/index.js";

export const buildUp = async (
  envOverrides?: Partial<Record<string, string | undefined>>,
) => {
  const env = loadEnv(envOverrides);
  const app = Fastify(
    getFastifyConfig(env.NODE_ENV),
  ).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorate("config", env);

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  const allowedOrigins = env.FRONTEND_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  await app.register(authPlugin, {
    secret: env.JWT_SECRET,
  });

  await app.register(swagger, swaggerConfig);
  await app.register(swaggerUi, swaggerUiConfig);

  app.setErrorHandler(globalErrorHandler);
  app.addHook("onRequest", publicRateLimitHook);

  await app.register(apiRouter, { prefix: "/api/v1" });

  return app;
};
