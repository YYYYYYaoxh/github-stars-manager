/**
 * Base interface for AI classification providers
 */

import type { Repository, ClassificationResult } from '../models/types';

export interface AIProvider {
  name: string;

  /**
   * Classify a single repository
   */
  classifyRepository(repo: Repository, categories: string[]): Promise<ClassificationResult>;

  /**
   * Classify multiple repositories in a batch
   */
  classifyBatch(repos: Repository[], categories: string[]): Promise<ClassificationResult[]>;
}

export function createProvider(
  provider: 'openai' | 'ollama',
  config: { apiKey?: string; baseUrl?: string; model: string }
): AIProvider {
  if (provider === 'openai') {
    const { OpenAIProvider } = require('./openai-provider');
    return new OpenAIProvider(config.apiKey!, config.baseUrl, config.model);
  }
  const { OllamaProvider } = require('./ollama-provider');
  return new OllamaProvider(config.baseUrl || 'http://localhost:11434', config.model);
}
