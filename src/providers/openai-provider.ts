/**
 * OpenAI-based classification provider
 */

import type { AIProvider } from './base-provider';
import type { Repository, ClassificationResult } from '../models/types';
import { buildClassificationPrompt, buildBatchClassificationPrompt } from '../utils/prompts';

interface OpenAIConfig {
  apiKey: string;
  baseUrl?: string;
  model: string;
}

export class OpenAIProvider implements AIProvider {
  public readonly name = 'openai';
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor(apiKey: string, baseUrl?: string | null, model = 'gpt-4o-mini') {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl || 'https://api.openai.com/v1';
    this.model = model;
  }

  private async request(messages: Array<{ role: string; content: string }>): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.3,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} ${error}`);
    }

    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    return data.choices[0].message.content;
  }

  private parseResponse(content: string): { categories: string[]; confidence: number; reason: string } {
    const cleaned = content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [parsed.category || 'Other'],
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
      reason: parsed.reason || ''
    };
  }

  async classifyRepository(repo: Repository, categories: string[]): Promise<ClassificationResult> {
    const prompt = buildClassificationPrompt(repo, categories);
    const content = await this.request([
      { role: 'system', content: 'You are a technical classifier for GitHub repositories.' },
      { role: 'user', content: prompt }
    ]);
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
    const content = await this.request([
      { role: 'system', content: 'You are a technical classifier for GitHub repositories.' },
      { role: 'user', content: prompt }
    ]);

    const cleaned = content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned) as Array<{ index: number; categories: string[]; confidence: number; reason: string }>;

    return parsed.map(item => ({
      repoId: repos[item.index]?.id ?? 0,
      suggestedCategories: item.categories,
      confidence: item.confidence,
      reason: item.reason
    }));
  }
}
