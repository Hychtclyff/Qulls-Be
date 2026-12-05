import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  profile: { findFirst: vi.fn() },
  skill: { findMany: vi.fn() },
  project: { findMany: vi.fn() },
  experience: { findMany: vi.fn() },
  education: { findMany: vi.fn() },
  certification: { findMany: vi.fn() },
}));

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

describe("Portfolio Summary Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns public portfolio summary with camelCase DTO and techStack without raw skills pivot", async () => {
    const now = new Date("2026-05-01T10:00:00.000Z");

    mockPrisma.profile.findFirst.mockResolvedValue({
      id: 1,
      fullName: "Yudriqul Aulia",
      roleId: "Pengembang Fullstack",
      roleEn: "Fullstack Engineer",
      level: "50",
      aboutId: "Tentang",
      aboutEn: "About",
      imageUrl: "https://example.com/avatar.png",
      email: "yudriqul@example.com",
      location: "Indonesia",
      cvUrl: "https://example.com/cv.pdf",
      createdAt: now,
      updatedAt: now,
      socialLinks: [
        {
          id: 1,
          profileId: 1,
          name: "GitHub",
          handle: "yudriqul",
          url: "https://github.com/yudriqul",
          iconName: "Github",
          bgColor: "#111111",
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    mockPrisma.skill.findMany.mockResolvedValue([
      {
        id: 1,
        name: "TypeScript",
        categoryId: 1,
        iconName: "Code",
        imageUrl: null,
        proficiency: 90,
        category: { id: 1, name: "Core Stack", iconName: "Layers" },
      },
    ]);

    mockPrisma.project.findMany.mockResolvedValue([
      {
        id: 10,
        titleId: "Proyek A",
        titleEn: "Project A",
        descId: "Desc ID",
        descEn: "Desc EN",
        imageUrl: null,
        demoUrl: null,
        experienceId: null,
        developmentMethods: ["Agile"],
        repoUrl: "https://github.com/yudriqul/a",
        githubRepoId: null,
        githubStars: 5,
        githubForks: 1,
        githubLanguage: "TypeScript",
        githubTopics: ["fastify"],
        lastPushedAt: now,
        isOpenSource: true,
        status: "Active",
        progress: 90,
        priority: "High",
        isFeatured: true,
        public: true,
        createdAt: now,
        updatedAt: now,
        experience: null,
        skills: [
          {
            projectId: 10,
            skillId: 1,
            skill: {
              id: 1,
              name: "TypeScript",
              categoryId: 1,
              iconName: "Code",
              imageUrl: null,
              proficiency: 90,
              category: { id: 1, name: "Core Stack", iconName: "Layers" },
            },
          },
        ],
      },
    ]);

    mockPrisma.experience.findMany.mockResolvedValue([]);
    mockPrisma.education.findMany.mockResolvedValue([]);
    mockPrisma.certification.findMany.mockResolvedValue([
      {
        id: 2,
        name: "CCST",
        issuerId: 3,
        year: "2024",
        url: "https://credly.com",
        imageUrl: null,
        credentialId: "CERT-1",
        descId: null,
        descEn: null,
        createdAt: now,
        updatedAt: now,
        issuer: { id: 3, name: "Cisco", logoUrl: null },
      },
    ]);

    const app = await buildUp(TEST_ENV);
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/portofolio/summary",
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.profile.createdAt).toBe(now.toISOString());
    expect(body.data.skills[0].category).toBe("Core Stack");
    expect(body.data.certifications[0].issuer).toBe("Cisco");
    expect(body.data.projects[0].lastPushedAt).toBe(now.toISOString());
    expect(body.data.projects[0].techStack).toEqual([
      {
        id: 1,
        name: "TypeScript",
        category: "Core Stack",
        iconName: "Code",
        imageUrl: null,
      },
    ]);
    expect("skills" in body.data.projects[0]).toBe(false);

    await app.close();
  });

  it("returns 404 when profile is missing", async () => {
    mockPrisma.profile.findFirst.mockResolvedValue(null);
    mockPrisma.skill.findMany.mockResolvedValue([]);
    mockPrisma.project.findMany.mockResolvedValue([]);
    mockPrisma.experience.findMany.mockResolvedValue([]);
    mockPrisma.education.findMany.mockResolvedValue([]);
    mockPrisma.certification.findMany.mockResolvedValue([]);

    const app = await buildUp(TEST_ENV);
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/portofolio/summary",
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({
      success: false,
      message: "Profile Not Found! Please run seed script.",
    });

    await app.close();
  });
});
