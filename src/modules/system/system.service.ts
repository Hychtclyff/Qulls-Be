import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { cronScheduler } from "../../utils/cron.js";
import { integrationsService } from "../integrations/integrations.service.js";

const execFileAsync = promisify(execFile);

export const systemHealthResponseSchema = {
  tags: ["System"],
  summary: "Check backend, database, cache, and cron jobs health metrics",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        backend: z.object({
          status: z.enum(["healthy", "degraded"]),
          nodeVersion: z.string(),
          nodeEnv: z.string(),
          uptimeSeconds: z.number(),
          memoryRssMb: z.number(),
          memoryHeapMb: z.number(),
          timestamp: z.string(),
        }),
        database: z.object({
          status: z.enum(["healthy", "unhealthy"]),
          latencyMs: z.number(),
          message: z.string(),
          counts: z.object({
            projects: z.number(),
            tasks: z.number(),
            schedules: z.number(),
            financeTransactions: z.number(),
            errorLogsUnresolved: z.number(),
            visitorLogs: z.number(),
          }),
        }),
        cache: z.object({
          mode: z.enum(["redis", "memory"]),
          redisConfigured: z.boolean(),
          redisConnected: z.boolean(),
          hits: z.number(),
          misses: z.number(),
          memoryKeys: z.number(),
        }),
        cronJobs: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            intervalMinutes: z.number(),
            lastRunAt: z.string().nullable(),
            lastStatus: z.enum(["idle", "ok", "skipped", "error"]),
            lastMessage: z.string(),
          }),
        ),
      }),
    }),
  },
};

export const systemConfigResponseSchema = {
  tags: ["System"],
  summary: "Get sanitized admin runtime and integration configuration",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        runtime: z.object({
          port: z.number(),
          nodeEnv: z.string(),
          frontendOrigin: z.string(),
          adminUsername: z.string(),
          githubUsername: z.string(),
          hasDatabaseUrl: z.boolean(),
          hasJwtSecret: z.boolean(),
          hasEncryptionKey: z.boolean(),
          hasGithubToken: z.boolean(),
          hasRedisUrl: z.boolean(),
        }),
        integrations: z.array(
          z.object({
            provider: z.string(),
            isEnabled: z.boolean(),
            baseUrl: z.string().nullable(),
            username: z.string().nullable(),
            database: z.string().nullable(),
            hasApiKey: z.boolean(),
            apiKeyPreview: z.string().nullable(),
            lastSyncedAt: z.string().nullable(),
          }),
        ),
        envTemplate: z.string(),
      }),
    }),
  },
};

export const triggerMigrationResponseSchema = {
  tags: ["System"],
  summary: "Trigger manual Prisma schema push / migration",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.object({
        ok: z.boolean(),
        durationMs: z.number(),
        output: z.string(),
      }),
    }),
  },
};

export const systemService = {
  async getHealth() {
    const mem = process.memoryUsage();
    const start = performance.now();
    let dbHealthy = true;
    let dbMessage = "PostgreSQL connected";
    let counts = {
      projects: 0,
      tasks: 0,
      schedules: 0,
      financeTransactions: 0,
      errorLogsUnresolved: 0,
      visitorLogs: 0,
    };

    try {
      await prisma.$queryRaw`SELECT 1`;
      const [
        projects,
        tasks,
        schedules,
        financeTransactions,
        errorLogsUnresolved,
        visitorLogs,
      ] = await Promise.all([
        prisma.project.count(),
        prisma.task.count(),
        prisma.schedule.count(),
        prisma.financeTransaction.count(),
        prisma.errorLog.count({ where: { resolved: false } }),
        prisma.visitorLog.count(),
      ]);
      counts = {
        projects,
        tasks,
        schedules,
        financeTransactions,
        errorLogsUnresolved,
        visitorLogs,
      };
    } catch (err) {
      dbHealthy = false;
      dbMessage = err instanceof Error ? err.message : "Database unreachable";
    }

    const latencyMs = Math.round(performance.now() - start);

    return {
      backend: {
        status: dbHealthy ? ("healthy" as const) : ("degraded" as const),
        nodeVersion: process.version,
        nodeEnv: process.env.NODE_ENV || "development",
        uptimeSeconds: Math.round(process.uptime()),
        memoryRssMb: Math.round(mem.rss / 1024 / 1024),
        memoryHeapMb: Math.round(mem.heapUsed / 1024 / 1024),
        timestamp: new Date().toISOString(),
      },
      database: {
        status: dbHealthy ? ("healthy" as const) : ("unhealthy" as const),
        latencyMs,
        message: dbMessage,
        counts,
      },
      cache: cacheService.getStats(),
      cronJobs: cronScheduler.listJobs(),
    };
  },

  async getSafeConfig() {
    const integrations = await integrationsService.list();
    const port = Number(process.env.PORT || 8080);
    const nodeEnv = process.env.NODE_ENV || "development";
    const frontendOrigin =
      process.env.FRONTEND_ORIGIN || "http://localhost:3000";
    const adminUsername = process.env.ADMIN_USERNAME || "admin";
    const githubUsername = process.env.GITHUB_USERNAME || "Hychtclyff";

    const envTemplate = [
      `PORT=${port}`,
      `NODE_ENV=${nodeEnv}`,
      `FRONTEND_ORIGIN=${frontendOrigin}`,
      `ADMIN_USERNAME=${adminUsername}`,
      `GITHUB_USERNAME=${githubUsername}`,
      `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/qulls_porto?schema=public`,
      `REDIS_URL=redis://redis:6379`,
      `JWT_SECRET=<your-strong-jwt-secret>`,
      `INTEGRATIONS_ENCRYPTION_KEY=<your-32char-encryption-key>`,
    ].join("\n");

    return {
      runtime: {
        port,
        nodeEnv,
        frontendOrigin,
        adminUsername,
        githubUsername,
        hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
        hasJwtSecret: Boolean(process.env.JWT_SECRET),
        hasEncryptionKey: Boolean(process.env.INTEGRATIONS_ENCRYPTION_KEY),
        hasGithubToken: Boolean(process.env.GITHUB_TOKEN),
        hasRedisUrl: Boolean(process.env.REDIS_URL),
      },
      integrations: integrations.map((i) => ({
        provider: i.provider,
        isEnabled: i.isEnabled,
        baseUrl: i.baseUrl,
        username: i.username,
        database: i.database,
        hasApiKey: i.hasApiKey,
        apiKeyPreview: i.apiKeyPreview,
        lastSyncedAt: i.lastSyncedAt,
      })),
      envTemplate,
    };
  },

  async runManualMigration(): Promise<{
    ok: boolean;
    durationMs: number;
    output: string;
  }> {
    const start = performance.now();
    const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
    try {
      const { stdout, stderr } = await execFileAsync(
        npxBin,
        ["prisma", "db", "push", "--skip-generate"],
        {
          cwd: process.cwd(),
          timeout: 45_000,
          shell: process.platform === "win32",
        },
      );
      return {
        ok: true,
        durationMs: Math.round(performance.now() - start),
        output:
          [stdout, stderr].filter(Boolean).join("\n").trim() ||
          "Database is up to date",
      };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return {
        ok: false,
        durationMs: Math.round(performance.now() - start),
        output:
          [e.stdout, e.stderr, e.message].filter(Boolean).join("\n").trim() ||
          "Migration failed",
      };
    }
  },
};
