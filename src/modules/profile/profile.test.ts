import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  profile: {
    findFirst: vi.fn(),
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

const baseProfileRecord = {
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
};

describe("Profile Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /profile and GET /profile/:id", async () => {
    mockPrisma.profile.findFirst.mockResolvedValue(null);
    mockPrisma.profile.findUnique.mockResolvedValue(null);

    const app = await buildUp(TEST_ENV);

    const listRes = await app.inject({ method: "GET", url: "/api/v1/profile" });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()).toEqual({
      success: true,
      message: "No profile data yet",
      data: null,
    });

    const detailRes = await app.inject({
      method: "GET",
      url: "/api/v1/profile/1",
    });
    expect(detailRes.statusCode).toBe(404);
    expect(detailRes.json()).toEqual({
      success: false,
      message: "Profile not found",
    });

    await app.close();
  });

  it("rejects unauthenticated mutations with 401", async () => {
    const app = await buildUp(TEST_ENV);

    const postRes = await app.inject({
      method: "POST",
      url: "/api/v1/profile",
      payload: {
        fullName: "Test",
        roleId: "Dev",
        roleEn: "Dev",
        email: "test@example.com",
      },
    });
    expect(postRes.statusCode).toBe(401);

    const patchRes = await app.inject({
      method: "PATCH",
      url: "/api/v1/profile/1",
      payload: { fullName: "Updated" },
    });
    expect(patchRes.statusCode).toBe(401);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/profile/1",
    });
    expect(deleteRes.statusCode).toBe(401);

    await app.close();
  });

  it("enforces singleton id=1 on POST and preserves null clears on PATCH", async () => {
    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    const nonSingletonRes = await app.inject({
      method: "POST",
      url: "/api/v1/profile",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        id: 2,
        fullName: "Test",
        roleId: "Dev",
        roleEn: "Dev",
        email: "test@example.com",
      },
    });
    expect(nonSingletonRes.statusCode).toBe(400);

    mockPrisma.profile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.profile.create.mockResolvedValueOnce(baseProfileRecord);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/profile",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        fullName: "Yudriqul Aulia",
        roleId: "Pengembang Fullstack",
        roleEn: "Fullstack Engineer",
        email: "yudriqul@example.com",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(mockPrisma.profile.create).toHaveBeenCalledWith({
      data: {
        id: 1,
        fullName: "Yudriqul Aulia",
        roleId: "Pengembang Fullstack",
        roleEn: "Fullstack Engineer",
        email: "yudriqul@example.com",
      },
    });

    mockPrisma.profile.findUnique.mockResolvedValueOnce(baseProfileRecord);
    mockPrisma.profile.update.mockResolvedValueOnce({
      ...baseProfileRecord,
      level: null,
    });

    const patchRes = await app.inject({
      method: "PATCH",
      url: "/api/v1/profile/1",
      headers: { authorization: `Bearer ${token}` },
      payload: { level: null },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(mockPrisma.profile.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { level: null },
    });

    await app.close();
  });
});
