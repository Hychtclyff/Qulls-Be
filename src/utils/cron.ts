import { prisma } from "../lib/db.js";
import { emailSyncService } from "../modules/finance/emailSync.service.js";
import { discordNotifier } from "../modules/integrations/discordNotifier.service.js";
import { integrationsService } from "../modules/integrations/integrations.service.js";
import { googleCalendarSyncService } from "../modules/schedules/googleCalendarSync.service.js";

export interface CronJobStatus {
  id: string;
  name: string;
  intervalMinutes: number;
  lastRunAt: string | null;
  lastStatus: "idle" | "ok" | "skipped" | "error";
  lastMessage: string;
}

interface InternalCronJob extends CronJobStatus {
  handler: () => Promise<string>;
}

const jobs: InternalCronJob[] = [
  {
    id: "finance-email-sync",
    name: "Auto Sync Email Transaksi (Kakeibo)",
    intervalMinutes: 30,
    lastRunAt: null,
    lastStatus: "idle",
    lastMessage: "Menunggu jadwal",
    handler: async () => {
      const cfg = await integrationsService.getEmailConfig();
      if (!cfg.isEnabled || !cfg.user || !cfg.pass) {
        return "SKIP: Email Tracker belum aktif";
      }
      const res = await emailSyncService.syncFromEmail();
      return `Scanned ${res.scanned}, Imported ${res.imported} (${res.internalTransfers} transfer internal)`;
    },
  },
  {
    id: "finance-recurring-reminder",
    name: "Pengingat Tagihan Rutin (Kakeibo -> Discord)",
    intervalMinutes: 720,
    lastRunAt: null,
    lastStatus: "idle",
    lastMessage: "Menunggu jadwal",
    handler: async () => {
      const now = new Date();
      const todayDay = now.getDate();
      const tomorrowDate = new Date(now);
      tomorrowDate.setDate(now.getDate() + 1);
      const tomorrowDay = tomorrowDate.getDate();
      const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

      const bills = await prisma.financeRecurring.findMany({
        where: { isActive: true, dueDay: { in: [todayDay, tomorrowDay] } },
      });

      const dueUnpaid = bills.filter(
        (b) =>
          !b.lastPaidAt || b.lastPaidAt.toISOString().slice(0, 7) !== curYm,
      );

      if (dueUnpaid.length === 0) {
        return "Tidak ada tagihan jatuh tempo hari ini/besok";
      }

      const lines = dueUnpaid
        .map(
          (b) =>
            `• **${b.name}** (Tgl ${b.dueDay}) — Rp ${new Intl.NumberFormat("id-ID").format(b.amount)}`,
        )
        .join("\n");

      discordNotifier.sendAsync({
        category: "finance",
        title: "⏰ Pengingat Tagihan Rutin Kakeibo",
        description: lines,
        color: 0xf59e0b,
      });

      return `Mengirim pengingat untuk ${dueUnpaid.length} tagihan jatuh tempo`;
    },
  },
  {
    id: "google-calendar-sync",
    name: "Auto Sync Google Calendar & Hari Libur",
    intervalMinutes: 360,
    lastRunAt: null,
    lastStatus: "idle",
    lastMessage: "Menunggu jadwal",
    handler: async () => {
      const cfg = await integrationsService.getGoogleCalendarConfig();
      if (!cfg.isEnabled || !cfg.icsUrl) {
        return "SKIP: Google Calendar belum aktif";
      }
      const res = await googleCalendarSyncService.syncFromGoogleCalendar();
      return `Fetched ${res.fetched} events (${res.created} new, ${res.updated} updated)`;
    },
  },
  {
    id: "log-retention-cleanup",
    name: "Pembersihan Log Lama (Error >30h, Visitor >90h)",
    intervalMinutes: 1440,
    lastRunAt: null,
    lastStatus: "idle",
    lastMessage: "Menunggu jadwal",
    handler: async () => {
      const errCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const visCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

      const [errRes, visRes] = await Promise.all([
        prisma.errorLog.deleteMany({
          where: { resolved: true, createdAt: { lt: errCutoff } },
        }),
        prisma.visitorLog.deleteMany({
          where: { createdAt: { lt: visCutoff } },
        }),
      ]);

      return `Deleted ${errRes.count} old error logs, ${visRes.count} old visitor logs`;
    },
  },
];

const timers: NodeJS.Timeout[] = [];

async function executeJob(job: InternalCronJob): Promise<CronJobStatus> {
  job.lastRunAt = new Date().toISOString();
  try {
    const msg = await job.handler();
    job.lastStatus = msg.startsWith("SKIP:") ? "skipped" : "ok";
    job.lastMessage = msg;
  } catch (err) {
    job.lastStatus = "error";
    job.lastMessage = err instanceof Error ? err.message : "Cron job failed";
  }
  return {
    id: job.id,
    name: job.name,
    intervalMinutes: job.intervalMinutes,
    lastRunAt: job.lastRunAt,
    lastStatus: job.lastStatus,
    lastMessage: job.lastMessage,
  };
}

export const cronScheduler = {
  start() {
    if (process.env.NODE_ENV === "test" || timers.length > 0) return;

    for (const job of jobs) {
      const intervalMs = job.intervalMinutes * 60 * 1000;
      const timer = setInterval(() => {
        void executeJob(job);
      }, intervalMs);
      timer.unref();
      timers.push(timer);
    }
  },

  stop() {
    while (timers.length > 0) {
      const t = timers.pop();
      if (t) clearInterval(t);
    }
  },

  listJobs(): CronJobStatus[] {
    return jobs.map((j) => ({
      id: j.id,
      name: j.name,
      intervalMinutes: j.intervalMinutes,
      lastRunAt: j.lastRunAt,
      lastStatus: j.lastStatus,
      lastMessage: j.lastMessage,
    }));
  },

  async runJobNow(id: string): Promise<CronJobStatus | null> {
    const found = jobs.find((j) => j.id === id);
    if (!found) return null;
    return executeJob(found);
  },
};
