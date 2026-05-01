/**
 * AI-powered repository analysis
 */

import { databaseService } from '../services/database-service';
import { configService } from '../services/config-service';
import { createProvider } from '../providers/base-provider';
import { ask } from '../utils/prompt-helper';
import type { Repository, ClassificationResult } from '../models/types';
import chalk from 'chalk';

const BATCH_SIZE = 5;

export async function analyzeRepos(options: { interactive?: boolean; batchSize?: number }): Promise<void> {
  const config = configService.getConfig();

  if (!config.githubToken) {
    console.log(chalk.red('Not authenticated. Run: gsm login <token>'));
    process.exit(1);
  }

  // Validate AI config
  if (config.aiProvider === 'openai' && !config.openaiApiKey) {
    console.log(chalk.red('OpenAI API key not configured. Run: gsm config set openaiApiKey <key>'));
    process.exit(1);
  }
  if (config.aiProvider === 'minimax' && !config.minimaxApiKey) {
    console.log(chalk.red('MiniMax API key not configured. Run: gsm config set minimaxApiKey <key>'));
    process.exit(1);
  }

  const apiKey = config.aiProvider === 'minimax'
    ? (config.minimaxApiKey || undefined)
    : (config.openaiApiKey || undefined);

  const provider = createProvider(config.aiProvider, {
    apiKey,
    baseUrl: config.openaiBaseUrl || config.ollamaBaseUrl,
    model: config.aiModel
  });

  const repos = databaseService.getRepositories();
  if (repos.length === 0) {
    console.log(chalk.yellow('No repositories to analyze. Run: gsm fetch'));
    return;
  }

  const categories = config.defaultCategories;
  const batchSize = options.batchSize || BATCH_SIZE;

  console.log(chalk.blue(`Analyzing ${repos.length} repositories with ${provider.name} (${config.aiModel})...`));
  console.log(chalk.gray(`Using categories: ${categories.join(', ')}`));

  let processed = 0;
  const results: ClassificationResult[] = [];

  for (let i = 0; i < repos.length; i += batchSize) {
    const batch = repos.slice(i, i + batchSize);
    console.log(chalk.gray(`\nBatch ${Math.floor(i / batchSize) + 1}/${Math.ceil(repos.length / batchSize)}`));

    try {
      const batchResults = await provider.classifyBatch(batch, categories);
      results.push(...batchResults);
      processed += batch.length;
      console.log(chalk.green(`  ✓ ${processed}/${repos.length} analyzed`));
    } catch (error: any) {
      console.log(chalk.red(`  ✗ Batch failed: ${error.message}`));
      // Fallback: analyze one by one
      for (const repo of batch) {
        try {
          const singleResult = await provider.classifyRepository(repo, categories);
          results.push(singleResult);
          processed++;
          console.log(chalk.green(`  ✓ ${processed}/${repos.length} (fallback)`));
        } catch (e: any) {
          console.log(chalk.red(`    ✗ ${repo.fullName}: ${e.message}`));
        }
      }
    }
  }

  // Save results
  console.log(chalk.blue('\nSaving classification results...'));
  for (const result of results) {
    const repo = repos.find(r => r.id === result.repoId);
    if (!repo) continue;

    // Ensure categories exist
    for (const catName of result.suggestedCategories) {
      const existing = databaseService.getCategoryByName(catName);
      if (!existing) {
        databaseService.createCategory(catName, null);
      }
    }

    // Save primary classification
    const primaryCat = result.suggestedCategories[0];
    if (primaryCat) {
      const cat = databaseService.getCategoryByName(primaryCat);
      if (cat?.id) {
        databaseService.saveClassification(result.repoId, cat.id, result.confidence, result.reason);
      }
    }
  }

  console.log(chalk.green(`✓ Analysis complete! ${results.length} repositories classified.`));

  if (options.interactive) {
    await reviewClassifications(repos, results, categories);
  }
}

async function reviewClassifications(
  repos: Repository[],
  results: ClassificationResult[],
  categories: string[]
): Promise<void> {
  console.log(chalk.blue('\nInteractive review mode:'));

  for (const result of results) {
    const repo = repos.find(r => r.id === result.repoId);
    if (!repo) continue;

    const currentCats = result.suggestedCategories.join(', ');
    console.log(`\n${chalk.bold(repo.fullName)}`);
    console.log(`  ${chalk.gray(repo.description || 'No description')}`);
    console.log(`  AI suggests: ${chalk.cyan(currentCats)} (confidence: ${result.confidence})`);

    const { action } = await ask([{
      type: 'list',
      name: 'action',
      message: 'Action?',
      choices: [
        { name: 'Accept', value: 'accept' },
        { name: 'Change category', value: 'change' },
        { name: 'Skip', value: 'skip' }
      ],
      default: 'accept'
    }]);

    if (action === 'change') {
      const { newCat } = await ask([{
        type: 'list',
        name: 'newCat',
        message: 'Select category:',
        choices: categories
      }]);

      const cat = databaseService.getCategoryByName(newCat);
      if (cat?.id) {
        databaseService.saveClassification(result.repoId, cat.id, 1.0, 'Manually classified', true);
      }
    }
  }
}
