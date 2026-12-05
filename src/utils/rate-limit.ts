import type { FastifyReply, FastifyRequest } from "fastify";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

const RATE_RULES: {
  prefix: string;
  method: string;
  max: number;
  windowSec: number;
}[] = [
  { prefix: "/api/v1/auth/login", method: "POST", max: 15, windowSec: 60 },
  { prefix: "/api/v1/contact", method: "POST", max: 10, windowSec: 60 },
  {
    prefix: "/api/v1/error-logs/client",
    method: "POST",
    max: 30,
    windowSec: 60,
  },
  {
    prefix: "/api/v1/visitor-logs/track",
    method: "POST",
    max: 60,
    windowSec: 60,
  },
];

export async function publicRateLimitHook(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (process.env.NODE_ENV === "test") return;

  const url = request.url.split("?")[0] ?? "";
  const rule = RATE_RULES.find(
    (r) => request.method === r.method && url.startsWith(r.prefix),
  );
  if (!rule) return;

  const forwarded = request.headers["x-forwarded-for"];
  const ip =
    (Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === "string"
        ? forwarded.split(",")[0]?.trim()
        : undefined) ||
    request.ip ||
    "unknown";

  const key = `${rule.prefix}:${ip}`;
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    if (buckets.size > 2000) buckets.clear();
    buckets.set(key, {
      count: 1,
      resetAt: now + rule.windowSec * 1000,
    });
    return;
  }

  current.count += 1;
  if (current.count > rule.max) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    reply.header("Retry-After", String(retryAfter));
    await reply.status(429).send({
      success: false,
      message: "Too many requests. Please try again later.",
    });
  }
}
