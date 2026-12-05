import { z } from "zod";

export const loginBodySchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

export const authUserSchema = z.object({
  username: z.string(),
  role: z.string(),
});

export const loginSuccessResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    token: z.string(),
    user: authUserSchema,
  }),
});

export const meSuccessResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: authUserSchema,
});

export const postLoginSchema = {
  tags: ["Auth"],
  summary: "Admin login",
  body: loginBodySchema,
  response: {
    200: loginSuccessResponseSchema,
  },
};

export const getMeSchema = {
  tags: ["Auth"],
  summary: "Get current authenticated admin",
  security: [{ bearerAuth: [] }],
  response: {
    200: meSuccessResponseSchema,
  },
};
