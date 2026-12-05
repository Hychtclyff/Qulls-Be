import type { FastifyReply } from "fastify";

export type ResponseMeta = Record<string, unknown>;

export interface ApiResponse<T> {
  success: true;
  message: string;
  data?: T;
  meta?: ResponseMeta;
}

export const res200 = <T>(
  reply: FastifyReply,
  message = "Success",
  data?: T,
  meta?: ResponseMeta,
) => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
    ...(meta !== undefined ? { meta } : {}),
  };

  return reply.status(200).send(response);
};

export const res201 = <T>(
  reply: FastifyReply,
  message = "Created",
  data?: T,
) => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
  };

  return reply.status(201).send(response);
};

export const res204 = (reply: FastifyReply) => {
  return reply.status(204).send();
};
