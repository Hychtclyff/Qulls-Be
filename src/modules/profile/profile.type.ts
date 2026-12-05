export interface SocialLinkSummaryDTO {
  id: number;
  profileId: number;
  name: string;
  handle: string | null;
  url: string;
  iconName: string;
  bgColor: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileDTO {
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
  socialLinks?: SocialLinkSummaryDTO[];
}
