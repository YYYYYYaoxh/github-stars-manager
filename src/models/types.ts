/**
 * Data models for GitHub Stars Manager
 */

export interface Repository {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  language: string | null;
  topics: string[];
  stargazersCount: number;
  fork: boolean;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  readmeContent: string | null;
  starredAt: string;
}

export interface Category {
  id?: number;
  name: string;
  description: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Classification {
  id?: number;
  repoId: number;
  categoryId: number | null;
  confidence: number;
  aiReason: string | null;
  manualOverride: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClassificationResult {
  repoId: number;
  suggestedCategories: string[];
  confidence: number;
  reason: string;
}

export interface GitHubList {
  id?: number;
  name: string;
  githubListId?: number | null;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppConfig {
  githubToken: string | null;
  aiProvider: 'openai' | 'ollama' | 'minimax';
  aiModel: string;
  openaiApiKey: string | null;
  openaiBaseUrl: string | null;
  ollamaBaseUrl: string;
  minimaxApiKey: string | null;
  defaultCategories: string[];
}

export interface AnalyzeOptions {
  batchSize?: number;
  concurrency?: number;
  dryRun?: boolean;
  categories?: string[];
}

export interface SyncOptions {
  dryRun?: boolean;
  force?: boolean;
}

export interface FetchOptions {
  username?: string;
  forceRefresh?: boolean;
}
