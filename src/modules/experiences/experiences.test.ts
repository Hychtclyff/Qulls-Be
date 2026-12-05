import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  experience: {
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

const now = new Date("2026-05-01T10:00:00.000Z");
const sampleExp = {
  id: 1,
  company: "Acme Corp",
  roleId: "System Architect",
  roleEn: "System Architect",
  period: "2024 - Present",
  jobType: "Full-time",
  logoUrl: null,
  descId: "Merancang sistem",
  descEn: "Designing systems",
  createdAt: now,
  updatedAt: now,
};

describe("Experiences Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /experiences and returns 404 when missing", async () => {
    mockPrisma.experience.findMany.mockResolvedValue([sampleExp]);
    mockPrisma.experience.findUnique.mockResolvedValue(null);

    const app = await buildUp(TEST_ENV);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/experiences",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data).toHaveLength(1);

    const missingRes = await app.inject({
      method: "GET",
      url: "/api/v1/experiences/999",
    });
    expect(missingRes.statusCode).toBe(404);

    await app.close();
  });

  it("enforces 401 on mutations and supports authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/experiences",
          payload: {
            company: "Acme",
            roleId: "Engineer",
            roleEn: "Engineer",
            period: "2024",
          },
        })
      ).statusCode,
    ).toBe(401);

    const token = app.jwt.sign({ username: "admin", role: "admin" });
    mockPrisma.experience.create.mockResolvedValueOnce(sampleExp);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/experiences",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        company: "Acme Corp",
        roleId: "System Architect",
        roleEn: "System Architect",
        period: "2024 - Present",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.company).toBe("Acme Corp");

    await app.close();
  });
});
