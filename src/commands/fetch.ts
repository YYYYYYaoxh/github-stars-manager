/**
 * Fetch starred repositories from GitHub
 */

import { GitHubService } from '../services/github-service';
import { databaseService } from '../services/database-service';
import { configService } from '../services/config-service';
import type { FetchOptions } from '../models/types';
import chalk from 'chalk';

export async function fetchStars(options: FetchOptions): Promise<void> {
  const token = configService.getConfig().githubToken;
  if (!token) {
    console.log(chalk.red('Not authenticated. Run: gsm login <token>'));
    process.exit(1);
  }

  const gh = new GitHubService(token);
  console.log(chalk.blue(`Fetching starred repositories${options.username ? ` for ${options.username}` : ''}...`));

  const repos = await gh.fetchStarredRepos(options);
  console.log(chalk.green(`Fetched ${repos.length} repositories`));

  // Optionally fetch READMEs (expensive, skip by default or do for first 50)
  console.log(chalk.gray('Saving to local database...'));
  databaseService.saveRepositories(repos);

  console.log(chalk.green(`✓ Saved ${repos.length} repositories to local cache`));
  console.log(chalk.gray(`Run 'gsm analyze' to classify them with AI`));
}
