import { prisma } from "../../lib/db.js";
import { AppError } from "../../utils/AppError.js";
import { integrationsService } from "../integrations/integrations.service.js";

interface ParsedIcsEvent {
  uid: string;
  summary: string;
  description: string | null;
  startTime: Date;
  endTime: Date;
}

function unfoldIcsLines(raw: string): string[] {
  return raw
    .replace(/\r\n[ \t]/g, "")
    .replace(/\r/g, "")
    .split("\n");
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/<\/?(?:p|div|br|li|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseIcsDate(rawValue: string): Date | null {
  const val = rawValue.trim();
  // Format: YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
  const dtMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(val);
  if (dtMatch) {
    const [, y, m, d, hh, mm, ss, z] = dtMatch;
    const iso = `${y}-${m}-${d}T${hh}:${mm}:${ss}${z ? "Z" : ""}`;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Format: YYYYMMDD (all-day event)
  const dateMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (dateMatch) {
    const [, y, m, d] = dateMatch;
    const parsed = new Date(`${y}-${m}-${d}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

function parseIcsEvents(rawIcs: string): ParsedIcsEvent[] {
  const lines = unfoldIcsLines(rawIcs);
  const events: ParsedIcsEvent[] = [];

  let inEvent = false;
  let uid = "";
  let summary = "";
  let description: string | null = null;
  let startTime: Date | null = null;
  let endTime: Date | null = null;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      inEvent = true;
      uid = "";
      summary = "";
      description = null;
      startTime = null;
      endTime = null;
      continue;
    }

    if (line === "END:VEVENT") {
      if (inEvent && uid && summary && startTime) {
        const resolvedEnd =
          endTime && endTime.getTime() > startTime.getTime()
            ? endTime
            : new Date(startTime.getTime() + 60 * 60 * 1000);
        events.push({
          uid,
          summary: summary.slice(0, 180),
          description: description ? description.slice(0, 1000) : null,
          startTime,
          endTime: resolvedEnd,
        });
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const keyName = keyPart.split(";")[0];
    const value = line.slice(colonIdx + 1);

    if (keyName === "UID") uid = value.trim();
    else if (keyName === "SUMMARY") summary = unescapeIcsText(value);
    else if (keyName === "DESCRIPTION") {
      const clean = unescapeIcsText(value);
      description = clean || null;
    } else if (keyName === "DTSTART") startTime = parseIcsDate(value);
    else if (keyName === "DTEND") endTime = parseIcsDate(value);
  }

  return events;
}

export const googleCalendarSyncService = {
  async syncFromGoogleCalendar(): Promise<{
    fetched: number;
    created: number;
    updated: number;
  }> {
    const cfg = await integrationsService.getGoogleCalendarConfig();
    if (!cfg.isEnabled || !cfg.icsUrl) {
      throw new AppError(
        "Google Calendar belum dikonfigurasi/diaktifkan di Integrations & Sync",
        400,
      );
    }

    const normalizedUrl = cfg.icsUrl.replace(/^webcal:\/\//i, "https://");
    let res: Response;
    try {
      res = await fetch(normalizedUrl);
    } catch (err) {
      throw new AppError(
        err instanceof Error
          ? `Gagal menghubungi URL Google Calendar: ${err.message}`
          : "Gagal menghubungi URL Google Calendar",
        502,
      );
    }
    if (!res.ok) {
      throw new AppError(
        `Gagal mengambil feed Google Calendar (HTTP ${res.status})`,
        502,
      );
    }

    const rawIcs = await res.text();
    if (!rawIcs.includes("BEGIN:VCALENDAR")) {
      throw new AppError(
        "URL Google Calendar bukan format iCalendar (.ics)",
        400,
      );
    }

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);

    const parsedUserEvents = parseIcsEvents(rawIcs)
      .filter((ev) => ev.endTime.getTime() >= cutoff.getTime())
      .slice(-100)
      .map((ev) => ({ ...ev, category: cfg.defaultCategory }));

    // Also pull Indonesian National Holidays from Google's public holiday ICS feed
    const holidayEvents: (ParsedIcsEvent & { category: string })[] = [];
    try {
      const holidayRes = await fetch(
        "https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics",
      );
      if (holidayRes.ok) {
        const holidayIcs = await holidayRes.text();
        if (holidayIcs.includes("BEGIN:VCALENDAR")) {
          for (const ev of parseIcsEvents(holidayIcs)) {
            if (ev.endTime.getTime() >= cutoff.getTime()) {
              holidayEvents.push({ ...ev, category: "holiday" });
            }
          }
        }
      }
    } catch {
      // Optional holiday feed; ignore if unreachable
    }

    const parsedEvents = [...parsedUserEvents, ...holidayEvents.slice(0, 40)];

    let created = 0;
    let updated = 0;

    for (const ev of parsedEvents) {
      const existing = await prisma.schedule.findUnique({
        where: { googleEventId: ev.uid },
        select: { id: true },
      });

      if (existing) {
        await prisma.schedule.update({
          where: { id: existing.id },
          data: {
            title: ev.summary,
            description: ev.description,
            startTime: ev.startTime,
            endTime: ev.endTime,
            category: ev.category,
          },
        });
        updated += 1;
      } else {
        await prisma.schedule.create({
          data: {
            googleEventId: ev.uid,
            title: ev.summary,
            description: ev.description,
            startTime: ev.startTime,
            endTime: ev.endTime,
            category: ev.category,
          },
        });
        created += 1;
      }
    }

    await prisma.integrationSetting.update({
      where: { provider: "google_calendar" },
      data: { lastSyncedAt: new Date() },
    });

    return { fetched: parsedEvents.length, created, updated };
  },
};
