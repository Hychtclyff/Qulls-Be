import { integrationsService } from "./integrations.service.js";

export type DiscordNotifyCategory = "finance" | "errors" | "contact";

export interface DiscordEmbedInput {
  category: DiscordNotifyCategory;
  title: string;
  description?: string;
  color?: number;
  fields?: { name: string; value: string; inline?: boolean }[];
}

export const discordNotifier = {
  /**
   * Sends a Discord webhook notification asynchronously without ever throwing
   * or blocking the caller. Skipped automatically during unit tests.
   */
  sendAsync(input: DiscordEmbedInput): void {
    if (process.env.NODE_ENV === "test") {
      return;
    }

    void (async () => {
      try {
        const cfg = await integrationsService.getDiscordConfig();
        if (!cfg.isEnabled || !cfg.webhookUrl) {
          return;
        }
        if (
          cfg.channels.length > 0 &&
          !cfg.channels.includes("all") &&
          !cfg.channels.includes(input.category)
        ) {
          return;
        }

        await fetch(cfg.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: cfg.botName,
            content: cfg.mentionTag || "@quls. ",
            embeds: [
              {
                title: input.title.slice(0, 250),
                description: input.description?.slice(0, 1800),
                color: input.color ?? 0x4f46e5,
                fields: input.fields?.slice(0, 10).map((f) => ({
                  name: f.name.slice(0, 120),
                  value: (f.value || "-").slice(0, 500),
                  inline: f.inline ?? true,
                })),
                timestamp: new Date().toISOString(),
              },
            ],
          }),
        });
      } catch {
        // Never throw or re-log to prevent infinite notification loops
      }
    })();
  },
};
