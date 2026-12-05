import { AppError } from "../../utils/AppError.js";
import { cacheService } from "../../utils/cache.js";
import type {
  ContributionDayDTO,
  GithubContributionsDTO,
  GithubOrgDTO,
  RepoDataDTO,
  RepositoryListDTO,
} from "./repository.type.js";

interface GithubRepoRaw {
  id: number;
  name: string;
  owner?: { login?: string };
  description?: string | null;
  html_url: string;
  homepage?: string | null;
  stargazers_count?: number;
  language?: string | null;
  topics?: string[];
  pushed_at?: string | null;
  forks_count?: number;
}

interface GithubOrgRaw {
  id: number;
  login: string;
  description?: string | null;
  avatar_url?: string | null;
  url?: string;
}

function buildGithubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "qulls-portfolio-api",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function mapRepo(raw: GithubRepoRaw): RepoDataDTO {
  const primaryLanguage = raw.language ?? "Unknown";
  return {
    githubRepoId: String(raw.id),
    name: raw.name,
    owner: raw.owner?.login ?? "",
    description: raw.description ?? "",
    url: raw.html_url,
    homepage: raw.homepage ?? "",
    stars: raw.stargazers_count ?? 0,
    primaryLanguage,
    allLanguages: raw.language ? [raw.language] : [],
    topics: Array.isArray(raw.topics) ? raw.topics : [],
    lastPushed: raw.pushed_at ?? null,
    forks: raw.forks_count ?? 0,
  };
}

export const repositoryService = {
  async listByTarget(
    target: string,
    type: "user" | "org",
    token?: string,
  ): Promise<RepositoryListDTO> {
    const segment = type === "org" ? "orgs" : "users";
    const url = `https://api.github.com/${segment}/${encodeURIComponent(target)}/repos?sort=updated&per_page=50`;

    const response = await fetch(url, {
      headers: buildGithubHeaders(token),
    });

    if (!response.ok) {
      throw new AppError(
        `GitHub API error (${response.status}) while fetching repositories for ${target}`,
        response.status >= 500 ? 502 : response.status,
      );
    }

    const rawRepos = (await response.json()) as GithubRepoRaw[];
    const repositories = rawRepos.map(mapRepo);

    return {
      target,
      type,
      count: repositories.length,
      repositories,
    };
  },

  async listOrgs(username: string, token?: string): Promise<GithubOrgDTO[]> {
    const url = `https://api.github.com/users/${encodeURIComponent(username)}/orgs`;

    const response = await fetch(url, {
      headers: buildGithubHeaders(token),
    });

    if (!response.ok) {
      throw new AppError(
        `GitHub API error (${response.status}) while fetching organizations for ${username}`,
        response.status >= 500 ? 502 : response.status,
      );
    }

    const rawOrgs = (await response.json()) as GithubOrgRaw[];
    return rawOrgs.map((org) => ({
      id: String(org.id),
      login: org.login,
      description: org.description ?? "",
      avatarUrl: org.avatar_url ?? "",
      url: `https://github.com/${org.login}`,
    }));
  },

  async listAllAccessible(
    username: string,
    token?: string,
  ): Promise<RepositoryListDTO> {
    return cacheService.getOrSet(
      `repo:github:all:${username}:${token ? "auth" : "pub"}`,
      600,
      async () => {
        const repoMap = new Map<string, RepoDataDTO>();

        if (token) {
          const authRes = await fetch(
            "https://api.github.com/user/repos?affiliation=owner,collaborator,organization_member&sort=updated&per_page=100",
            { headers: buildGithubHeaders(token) },
          );
          if (authRes.ok) {
            const rawAuthRepos = (await authRes.json()) as GithubRepoRaw[];
            for (const raw of rawAuthRepos) {
              const mapped = mapRepo(raw);
              repoMap.set(mapped.githubRepoId, mapped);
            }
          }
        }

        // Also fetch public user repos & org repos so orgs are always included
        try {
          const userList = await this.listByTarget(username, "user", token);
          for (const repo of userList.repositories) {
            repoMap.set(repo.githubRepoId, repo);
          }
        } catch {
          // Ignore if private/rate-limited when authenticated endpoint succeeded
        }

        try {
          const orgs = await this.listOrgs(username, token);
          const orgLists = await Promise.all(
            orgs.map((org) =>
              this.listByTarget(org.login, "org", token).catch(() => null),
            ),
          );
          for (const list of orgLists) {
            if (!list) continue;
            for (const repo of list.repositories) {
              repoMap.set(repo.githubRepoId, repo);
            }
          }
        } catch {
          // Ignore org fetch errors when user repos already loaded
        }

        if (repoMap.size === 0 && !token) {
          return this.listByTarget(username, "user", token);
        }

        const repositories = Array.from(repoMap.values());
        return {
          target: username,
          type: "user",
          count: repositories.length,
          repositories,
        };
      },
    );
  },

  async getContributions(
    username: string,
    token?: string,
  ): Promise<GithubContributionsDTO> {
    if (!token) {
      return {
        source: "fallback",
        username,
        totalContributions: 0,
        days: [],
      };
    }

    return cacheService.getOrSet(
      `repo:github:contrib:${username}`,
      600,
      async () => {
        const query = `
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              totalContributions
              weeks {
                contributionDays {
                  contributionCount
                  date
                  contributionLevel
                }
              }
            }
          }
        }
      }
    `;

        try {
          const response = await fetch("https://api.github.com/graphql", {
            method: "POST",
            headers: {
              ...buildGithubHeaders(token),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ query, variables: { login: username } }),
          });

          if (!response.ok) {
            return {
              source: "fallback",
              username,
              totalContributions: 0,
              days: [],
            };
          }

          const json = (await response.json()) as {
            data?: {
              user?: {
                contributionsCollection?: {
                  contributionCalendar?: {
                    totalContributions?: number;
                    weeks?: {
                      contributionDays: {
                        contributionCount: number;
                        date: string;
                        contributionLevel: string;
                      }[];
                    }[];
                  };
                };
              };
            };
          };

          const calendar =
            json.data?.user?.contributionsCollection?.contributionCalendar;
          if (!calendar?.weeks) {
            return {
              source: "fallback",
              username,
              totalContributions: 0,
              days: [],
            };
          }

          const levelMap: Record<string, 0 | 1 | 2 | 3 | 4> = {
            NONE: 0,
            FIRST_QUARTILE: 1,
            SECOND_QUARTILE: 2,
            THIRD_QUARTILE: 3,
            FOURTH_QUARTILE: 4,
          };

          const days: ContributionDayDTO[] = calendar.weeks.flatMap((week) =>
            week.contributionDays.map((day) => ({
              date: day.date,
              count: day.contributionCount,
              level: levelMap[day.contributionLevel] ?? 0,
            })),
          );

          return {
            source: "github",
            username,
            totalContributions: calendar.totalContributions ?? 0,
            days,
          };
        } catch {
          return {
            source: "fallback",
            username,
            totalContributions: 0,
            days: [],
          };
        }
      },
    );
  },

  async getGitlabContributions(
    baseUrl: string,
    username: string,
    token?: string,
  ): Promise<GithubContributionsDTO> {
    if (!token) {
      return {
        source: "fallback",
        username,
        totalContributions: 0,
        days: [],
      };
    }

    return cacheService.getOrSet(
      `repo:gitlab:contrib:${baseUrl}:${username}`,
      600,
      async () => {
        const endDate = new Date();
        const startDate = new Date(endDate);
        startDate.setDate(startDate.getDate() - 111);
        const afterParam = startDate.toISOString().slice(0, 10);

        try {
          const headers = {
            "PRIVATE-TOKEN": token,
            Accept: "application/json",
          };

          // Fetch authenticated user info if username not set or to verify token
          let resolvedUsername = username;
          const userRes = await fetch(`${baseUrl}/api/v4/user`, { headers });
          if (userRes.ok) {
            const userData = (await userRes.json()) as { username?: string };
            if (userData.username) {
              resolvedUsername = userData.username;
            }
          }

          // Fetch authenticated user's own events across up to 20 pages (up to 2,000 events, stops early when exhausted)
          const allEvents: { created_at?: string }[] = [];
          for (let page = 1; page <= 20; page++) {
            const endpoint = `${baseUrl}/api/v4/events?after=${afterParam}&per_page=100&page=${page}`;
            const response = await fetch(endpoint, { headers });

            if (!response.ok) {
              if (page === 1) {
                return {
                  source: "fallback",
                  username: resolvedUsername,
                  totalContributions: 0,
                  days: [],
                };
              }
              break;
            }

            const pageEvents = (await response.json()) as {
              created_at?: string;
            }[];
            allEvents.push(...pageEvents);
            if (pageEvents.length < 100) {
              break;
            }
          }

          const countByDate = new Map<string, number>();
          for (const ev of allEvents) {
            if (!ev.created_at) continue;
            const dayKey = ev.created_at.slice(0, 10);
            countByDate.set(dayKey, (countByDate.get(dayKey) ?? 0) + 1);
          }

          const days: ContributionDayDTO[] = [];
          let totalContributions = 0;

          for (let i = 0; i < 112; i++) {
            const d = new Date(startDate);
            d.setDate(startDate.getDate() + i);
            const key = d.toISOString().slice(0, 10);
            const count = countByDate.get(key) ?? 0;
            totalContributions += count;
            const level: 0 | 1 | 2 | 3 | 4 =
              count === 0
                ? 0
                : count <= 2
                  ? 1
                  : count <= 4
                    ? 2
                    : count <= 7
                      ? 3
                      : 4;
            days.push({ date: key, count, level });
          }

          return {
            source: "gitlab",
            username: resolvedUsername || "GitLab",
            totalContributions,
            days,
          };
        } catch {
          return {
            source: "fallback",
            username,
            totalContributions: 0,
            days: [],
          };
        }
      },
    );
  },
};
