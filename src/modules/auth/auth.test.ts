import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildUp } from "../../config/app.js";

const TEST_ENV = {
  NODE_ENV: "test",
  JWT_SECRET: "super-secret-jwt-key-for-testing",
  FRONTEND_ORIGIN: "http://localhost:3000,https://qulls.id",
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "secret-password-123",
};

describe("Auth Module & Security Plugins", () => {
  it("logs in with valid credentials and verifies /auth/me", async () => {
    const app = await buildUp(TEST_ENV);

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: {
        username: "admin",
        password: "secret-password-123",
      },
    });

    expect(loginRes.statusCode).toBe(200);
    const loginBody = loginRes.json();
    expect(loginBody.success).toBe(true);
    expect(loginBody.message).toBe("Login successful");
    expect(loginBody.data.user).toEqual({ username: "admin", role: "admin" });
    expect(typeof loginBody.data.token).toBe("string");

    const meRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: {
        authorization: `Bearer ${loginBody.data.token}`,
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

  it("supports ADMIN_PASSWORD_HASH with scrypt format", async () => {
    const salt = crypto.randomBytes(16);
    const derived = crypto.scryptSync("hashed-secret-pass", salt, 32);
    const hashString = `scrypt:${salt.toString("hex")}:${derived.toString("hex")}`;

    const app = await buildUp({
      NODE_ENV: "test",
      JWT_SECRET: "super-secret-jwt-key-for-testing",
      FRONTEND_ORIGIN: "http://localhost:3000",
      ADMIN_USERNAME: "admin",
      ADMIN_PASSWORD_HASH: hashString,
    });

    const okRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { username: "admin", password: "hashed-secret-pass" },
    });
    expect(okRes.statusCode).toBe(200);

    const badRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { username: "admin", password: "wrong" },
    });
    expect(badRes.statusCode).toBe(401);
    expect(badRes.json()).toEqual({
      success: false,
      message: "Invalid username or password",
    });

    await app.close();
  });

  it("returns 401 on invalid credentials of different lengths without RangeError", async () => {
    const app = await buildUp(TEST_ENV);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: {
        username: "x",
        password: "y",
      },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      success: false,
      message: "Invalid username or password",
    });

    await app.close();
  });

  it("returns 400 unified validation error on missing login fields", async () => {
    const app = await buildUp(TEST_ENV);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: {
        username: "",
        password: "",
      },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.success).toBe(false);
    expect(body.message).toBe("Validation failed");
    expect(Array.isArray(body.errors)).toBe(true);
    expect(body.errors.length).toBeGreaterThan(0);

    await app.close();
  });

  it("returns 401 on /auth/me without valid JWT", async () => {
    const app = await buildUp(TEST_ENV);

    const resNoHeader = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
    });
    expect(resNoHeader.statusCode).toBe(401);
    expect(resNoHeader.json()).toEqual({
      success: false,
      message: "Unauthorized",
    });

    const resInvalidToken = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: {
        authorization: "Bearer invalid.token.value",
      },
    });
    expect(resInvalidToken.statusCode).toBe(401);

    await app.close();
  });

  it("applies helmet security headers and origin-restricted CORS", async () => {
    const app = await buildUp(TEST_ENV);

    const allowedRes = await app.inject({
      method: "GET",
      url: "/api/v1/",
      headers: {
        origin: "http://localhost:3000",
      },
    });
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(allowedRes.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );

    const disallowedRes = await app.inject({
      method: "GET",
      url: "/api/v1/",
      headers: {
        origin: "https://evil.example.com",
      },
    });
    expect(disallowedRes.statusCode).toBe(200);
    expect(
      disallowedRes.headers["access-control-allow-origin"],
    ).toBeUndefined();

    await app.close();
  });
});
