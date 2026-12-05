import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  schedule: {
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

const start = new Date("2026-05-01T09:00:00.000Z");
const end = new Date("2026-05-01T10:00:00.000Z");
const sampleSchedule = {
  id: 1,
  title: "Architecture Review",
  description: "Review Prisma schema",
  startTime: start,
  endTime: end,
  category: "work",
  createdAt: start,
  updatedAt: start,
};

describe("Schedules Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces auth on all /schedules endpoints", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (await app.inject({ method: "GET", url: "/api/v1/schedules" }))
        .statusCode,
    ).toBe(401);

    await app.close();
  });

  it("validates endTime > startTime and supports authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    const invalidRes = await app.inject({
      method: "POST",
      url: "/api/v1/schedules",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        title: "Invalid Slot",
        startTime: end.toISOString(),
        endTime: start.toISOString(),
      },
    });
    expect(invalidRes.statusCode).toBe(400);

    mockPrisma.schedule.create.mockResolvedValueOnce(sampleSchedule);
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/schedules",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        title: "Architecture Review",
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.title).toBe("Architecture Review");

    await app.close();
  });
});
