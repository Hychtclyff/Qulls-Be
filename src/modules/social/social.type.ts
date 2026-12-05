export interface SocialLinkDTO {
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
