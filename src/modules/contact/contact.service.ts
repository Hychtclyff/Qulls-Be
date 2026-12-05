import type { ContactMessage } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import { discordNotifier } from "../integrations/discordNotifier.service.js";
import type { CreateContactBody, UpdateContactBody } from "./contact.schema.js";
import type { ContactMessageDTO } from "./contact.type.js";

function formatContactMessage(item: ContactMessage): ContactMessageDTO {
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    message: item.message,
    status: item.status,
    adminNote: item.adminNote,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export const contactService = {
  async create(payload: CreateContactBody): Promise<ContactMessageDTO> {
    const created = await prisma.contactMessage.create({
      data: {
        name: payload.name,
        email: payload.email,
        message: payload.message,
        status: "unread",
      },
    });
    const dto = formatContactMessage(created);
    discordNotifier.sendAsync({
      category: "contact",
      title: "🔔 Pesan Masuk Baru dari Portfolio",
      description: payload.message,
      color: 0x06b6d4,
      fields: [
        { name: "Pengirim", value: payload.name, inline: true },
        { name: "Email", value: payload.email, inline: true },
      ],
    });
    return dto;
  },

  async list(): Promise<ContactMessageDTO[]> {
    const items = await prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
    });
    return items.map(formatContactMessage);
  },

  async update(
    id: number,
    payload: UpdateContactBody,
  ): Promise<ContactMessageDTO> {
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Contact message not found");
    }

    const updated = await prisma.contactMessage.update({
      where: { id },
      data: omitUndefined(payload),
    });
    return formatContactMessage(updated);
  },

  async remove(id: number): Promise<{ id: number }> {
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Contact message not found");
    }

    await prisma.contactMessage.delete({ where: { id } });
    return { id };
  },
};
