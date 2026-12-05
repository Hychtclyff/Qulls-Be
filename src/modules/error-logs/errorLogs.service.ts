import type { ErrorLog } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { discordNotifier } from "../integrations/discordNotifier.service.js";
import type { ErrorLogQuery } from "./errorLogs.schema.js";

export interface ErrorLogDTO {
  id: number;
  source: string;
  level: string;
  statusCode: number | null;
  method: string | null;
  path: string | null;
  message: string;
  stack: string | null;
  context: string | null;
  resolved: boolean;
  createdAt: string;
}

export interface RecordErrorLogInput {
  source?: string;
  level?: "error" | "warn" | "critical";
  statusCode?: number | null;
  method?: string | null;
  path?: string | null;
  message: string;
  stack?: string | null;
  context?: unknown;
}

function formatErrorLog(row: ErrorLog): ErrorLogDTO {
  return {
    id: row.id,
    source: row.source,
    level: row.level,
    statusCode: row.statusCode,
    method: row.method,
    path: row.path,
    message: row.message,
    stack: row.stack,
    context: row.context,
    resolved: row.resolved,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeContext(context: unknown): string | null {
  if (context === undefined || context === null) return null;
  if (typeof context === "string") return context.slice(0, 4000);
  try {
    return JSON.stringify(context).slice(0, 4000);
  } catch {
    return String(context).slice(0, 4000);
  }
}

export const errorLogsService = {
  /**
   * Persist an error log without ever throwing back to callers.
   * Skips recording when prisma.errorLog is unavailable (e.g., unit tests with partial mocks).
   */
  async record(input: RecordErrorLogInput): Promise<ErrorLogDTO | null> {
    try {
      const delegate = (
        prisma as unknown as { errorLog?: typeof prisma.errorLog }
      ).errorLog;
      if (!delegate?.create) {
        return null;
      }

      const row = await delegate.create({
        data: {
          source: (input.source || "backend").slice(0, 40),
          level: input.level || "error",
          statusCode: input.statusCode ?? null,
          method: input.method ? input.method.slice(0, 16) : null,
          path: input.path ? input.path.slice(0, 500) : null,
          message: (input.message || "Unknown error").slice(0, 2000),
          stack: input.stack ? input.stack.slice(0, 8000) : null,
          context: serializeContext(input.context),
        },
      });
      if (
        (row.level === "error" || row.level === "critical") &&
        !(row.path || "").includes("discord")
      ) {
        discordNotifier.sendAsync({
          category: "errors",
          title: `🚨 [${row.level.toUpperCase()}] ${row.source}`,
          description: row.message,
          color: row.level === "critical" ? 0xe11d48 : 0xf59e0b,
          fields: [
            ...(row.statusCode
              ? [
                  {
                    name: "Status",
                    value: `HTTP ${row.statusCode}`,
                    inline: true,
                  },
                ]
              : []),
            ...(row.path
              ? [
                  {
                    name: "Endpoint / Path",
                    value: `${row.method ? `${row.method} ` : ""}${row.path}`,
                    inline: true,
                  },
                ]
              : []),
          ],
        });
      }

      return formatErrorLog(row);
    } catch {
      return null;
    }
  },

  recordAsync(input: RecordErrorLogInput): void {
    void this.record(input);
  },

  async list(query: ErrorLogQuery) {
    const where: {
      source?: string;
      level?: string;
      resolved?: boolean;
    } = {};

    if (query.source && query.source !== "all") {
      where.source = query.source;
    }
    if (query.level && query.level !== "all") {
      where.level = query.level;
    }
    if (query.resolved === "true") {
      where.resolved = true;
    } else if (query.resolved === "false") {
      where.resolved = false;
    }

    const [items, total, unresolved, backend, frontend, integration] =
      await Promise.all([
        prisma.errorLog.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: query.limit ?? 100,
        }),
        prisma.errorLog.count(),
        prisma.errorLog.count({ where: { resolved: false } }),
        prisma.errorLog.count({ where: { source: "backend" } }),
        prisma.errorLog.count({ where: { source: "frontend" } }),
        prisma.errorLog.count({
          where: { source: { in: ["integration", "email-sync", "upload"] } },
        }),
      ]);

    return {
      items: items.map(formatErrorLog),
      summary: {
        total,
        unresolved,
        backend,
        frontend,
        integration,
      },
    };
  },

  async setResolved(id: number, resolved: boolean): Promise<ErrorLogDTO> {
    const existing = await prisma.errorLog.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Error log not found");
    }
    const updated = await prisma.errorLog.update({
      where: { id },
      data: { resolved },
    });
    return formatErrorLog(updated);
  },

  async delete(id: number): Promise<void> {
    const existing = await prisma.errorLog.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Error log not found");
    }
    await prisma.errorLog.delete({ where: { id } });
  },

  async clear(onlyResolved: boolean): Promise<{ deletedCount: number }> {
    const res = await prisma.errorLog.deleteMany({
      where: onlyResolved ? { resolved: true } : {},
    });
    return { deletedCount: res.count };
  },
};
