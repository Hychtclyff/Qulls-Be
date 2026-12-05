import { z } from "zod";

export const scheduleIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ScheduleIdParams = z.infer<typeof scheduleIdParamsSchema>;

export const createScheduleBodySchema = z.object({
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  category: z.string().min(1).default("work"),
});

export type CreateScheduleBody = z.infer<typeof createScheduleBodySchema>;

export const updateScheduleBodySchema = createScheduleBodySchema.partial();

export type UpdateScheduleBody = z.infer<typeof updateScheduleBodySchema>;

export const scheduleOutputSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  startTime: z.string(),
  endTime: z.string(),
  category: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const getSchedulesSchema = {
  tags: ["Schedules"],
  summary: "List all schedules",
  security: [{ bearerAuth: [] }],
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: z.array(scheduleOutputSchema),
    }),
  },
};

export const getScheduleDetailSchema = {
  tags: ["Schedules"],
  summary: "Get schedule by ID",
  security: [{ bearerAuth: [] }],
  params: scheduleIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: scheduleOutputSchema,
    }),
  },
};

export const postScheduleSchema = {
  tags: ["Schedules"],
  summary: "Create a schedule",
  security: [{ bearerAuth: [] }],
  body: createScheduleBodySchema,
  response: {
    201: z.object({
      success: z.literal(true),
      message: z.string(),
      data: scheduleOutputSchema,
    }),
  },
};

export const patchScheduleSchema = {
  tags: ["Schedules"],
  summary: "Update a schedule",
  security: [{ bearerAuth: [] }],
  params: scheduleIdParamsSchema,
  body: updateScheduleBodySchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: scheduleOutputSchema,
    }),
  },
};

export const deleteScheduleSchema = {
  tags: ["Schedules"],
  summary: "Delete a schedule",
  security: [{ bearerAuth: [] }],
  params: scheduleIdParamsSchema,
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: scheduleOutputSchema,
    }),
  },
};
