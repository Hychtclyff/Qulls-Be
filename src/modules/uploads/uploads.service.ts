import fs from "node:fs/promises";
import path from "node:path";
import { integrationsService } from "../integrations/integrations.service.js";
import { AppError } from "../../utils/AppError.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import type { UploadImageBody } from "./uploads.schema.js";

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

const MIME_TO_EXT: Record<UploadImageBody["mimeType"], string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

function resolveUploadThingApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.startsWith("eyJ")) {
    try {
      const decoded = JSON.parse(
        Buffer.from(trimmed, "base64").toString("utf8"),
      ) as { apiKey?: string };
      if (decoded.apiKey) return decoded.apiKey;
    } catch {
      // Not a base64 JSON token; return raw
    }
  }
  return trimmed;
}

export const uploadsService = {
  async uploadImage(
    payload: UploadImageBody,
    originBaseUrl: string,
  ): Promise<{ url: string; provider: "uploadthing" | "local" }> {
    const cleanBase64 = payload.dataBase64.replace(
      /^data:(image|application)\/[^;]+;base64,/,
      "",
    );
    const buffer = Buffer.from(cleanBase64, "base64");

    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      throw new Error400("File size must be between 1 byte and 8 MB");
    }

    const ut = await integrationsService.getUploadThingConfig();

    if (ut.isEnabled && ut.apiKey) {
      const apiKey = resolveUploadThingApiKey(ut.apiKey);

      const presignRes = await fetch(
        "https://api.uploadthing.com/v7/prepareUpload",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-uploadthing-api-key": apiKey,
          },
          body: JSON.stringify({
            fileName: payload.fileName,
            fileSize: buffer.length,
            fileType: payload.mimeType,
            acl: "public-read",
            contentDisposition: "inline",
          }),
        },
      );

      if (!presignRes.ok) {
        const errText = await presignRes.text();
        throw new AppError(
          `UploadThing prepareUpload failed (${presignRes.status}): ${errText}`,
          502,
        );
      }

      const presignData = (await presignRes.json()) as {
        url?: string;
        key?: string;
      };

      if (!presignData.url || !presignData.key) {
        throw new AppError("UploadThing returned invalid presign data", 502);
      }

      const formData = new FormData();
      const blob = new Blob([buffer], { type: payload.mimeType });
      formData.append("file", blob, payload.fileName);

      const uploadRes = await fetch(presignData.url, {
        method: "PUT",
        body: formData,
      });

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        throw new AppError(
          `UploadThing file upload failed (${uploadRes.status}): ${errText}`,
          502,
        );
      }

      const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
        url?: string;
        ufsUrl?: string;
      };

      const finalUrl =
        uploadJson.ufsUrl ||
        uploadJson.url ||
        `https://utfs.io/f/${presignData.key}`;

      return { url: finalUrl, provider: "uploadthing" };
    }

    // Local fallback when UploadThing is not configured/enabled
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const ext = MIME_TO_EXT[payload.mimeType] || "png";
    const safeStem = payload.fileName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 40);
    const filename = `${Date.now()}-${safeStem || "image"}.${ext}`;
    await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);

    return {
      url: `${originBaseUrl}/api/v1/uploads/${filename}`,
      provider: "local",
    };
  },

  async readLocalImage(
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const filePath = path.join(UPLOADS_DIR, path.basename(filename));
    try {
      const buffer = await fs.readFile(filePath);
      const ext = path.extname(filename).toLowerCase();
      const contentType =
        ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : ext === ".webp"
            ? "image/webp"
            : ext === ".gif"
              ? "image/gif"
              : ext === ".svg"
                ? "image/svg+xml"
                : ext === ".pdf"
                  ? "application/pdf"
                  : "image/png";
      return { buffer, contentType };
    } catch {
      throw new Error404("Uploaded image not found");
    }
  },
};
