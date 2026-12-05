import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  skillCategory: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  skill: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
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

const sampleCategory = { id: 1, name: "Backend", iconName: "Server" };
const sampleSkill = {
  id: 1,
  name: "Fastify",
  categoryId: 1,
  iconName: "Zap",
  imageUrl: null,
  proficiency: 90,
  category: sampleCategory,
};

describe("Skills Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /skills and GET /skills/categories", async () => {
    mockPrisma.skill.findMany.mockResolvedValue([sampleSkill]);
    mockPrisma.skillCategory.findMany.mockResolvedValue([sampleCategory]);

    const app = await buildUp(TEST_ENV);

    const skillsRes = await app.inject({
      method: "GET",
      url: "/api/v1/skills",
    });
    expect(skillsRes.statusCode).toBe(200);
    expect(skillsRes.json().data[0].category).toBe("Backend");

    const catRes = await app.inject({
      method: "GET",
      url: "/api/v1/skills/categories",
    });
    expect(catRes.statusCode).toBe(200);
    expect(catRes.json().data[0].name).toBe("Backend");

    await app.close();
  });

  it("enforces 401 on mutations and supports authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/skills",
          payload: { name: "Prisma", proficiency: 85 },
        })
      ).statusCode,
    ).toBe(401);

    const token = app.jwt.sign({ username: "admin", role: "admin" });

    mockPrisma.skillCategory.findUnique.mockResolvedValueOnce(sampleCategory);
    mockPrisma.skill.findUnique.mockResolvedValueOnce(null);
    mockPrisma.skill.create.mockResolvedValueOnce(sampleSkill);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/skills",
      headers: { authorization: `Bearer ${token}` },
      payload: { name: "Fastify", categoryId: 1, proficiency: 90 },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.name).toBe("Fastify");

    await app.close();
  });
});
