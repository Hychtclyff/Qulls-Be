import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  education: {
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
const sampleEdu = {
  id: 1,
  school: "Universitas Indonesia",
  degreeId: "S1 Teknik Informatika",
  degreeEn: "B.Sc. Computer Science",
  logoUrl: null,
  period: "2020 - 2024",
  descId: "Lulus dengan predikat pujian",
  descEn: "Graduated with honors",
  researchUrl: null,
  createdAt: now,
  updatedAt: now,
};

describe("Education Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /education", async () => {
    mockPrisma.education.findMany.mockResolvedValue([sampleEdu]);

    const app = await buildUp(TEST_ENV);
    const res = await app.inject({ method: "GET", url: "/api/v1/education" });
    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].school).toBe("Universitas Indonesia");

    await app.close();
  });

  it("enforces 401 on mutations and supports authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/education",
          payload: {
            school: "UI",
            degreeId: "S1",
            degreeEn: "BSc",
          },
        })
      ).statusCode,
    ).toBe(401);

    const token = app.jwt.sign({ username: "admin", role: "admin" });
    mockPrisma.education.create.mockResolvedValueOnce(sampleEdu);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/education",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        school: "Universitas Indonesia",
        degreeId: "S1 Teknik Informatika",
        degreeEn: "B.Sc. Computer Science",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.id).toBe(1);

    await app.close();
  });
});
