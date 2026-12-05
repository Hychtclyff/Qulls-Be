import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildUp } from "../../config/app.js";

const TEST_ENV = {
  NODE_ENV: "test",
  JWT_SECRET: "super-secret-jwt-key-for-testing",
  FRONTEND_ORIGIN: "http://localhost:3000",
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "secret-password-123",
  GITHUB_USERNAME: "Hychtclyff",
};

describe("Repository Module", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("requires auth for /repository endpoints", async () => {
    const app = await buildUp(TEST_ENV);

    expect(
      (await app.inject({ method: "GET", url: "/api/v1/repository/orgs" }))
        .statusCode,
    ).toBe(401);

    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/repository/Hychtclyff?type=user",
        })
      ).statusCode,
    ).toBe(401);

    await app.close();
  });

  it("maps GitHub user repositories and orgs cleanly", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/orgs")) {
        return new Response(
          JSON.stringify([
            {
              id: 10,
              login: "qulls-org",
              description: "Org desc",
              avatar_url: "https://example.com/a.png",
            },
          ]),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify([
          {
            id: 99,
            name: "qulls-porto",
            owner: { login: "Hychtclyff" },
            description: "Portfolio",
            html_url: "https://github.com/Hychtclyff/qulls-porto",
            homepage: "",
            stargazers_count: 5,
            language: "TypeScript",
            topics: ["fastify", "prisma"],
            pushed_at: "2026-05-01T10:00:00Z",
            forks_count: 1,
          },
        ]),
        { status: 200 },
      );
    });

    global.fetch = fetchMock as unknown as typeof fetch;

    const app = await buildUp(TEST_ENV);
    const token = app.jwt.sign({ username: "admin", role: "admin" });

    const repoRes = await app.inject({
      method: "GET",
      url: "/api/v1/repository/Hychtclyff?type=user",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(repoRes.statusCode).toBe(200);
    expect(repoRes.json().data.count).toBe(1);
    expect(repoRes.json().data.repositories[0].primaryLanguage).toBe(
      "TypeScript",
    );

    const orgRes = await app.inject({
      method: "GET",
      url: "/api/v1/repository/orgs",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(orgRes.statusCode).toBe(200);
    expect(orgRes.json().data[0].login).toBe("qulls-org");

    await app.close();
  });
});
