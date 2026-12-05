import { prisma } from "../../lib/db.js";
import { AppError } from "../../utils/AppError.js";
import { integrationsService } from "../integrations/integrations.service.js";

interface OdooJsonRpcResponse<T> {
  result?: T;
  error?: {
    message?: string;
    data?: { message?: string };
  };
}

interface OdooProjectTask {
  id: number;
  name: string;
  description?: string | false;
  priority?: string;
  date_deadline?: string | false;
  stage_id?: [number, string] | false;
  project_id?: [number, string] | false;
}

function stripHtml(raw: string | false | undefined): string | null {
  if (!raw) return null;
  const text = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, 1000) : null;
}

function mapStageToStatus(
  stage: [number, string] | false | undefined,
): "todo" | "in_progress" | "done" {
  const label = Array.isArray(stage) ? (stage[1] ?? "").toLowerCase() : "";
  if (/(done|selesai|complete|closed|finish|cancel)/.test(label)) {
    return "done";
  }
  if (/(progress|doing|review|testing|aktif|jalan)/.test(label)) {
    return "in_progress";
  }
  return "todo";
}

function mapOdooPriority(priority?: string): "low" | "medium" | "high" {
  if (priority === "2" || priority === "3") return "high";
  if (priority === "1") return "medium";
  return "low";
}

async function callOdooRpc<T>(
  endpoint: string,
  service: string,
  method: string,
  args: unknown[],
): Promise<T> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "call",
      params: { service, method, args },
      id: Date.now(),
    }),
  });

  if (!res.ok) {
    throw new AppError(`Odoo server returned HTTP ${res.status}`, 502);
  }

  const json = (await res.json()) as OdooJsonRpcResponse<T>;
  if (json.error) {
    const errMsg =
      json.error.data?.message || json.error.message || "Odoo RPC error";
    throw new AppError(`Odoo RPC error: ${errMsg}`, 502);
  }
  if (json.result === undefined) {
    throw new AppError("Odoo RPC returned empty result", 502);
  }
  return json.result;
}

export const odooSyncService = {
  async syncTasksFromOdoo(): Promise<{
    fetched: number;
    created: number;
    updated: number;
  }> {
    const cfg = await integrationsService.getOdooConfig();
    if (!cfg.baseUrl || !cfg.database || !cfg.username || !cfg.apiKey) {
      throw new AppError(
        "Pengaturan Odoo (URL, Database, Username, API Key) belum lengkap di Integrations & Sync",
        400,
      );
    }

    const endpoint = `${cfg.baseUrl}/jsonrpc`;

    let uid: number | false;
    try {
      uid = await callOdooRpc<number | false>(
        endpoint,
        "common",
        "authenticate",
        [cfg.database, cfg.username, cfg.apiKey, {}],
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/does not exist/i.test(msg)) {
        try {
          const availableDbs = await callOdooRpc<string[]>(
            endpoint,
            "db",
            "list",
            [],
          );
          if (Array.isArray(availableDbs) && availableDbs.length > 0) {
            throw new AppError(
              `Database "${cfg.database}" tidak ditemukan di Odoo. Database yang tersedia: ${availableDbs.join(", ")}`,
              400,
            );
          }
        } catch (dbErr) {
          if (dbErr instanceof AppError && dbErr.statusCode === 400) {
            throw dbErr;
          }
        }
      }
      throw err;
    }

    if (!uid) {
      throw new AppError(
        "Autentikasi Odoo gagal. Periksa Database, Username, dan API Key.",
        401,
      );
    }

    const odooTasks = await callOdooRpc<OdooProjectTask[]>(
      endpoint,
      "object",
      "execute_kw",
      [
        cfg.database,
        uid,
        cfg.apiKey,
        "project.task",
        "search_read",
        [[["active", "=", true]]],
        {
          fields: [
            "id",
            "name",
            "description",
            "priority",
            "date_deadline",
            "stage_id",
            "project_id",
          ],
          limit: 100,
          order: "id desc",
        },
      ],
    );

    let created = 0;
    let updated = 0;

    for (const item of odooTasks) {
      const projectTag =
        Array.isArray(item.project_id) && item.project_id[1]
          ? `[${item.project_id[1]}] `
          : "";
      const title = `${projectTag}${item.name}`.trim().slice(0, 180);
      const description = stripHtml(item.description);
      const status = mapStageToStatus(item.stage_id);
      const priority = mapOdooPriority(item.priority);
      const dueDate = item.date_deadline ? new Date(item.date_deadline) : null;

      const existing = await prisma.task.findUnique({
        where: { odooTaskId: item.id },
        select: { id: true },
      });

      if (existing) {
        await prisma.task.update({
          where: { id: existing.id },
          data: {
            title,
            description,
            status,
            priority,
            dueDate:
              dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
          },
        });
        updated += 1;
      } else {
        await prisma.task.create({
          data: {
            odooTaskId: item.id,
            title,
            description,
            status,
            priority,
            dueDate:
              dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
          },
        });
        created += 1;
      }
    }

    await prisma.integrationSetting.update({
      where: { provider: "odoo" },
      data: { lastSyncedAt: new Date() },
    });

    return { fetched: odooTasks.length, created, updated };
  },
};
