export interface RepoDataDTO {
  githubRepoId: string;
  name: string;
  owner: string;
  description: string;
  url: string;
  homepage: string;
  stars: number;
  primaryLanguage: string;
  allLanguages: string[];
  topics: string[];
  lastPushed: string | null;
  forks: number;
}

export interface RepositoryListDTO {
  target: string;
  type: "user" | "org";
  count: number;
  repositories: RepoDataDTO[];
}

export interface GithubOrgDTO {
  id: string;
  login: string;
  description: string;
  avatarUrl: string;
  url: string;
}

export interface ContributionDayDTO {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GithubContributionsDTO {
  source: "github" | "gitlab" | "fallback";
  username: string;
  totalContributions: number;
  days: ContributionDayDTO[];
}
