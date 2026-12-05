import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  profile: {
    findUnique: vi.fn(),
  },
  socialLink: {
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

const sampleSocial = {
  id: 1,
  profileId: 1,
  name: "GitHub",
  handle: "yudriqul",
  url: "https://github.com/yudriqul",
  iconName: "Github",
  bgColor: "#111111",
  createdAt: now,
  updatedAt: now,
};

describe("Social Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /social and GET /social/:id", async () => {
    mockPrisma.socialLink.findMany.mockResolvedValue([sampleSocial]);
    mockPrisma.socialLink.findUnique.mockResolvedValue(null);

    const app = await buildUp(TEST_ENV);

    const listRes = await app.inject({ method: "GET", url: "/api/v1/social" });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data).toHaveLength(1);

    const missingRes = await app.inject({
      method: "GET",
      url: "/api/v1/social/999",
    });
    expect(missingRes.statusCode).toBe(404);
    expect(missingRes.json()).toEqual({
      success: false,
      message: "Social link not found",
    });

    await app.close();
  });

  it("enforces auth on POST, PATCH, DELETE /social", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/social",
          payload: {
            name: "GitHub",
            url: "https://github.com/yudriqul",
            iconName: "Github",
          },
        })
      ).statusCode,
    ).toBe(401);

    expect(
      (
        await app.inject({
          method: "PATCH",
          url: "/api/v1/social/1",
          payload: { name: "GitLab" },
        })
      ).statusCode,
    ).toBe(401);

    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/social/1",
        })
      ).statusCode,
    ).toBe(401);

    await app.close();
  });

  it("validates payload and performs authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    const invalidRes = await app.inject({
      method: "POST",
      url: "/api/v1/social",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: "G",
        url: "not-a-url",
        iconName: "",
        bgColor: "red",
      },
    });
    expect(invalidRes.statusCode).toBe(400);
    expect(invalidRes.json().success).toBe(false);

    mockPrisma.profile.findUnique.mockResolvedValueOnce({ id: 1 });
    mockPrisma.socialLink.create.mockResolvedValueOnce(sampleSocial);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/social",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        profileId: 1,
        name: "GitHub",
        handle: "yudriqul",
        url: "https://github.com/yudriqul",
        iconName: "Github",
        bgColor: "#111111",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.id).toBe(1);

    mockPrisma.socialLink.findUnique.mockResolvedValueOnce(sampleSocial);
    mockPrisma.socialLink.delete.mockResolvedValueOnce(sampleSocial);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/social/1",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(deleteRes.statusCode).toBe(200);

    await app.close();
  });
});
