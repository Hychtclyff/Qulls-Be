import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  task: {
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
const sampleTask = {
  id: 1,
  title: "Deploy Qulls Portfolio",
  description: "Run production deploy",
  status: "todo",
  priority: "high",
  dueDate: now,
  createdAt: now,
  updatedAt: now,
};

describe("Tasks Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces auth on all /tasks endpoints", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (await app.inject({ method: "GET", url: "/api/v1/tasks" })).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/tasks",
          payload: { title: "Task" },
        })
      ).statusCode,
    ).toBe(401);

    await app.close();
  });

  it("supports authenticated CRUD on /tasks", async () => {
    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    mockPrisma.task.findMany.mockResolvedValueOnce([sampleTask]);
    const listRes = await app.inject({
      method: "GET",
      url: "/api/v1/tasks",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data[0].title).toBe("Deploy Qulls Portfolio");

    mockPrisma.task.create.mockResolvedValueOnce(sampleTask);
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        title: "Deploy Qulls Portfolio",
        priority: "high",
        dueDate: now.toISOString(),
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.id).toBe(1);

    await app.close();
  });
});
