import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../src/config/app.js";

const { mockPrisma } = vi.hoisted(() => {
  const tx = {
    skill: { findMany: vi.fn() },
    project: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    projectSkill: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  return {
    mockPrisma: {
      profile: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      socialLink: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      skill: {
        findMany: vi.fn(),
      },
      project: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        delete: vi.fn(),
      },
      experience: {
        findMany: vi.fn(),
      },
      education: {
        findMany: vi.fn(),
      },
      certification: {
        findMany: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    },
  };
});

vi.mock("../../src/lib/db.js", () => ({
  prisma: mockPrisma,
}));

const TEST_ENV = {
  NODE_ENV: "test",
  JWT_SECRET: "acceptance-test-jwt-secret-key-2026",
  FRONTEND_ORIGIN: "http://localhost:3000,https://qulls.id",
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "acceptance-admin-password",
};

const EXPECTED_MODELS = [
  "Profile",
  "SocialLink",
  "SkillCategory",
  "Skill",
  "Experience",
  "Education",
  "CertificateIssuer",
  "Certification",
  "Project",
  "ProjectSkill",
  "ContactMessage",
  "IntegrationSetting",
  "Task",
  "Schedule",
  "FinanceAccount",
  "FinanceTransaction",
  "FinanceWishlist",
  "FinanceRecurring",
  "ErrorLog",
  "VisitorLog",
];

const FORBIDDEN_DRIZZLE_TYPEBOX_DEPS = [
  "drizzle-orm",
  "drizzle-kit",
  "drizzle-typebox",
  "@sinclair/typebox",
  "@fastify/type-provider-typebox",
];

const BACKEND_ROOT = path.resolve(import.meta.dirname, "../..");

function assertCamelCaseKeys(obj: unknown, pathPrefix = "root"): void {
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      assertCamelCaseKeys(item, `${pathPrefix}[${index}]`);
    });
    return;
  }

  if (obj !== null && typeof obj === "object") {
    for (const [key, value] of Object.entries(obj)) {
      expect(
        key.includes("_"),
        `Expected camelCase key at ${pathPrefix}.${key}, found underscore`,
      ).toBe(false);
      assertCamelCaseKeys(value, `${pathPrefix}.${key}`);
    }
  }
}

describe("Phase 0 & Phase 1 Backend Acceptance Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("1. Schema & Package Verification", () => {
    it("has zero Drizzle or TypeBox dependencies in Qulls-Be/package.json", () => {
      const pkgPath = path.join(BACKEND_ROOT, "package.json");
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };

      const allDepNames = new Set([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]);

      for (const forbidden of FORBIDDEN_DRIZZLE_TYPEBOX_DEPS) {
        expect(allDepNames.has(forbidden)).toBe(false);
      }

      expect(pkg.dependencies?.["@prisma/client"]).toBeDefined();
      expect(pkg.dependencies?.["fastify-type-provider-zod"]).toBeDefined();
      expect(pkg.dependencies?.["zod"]).toBeDefined();
      expect(pkg.devDependencies?.["prisma"]).toBeDefined();
    });

    it("defines expected MVP + Phase 4 models in prisma/schema.prisma", () => {
      const schemaPath = path.join(BACKEND_ROOT, "prisma", "schema.prisma");
      const schemaContent = fs.readFileSync(schemaPath, "utf8");

      const modelNames = Array.from(
        schemaContent.matchAll(/^\s*model\s+([A-Za-z0-9_]+)\s+\{/gm),
      ).map((match) => match[1]);

      expect(modelNames).toHaveLength(EXPECTED_MODELS.length);
      expect(new Set(modelNames)).toEqual(new Set(EXPECTED_MODELS));
    });
  });

  describe("2. Security Headers & Origin-Restricted CORS", () => {
    it("sets Helmet security headers and allows configured origins while omitting disallowed origins", async () => {
      const app = await buildUp(TEST_ENV);

      const allowedLocal = await app.inject({
        method: "GET",
        url: "/api/v1/",
        headers: { origin: "http://localhost:3000" },
      });
      expect(allowedLocal.statusCode).toBe(200);
      expect(allowedLocal.headers["x-content-type-options"]).toBe("nosniff");
      expect(allowedLocal.headers["x-frame-options"]).toBeDefined();
      expect(allowedLocal.headers["access-control-allow-origin"]).toBe(
        "http://localhost:3000",
      );

      const allowedProd = await app.inject({
        method: "GET",
        url: "/api/v1/",
        headers: { origin: "https://qulls.id" },
      });
      expect(allowedProd.statusCode).toBe(200);
      expect(allowedProd.headers["access-control-allow-origin"]).toBe(
        "https://qulls.id",
      );

      const disallowed = await app.inject({
        method: "GET",
        url: "/api/v1/",
        headers: { origin: "https://attacker.example.com" },
      });
      expect(disallowed.statusCode).toBe(200);
      expect(disallowed.headers["x-content-type-options"]).toBe("nosniff");
      expect(disallowed.headers["access-control-allow-origin"]).toBeUndefined();

      await app.close();
    });
  });

  describe("3. Admin Authentication (/api/v1/auth/login & /api/v1/auth/me)", () => {
    it("returns 200 + JWT on valid credentials and authorizes /auth/me", async () => {
      const app = await buildUp(TEST_ENV);

      const loginRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: {
          username: "admin",
          password: "acceptance-admin-password",
        },
      });

      expect(loginRes.statusCode).toBe(200);
      const loginJson = loginRes.json();
      expect(loginJson.success).toBe(true);
      expect(loginJson.message).toBe("Login successful");
      expect(typeof loginJson.data.token).toBe("string");
      expect(loginJson.data.token.split(".")).toHaveLength(3);
      expect(loginJson.data.user).toEqual({
        username: "admin",
        role: "admin",
      });

      const meRes = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: {
          authorization: `Bearer ${loginJson.data.token}`,
        },
      });

      expect(meRes.statusCode).toBe(200);
      expect(meRes.json()).toEqual({
        success: true,
        message: "Authenticated",
        data: { username: "admin", role: "admin" },
      });

      await app.close();
    });

    it("returns 401 { success: false, message } for invalid credentials including different lengths", async () => {
      const app = await buildUp(TEST_ENV);

      const shortCredsRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { username: "a", password: "b" },
      });
      expect(shortCredsRes.statusCode).toBe(401);
      expect(shortCredsRes.json()).toEqual({
        success: false,
        message: "Invalid username or password",
      });

      const longCredsRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: {
          username: "very-long-invalid-admin-username",
          password: "very-long-invalid-admin-password-value",
        },
      });
      expect(longCredsRes.statusCode).toBe(401);
      expect(longCredsRes.json()).toEqual({
        success: false,
        message: "Invalid username or password",
      });

      await app.close();
    });

    it("returns 400 { success: false, message, errors } for missing login fields", async () => {
      const app = await buildUp(TEST_ENV);

      const missingRes = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: {},
      });

      expect(missingRes.statusCode).toBe(400);
      const body = missingRes.json();
      expect(body.success).toBe(false);
      expect(typeof body.message).toBe("string");
      expect(Array.isArray(body.errors)).toBe(true);
      expect(body.errors.length).toBeGreaterThan(0);

      await app.close();
    });

    it("returns 401 on GET /api/v1/auth/me without a valid token", async () => {
      const app = await buildUp(TEST_ENV);

      const noAuthRes = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
      });
      expect(noAuthRes.statusCode).toBe(401);
      expect(noAuthRes.json()).toEqual({
        success: false,
        message: "Unauthorized",
      });

      const badAuthRes = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: { authorization: "Bearer invalid.jwt.token" },
      });
      expect(badAuthRes.statusCode).toBe(401);
      expect(badAuthRes.json()).toEqual({
        success: false,
        message: "Unauthorized",
      });

      await app.close();
    });
  });

  describe("4. 401 Auth Guard Enforcement Across ALL Mutation Routes", () => {
    const protectedMutations: Array<{
      method: "POST" | "PATCH" | "DELETE";
      url: string;
      payload?: Record<string, unknown>;
    }> = [
      {
        method: "POST",
        url: "/api/v1/profile",
        payload: {
          fullName: "Admin",
          roleId: "Developer",
          roleEn: "Developer",
          email: "admin@example.com",
        },
      },
      {
        method: "PATCH",
        url: "/api/v1/profile/1",
        payload: { fullName: "Admin Updated" },
      },
      {
        method: "DELETE",
        url: "/api/v1/profile/1",
      },
      {
        method: "POST",
        url: "/api/v1/social",
        payload: {
          profileId: 1,
          name: "GitHub",
          url: "https://github.com/qulls",
          iconName: "Github",
        },
      },
      {
        method: "PATCH",
        url: "/api/v1/social/1",
        payload: { name: "GitLab" },
      },
      {
        method: "DELETE",
        url: "/api/v1/social/1",
      },
      {
        method: "POST",
        url: "/api/v1/projects",
        payload: { titleId: "Judul", titleEn: "Title" },
      },
      {
        method: "PATCH",
        url: "/api/v1/projects/1",
        payload: { titleEn: "Updated Title" },
      },
      {
        method: "DELETE",
        url: "/api/v1/projects/1",
      },
    ];

    it.each(protectedMutations)(
      "rejects $method $url with 401 without valid JWT",
      async ({ method, url, payload }) => {
        const app = await buildUp(TEST_ENV);

        const missingTokenRes = await app.inject({
          method,
          url,
          ...(payload ? { payload } : {}),
        });
        expect(missingTokenRes.statusCode).toBe(401);
        expect(missingTokenRes.json()).toEqual({
          success: false,
          message: "Unauthorized",
        });

        const invalidTokenRes = await app.inject({
          method,
          url,
          headers: { authorization: "Bearer tampered.token.payload" },
          ...(payload ? { payload } : {}),
        });
        expect(invalidTokenRes.statusCode).toBe(401);
        expect(invalidTokenRes.json()).toEqual({
          success: false,
          message: "Unauthorized",
        });

        await app.close();
      },
    );
  });

  describe("5. Public Portfolio Summary (/api/v1/portofolio/summary)", () => {
    it("returns 200 publicly with strict camelCase keys, ISO timestamps, and techStack without raw skills pivot", async () => {
      const createdAt = new Date("2026-01-10T08:00:00.000Z");
      const updatedAt = new Date("2026-06-01T12:30:00.000Z");
      const lastPushedAt = new Date("2026-05-20T09:15:00.000Z");

      mockPrisma.profile.findFirst.mockResolvedValue({
        id: 1,
        fullName: "Yudriqul Aulia",
        roleId: "Insinyur Perangkat Lunak",
        roleEn: "Software Engineer",
        level: "50",
        aboutId: "Tentang saya",
        aboutEn: "About me",
        imageUrl: "https://example.com/avatar.jpg",
        email: "yudriqul@example.com",
        location: "Indonesia",
        cvUrl: "https://example.com/cv.pdf",
        createdAt,
        updatedAt,
        socialLinks: [
          {
            id: 1,
            profileId: 1,
            name: "GitHub",
            handle: "@yudriqul",
            url: "https://github.com/yudriqul",
            iconName: "Github",
            bgColor: "#18181b",
            createdAt,
            updatedAt,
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
          proficiency: 95,
          category: { id: 1, name: "Core Stack", iconName: "Layers" },
        },
      ]);

      mockPrisma.project.findMany.mockResolvedValue([
        {
          id: 5,
          titleId: "Qulls Portfolio",
          titleEn: "Qulls Portfolio",
          descId: "Portofolio pribadi",
          descEn: "Personal portfolio",
          imageUrl: "https://example.com/project.png",
          demoUrl: "https://qulls.id",
          experienceId: 1,
          developmentMethods: ["Agile", "TDD"],
          repoUrl: "https://github.com/yudriqul/qulls-porto",
          githubRepoId: "12345",
          githubStars: 12,
          githubForks: 2,
          githubLanguage: "TypeScript",
          githubTopics: ["fastify", "nextjs", "prisma"],
          lastPushedAt,
          isOpenSource: true,
          status: "Active",
          progress: 90,
          priority: "High",
          isFeatured: true,
          public: true,
          createdAt,
          updatedAt,
          experience: {
            id: 1,
            company: "Tech Corp",
            roleId: "Engineer",
            roleEn: "Engineer",
            period: "2024 - Present",
            jobType: "Full-time",
            logoUrl: null,
            descId: null,
            descEn: null,
            createdAt,
            updatedAt,
          },
          skills: [
            {
              projectId: 5,
              skillId: 1,
              skill: {
                id: 1,
                name: "TypeScript",
                categoryId: 1,
                iconName: "Code",
                imageUrl: null,
                proficiency: 95,
                category: { id: 1, name: "Core Stack", iconName: "Layers" },
              },
            },
          ],
        },
      ]);

      mockPrisma.experience.findMany.mockResolvedValue([
        {
          id: 1,
          company: "Tech Corp",
          roleId: "Engineer",
          roleEn: "Engineer",
          period: "2024 - Present",
          jobType: "Full-time",
          logoUrl: null,
          descId: "Membangun API",
          descEn: "Building APIs",
          createdAt,
          updatedAt,
        },
      ]);

      mockPrisma.education.findMany.mockResolvedValue([
        {
          id: 1,
          school: "State University",
          degreeId: "S1 Teknik Informatika",
          degreeEn: "B.Sc. Computer Science",
          logoUrl: null,
          period: "2020 - 2024",
          descId: null,
          descEn: null,
          researchUrl: null,
          createdAt,
          updatedAt,
        },
      ]);

      mockPrisma.certification.findMany.mockResolvedValue([
        {
          id: 1,
          name: "AWS Certified Developer",
          issuerId: 1,
          year: "2025",
          url: "https://aws.amazon.com/certification",
          imageUrl: null,
          credentialId: "AWS-123",
          descId: null,
          descEn: null,
          createdAt,
          updatedAt,
          issuer: { id: 1, name: "Amazon Web Services", logoUrl: null },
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
      expect(body.message).toBe("Summary fetched successfully");

      assertCamelCaseKeys(body.data);

      expect(body.data.profile.createdAt).toBe(createdAt.toISOString());
      expect(body.data.profile.updatedAt).toBe(updatedAt.toISOString());
      expect(body.data.experiences[0].createdAt).toBe(createdAt.toISOString());
      expect(body.data.education[0].updatedAt).toBe(updatedAt.toISOString());

      const project = body.data.projects[0];
      expect(project.createdAt).toBe(createdAt.toISOString());
      expect(project.updatedAt).toBe(updatedAt.toISOString());
      expect(project.lastPushedAt).toBe(lastPushedAt.toISOString());
      expect(project.techStack).toEqual([
        {
          id: 1,
          name: "TypeScript",
          category: "Core Stack",
          iconName: "Code",
          imageUrl: null,
        },
      ]);
      expect("skills" in project).toBe(false);

      await app.close();
    });

    it("returns 404 { success: false, message } when profile is missing", async () => {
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

  describe("6. Unified { success: false, message, errors? } Error Format", () => {
    it("returns unified 400 validation errors on Zod schema failures and 404 on missing resources", async () => {
      const app = await buildUp(TEST_ENV);
      const token = app.jwt.sign({ username: "admin", role: "admin" });

      const invalidProfileRes = await app.inject({
        method: "POST",
        url: "/api/v1/profile",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          fullName: "",
          roleId: "Dev",
          roleEn: "Dev",
          email: "not-an-email",
        },
      });
      expect(invalidProfileRes.statusCode).toBe(400);
      const profileErr = invalidProfileRes.json();
      expect(profileErr.success).toBe(false);
      expect(profileErr.message).toBe("Validation failed");
      expect(Array.isArray(profileErr.errors)).toBe(true);
      expect(profileErr.errors.length).toBeGreaterThanOrEqual(2);
      for (const item of profileErr.errors) {
        expect(typeof item.field).toBe("string");
        expect(typeof item.message).toBe("string");
      }

      const invalidProjectRes = await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          titleId: "Proyek",
          titleEn: "Project",
          progress: 150,
        },
      });
      expect(invalidProjectRes.statusCode).toBe(400);
      const projectErr = invalidProjectRes.json();
      expect(projectErr.success).toBe(false);
      expect(projectErr.message).toBe("Validation failed");
      expect(Array.isArray(projectErr.errors)).toBe(true);

      mockPrisma.profile.findUnique.mockResolvedValueOnce(null);
      const missingProfileRes = await app.inject({
        method: "GET",
        url: "/api/v1/profile/999",
      });
      expect(missingProfileRes.statusCode).toBe(404);
      expect(missingProfileRes.json()).toEqual({
        success: false,
        message: "Profile not found",
      });

      mockPrisma.socialLink.findUnique.mockResolvedValueOnce(null);
      const missingSocialRes = await app.inject({
        method: "GET",
        url: "/api/v1/social/999",
      });
      expect(missingSocialRes.statusCode).toBe(404);
      expect(missingSocialRes.json()).toEqual({
        success: false,
        message: "Social link not found",
      });

      mockPrisma.project.findUnique.mockResolvedValueOnce(null);
      const missingProjectRes = await app.inject({
        method: "GET",
        url: "/api/v1/projects/999",
      });
      expect(missingProjectRes.statusCode).toBe(404);
      expect(missingProjectRes.json()).toEqual({
        success: false,
        message: "Project not found",
      });

      await app.close();
    });
  });
});
