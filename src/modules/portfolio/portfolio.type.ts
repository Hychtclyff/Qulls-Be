import type { ProjectDTO } from "../projects/projects.type.js";

export interface SummarySocialLinkDTO {
  id: number;
  profileId: number;
  name: string;
  handle: string | null;
  url: string;
  iconName: string;
  bgColor: string | null;
}

export interface SummaryProfileDTO {
  id: number;
  fullName: string;
  roleId: string;
  roleEn: string;
  level: string | null;
  aboutId: string | null;
  aboutEn: string | null;
  imageUrl: string | null;
  email: string;
  location: string | null;
  cvUrl: string | null;
  createdAt: string;
  updatedAt: string;
  socialLinks: SummarySocialLinkDTO[];
}

export interface SummarySkillDTO {
  id: number;
  name: string;
  categoryId: number | null;
  category: string;
  iconName: string | null;
  imageUrl: string | null;
  proficiency: number;
}

export interface SummaryExperienceDTO {
  id: number;
  company: string;
  roleId: string;
  roleEn: string;
  period: string;
  jobType: string | null;
  logoUrl: string | null;
  descId: string | null;
  descEn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SummaryEducationDTO {
  id: number;
  school: string;
  degreeId: string;
  degreeEn: string;
  logoUrl: string | null;
  period: string | null;
  descId: string | null;
  descEn: string | null;
  researchUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SummaryCertificationDTO {
  id: number;
  name: string;
  issuerId: number | null;
  issuer: string;
  year: string | null;
  url: string | null;
  imageUrl: string | null;
  credentialId: string | null;
  descId: string | null;
  descEn: string | null;
}

export interface PortfolioSummaryDTO {
  profile: SummaryProfileDTO;
  services: unknown[];
  skills: SummarySkillDTO[];
  projects: ProjectDTO[];
  experiences: SummaryExperienceDTO[];
  education: SummaryEducationDTO[];
  certifications: SummaryCertificationDTO[];
}
