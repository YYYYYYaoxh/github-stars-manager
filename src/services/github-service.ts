/**
 * GitHub API service using Octokit
 */

import type { Repository, FetchOptions } from '../models/types';

export class GitHubService {
  private octokit: any;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.octokit = null;
  }

  private async init(): Promise<void> {
    if (!this.octokit) {
      const { Octokit } = await import('octokit');
      this.octokit = new Octokit({
        auth: this.token,
        headers: {
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        }
      });
    }
  }

  async getAuthenticatedUser(): Promise<{ login: string; id: number }> {
    await this.init();
    const { data } = await this.octokit.rest.users.getAuthenticated();
    return { login: data.login, id: data.id };
  }

  async fetchStarredRepos(options: FetchOptions = {}): Promise<Repository[]> {
    await this.init();
    const username = options.username;
    const perPage = 100;
    const repos: Repository[] = [];
    let page = 1;

    while (true) {
      const { data } = username
        ? await this.octokit.rest.activity.listReposStarredByUser({
          username,
          per_page: perPage,
          page
        })
        : await this.octokit.rest.activity.listReposStarredByAuthenticatedUser({
          per_page: perPage,
          page
        });

      if (!data.length) break;

      for (const item of data) {
        const starredRepo = item as Record<string, any>;
        const repo = starredRepo.repo || starredRepo;
        repos.push(this.mapToRepository(repo, starredRepo.starred_at));
      }

      if (data.length < perPage) break;
      page++;
    }

    return repos;
  }

  async fetchReadme(owner: string, repo: string): Promise<string | null> {
    await this.init();
    try {
      const { data } = await this.octokit.rest.repos.getReadme({ owner, repo });
      const content = Buffer.from(data.content, 'base64').toString('utf-8');
      return content;
    } catch {
      return null;
    }
  }

  async createList(name: string, description?: string): Promise<number> {
    await this.init();
    try {
      const { data } = await this.octokit.request('POST /user/lists', {
        name,
        description: description || '',
        private: false
      });
      return data.id;
    } catch (error: any) {
      if (error.status === 422 && error.response?.data?.errors?.some((e: any) => e.message?.includes('already_exists'))) {
        const { data } = await this.octokit.request('GET /user/lists');
        const existing = data.find((l: any) => l.name === name);
        if (existing) return existing.id;
      }
      throw error;
    }
  }

  async getLists(): Promise<Array<{ id: number; name: string }>> {
    await this.init();
    const { data } = await this.octokit.request('GET /user/lists');
    return data.map((l: any) => ({ id: l.id, name: l.name }));
  }

  async addRepoToList(listId: number, owner: string, repo: string): Promise<void> {
    await this.init();
    await this.octokit.request(`POST /user/lists/${listId}/repos/${owner}/${repo}`);
  }

  async removeRepoFromList(listId: number, owner: string, repo: string): Promise<void> {
    await this.init();
    await this.octokit.request(`DELETE /user/lists/${listId}/repos/${owner}/${repo}`);
  }

  async getListRepos(listId: number): Promise<Array<{ id: number; full_name: string }>> {
    await this.init();
    const { data } = await this.octokit.request(`GET /user/lists/${listId}/repos`);
    return data.map((r: any) => ({ id: r.id, full_name: r.full_name }));
  }

  private mapToRepository(raw: any, starredAt?: string): Repository {
    return {
      id: raw.id,
      name: raw.name,
      fullName: raw.full_name,
      description: raw.description,
      htmlUrl: raw.html_url,
      language: raw.language,
      topics: raw.topics || [],
      stargazersCount: raw.stargazers_count || 0,
      fork: raw.fork || false,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      pushedAt: raw.pushed_at,
      readmeContent: null,
      starredAt: starredAt || raw.starred_at || raw.updated_at
    };
  }
}
