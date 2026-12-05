import type { Experience } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateExperienceBody,
  UpdateExperienceBody,
} from "./experiences.schema.js";
import type { ExperienceDTO } from "./experiences.type.js";

function formatExperience(exp: Experience): ExperienceDTO {
  return {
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
  };
}

export const experiencesService = {
  async list(): Promise<ExperienceDTO[]> {
    const items = await prisma.experience.findMany({
      orderBy: { id: "desc" },
    });
    return items.map(formatExperience);
  },

  async getById(id: number): Promise<ExperienceDTO> {
    const item = await prisma.experience.findUnique({ where: { id } });
    if (!item) {
      throw new Error404("Experience not found");
    }
    return formatExperience(item);
  },

  async create(payload: CreateExperienceBody): Promise<ExperienceDTO> {
    const created = await prisma.experience.create({
      data: omitUndefined(payload),
    });
    await cacheService.delByPrefix("portfolio:");
    return formatExperience(created);
  },

  async update(
    id: number,
    payload: UpdateExperienceBody,
  ): Promise<ExperienceDTO> {
    const existing = await prisma.experience.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Experience not found");
    }

    const updated = await prisma.experience.update({
      where: { id },
      data: omitUndefined(payload),
    });
    await cacheService.delByPrefix("portfolio:");
    return formatExperience(updated);
  },

  async remove(id: number): Promise<ExperienceDTO> {
    const existing = await prisma.experience.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Experience not found");
    }

    const deleted = await prisma.experience.delete({ where: { id } });
    await cacheService.delByPrefix("portfolio:");
    return formatExperience(deleted);
  },
};
