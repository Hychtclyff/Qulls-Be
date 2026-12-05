import { z } from "zod";

export const taskIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type TaskIdParams = z.infer<typeof taskIdParamsSchema>;

export const createTaskBodySchema = z.object({
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: z.string().datetime().nullable().optional(),
});

export type CreateTaskBody = z.infer<typeof createTaskBodySchema>;

export const updateTaskBodySchema = createTaskBodySchema.partial();

export type UpdateTaskBody = z.infer<typeof updateTaskBodySchema>;

export const taskOutputSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.string(),
  priority: z.string(),
  dueDate: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getTasksSchema = {
  tags: ["Tasks"],
  summary: "List all tasks",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(taskOutputSchema),
    }),
  },
};

export const getTaskDetailSchema = {
  tags: ["Tasks"],
  summary: "Get task by ID",
  security: [{ bearerAuth: [] }],
  params: taskIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: taskOutputSchema,
    }),
  },
};

export const postTaskSchema = {
  tags: ["Tasks"],
  summary: "Create a task",
  security: [{ bearerAuth: [] }],
  body: createTaskBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: taskOutputSchema,
    }),
  },
};

export const patchTaskSchema = {
  tags: ["Tasks"],
  summary: "Update a task",
  security: [{ bearerAuth: [] }],
  params: taskIdParamsSchema,
  body: updateTaskBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: taskOutputSchema,
    }),
  },
};

export const deleteTaskSchema = {
  tags: ["Tasks"],
  summary: "Delete a task",
  security: [{ bearerAuth: [] }],
  params: taskIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: taskOutputSchema,
    }),
  },
};
