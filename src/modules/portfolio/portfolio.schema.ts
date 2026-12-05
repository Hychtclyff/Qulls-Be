import { z } from "zod";
import { projectOutputSchema } from "../projects/projects.schema.js";

const summarySocialLinkSchema = z.object({
  id: z.number(),
  profileId: z.number(),
  name: z.string(),
  handle: z.string().nullable(),
  url: z.string(),
  iconName: z.string(),
  bgColor: z.string().nullable(),
});

const summaryProfileSchema = z.object({
  id: z.number(),
  fullName: z.string(),
  roleId: z.string(),
  roleEn: z.string(),
  level: z.string().nullable(),
  aboutId: z.string().nullable(),
  aboutEn: z.string().nullable(),
  imageUrl: z.string().nullable(),
  email: z.string(),
  location: z.string().nullable(),
  cvUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  socialLinks: z.array(summarySocialLinkSchema),
});

const summarySkillSchema = z.object({
  id: z.number(),
  name: z.string(),
  categoryId: z.number().nullable(),
  category: z.string(),
  iconName: z.string().nullable(),
  imageUrl: z.string().nullable(),
  proficiency: z.number(),
});

const summaryExperienceSchema = z.object({
  id: z.number(),
  company: z.string(),
  roleId: z.string(),
  roleEn: z.string(),
  period: z.string(),
  jobType: z.string().nullable(),
  logoUrl: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const summaryEducationSchema = z.object({
  id: z.number(),
  school: z.string(),
  degreeId: z.string(),
  degreeEn: z.string(),
  logoUrl: z.string().nullable(),
  period: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
  researchUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const summaryCertificationSchema = z.object({
  id: z.number(),
  name: z.string(),
  issuerId: z.number().nullable(),
  issuer: z.string(),
  year: z.string().nullable(),
  url: z.string().nullable(),
  imageUrl: z.string().nullable(),
  credentialId: z.string().nullable(),
  descId: z.string().nullable(),
  descEn: z.string().nullable(),
});

export const portfolioSummaryOutputSchema = z.object({
  profile: summaryProfileSchema,
  services: z.array(z.unknown()),
  skills: z.array(summarySkillSchema),
  projects: z.array(projectOutputSchema),
  experiences: z.array(summaryExperienceSchema),
  education: z.array(summaryEducationSchema),
  certifications: z.array(summaryCertificationSchema),
});

export const getSummarySchema = {
  tags: ["Portfolio"],
  summary: "Get public portfolio summary",
  response: {
    200: z.object({
      success: z.literal(true),
      message: z.string(),
      data: portfolioSummaryOutputSchema,
    }),
  },
};
