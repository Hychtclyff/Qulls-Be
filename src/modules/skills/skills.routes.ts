import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAuth } from "../../plugins/auth.js";
import { skillsController } from "./skills.controller.js";
import {
  deleteSkillCategorySchema,
  deleteSkillSchema,
  getSkillCategoriesSchema,
  getSkillDetailSchema,
  getSkillsSchema,
  patchSkillCategorySchema,
  patchSkillSchema,
  postSkillCategorySchema,
  postSkillSchema,
} from "./skills.schema.js";

const prefix = "/skills";

export async function skillsRoutes(app: FastifyInstance) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    `${prefix}/categories`,
    { schema: getSkillCategoriesSchema },
    skillsController.listCategories,
  );

  server.post(
    `${prefix}/categories`,
    {
      preHandler: [requireAuth],
      schema: postSkillCategorySchema,
    },
    skillsController.addCategory,
  );

  server.patch(
    `${prefix}/categories/:id`,
    {
      preHandler: [requireAuth],
      schema: patchSkillCategorySchema,
    },
    skillsController.updateCategory,
  );

  server.delete(
    `${prefix}/categories/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteSkillCategorySchema,
    },
    skillsController.destroyCategory,
  );

  server.get(prefix, { schema: getSkillsSchema }, skillsController.index);

  server.get(
    `${prefix}/:id`,
    { schema: getSkillDetailSchema },
    skillsController.show,
  );

  server.post(
    prefix,
    {
      preHandler: [requireAuth],
      schema: postSkillSchema,
    },
    skillsController.add,
  );

  server.patch(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: patchSkillSchema,
    },
    skillsController.update,
  );

  server.delete(
    `${prefix}/:id`,
    {
      preHandler: [requireAuth],
      schema: deleteSkillSchema,
    },
    skillsController.destroy,
  );
}
