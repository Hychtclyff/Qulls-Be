export interface ExperienceDTO {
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
