import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { Error404 } from "../../utils/http-error.js";
import { formatProject } from "../projects/projects.service.js";
import type { PortfolioSummaryDTO } from "./portfolio.type.js";

function parsePeriodScore(period: string | null | undefined): number {
  if (!period) return 0;
  const years = [...period.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) =>
    Number(m[1]),
  );
  const startYear = years[0] ?? 0;
  const isPresent = /(present|sekarang|current|saat ini|\bnow\b)/i.test(period);
  const endYear = isPresent ? 9999 : (years[years.length - 1] ?? 0);
  return endYear * 10_000 + startYear;
}

function sortByPeriodDesc<T extends { id: number; period?: string | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const scoreDiff = parsePeriodScore(b.period) - parsePeriodScore(a.period);
    return scoreDiff !== 0 ? scoreDiff : b.id - a.id;
  });
}

export const portfolioService = {
  async getSummary(): Promise<PortfolioSummaryDTO> {
    return cacheService.getOrSet("portfolio:summary", 300, async () => {
      const [
        profile,
        skills,
        projects,
        experiences,
        education,
        certifications,
      ] = await Promise.all([
        prisma.profile.findFirst({
          include: {
            socialLinks: {
              orderBy: { id: "asc" },
            },
          },
        }),
        prisma.skill.findMany({
          orderBy: [{ categoryId: "asc" }, { name: "asc" }],
          include: {
            category: true,
          },
        }),
        prisma.project.findMany({
          where: { public: true },
          orderBy: { id: "desc" },
          include: {
            experience: true,
            skills: {
              include: {
                skill: {
                  include: {
                    category: true,
                  },
                },
              },
            },
          },
        }),
        prisma.experience.findMany({
          orderBy: { id: "desc" },
        }),
        prisma.education.findMany({
          orderBy: { id: "desc" },
        }),
        prisma.certification.findMany({
          orderBy: { year: "desc" },
          include: {
            issuer: true,
          },
        }),
      ]);

      if (!profile) {
        throw new Error404("Profile Not Found! Please run seed script.");
      }

      return {
        profile: {
          id: profile.id,
          fullName: profile.fullName,
          roleId: profile.roleId,
          roleEn: profile.roleEn,
          level: profile.level,
          aboutId: profile.aboutId,
          aboutEn: profile.aboutEn,
          imageUrl: profile.imageUrl,
          email: profile.email,
          location: profile.location,
          cvUrl: profile.cvUrl,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
          socialLinks: profile.socialLinks.map((link) => ({
            id: link.id,
            profileId: link.profileId,
            name: link.name,
            handle: link.handle,
            url: link.url,
            iconName: link.iconName,
            bgColor: link.bgColor,
          })),
        },
        services: [],
        skills: skills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          categoryId: skill.categoryId,
          category: skill.category?.name ?? "Uncategorized",
          iconName: skill.iconName,
          imageUrl: skill.imageUrl,
          proficiency: skill.proficiency,
        })),
        projects: [...projects]
          .sort((a, b) => {
            if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
            const aTime = a.lastPushedAt ? a.lastPushedAt.getTime() : 0;
            const bTime = b.lastPushedAt ? b.lastPushedAt.getTime() : 0;
            if (bTime !== aTime) return bTime - aTime;
            return b.id - a.id;
          })
          .map(formatProject),
        experiences: sortByPeriodDesc(experiences).map((exp) => ({
          id: exp.id,
          company: exp.company,
          roleId: exp.roleId,
          roleEn: exp.roleEn,
          period: exp.period,
          jobType: exp.jobType,
          logoUrl: exp.logoUrl,
          descId: exp.descId,
          descEn: exp.descEn,
          createdAt: exp.createdAt.toISOString(),
          updatedAt: exp.updatedAt.toISOString(),
        })),
        education: education.map((edu) => ({
          id: edu.id,
          school: edu.school,
          degreeId: edu.degreeId,
          degreeEn: edu.degreeEn,
          logoUrl: edu.logoUrl,
          period: edu.period,
          descId: edu.descId,
          descEn: edu.descEn,
          researchUrl: edu.researchUrl,
          createdAt: edu.createdAt.toISOString(),
          updatedAt: edu.updatedAt.toISOString(),
        })),
        certifications: certifications.map((cert) => ({
          id: cert.id,
          name: cert.name,
          issuerId: cert.issuerId,
          issuer: cert.issuer?.name ?? "Unknown Issuer",
          year: cert.year,
          url: cert.url,
          imageUrl: cert.imageUrl,
          credentialId: cert.credentialId,
          descId: cert.descId,
          descEn: cert.descEn,
        })),
      };
    });
  },
};
