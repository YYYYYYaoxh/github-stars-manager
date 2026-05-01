/**
 * Configuration management service
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import type { AppConfig } from '../models/types';

const CONFIG_DIR = path.join(os.homedir(), '.github-stars-manager');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: AppConfig = {
  githubToken: null,
  aiProvider: 'openai',
  aiModel: 'gpt-4o-mini',
  openaiApiKey: null,
  openaiBaseUrl: null,
  ollamaBaseUrl: 'http://localhost:11434',
  minimaxApiKey: null,
  defaultCategories: [
    'Frontend',
    'Backend',
    'AI/ML',
    'DevOps',
    'Tools',
    'Learning',
    'Mobile',
    'Data',
    'Security',
    'Game',
    'Other'
  ]
};

export class ConfigService {
  private config: AppConfig;

  constructor() {
    this.ensureConfigDir();
    this.config = this.loadConfig();
  }

  private ensureConfigDir(): void {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
  }

  private loadConfig(): AppConfig {
    if (fs.existsSync(CONFIG_FILE)) {
      try {
        const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
        const parsed = JSON.parse(data) as Partial<AppConfig>;
        return { ...DEFAULT_CONFIG, ...parsed };
      } catch {
        return { ...DEFAULT_CONFIG };
      }
    }
    return { ...DEFAULT_CONFIG };
  }

  saveConfig(): void {
    this.ensureConfigDir();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2));
  }

  getConfig(): AppConfig {
    return { ...this.config };
  }

  setConfig<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.config[key] = value;
    this.saveConfig();
  }

  setMultipleConfig(updates: Partial<AppConfig>): void {
    this.config = { ...this.config, ...updates };
    this.saveConfig();
  }

  isAuthenticated(): boolean {
    return !!this.config.githubToken;
  }

  getConfigDir(): string {
    return CONFIG_DIR;
  }
}

export const configService = new ConfigService();
