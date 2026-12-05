import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const mockPrisma = vi.hoisted(() => ({
  certificateIssuer: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  certification: {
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
const sampleIssuer = { id: 1, name: "AWS", logoUrl: null };
const sampleCert = {
  id: 1,
  name: "AWS Solutions Architect",
  issuerId: 1,
  year: "2025",
  url: "https://aws.amazon.com/verify/1",
  imageUrl: null,
  credentialId: "AWS-123",
  descId: "Sertifikasi cloud",
  descEn: "Cloud certification",
  createdAt: now,
  updatedAt: now,
  issuer: sampleIssuer,
};

describe("Certifications Module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows public GET /certifications and /certifications/issuers", async () => {
    mockPrisma.certification.findMany.mockResolvedValue([sampleCert]);
    mockPrisma.certificateIssuer.findMany.mockResolvedValue([sampleIssuer]);

    const app = await buildUp(TEST_ENV);

    const res = await app.inject({
      method: "GET",
      url: "/api/v1/certifications",
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].issuer).toBe("AWS");

    const issuersRes = await app.inject({
      method: "GET",
      url: "/api/v1/certifications/issuers",
    });
    expect(issuersRes.statusCode).toBe(200);
    expect(issuersRes.json().data[0].name).toBe("AWS");

    await app.close();
  });

  it("enforces 401 on mutations and supports authenticated CRUD", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/certifications",
          payload: { name: "AWS SAA" },
        })
      ).statusCode,
    ).toBe(401);

    const token = app.jwt.sign({ username: "admin", role: "admin" });
    mockPrisma.certificateIssuer.findUnique.mockResolvedValueOnce(sampleIssuer);
    mockPrisma.certification.create.mockResolvedValueOnce(sampleCert);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/certifications",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: "AWS Solutions Architect",
        issuerId: 1,
        year: "2025",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().data.name).toBe("AWS Solutions Architect");

    await app.close();
  });
});
