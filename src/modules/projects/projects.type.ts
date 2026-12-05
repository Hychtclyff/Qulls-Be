export interface ProjectRepositoryItemDTO {
  label: string;
  repoUrl: string;
  githubRepoId?: string | null;
  stars: number;
  forks: number;
  language?: string | null;
  topics: string[];
  lastPushedAt?: string | null;
}

export interface ProjectTechStackItemDTO {
  id: number;
  name: string;
  category: string;
  iconName: string | null;
  imageUrl: string | null;
}

export interface ProjectDTO {
  id: number;
  titleId: string;
  titleEn: string;
  descId: string | null;
  descEn: string | null;
  articleContent: string | null;
  keywords: string[];
  imageUrl: string | null;
  galleryImages: string[];
  demoUrl: string | null;
  demoVideoUrl: string | null;
  repoUrl: string | null;
  repositories: ProjectRepositoryItemDTO[];
  experienceId: number | null;
  developmentMethods: string[];
  githubRepoId: string | null;
  githubStars: number;
  githubForks: number;
  githubLanguage: string | null;
  githubTopics: string[];
  lastPushedAt: string | null;
  isOpenSource: boolean;
  status: string;
  progress: number;
  priority: string;
  isFeatured: boolean;
  public: boolean;
  createdAt: string;
  updatedAt: string;
  techStack: ProjectTechStackItemDTO[];
}
