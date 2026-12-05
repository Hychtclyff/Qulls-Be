import type { IntegrationSetting } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { Error400 } from "../../utils/http-error.js";
import { decryptSecret, encryptSecret } from "../../utils/secret-crypto.js";
import { errorLogsService } from "../error-logs/errorLogs.service.js";
import type { UpsertIntegrationBody } from "./integrations.schema.js";
import type {
  IntegrationSettingDTO,
  OdooTestResultDTO,
} from "./integrations.type.js";

function maskSecret(secret: string | null): string | null {
  if (!secret || secret.length === 0) return null;
  if (secret.length <= 8) return "••••••••";
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}

function formatIntegration(item: IntegrationSetting): IntegrationSettingDTO {
  const plainApiKey = decryptSecret(item.apiKey);
  return {
    id: item.id,
    provider: item.provider,
    isEnabled: item.isEnabled,
    baseUrl: item.baseUrl,
    username: item.username,
    database: item.database,
    hasApiKey: Boolean(item.apiKey),
    apiKeyPreview: maskSecret(plainApiKey || null),
    lastSyncedAt: item.lastSyncedAt ? item.lastSyncedAt.toISOString() : null,
    updatedAt: item.updatedAt.toISOString(),
  };
}

export const integrationsService = {
  async list(): Promise<IntegrationSettingDTO[]> {
    const items = await prisma.integrationSetting.findMany({
      orderBy: { provider: "asc" },
    });
    return items.map(formatIntegration);
  },

  async getGithubCredentials(
    fallbackUsername: string,
    fallbackToken?: string,
  ): Promise<{ username: string; token: string | undefined }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "github" },
    });

    return {
      username: row?.username?.trim() || fallbackUsername,
      token: decryptSecret(row?.apiKey).trim() || fallbackToken,
    };
  },

  async getGitlabCredentials(): Promise<{
    baseUrl: string;
    username: string;
    token: string | undefined;
    isEnabled: boolean;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "gitlab" },
    });

    return {
      baseUrl: (row?.baseUrl?.trim() || "https://gitlab.com").replace(
        /\/+$/,
        "",
      ),
      username: row?.username?.trim() || "",
      token: decryptSecret(row?.apiKey).trim() || undefined,
      isEnabled: row?.isEnabled ?? false,
    };
  },

  async getUploadThingConfig(): Promise<{
    isEnabled: boolean;
    apiKey: string;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "uploadthing" },
    });

    return {
      isEnabled: row?.isEnabled ?? false,
      apiKey: decryptSecret(row?.apiKey).trim(),
    };
  },

  async getEmailConfig(): Promise<{
    isEnabled: boolean;
    host: string;
    port: number;
    user: string;
    pass: string;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "email" },
    });

    return {
      isEnabled: row?.isEnabled ?? false,
      host: row?.baseUrl?.trim() || "imap.gmail.com",
      port: Number(row?.database?.trim() || 993),
      user: row?.username?.trim() || "",
      pass: decryptSecret(row?.apiKey).trim(),
    };
  },

  async getGeminiConfig(): Promise<{
    isEnabled: boolean;
    model: string;
    apiKey: string;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "gemini" },
    });

    const rawModel = row?.database?.trim() || "";
    const model =
      !rawModel || rawModel.startsWith("gemini-2.5")
        ? "gemini-3.5-flash-lite"
        : rawModel;

    return {
      isEnabled: row?.isEnabled ?? false,
      model,
      apiKey: decryptSecret(row?.apiKey).trim(),
    };
  },

  async getDiscordConfig(): Promise<{
    isEnabled: boolean;
    webhookUrl: string;
    botName: string;
    mentionTag: string;
    channels: string[];
  }> {
    const delegate = (
      prisma as unknown as {
        integrationSetting?: typeof prisma.integrationSetting;
      }
    ).integrationSetting;
    if (!delegate?.findUnique) {
      return {
        isEnabled: false,
        webhookUrl: "",
        botName: "Qulls System",
        mentionTag: "@quls.",
        channels: ["finance", "errors", "contact"],
      };
    }

    const row = await delegate.findUnique({
      where: { provider: "discord" },
    });

    const rawChannels = row?.database?.trim() || "finance,errors,contact";
    const channels = rawChannels
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    return {
      isEnabled: row?.isEnabled ?? false,
      webhookUrl: decryptSecret(row?.apiKey).trim(),
      botName: row?.username?.trim() || "Qulls System",
      mentionTag: row?.baseUrl?.trim() || "@quls.",
      channels,
    };
  },

  async getOdooConfig(): Promise<{
    isEnabled: boolean;
    baseUrl: string;
    database: string;
    username: string;
    apiKey: string;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "odoo" },
    });

    return {
      isEnabled: row?.isEnabled ?? false,
      baseUrl: (row?.baseUrl?.trim() || "").replace(/\/+$/, ""),
      database: row?.database?.trim() || "",
      username: row?.username?.trim() || "",
      apiKey: decryptSecret(row?.apiKey).trim(),
    };
  },

  async getGoogleCalendarConfig(): Promise<{
    isEnabled: boolean;
    icsUrl: string;
    defaultCategory: string;
  }> {
    const row = await prisma.integrationSetting.findUnique({
      where: { provider: "google_calendar" },
    });

    return {
      isEnabled: row?.isEnabled ?? false,
      icsUrl: decryptSecret(row?.apiKey).trim(),
      defaultCategory: row?.database?.trim() || "google-calendar",
    };
  },

  async upsert(
    provider:
      | "github"
      | "odoo"
      | "gitlab"
      | "uploadthing"
      | "email"
      | "gemini"
      | "discord"
      | "google_calendar",
    payload: UpsertIntegrationBody,
  ): Promise<IntegrationSettingDTO> {
    const existing = await prisma.integrationSetting.findUnique({
      where: { provider },
    });

    const nextApiKey =
      payload.apiKey === undefined
        ? (existing?.apiKey ?? null)
        : payload.apiKey === null || payload.apiKey === ""
          ? null
          : encryptSecret(payload.apiKey);

    const saved = await prisma.integrationSetting.upsert({
      where: { provider },
      create: {
        provider,
        isEnabled: payload.isEnabled ?? true,
        baseUrl: payload.baseUrl ?? null,
        username: payload.username ?? null,
        database: payload.database ?? null,
        apiKey: nextApiKey,
      },
      update: {
        ...(payload.isEnabled !== undefined
          ? { isEnabled: payload.isEnabled }
          : {}),
        ...(payload.baseUrl !== undefined ? { baseUrl: payload.baseUrl } : {}),
        ...(payload.username !== undefined
          ? { username: payload.username }
          : {}),
        ...(payload.database !== undefined
          ? { database: payload.database }
          : {}),
        ...(payload.apiKey !== undefined ? { apiKey: nextApiKey } : {}),
      },
    });

    await cacheService.delByPrefix("repo:");
    return formatIntegration(saved);
  },

  async testOdooConnection(): Promise<OdooTestResultDTO> {
    const odoo = await prisma.integrationSetting.findUnique({
      where: { provider: "odoo" },
    });

    if (!odoo?.baseUrl) {
      throw new Error400("Odoo URL is not configured yet");
    }

    const endpoint = `${odoo.baseUrl.replace(/\/+$/, "")}/jsonrpc`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "call",
          params: {
            service: "common",
            method: "version",
            args: [],
          },
          id: 1,
        }),
      });

      if (!response.ok) {
        errorLogsService.recordAsync({
          source: "integration",
          level: "error",
          statusCode: response.status,
          path: endpoint,
          message: `Odoo server returned HTTP ${response.status}`,
        });
        return {
          connected: false,
          message: `Odoo server returned HTTP ${response.status}`,
        };
      }

      const json = (await response.json()) as {
        result?: { server_version?: string };
      };

      let dbHint = "";
      try {
        const dbRes = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            method: "call",
            params: { service: "db", method: "list", args: [] },
            id: 2,
          }),
        });
        if (dbRes.ok) {
          const dbJson = (await dbRes.json()) as { result?: string[] };
          if (Array.isArray(dbJson.result) && dbJson.result.length > 0) {
            dbHint = ` • DB tersedia: ${dbJson.result.join(", ")}`;
          }
        }
      } catch {
        // list_db may be disabled on Odoo server
      }

      await prisma.integrationSetting.update({
        where: { provider: "odoo" },
        data: { lastSyncedAt: new Date() },
      });

      return {
        connected: true,
        serverVersion: json.result?.server_version ?? "Odoo",
        message: `Connected to Odoo JSON-RPC endpoint${dbHint}`,
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to reach Odoo URL";
      errorLogsService.recordAsync({
        source: "integration",
        level: "error",
        path: endpoint,
        message: `Odoo connection error: ${msg}`,
        stack: error instanceof Error ? (error.stack ?? null) : null,
      });
      return {
        connected: false,
        message: msg,
      };
    }
  },

  async testGeminiConnection(): Promise<{
    connected: boolean;
    model?: string;
    message: string;
  }> {
    const cfg = await this.getGeminiConfig();
    if (!cfg.apiKey) {
      throw new Error400("Gemini AI Studio API Key is not configured yet");
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with OK" }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        const msg = `Gemini API returned HTTP ${res.status}: ${errBody.slice(0, 140)}`;
        errorLogsService.recordAsync({
          source: "integration",
          level: "error",
          statusCode: res.status,
          path: "gemini:generateContent",
          message: msg,
        });
        return {
          connected: false,
          model: cfg.model,
          message: msg,
        };
      }

      await prisma.integrationSetting.update({
        where: { provider: "gemini" },
        data: { lastSyncedAt: new Date() },
      });

      return {
        connected: true,
        model: cfg.model,
        message: `Connected to Google AI Studio (${cfg.model})`,
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to reach Gemini API";
      errorLogsService.recordAsync({
        source: "integration",
        level: "error",
        path: "gemini:generateContent",
        message: `Gemini connection error: ${msg}`,
        stack: error instanceof Error ? (error.stack ?? null) : null,
      });
      return {
        connected: false,
        model: cfg.model,
        message: msg,
      };
    }
  },

  async testDiscordConnection(): Promise<{
    connected: boolean;
    message: string;
  }> {
    const cfg = await this.getDiscordConfig();
    if (!cfg.webhookUrl) {
      throw new Error400("Discord Webhook URL is not configured yet");
    }

    try {
      const res = await fetch(cfg.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cfg.botName,
          content: cfg.mentionTag || undefined,
          embeds: [
            {
              title: "🔔 Qulls System — Test Notifikasi Discord",
              description:
                "Integrasi Discord berhasil terhubung! Notifikasi Keuangan Kakeibo, Error Sistem, dan Pesan Masuk akan dikirim ke channel ini.",
              color: 0x4f46e5,
              fields: [
                {
                  name: "Channel Aktif",
                  value: cfg.channels.join(", ") || "all",
                  inline: true,
                },
              ],
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return {
          connected: false,
          message: `Discord webhook returned HTTP ${res.status}: ${errText.slice(0, 120)}`,
        };
      }

      await prisma.integrationSetting.update({
        where: { provider: "discord" },
        data: { lastSyncedAt: new Date() },
      });

      return {
        connected: true,
        message: "Test notification sent to Discord channel",
      };
    } catch (error) {
      return {
        connected: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to reach Discord webhook",
      };
    }
  },

  async testGoogleCalendarConnection(): Promise<{
    connected: boolean;
    eventCount?: number;
    message: string;
  }> {
    const cfg = await this.getGoogleCalendarConfig();
    if (!cfg.icsUrl) {
      throw new Error400("Google Calendar ICS URL is not configured yet");
    }

    try {
      const res = await fetch(cfg.icsUrl);
      if (!res.ok) {
        return {
          connected: false,
          message: `Google Calendar returned HTTP ${res.status}`,
        };
      }
      const body = await res.text();
      if (!body.includes("BEGIN:VCALENDAR")) {
        return {
          connected: false,
          message: "URL is not a valid iCalendar (.ics) feed",
        };
      }
      const count = (body.match(/BEGIN:VEVENT/g) ?? []).length;

      await prisma.integrationSetting.update({
        where: { provider: "google_calendar" },
        data: { lastSyncedAt: new Date() },
      });

      return {
        connected: true,
        eventCount: count,
        message: `Connected to Google Calendar (${count} events found)`,
      };
    } catch (error) {
      return {
        connected: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to reach Google Calendar ICS URL",
      };
    }
  },
};
