import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const { mockTx, mockPrisma } = vi.hoisted(() => {
  const tx = {
    skill: { findMany: vi.fn() },
    project: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    projectSkill: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  return {
    mockTx: tx,
    mockPrisma: {
      project: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    },
  };
});

vi.mock("../../lib/db.js", () => ({
  prisma: mockPrisma,
}));

const TEST_ENV = {
  NODE_ENV: "test",
  JWT_SECRET: "super-secret-jwt-key-for-testing",
  FRONTEND_ORIGIN: "http://localhost:3000",
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "secret-password-123",
};

const now = new Date("2026-05-01T10:00:00.000Z");

const sampleProject = {
  id: 1,
  titleId: "Proyek Uji",
  titleEn: "Test Project",
  descId: "Deskripsi",
  descEn: "Description",
  imageUrl: null,
  demoUrl: null,
  experienceId: null,
  developmentMethods: ["Agile"],
  repoUrl: "https://github.com/yudriqul/test",
  githubRepoId: null,
  githubStars: 0,
  githubForks: 0,
  githubLanguage: "TypeScript",
  githubTopics: ["vitest"],
  lastPushedAt: null,
  isOpenSource: true,
  status: "Active",
  progress: 50,
  priority: "Medium",
  isFeatured: false,
  public: true,
  createdAt: now,
  updatedAt: now,
  skills: [
    {
      projectId: 1,
      skillId: 2,
      skill: {
        id: 2,
        name: "TypeScript",
        categoryId: 1,
        iconName: "Code",
        imageUrl: null,
        proficiency: 90,
        category: { id: 1, name: "Core Stack", iconName: "Layers" },
      },
    },
  ],
};

describe("Projects Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /projects and GET /projects/:id with formatted techStack", async () => {
    mockPrisma.project.findMany.mockResolvedValue([sampleProject]);
    mockPrisma.project.findUnique.mockResolvedValue(sampleProject);

    const app = await buildUp(TEST_ENV);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/projects",
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json();
    expect(listBody.data[0].techStack).toHaveLength(1);
    expect("skills" in listBody.data[0]).toBe(false);

    const detailRes = await app.inject({
      method: "GET",
      url: "/api/v1/projects/1",
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().data.titleEn).toBe("Test Project");

    await app.close();
  });

  it("rejects unauthenticated mutations with 401", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/projects",
          payload: { titleId: "A", titleEn: "A" },
        })
      ).statusCode,
    ).toBe(401);

    expect(
      (
        await app.inject({
          method: "PATCH",
          url: "/api/v1/projects/1",
          payload: { titleEn: "B" },
        })
      ).statusCode,
    ).toBe(401);

    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/projects/1",
        })
      ).statusCode,
    ).toBe(401);

    await app.close();
  });

  it("creates and updates project with transactional skillIds sync", async () => {
    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    mockTx.skill.findMany.mockResolvedValueOnce([{ id: 2 }]);
    mockTx.project.create.mockResolvedValueOnce(sampleProject);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/projects",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        titleId: "Proyek Uji",
        titleEn: "Test Project",
        skillIds: [2],
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.techStack[0].name).toBe("TypeScript");

    mockTx.project.findUnique.mockResolvedValueOnce({ id: 1 });
    mockTx.skill.findMany.mockResolvedValueOnce([{ id: 2 }]);
    mockTx.projectSkill.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockTx.projectSkill.createMany.mockResolvedValueOnce({ count: 1 });
    mockTx.project.update.mockResolvedValueOnce({
      ...sampleProject,
      progress: 100,
    });

    const patchRes = await app.inject({
      method: "PATCH",
      url: "/api/v1/projects/1",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        progress: 100,
        skillIds: [2],
      },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().data.progress).toBe(100);
    expect(mockTx.projectSkill.deleteMany).toHaveBeenCalledWith({
      where: { projectId: 1 },
    });
    expect(mockTx.projectSkill.createMany).toHaveBeenCalledWith({
      data: [{ projectId: 1, skillId: 2 }],
    });

    await app.close();
  });
});
