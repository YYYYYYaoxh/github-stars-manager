/**
 * Show starred repositories
 */

import { databaseService } from '../services/database-service';
import chalk from 'chalk';

export function showStars(filter?: string): void {
  const repos = databaseService.getClassifiedRepos();

  if (repos.length === 0) {
    console.log(chalk.yellow('No repositories found. Run: gsm fetch'));
    return;
  }

  const filtered = filter
    ? repos.filter(r =>
        r.repo.name.toLowerCase().includes(filter.toLowerCase()) ||
        r.repo.fullName.toLowerCase().includes(filter.toLowerCase()) ||
        r.repo.language?.toLowerCase().includes(filter.toLowerCase()) ||
        r.categories.some(c => c.name.toLowerCase().includes(filter.toLowerCase()))
      )
    : repos;

  console.log(chalk.bold(`\nTotal: ${filtered.length} repositories\n`));
  console.log(chalk.gray('─'.repeat(80)));

  for (const { repo, categories } of filtered) {
    const catStr = categories.length > 0
      ? categories.map(c => chalk.cyan(`[${c.name}]`)).join(' ')
      : chalk.gray('[uncategorized]');

    console.log(`${chalk.green('★')} ${chalk.bold(repo.fullName)} ${catStr}`);
    if (repo.description) {
      console.log(`  ${repo.description.slice(0, 70)}${repo.description.length > 70 ? '...' : ''}`);
    }
    console.log(`  ${chalk.gray(repo.language || 'N/A')} | ⭐ ${repo.stargazersCount} | ${chalk.blue(repo.htmlUrl)}`);
    console.log(chalk.gray('─'.repeat(80)));
  }
}
