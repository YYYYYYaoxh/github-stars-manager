/**
 * Ollama-based classification provider
 */

import type { AIProvider } from './base-provider';
import type { Repository, ClassificationResult } from '../models/types';
import { buildClassificationPrompt, buildBatchClassificationPrompt } from '../utils/prompts';

export class OllamaProvider implements AIProvider {
  public readonly name = 'ollama';
  private baseUrl: string;
  private model: string;

  constructor(baseUrl = 'http://localhost:11434', model = 'llama3.2') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.model = model;
  }

  private async generate(prompt: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        prompt,
        stream: false,
        options: { temperature: 0.3 }
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Ollama API error: ${response.status} ${error}`);
    }

    const data = await response.json() as { response: string };
    return data.response;
  }

  private parseResponse(content: string): { categories: string[]; confidence: number; reason: string } {
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [parsed.category || 'Other'],
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
      reason: parsed.reason || ''
    };
  }

  async classifyRepository(repo: Repository, categories: string[]): Promise<ClassificationResult> {
    const prompt = buildClassificationPrompt(repo, categories);
    const content = await this.generate(prompt);
    const result = this.parseResponse(content);
    return {
      repoId: repo.id,
      suggestedCategories: result.categories,
      confidence: result.confidence,
      reason: result.reason
    };
  }

  async classifyBatch(repos: Repository[], categories: string[]): Promise<ClassificationResult[]> {
    if (repos.length === 0) return [];
    if (repos.length === 1) return [await this.classifyRepository(repos[0], categories)];

    const prompt = buildBatchClassificationPrompt(repos, categories);
    const content = await this.generate(prompt);

    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned) as Array<{ index: number; categories: string[]; confidence: number; reason: string }>;

    return parsed.map(item => ({
      repoId: repos[item.index]?.id ?? 0,
      suggestedCategories: item.categories,
      confidence: item.confidence,
      reason: item.reason
    }));
  }
}
