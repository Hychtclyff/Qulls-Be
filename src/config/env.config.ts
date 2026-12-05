import dotenv from "dotenv";
import { z } from "zod";

let dotenvLoaded = false;

export const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(8080),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z.string().min(1).optional(),
    JWT_SECRET: z.string().min(10, "JWT_SECRET must be at least 10 characters"),
    FRONTEND_ORIGIN: z
      .string()
      .min(1)
      .default(
        "https://qulls.my.id,https://www.qulls.my.id,http://localhost:3000",
      ),
    ADMIN_USERNAME: z.string().min(1).default("admin"),
    ADMIN_PASSWORD: z.string().min(6).optional(),
    ADMIN_PASSWORD_HASH: z.string().min(10).optional(),
    GITHUB_USERNAME: z.string().min(1).default("Hychtclyff"),
    GITHUB_TOKEN: z.string().min(1).optional(),
    REDIS_URL: z.string().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "test" && !data.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "DATABASE_URL is required outside test environment",
      });
    }

    if (!data.ADMIN_PASSWORD && !data.ADMIN_PASSWORD_HASH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ADMIN_PASSWORD"],
        message:
          "Either ADMIN_PASSWORD or ADMIN_PASSWORD_HASH must be configured",
      });
    }
  });

export type EnvType = z.infer<typeof envSchema>;

export function loadEnv(
  overrides?: Partial<Record<string, string | undefined>>,
): EnvType {
  if (!dotenvLoaded && !overrides) {
    dotenv.config({ quiet: true });
    dotenvLoaded = true;
  }

  const rawEnv: Record<string, string | undefined> = {
    ...process.env,
    ...overrides,
  };

  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}

declare module "fastify" {
  interface FastifyInstance {
    config: EnvType;
  }
}
