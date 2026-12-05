import type { Task } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { Error404 } from "../../utils/http-error.js";
import { omitUndefined } from "../../utils/prisma-helpers.js";
import type { CreateTaskBody, UpdateTaskBody } from "./tasks.schema.js";
import type { TaskDTO } from "./tasks.type.js";

function formatTask(task: Task): TaskDTO {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export const tasksService = {
  async list(): Promise<TaskDTO[]> {
    const items = await prisma.task.findMany({
      orderBy: { id: "desc" },
    });
    return items.map(formatTask);
  },

  async getById(id: number): Promise<TaskDTO> {
    const item = await prisma.task.findUnique({ where: { id } });
    if (!item) {
      throw new Error404("Task not found");
    }
    return formatTask(item);
  },

  async create(payload: CreateTaskBody): Promise<TaskDTO> {
    const { dueDate, ...rest } = payload;
    const created = await prisma.task.create({
      data: {
        ...omitUndefined(rest),
        ...(dueDate !== undefined
          ? { dueDate: dueDate ? new Date(dueDate) : null }
          : {}),
      },
    });
    return formatTask(created);
  },

  async update(id: number, payload: UpdateTaskBody): Promise<TaskDTO> {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Task not found");
    }

    const { dueDate, ...rest } = payload;
    const updated = await prisma.task.update({
      where: { id },
      data: {
        ...omitUndefined(rest),
        ...(dueDate !== undefined
          ? { dueDate: dueDate ? new Date(dueDate) : null }
          : {}),
      },
    });
    return formatTask(updated);
  },

  async remove(id: number): Promise<TaskDTO> {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new Error404("Task not found");
    }

    const deleted = await prisma.task.delete({ where: { id } });
    return formatTask(deleted);
  },
};
