import crypto from "node:crypto";
import type { EnvType } from "../../config/env.config.js";
import { Error401 } from "../../utils/http-error.js";
import type { AuthUserDTO } from "./auth.type.js";

function sha256Digest(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function constantTimeStringEqual(input: string, expected: string): boolean {
  const inputDigest = sha256Digest(input);
  const expectedDigest = sha256Digest(expected);
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

function verifyScryptPassword(password: string, encodedHash: string): boolean {
  const parts = encodedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt" || !parts[1] || !parts[2]) {
    return false;
  }

  const saltHex = parts[1];
  const hashHex = parts[2];

  if (!/^[0-9a-fA-F]+$/.test(saltHex) || !/^[0-9a-fA-F]+$/.test(hashHex)) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");

  if (salt.length === 0 || expectedHash.length === 0) {
    return false;
  }

  const derived = crypto.scryptSync(password, salt, expectedHash.length);
  if (derived.length !== expectedHash.length) {
    return false;
  }

  return crypto.timingSafeEqual(derived, expectedHash);
}

export const authService = {
  verifyCredentials(
    username: string,
    password: string,
    env: EnvType,
  ): AuthUserDTO {
    const usernameValid = constantTimeStringEqual(username, env.ADMIN_USERNAME);

    let passwordValid = false;
    if (env.ADMIN_PASSWORD_HASH) {
      passwordValid = verifyScryptPassword(password, env.ADMIN_PASSWORD_HASH);
    } else if (env.ADMIN_PASSWORD) {
      passwordValid = constantTimeStringEqual(password, env.ADMIN_PASSWORD);
    }

    if (!usernameValid || !passwordValid) {
      throw new Error401("Invalid username or password");
    }

    return {
      username: env.ADMIN_USERNAME,
      role: "admin",
    };
  },
};
