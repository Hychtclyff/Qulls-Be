import type { Profile, SocialLink } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { cacheService } from "../../utils/cache.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type { CreateProfileBody, UpdateProfileBody } from "./profile.schema.js";
import type { ProfileDTO } from "./profile.type.js";

type ProfileWithSocialLinks = Profile & { socialLinks?: SocialLink[] };

function formatProfile(profile: ProfileWithSocialLinks): ProfileDTO {
  const base: ProfileDTO = {
    id: profile.id,
    fullName: profile.fullName,
    roleId: profile.roleId,
    roleEn: profile.roleEn,
    level: profile.level,
    aboutId: profile.aboutId,
    aboutEn: profile.aboutEn,
    imageUrl: profile.imageUrl,
    email: profile.email,
    location: profile.location,
    cvUrl: profile.cvUrl,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };

  if (profile.socialLinks !== undefined) {
    base.socialLinks = profile.socialLinks.map((link) => ({
      id: link.id,
      profileId: link.profileId,
      name: link.name,
      handle: link.handle,
      url: link.url,
      iconName: link.iconName,
      bgColor: link.bgColor,
      createdAt: link.createdAt.toISOString(),
      updatedAt: link.updatedAt.toISOString(),
    }));
  }

  return base;
}

export const profileService = {
  async read(id?: number): Promise<ProfileDTO | null> {
    if (id !== undefined) {
      const found = await prisma.profile.findUnique({
        where: { id },
        include: { socialLinks: true },
      });
      return found ? formatProfile(found) : null;
    }

    const first = await prisma.profile.findFirst({
      include: { socialLinks: true },
    });
    return first ? formatProfile(first) : null;
  },

  async add(payload: CreateProfileBody): Promise<ProfileDTO> {
    if (payload.id !== undefined && payload.id !== 1) {
      throw new Error400("Profile is a singleton resource with id = 1");
    }

    const existing = await prisma.profile.findUnique({
      where: { id: 1 },
    });

    if (existing) {
      throw new Error400(
        "Profile already exists. You can only have one profile.",
      );
    }

    const { id: _ignoredId, ...rest } = payload;
    const data = omitUndefined(rest);

    const created = await prisma.profile.create({
      data: {
        id: 1,
        ...data,
      },
    });

    await cacheService.delByPrefix("portfolio:");
    return formatProfile(created);
  },

  async update(id: number, payload: UpdateProfileBody): Promise<ProfileDTO> {
    const existing = await prisma.profile.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error404("Profile not found");
    }

    const data = omitUndefined(payload);
    const updated = await prisma.profile.update({
      where: { id },
      data,
    });

    await cacheService.delByPrefix("portfolio:");
    return formatProfile(updated);
  },

  async remove(id: number): Promise<ProfileDTO> {
    const existing = await prisma.profile.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error404("Profile not found");
    }

    const deleted = await prisma.profile.delete({
      where: { id },
    });

    await cacheService.delByPrefix("portfolio:");
    return formatProfile(deleted);
  },
};
