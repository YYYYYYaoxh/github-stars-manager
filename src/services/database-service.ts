/**
 * SQLite database service for local caching
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as os from 'os';
import type { Repository, Category, Classification, GitHubList } from '../models/types';

const DB_DIR = path.join(os.homedir(), '.github-stars-manager');
const DB_FILE = path.join(DB_DIR, 'stars.db');

export class DatabaseService {
  private db: Database.Database;

  constructor() {
    this.db = new Database(DB_FILE);
    this.initTables();
  }

  private initTables(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS repositories (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        full_name TEXT NOT NULL UNIQUE,
        description TEXT,
        html_url TEXT NOT NULL,
        language TEXT,
        topics TEXT,
        stargazers_count INTEGER DEFAULT 0,
        fork INTEGER DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        pushed_at TEXT,
        readme_content TEXT,
        starred_at TEXT
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS classifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        repo_id INTEGER NOT NULL,
        category_id INTEGER,
        confidence REAL DEFAULT 0,
        ai_reason TEXT,
        manual_override INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        UNIQUE(repo_id, category_id),
        FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS github_lists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        github_list_id INTEGER,
        synced INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS list_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        list_id INTEGER NOT NULL,
        repo_id INTEGER NOT NULL,
        synced INTEGER DEFAULT 0,
        UNIQUE(list_id, repo_id),
        FOREIGN KEY (list_id) REFERENCES github_lists(id) ON DELETE CASCADE,
        FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_repos_language ON repositories(language);
      CREATE INDEX IF NOT EXISTS idx_classifications_repo ON classifications(repo_id);
      CREATE INDEX IF NOT EXISTS idx_classifications_category ON classifications(category_id);
    `);
  }

  // Repository operations
  saveRepositories(repos: Repository[]): void {
    const insert = this.db.prepare(`
      INSERT INTO repositories (id, name, full_name, description, html_url, language, topics,
        stargazers_count, fork, created_at, updated_at, pushed_at, readme_content, starred_at)
      VALUES (@id, @name, @fullName, @description, @htmlUrl, @language, @topics,
        @stargazersCount, @fork, @createdAt, @updatedAt, @pushedAt, @readmeContent, @starredAt)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        full_name = excluded.full_name,
        description = excluded.description,
        html_url = excluded.html_url,
        language = excluded.language,
        topics = excluded.topics,
        stargazers_count = excluded.stargazers_count,
        fork = excluded.fork,
        updated_at = excluded.updated_at,
        pushed_at = excluded.pushed_at,
        readme_content = excluded.readme_content,
        starred_at = excluded.starred_at
    `);

    const transaction = this.db.transaction((items: Repository[]) => {
      for (const repo of items) {
        insert.run({
          id: repo.id,
          name: repo.name,
          fullName: repo.fullName,
          description: repo.description,
          htmlUrl: repo.htmlUrl,
          language: repo.language,
          topics: JSON.stringify(repo.topics),
          stargazersCount: repo.stargazersCount,
          fork: repo.fork ? 1 : 0,
          createdAt: repo.createdAt,
          updatedAt: repo.updatedAt,
          pushedAt: repo.pushedAt,
          readmeContent: repo.readmeContent,
          starredAt: repo.starredAt
        });
      }
    });

    transaction(repos);
  }

  getRepositories(): Repository[] {
    const rows = this.db.prepare('SELECT * FROM repositories ORDER BY starred_at DESC').all();
    return rows.map(this.rowToRepo);
  }

  getRepositoryById(id: number): Repository | undefined {
    const row = this.db.prepare('SELECT * FROM repositories WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return row ? this.rowToRepo(row) : undefined;
  }

  getRepositoryCount(): number {
    const result = this.db.prepare('SELECT COUNT(*) as count FROM repositories').get() as { count: number };
    return result.count;
  }

  private rowToRepo(row: unknown): Repository {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as number,
      name: r.name as string,
      fullName: r.full_name as string,
      description: r.description as string | null,
      htmlUrl: r.html_url as string,
      language: r.language as string | null,
      topics: JSON.parse((r.topics as string) || '[]'),
      stargazersCount: r.stargazers_count as number,
      fork: !!r.fork,
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
      pushedAt: r.pushed_at as string,
      readmeContent: r.readme_content as string | null,
      starredAt: r.starred_at as string
    };
  }

  // Category operations
  createCategory(name: string, description?: string | null): number {
    const result = this.db.prepare(
      'INSERT INTO categories (name, description) VALUES (?, ?)'
    ).run(name, description || null);
    return Number(result.lastInsertRowid);
  }

  getCategories(): Category[] {
    return this.db.prepare('SELECT * FROM categories ORDER BY name').all() as Category[];
  }

  getCategoryByName(name: string): Category | undefined {
    return this.db.prepare('SELECT * FROM categories WHERE name = ?').get(name) as Category | undefined;
  }

  deleteCategory(id: number): void {
    this.db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  }

  getCategoryRepoCount(categoryId: number): number {
    const result = this.db.prepare(
      'SELECT COUNT(*) as count FROM classifications WHERE category_id = ?'
    ).get(categoryId) as { count: number };
    return result.count;
  }

  // Classification operations
  saveClassification(repoId: number, categoryId: number | null, confidence: number, reason?: string | null, manualOverride = false): void {
    if (categoryId === null) {
      this.clearClassifications(repoId);
      return;
    }
    this.db.prepare(`
      INSERT INTO classifications (repo_id, category_id, confidence, ai_reason, manual_override)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(repo_id, category_id) DO UPDATE SET
        confidence = excluded.confidence,
        ai_reason = excluded.ai_reason,
        manual_override = excluded.manual_override,
        updated_at = datetime('now')
    `).run(repoId, categoryId, confidence, reason || null, manualOverride ? 1 : 0);
  }

  clearClassifications(repoId: number): void {
    this.db.prepare('DELETE FROM classifications WHERE repo_id = ?').run(repoId);
  }

  clearAllClassifications(): void {
    this.db.prepare('DELETE FROM classifications').run();
  }

  getClassifications(repoId?: number): Classification[] {
    if (repoId) {
      return this.db.prepare('SELECT * FROM classifications WHERE repo_id = ?').all(repoId) as Classification[];
    }
    return this.db.prepare('SELECT * FROM classifications').all() as Classification[];
  }

  getClassifiedRepos(): Array<{ repo: Repository; categories: Category[] }> {
    const rows = this.db.prepare(`
      SELECT r.*, c.id as cat_id, c.name as cat_name, c.description as cat_description
      FROM repositories r
      LEFT JOIN classifications cls ON r.id = cls.repo_id
      LEFT JOIN categories c ON cls.category_id = c.id
      ORDER BY r.starred_at DESC
    `).all();

    const repoMap = new Map<number, { repo: Repository; categories: Category[] }>();
    for (const row of rows as Array<Record<string, unknown>>) {
      const id = row.id as number;
      if (!repoMap.has(id)) {
        repoMap.set(id, {
          repo: this.rowToRepo(row),
          categories: []
        });
      }
      if (row.cat_id) {
        repoMap.get(id)!.categories.push({
          id: row.cat_id as number,
          name: row.cat_name as string,
          description: row.cat_description as string | null
        });
      }
    }
    return Array.from(repoMap.values());
  }

  // GitHub Lists operations
  createList(name: string, githubListId?: number | null, synced = false): number {
    const result = this.db.prepare(
      'INSERT INTO github_lists (name, github_list_id, synced) VALUES (?, ?, ?)'
    ).run(name, githubListId || null, synced ? 1 : 0);
    return Number(result.lastInsertRowid);
  }

  getLists(): GitHubList[] {
    return this.db.prepare('SELECT * FROM github_lists ORDER BY name').all() as GitHubList[];
  }

  getListByName(name: string): GitHubList | undefined {
    return this.db.prepare('SELECT * FROM github_lists WHERE name = ?').get(name) as GitHubList | undefined;
  }

  updateListSyncStatus(id: number, githubListId: number, synced: boolean): void {
    this.db.prepare(
      'UPDATE github_lists SET github_list_id = ?, synced = ?, updated_at = datetime("now") WHERE id = ?'
    ).run(githubListId, synced ? 1 : 0, id);
  }

  addRepoToList(listId: number, repoId: number, synced = false): void {
    this.db.prepare(
      'INSERT OR IGNORE INTO list_items (list_id, repo_id, synced) VALUES (?, ?, ?)'
    ).run(listId, repoId, synced ? 1 : 0);
  }

  getListItems(listId: number): number[] {
    const rows = this.db.prepare('SELECT repo_id FROM list_items WHERE list_id = ?').all(listId) as Array<{ repo_id: number }>;
    return rows.map(r => r.repo_id);
  }

  close(): void {
    this.db.close();
  }
}

export const databaseService = new DatabaseService();
