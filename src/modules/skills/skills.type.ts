export interface SkillCategoryDTO {
  id: number;
  name: string;
  iconName: string | null;
}

export interface SkillDTO {
  id: number;
  name: string;
  categoryId: number | null;
  category: string;
  iconName: string | null;
  imageUrl: string | null;
  proficiency: number;
}
