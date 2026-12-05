import type { VisitorLog } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import type {
  ListVisitorLogsQuery,
  TrackVisitorBody,
} from "./visitorLogs.schema.js";

function parseUserAgent(ua: string) {
  const lower = ua.toLowerCase();
  const device = /ipad|tablet/.test(lower)
    ? "tablet"
    : /mobi|android|iphone/.test(lower)
      ? "mobile"
      : "desktop";

  const browser = lower.includes("edg/")
    ? "Edge"
    : lower.includes("chrome/") && !lower.includes("edg/")
      ? "Chrome"
      : lower.includes("firefox/")
        ? "Firefox"
        : lower.includes("safari/") && !lower.includes("chrome/")
          ? "Safari"
          : "Other";

  const os = lower.includes("windows")
    ? "Windows"
    : lower.includes("android")
      ? "Android"
      : lower.includes("iphone") || lower.includes("ipad")
        ? "iOS"
        : lower.includes("mac os")
          ? "macOS"
          : lower.includes("linux")
            ? "Linux"
            : "Other";

  return { device, browser, os };
}

function formatVisitorLog(row: VisitorLog) {
  return {
    id: row.id,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    device: row.device,
    browser: row.browser,
    os: row.os,
    path: row.path,
    referrer: row.referrer,
    locale: row.locale,
    createdAt: row.createdAt.toISOString(),
  };
}

export const visitorLogsService = {
  async track(
    body: TrackVisitorBody,
    ipAddress: string | null,
    userAgent: string | null,
  ) {
    const parsed = parseUserAgent(userAgent ?? "");
    const created = await prisma.visitorLog.create({
      data: {
        ipAddress: ipAddress ? ipAddress.slice(0, 64) : null,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        device: parsed.device,
        browser: parsed.browser,
        os: parsed.os,
        path: body.path?.trim() || "/",
        referrer: body.referrer?.trim() || null,
        locale: body.locale?.trim() || null,
      },
    });
    return formatVisitorLog(created);
  },

  async list(query: ListVisitorLogsQuery) {
    const where: { device?: string } = {};
    if (query.device && query.device !== "all") {
      where.device = query.device;
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      items,
      totalVisits,
      todayVisits,
      desktopCount,
      mobileCount,
      allForStats,
    ] = await Promise.all([
      prisma.visitorLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: query.limit ?? 120,
      }),
      prisma.visitorLog.count(),
      prisma.visitorLog.count({
        where: { createdAt: { gte: startOfDay } },
      }),
      prisma.visitorLog.count({ where: { device: "desktop" } }),
      prisma.visitorLog.count({ where: { device: "mobile" } }),
      prisma.visitorLog.findMany({
        select: { ipAddress: true, path: true },
        take: 2000,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const uniqueIpSet = new Set(
      allForStats
        .map((r) => r.ipAddress)
        .filter((ip): ip is string => Boolean(ip)),
    );
    const pathCounts = new Map<string, number>();
    for (const row of allForStats) {
      pathCounts.set(row.path, (pathCounts.get(row.path) ?? 0) + 1);
    }
    const topPaths = Array.from(pathCounts.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      items: items.map(formatVisitorLog),
      summary: {
        totalVisits,
        uniqueVisitors: uniqueIpSet.size,
        todayVisits,
        desktopCount,
        mobileCount,
        topPaths,
      },
    };
  },

  async clear(): Promise<{ deletedCount: number }> {
    const res = await prisma.visitorLog.deleteMany({});
    return { deletedCount: res.count };
  },
};
