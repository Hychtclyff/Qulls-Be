import type { Schedule } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error400, Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type {
  CreateScheduleBody,
  UpdateScheduleBody,
} from "./schedules.schema.js";
import type { ScheduleDTO } from "./schedules.type.js";

function formatSchedule(item: Schedule): ScheduleDTO {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    startTime: item.startTime.toISOString(),
    endTime: item.endTime.toISOString(),
    category: item.category,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export const schedulesService = {
  async list(): Promise<ScheduleDTO[]> {
    const items = await prisma.schedule.findMany({
      orderBy: { startTime: "asc" },
    });
    return items.map(formatSchedule);
  },

  async getById(id: number): Promise<ScheduleDTO> {
    const item = await prisma.schedule.findUnique({ where: { id } });
    if (!item) {
      throw new Error404("Schedule not found");
    }
    return formatSchedule(item);
  },

  async create(payload: CreateScheduleBody): Promise<ScheduleDTO> {
    const start = new Date(payload.startTime);
    const end = new Date(payload.endTime);
    if (end <= start) {
      throw new Error400("endTime must be after startTime");
    }

    const { startTime: _startTime, endTime: _endTime, ...rest } = payload;
    const created = await prisma.schedule.create({
      data: {
        ...omitUndefined(rest),
        startTime: start,
        endTime: end,
      },
    });
    return formatSchedule(created);
  },

  async update(id: number, payload: UpdateScheduleBody): Promise<ScheduleDTO> {
    const existing = await prisma.schedule.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Schedule not found");
    }

    const nextStart = payload.startTime
      ? new Date(payload.startTime)
      : existing.startTime;
    const nextEnd = payload.endTime
      ? new Date(payload.endTime)
      : existing.endTime;
    if (nextEnd <= nextStart) {
      throw new Error400("endTime must be after startTime");
    }

    const { startTime, endTime, ...rest } = payload;
    const updated = await prisma.schedule.update({
      where: { id },
      data: {
        ...omitUndefined(rest),
        ...(startTime !== undefined ? { startTime: nextStart } : {}),
        ...(endTime !== undefined ? { endTime: nextEnd } : {}),
      },
    });
    return formatSchedule(updated);
  },

  async remove(id: number): Promise<ScheduleDTO> {
    const existing = await prisma.schedule.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Schedule not found");
    }

    const deleted = await prisma.schedule.delete({ where: { id } });
    return formatSchedule(deleted);
  },
};
