import type { Education } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateEducationBody,
  UpdateEducationBody,
} from "./education.schema.js";
import type { EducationDTO } from "./education.type.js";

function formatEducation(edu: Education): EducationDTO {
  return {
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
  };
}

export const educationService = {
  async list(): Promise<EducationDTO[]> {
    const items = await prisma.education.findMany({
      orderBy: { id: "desc" },
    });
    return items.map(formatEducation);
  },

  async getById(id: number): Promise<EducationDTO> {
    const item = await prisma.education.findUnique({ where: { id } });
    if (!item) {
      throw new Error404("Education entry not found");
    }
    return formatEducation(item);
  },

  async create(payload: CreateEducationBody): Promise<EducationDTO> {
    const created = await prisma.education.create({
      data: omitUndefined(payload),
    });
    return formatEducation(created);
  },

  async update(
    id: number,
    payload: UpdateEducationBody,
  ): Promise<EducationDTO> {
    const existing = await prisma.education.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Education entry not found");
    }

    const updated = await prisma.education.update({
      where: { id },
      data: omitUndefined(payload),
    });
    return formatEducation(updated);
  },

  async remove(id: number): Promise<EducationDTO> {
    const existing = await prisma.education.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Education entry not found");
    }

    const deleted = await prisma.education.delete({ where: { id } });
    return formatEducation(deleted);
  },
};
