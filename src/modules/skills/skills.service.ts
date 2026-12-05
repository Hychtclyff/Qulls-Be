import type { Skill, SkillCategory } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateSkillBody,
  CreateSkillCategoryBody,
  UpdateSkillBody,
  UpdateSkillCategoryBody,
} from "./skills.schema.js";
import type { SkillCategoryDTO, SkillDTO } from "./skills.type.js";

type SkillWithCategory = Skill & { category: SkillCategory | null };

function formatSkill(skill: SkillWithCategory): SkillDTO {
  return {
    id: skill.id,
    name: skill.name,
    categoryId: skill.categoryId,
    category: skill.category?.name ?? "Uncategorized",
    iconName: skill.iconName,
    imageUrl: skill.imageUrl,
    proficiency: skill.proficiency,
  };
}

function formatCategory(cat: SkillCategory): SkillCategoryDTO {
  return {
    id: cat.id,
    name: cat.name,
    iconName: cat.iconName,
  };
}

export const skillsService = {
  async list(): Promise<SkillDTO[]> {
    const items = await prisma.skill.findMany({
      orderBy: [{ categoryId: "asc" }, { name: "asc" }],
      include: { category: true },
    });
    return items.map(formatSkill);
  },

  async getById(id: number): Promise<SkillDTO> {
    const item = await prisma.skill.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!item) {
      throw new Error404("Skill not found");
    }
    return formatSkill(item);
  },

  async create(payload: CreateSkillBody): Promise<SkillDTO> {
    if (payload.categoryId !== undefined && payload.categoryId !== null) {
      const cat = await prisma.skillCategory.findUnique({
        where: { id: payload.categoryId },
      });
      if (!cat) {
        throw new Error404("Skill category not found");
      }
    }

    const existing = await prisma.skill.findUnique({
      where: { name: payload.name },
    });
    if (existing) {
      throw new Error400("Skill name already exists");
    }

    const data = omitUndefined(payload);
    const created = await prisma.skill.create({
      data,
      include: { category: true },
    });
    return formatSkill(created);
  },

  async update(id: number, payload: UpdateSkillBody): Promise<SkillDTO> {
    const existing = await prisma.skill.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Skill not found");
    }

    if (payload.categoryId !== undefined && payload.categoryId !== null) {
      const cat = await prisma.skillCategory.findUnique({
        where: { id: payload.categoryId },
      });
      if (!cat) {
        throw new Error404("Skill category not found");
      }
    }

    const data = omitUndefined(payload);
    const updated = await prisma.skill.update({
      where: { id },
      data,
      include: { category: true },
    });
    return formatSkill(updated);
  },

  async remove(id: number): Promise<SkillDTO> {
    const existing = await prisma.skill.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!existing) {
      throw new Error404("Skill not found");
    }

    const deleted = await prisma.skill.delete({
      where: { id },
      include: { category: true },
    });
    return formatSkill(deleted);
  },

  async listCategories(): Promise<SkillCategoryDTO[]> {
    const items = await prisma.skillCategory.findMany({
      orderBy: { name: "asc" },
    });
    return items.map(formatCategory);
  },

  async createCategory(
    payload: CreateSkillCategoryBody,
  ): Promise<SkillCategoryDTO> {
    const existing = await prisma.skillCategory.findUnique({
      where: { name: payload.name },
    });
    if (existing) {
      throw new Error400("Skill category already exists");
    }

    const created = await prisma.skillCategory.create({
      data: omitUndefined(payload),
    });
    return formatCategory(created);
  },

  async updateCategory(
    id: number,
    payload: UpdateSkillCategoryBody,
  ): Promise<SkillCategoryDTO> {
    const existing = await prisma.skillCategory.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Skill category not found");
    }

    const updated = await prisma.skillCategory.update({
      where: { id },
      data: omitUndefined(payload),
    });
    return formatCategory(updated);
  },

  async removeCategory(id: number): Promise<SkillCategoryDTO> {
    const existing = await prisma.skillCategory.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Skill category not found");
    }

    const deleted = await prisma.skillCategory.delete({ where: { id } });
    return formatCategory(deleted);
  },
};
