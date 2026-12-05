import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";
import { Prisma } from "@prisma/client";
import { AppError } from "./AppError.js";
import { errorLogsService } from "../modules/error-logs/errorLogs.service.js";

export interface ErrorFieldItem {
  field: string;
  message: string;
}

function isPrismaKnownError(
  error: unknown,
): error is { code: string; message: string } {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    (error as { code: string }).code.startsWith("P2")
  );
}

function extractValidationErrors(error: FastifyError): ErrorFieldItem[] {
  if (!Array.isArray(error.validation)) {
    return [];
  }

  return error.validation.map((item) => {
    const rawPath = item.instancePath
      ? item.instancePath.replace(/^\//, "")
      : "";
    const missingProp =
      item.params &&
      typeof item.params === "object" &&
      "missingProperty" in item.params &&
      typeof item.params.missingProperty === "string"
        ? item.params.missingProperty
        : "";
    const field = (rawPath || missingProp || "input").replace(/\//g, ".");

    return {
      field,
      message: item.message || "Invalid value",
    };
  });
}

export const globalErrorHandler = (
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const skipLog = request.url.startsWith("/api/v1/error-logs/client");

  if (hasZodFastifySchemaValidationErrors(error)) {
    const errors = extractValidationErrors(error);
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: "warn",
        statusCode: 400,
        method: request.method,
        path: request.url,
        message: "Validation failed",
        context: errors,
      });
    }
    return reply.status(400).send({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  const fastifyError = error as FastifyError;
  if (fastifyError.validation) {
    const errors = extractValidationErrors(fastifyError);
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: "warn",
        statusCode: 400,
        method: request.method,
        path: request.url,
        message: "Validation failed",
        context: errors,
      });
    }
    return reply.status(400).send({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  if (
    fastifyError.code?.startsWith("FST_JWT_") ||
    fastifyError.statusCode === 401
  ) {
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: "warn",
        statusCode: 401,
        method: request.method,
        path: request.url,
        message: error.message || "Unauthorized",
      });
    }
    return reply.status(401).send({
      success: false,
      message: error.message || "Unauthorized",
    });
  }

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      request.log.error(error);
    }
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: error.statusCode >= 500 ? "critical" : "error",
        statusCode: error.statusCode,
        method: request.method,
        path: request.url,
        message: error.message,
        stack: error.stack ?? null,
      });
    }
    return reply.status(error.statusCode).send({
      success: false,
      message: error.message,
    });
  }

  if (isPrismaKnownError(error)) {
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: "error",
        statusCode:
          error.code === "P2002" ? 409 : error.code === "P2025" ? 404 : 400,
        method: request.method,
        path: request.url,
        message: `Prisma ${error.code}: ${error.message}`,
      });
    }
    if (error.code === "P2002") {
      return reply.status(409).send({
        success: false,
        message: "Resource already exists",
      });
    }
    if (error.code === "P2025") {
      return reply.status(404).send({
        success: false,
        message: "Resource not found",
      });
    }
    if (error.code === "P2003") {
      return reply.status(400).send({
        success: false,
        message: "Invalid relation reference",
      });
    }
  }

  if (
    fastifyError.statusCode &&
    fastifyError.statusCode >= 400 &&
    fastifyError.statusCode < 500
  ) {
    if (!skipLog) {
      errorLogsService.recordAsync({
        source: "backend",
        level: "warn",
        statusCode: fastifyError.statusCode,
        method: request.method,
        path: request.url,
        message: error.message,
      });
    }
    return reply.status(fastifyError.statusCode).send({
      success: false,
      message: error.message,
    });
  }

  request.log.error(error);
  if (!skipLog) {
    errorLogsService.recordAsync({
      source: "backend",
      level: "critical",
      statusCode: 500,
      method: request.method,
      path: request.url,
      message: error.message || "Internal server error",
      stack: error.stack ?? null,
    });
  }

  return reply.status(500).send({
    success: false,
    message: "Internal server error",
  });
};
