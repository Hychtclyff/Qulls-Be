import fp from "fastify-plugin";
import fastifyJwt from "@fastify/jwt";
import type {
  FastifyBaseLogger,
  FastifyInstance,
  FastifyRequest,
  FastifySchema,
  FastifyTypeProvider,
  RawRequestDefaultExpression,
  RawServerBase,
  RawServerDefault,
  RouteGenericInterface,
} from "fastify";
import { Error401 } from "../utils/http-error.js";

export interface AuthTokenPayload {
  username: string;
  role: string;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthTokenPayload;
    user: AuthTokenPayload;
  }
}

export async function requireAuth<
  RouteGeneric extends RouteGenericInterface = RouteGenericInterface,
  RawServer extends RawServerBase = RawServerDefault,
  RawRequest extends RawRequestDefaultExpression<RawServer> =
    RawRequestDefaultExpression<RawServer>,
  SchemaCompiler extends FastifySchema = FastifySchema,
  TypeProvider extends FastifyTypeProvider = FastifyTypeProvider,
  ContextConfig = unknown,
  Logger extends FastifyBaseLogger = FastifyBaseLogger,
>(
  request: FastifyRequest<
    RouteGeneric,
    RawServer,
    RawRequest,
    SchemaCompiler,
    TypeProvider,
    ContextConfig,
    Logger
  >,
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    throw new Error401("Unauthorized");
  }
}

export const authPlugin = fp(
  async (app: FastifyInstance, opts: { secret: string }) => {
    await app.register(fastifyJwt, {
      secret: opts.secret,
      sign: {
        expiresIn: "1d",
      },
    });
  },
  { name: "auth-plugin" },
);
