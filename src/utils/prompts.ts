/**
 * AI prompts for repository classification
 */

import type { Repository } from '../models/types';

export function buildClassificationPrompt(
  repo: Repository,
  categories: string[]
): string {
  const topicsStr = repo.topics.length > 0 ? repo.topics.join(', ') : 'none';
  const readmePreview = repo.readmeContent
    ? repo.readmeContent.slice(0, 2000).replace(/\s+/g, ' ')
    : 'No README available';

  return `Analyze this GitHub repository and suggest the most appropriate categories.

Repository: ${repo.fullName}
Description: ${repo.description || 'N/A'}
Language: ${repo.language || 'N/A'}
Topics: ${topicsStr}
Stars: ${repo.stargazersCount}

README Preview (first 2000 chars):
${readmePreview}

Available categories: ${categories.join(', ')}

Respond in JSON format only:
{
  "categories": ["CategoryName"],
  "confidence": 0.85,
  "reason": "Brief explanation of why this repository fits the suggested categories"
}

Rules:
- Select 1-3 most relevant categories from the available list.
- Confidence is a number between 0 and 1.
- If unsure, use "Other" category with lower confidence.
- Return ONLY the JSON object, no markdown formatting or extra text.`;
}

export function buildBatchClassificationPrompt(
  repos: Repository[],
  categories: string[]
): string {
  const reposText = repos.map((r, i) => {
    const topics = r.topics.length > 0 ? r.topics.join(', ') : 'none';
    return `[${i}] ${r.fullName} | ${r.language || 'N/A'} | ${r.description || 'N/A'} | topics: ${topics}`;
  }).join('\n');

  return `Analyze these GitHub repositories and suggest categories for each.

Available categories: ${categories.join(', ')}

Repositories:
${reposText}

Respond in JSON format only as an array:
[
  {
    "index": 0,
    "categories": ["CategoryName"],
    "confidence": 0.85,
    "reason": "Brief explanation"
  }
]

Rules:
- Provide one entry for each repository with matching index.
- Select 1-3 most relevant categories per repo.
- Confidence is a number between 0 and 1.
- Return ONLY the JSON array, no markdown formatting or extra text.`;
}
