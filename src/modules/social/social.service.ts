import type { SocialLink } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type { CreateSocialBody, UpdateSocialBody } from "./social.schema.js";
import type { SocialLinkDTO } from "./social.type.js";

function formatSocialLink(link: SocialLink): SocialLinkDTO {
  return {
    id: link.id,
    profileId: link.profileId,
    name: link.name,
    handle: link.handle,
    url: link.url,
    iconName: link.iconName,
    bgColor: link.bgColor,
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
  };
}

export const socialService = {
  async list(): Promise<SocialLinkDTO[]> {
    const items = await prisma.socialLink.findMany({
      orderBy: { id: "asc" },
    });
    return items.map(formatSocialLink);
  },

  async getById(id: number): Promise<SocialLinkDTO> {
    const item = await prisma.socialLink.findUnique({
      where: { id },
    });
    if (!item) {
      throw new Error404("Social link not found");
    }
    return formatSocialLink(item);
  },

  async create(payload: CreateSocialBody): Promise<SocialLinkDTO> {
    const profile = await prisma.profile.findUnique({
      where: { id: payload.profileId },
    });
    if (!profile) {
      throw new Error404("Profile not found");
    }

    const data = omitUndefined(payload);
    const created = await prisma.socialLink.create({ data });
    return formatSocialLink(created);
  },

  async update(id: number, payload: UpdateSocialBody): Promise<SocialLinkDTO> {
    const existing = await prisma.socialLink.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error404("Social link not found");
    }

    if (payload.profileId !== undefined) {
      const profile = await prisma.profile.findUnique({
        where: { id: payload.profileId },
      });
      if (!profile) {
        throw new Error404("Profile not found");
      }
    }

    const data = omitUndefined(payload);
    const updated = await prisma.socialLink.update({
      where: { id },
      data,
    });
    return formatSocialLink(updated);
  },

  async remove(id: number): Promise<SocialLinkDTO> {
    const existing = await prisma.socialLink.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error404("Social link not found");
    }

    const deleted = await prisma.socialLink.delete({
      where: { id },
    });
    return formatSocialLink(deleted);
  },
};
