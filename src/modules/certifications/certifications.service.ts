import type { CertificateIssuer, Certification } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateCertificationBody,
  CreateIssuerBody,
  UpdateCertificationBody,
  UpdateIssuerBody,
} from "./certifications.schema.js";
import type {
  CertificateIssuerDTO,
  CertificationDTO,
} from "./certifications.type.js";

type CertificationWithIssuer = Certification & {
  issuer: CertificateIssuer | null;
};

function formatCertification(cert: CertificationWithIssuer): CertificationDTO {
  return {
    id: cert.id,
    name: cert.name,
    issuerId: cert.issuerId,
    issuer: cert.issuer?.name ?? "Unknown Issuer",
    year: cert.year,
    url: cert.url,
    imageUrl: cert.imageUrl,
    credentialId: cert.credentialId,
    descId: cert.descId,
    descEn: cert.descEn,
    createdAt: cert.createdAt.toISOString(),
    updatedAt: cert.updatedAt.toISOString(),
  };
}

function formatIssuer(issuer: CertificateIssuer): CertificateIssuerDTO {
  return {
    id: issuer.id,
    name: issuer.name,
    logoUrl: issuer.logoUrl,
  };
}

export const certificationsService = {
  async list(): Promise<CertificationDTO[]> {
    const items = await prisma.certification.findMany({
      orderBy: { year: "desc" },
      include: { issuer: true },
    });
    return items.map(formatCertification);
  },

  async getById(id: number): Promise<CertificationDTO> {
    const item = await prisma.certification.findUnique({
      where: { id },
      include: { issuer: true },
    });
    if (!item) {
      throw new Error404("Certification not found");
    }
    return formatCertification(item);
  },

  async create(payload: CreateCertificationBody): Promise<CertificationDTO> {
    if (payload.issuerId !== undefined && payload.issuerId !== null) {
      const issuer = await prisma.certificateIssuer.findUnique({
        where: { id: payload.issuerId },
      });
      if (!issuer) {
        throw new Error404("Certificate issuer not found");
      }
    }

    const created = await prisma.certification.create({
      data: omitUndefined(payload),
      include: { issuer: true },
    });
    return formatCertification(created);
  },

  async update(
    id: number,
    payload: UpdateCertificationBody,
  ): Promise<CertificationDTO> {
    const existing = await prisma.certification.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Certification not found");
    }

    if (payload.issuerId !== undefined && payload.issuerId !== null) {
      const issuer = await prisma.certificateIssuer.findUnique({
        where: { id: payload.issuerId },
      });
      if (!issuer) {
        throw new Error404("Certificate issuer not found");
      }
    }

    const updated = await prisma.certification.update({
      where: { id },
      data: omitUndefined(payload),
      include: { issuer: true },
    });
    return formatCertification(updated);
  },

  async remove(id: number): Promise<CertificationDTO> {
    const existing = await prisma.certification.findUnique({
      where: { id },
      include: { issuer: true },
    });
    if (!existing) {
      throw new Error404("Certification not found");
    }

    const deleted = await prisma.certification.delete({
      where: { id },
      include: { issuer: true },
    });
    return formatCertification(deleted);
  },

  async listIssuers(): Promise<CertificateIssuerDTO[]> {
    const items = await prisma.certificateIssuer.findMany({
      orderBy: { name: "asc" },
    });
    return items.map(formatIssuer);
  },

  async createIssuer(payload: CreateIssuerBody): Promise<CertificateIssuerDTO> {
    const existing = await prisma.certificateIssuer.findUnique({
      where: { name: payload.name },
    });
    if (existing) {
      throw new Error400("Certificate issuer already exists");
    }

    const created = await prisma.certificateIssuer.create({
      data: omitUndefined(payload),
    });
    return formatIssuer(created);
  },

  async updateIssuer(
    id: number,
    payload: UpdateIssuerBody,
  ): Promise<CertificateIssuerDTO> {
    const existing = await prisma.certificateIssuer.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error404("Certificate issuer not found");
    }

    const updated = await prisma.certificateIssuer.update({
      where: { id },
      data: omitUndefined(payload),
    });
    return formatIssuer(updated);
  },

  async removeIssuer(id: number): Promise<CertificateIssuerDTO> {
    const existing = await prisma.certificateIssuer.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error404("Certificate issuer not found");
    }

    const deleted = await prisma.certificateIssuer.delete({ where: { id } });
    return formatIssuer(deleted);
  },
};
