import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateProjectBody,
  ListProjectsQuery,
  UpdateProjectBody,
} from "./projects.schema.js";
import type { ProjectDTO, ProjectRepositoryItemDTO } from "./projects.type.js";

const projectWithSkillsInclude = {
  skills: {
    include: {
      skill: {
        include: {
          category: true,
        },
      },
    },
  },
} satisfies Prisma.ProjectInclude;

export type ProjectWithSkills = Prisma.ProjectGetPayload<{
  include: typeof projectWithSkillsInclude;
}>;

function parseRepositories(raw: unknown): ProjectRepositoryItemDTO[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object",
    )
    .map((item) => ({
      label: typeof item.label === "string" ? item.label : "Repository",
      repoUrl: typeof item.repoUrl === "string" ? item.repoUrl : "",
      githubRepoId:
        typeof item.githubRepoId === "string" ? item.githubRepoId : null,
      stars: typeof item.stars === "number" ? item.stars : 0,
      forks: typeof item.forks === "number" ? item.forks : 0,
      language: typeof item.language === "string" ? item.language : null,
      topics: Array.isArray(item.topics)
        ? item.topics.filter((t): t is string => typeof t === "string")
        : [],
      lastPushedAt:
        typeof item.lastPushedAt === "string" ? item.lastPushedAt : null,
    }))
    .filter((item) => Boolean(item.repoUrl));
}

export function formatProject(project: ProjectWithSkills): ProjectDTO {
  return {
    id: project.id,
    titleId: project.titleId,
    titleEn: project.titleEn,
    descId: project.descId,
    descEn: project.descEn,
    articleContent: project.articleContent ?? null,
    keywords: project.keywords ?? [],
    imageUrl: project.imageUrl,
    galleryImages: project.galleryImages ?? [],
    demoUrl: project.demoUrl,
    demoVideoUrl: project.demoVideoUrl ?? null,
    repoUrl: project.repoUrl,
    repositories: parseRepositories(project.repositories),
    experienceId: project.experienceId,
    developmentMethods: project.developmentMethods,
    githubRepoId: project.githubRepoId,
    githubStars: project.githubStars,
    githubForks: project.githubForks,
    githubLanguage: project.githubLanguage,
    githubTopics: project.githubTopics,
    lastPushedAt: project.lastPushedAt
      ? project.lastPushedAt.toISOString()
      : null,
    isOpenSource: project.isOpenSource,
    status: project.status,
    progress: project.progress,
    priority: project.priority,
    isFeatured: project.isFeatured,
    public: project.public,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    techStack: project.skills.map((ps) => ({
      id: ps.skill.id,
      name: ps.skill.name,
      category: ps.skill.category?.name ?? "Uncategorized",
      iconName: ps.skill.iconName,
      imageUrl: ps.skill.imageUrl,
    })),
  };
}

async function assertSkillsExist(
  tx: Prisma.TransactionClient,
  skillIds: number[],
): Promise<number[]> {
  const uniqueIds = [...new Set(skillIds)];
  if (uniqueIds.length === 0) {
    return [];
  }

  const found = await tx.skill.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true },
  });

  if (found.length !== uniqueIds.length) {
    throw new Error400("One or more skillIds do not exist");
  }

  return uniqueIds;
}

export const projectsService = {
  async list(query: ListProjectsQuery): Promise<ProjectDTO[]> {
    const where: Prisma.ProjectWhereInput = {
      ...(query.publicOnly ? { public: true } : {}),
      ...(query.featuredOnly ? { isFeatured: true } : {}),
    };

    const items = await prisma.project.findMany({
      where,
      orderBy: { id: "desc" },
      include: projectWithSkillsInclude,
    });

    return items.map(formatProject);
  },

  async getById(id: number): Promise<ProjectDTO> {
    const item = await prisma.project.findUnique({
      where: { id },
      include: projectWithSkillsInclude,
    });

    if (!item) {
      throw new Error404("Project not found");
    }

    return formatProject(item);
  },

  async create(payload: CreateProjectBody): Promise<ProjectDTO> {
    const { skillIds, repositories, ...rest } = payload;
    const primaryRepo = repositories?.[0];
    const normalizedRest = {
      ...rest,
      ...(primaryRepo && !rest.repoUrl
        ? {
            repoUrl: primaryRepo.repoUrl,
            githubRepoId: rest.githubRepoId ?? primaryRepo.githubRepoId ?? null,
            githubStars: rest.githubStars || primaryRepo.stars,
            githubForks: rest.githubForks || primaryRepo.forks,
            githubLanguage: rest.githubLanguage ?? primaryRepo.language ?? null,
            githubTopics:
              rest.githubTopics.length > 0
                ? rest.githubTopics
                : primaryRepo.topics,
            lastPushedAt:
              rest.lastPushedAt ??
              (primaryRepo.lastPushedAt
                ? new Date(primaryRepo.lastPushedAt)
                : null),
          }
        : {}),
    };
    const projectData = {
      ...omitUndefined(normalizedRest),
      ...(repositories !== undefined
        ? { repositories: repositories as unknown as Prisma.InputJsonValue }
        : {}),
    };

    const created = await prisma.$transaction(async (tx) => {
      const uniqueSkillIds =
        skillIds !== undefined ? await assertSkillsExist(tx, skillIds) : [];

      return tx.project.create({
        data: {
          ...projectData,
          ...(uniqueSkillIds.length > 0
            ? {
                skills: {
                  create: uniqueSkillIds.map((skillId) => ({ skillId })),
                },
              }
            : {}),
        },
        include: projectWithSkillsInclude,
      });
    });

    await cacheService.delByPrefix("portfolio:");
    return formatProject(created);
  },

  async update(id: number, payload: UpdateProjectBody): Promise<ProjectDTO> {
    const { skillIds, repositories, ...rest } = payload;
    const primaryRepo = repositories?.[0];
    const normalizedRest = {
      ...rest,
      ...(repositories !== undefined
        ? {
            repoUrl: rest.repoUrl ?? primaryRepo?.repoUrl ?? null,
            githubRepoId:
              rest.githubRepoId ?? primaryRepo?.githubRepoId ?? null,
            githubStars: rest.githubStars ?? primaryRepo?.stars ?? 0,
            githubForks: rest.githubForks ?? primaryRepo?.forks ?? 0,
            githubLanguage:
              rest.githubLanguage ?? primaryRepo?.language ?? null,
            githubTopics: rest.githubTopics ?? primaryRepo?.topics ?? [],
            lastPushedAt:
              rest.lastPushedAt ??
              (primaryRepo?.lastPushedAt
                ? new Date(primaryRepo.lastPushedAt)
                : null),
          }
        : {}),
    };
    const projectData = {
      ...omitUndefined(normalizedRest),
      ...(repositories !== undefined
        ? { repositories: repositories as unknown as Prisma.InputJsonValue }
        : {}),
    };

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.project.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!existing) {
        throw new Error404("Project not found");
      }

      if (skillIds !== undefined) {
        const uniqueSkillIds = await assertSkillsExist(tx, skillIds);
        await tx.projectSkill.deleteMany({
          where: { projectId: id },
        });
        if (uniqueSkillIds.length > 0) {
          await tx.projectSkill.createMany({
            data: uniqueSkillIds.map((skillId) => ({
              projectId: id,
              skillId,
            })),
          });
        }
      }

      return tx.project.update({
        where: { id },
        data: projectData,
        include: projectWithSkillsInclude,
      });
    });

    await cacheService.delByPrefix("portfolio:");
    return formatProject(updated);
  },

  async remove(id: number): Promise<ProjectDTO> {
    const existing = await prisma.project.findUnique({
      where: { id },
      include: projectWithSkillsInclude,
    });

    if (!existing) {
      throw new Error404("Project not found");
    }

    const formatted = formatProject(existing);

    await prisma.project.delete({
      where: { id },
    });

    await cacheService.delByPrefix("portfolio:");
    return formatted;
  },
};
