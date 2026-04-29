/**
 * Manual classification management
 */

import { databaseService } from '../services/database-service';
import { ask } from '../utils/prompt-helper';
import chalk from 'chalk';

export async function classifyRepo(repoName?: string): Promise<void> {
  const repos = databaseService.getRepositories();
  if (repos.length === 0) {
    console.log(chalk.yellow('No repositories found. Run: gsm fetch'));
    return;
  }

  let targetRepo = repoName
    ? repos.find(r => r.fullName === repoName || r.name === repoName)
    : undefined;

  if (!targetRepo && repoName) {
    console.log(chalk.red(`Repository "${repoName}" not found`));
    return;
  }

  if (!targetRepo) {
    const { selected } = await ask([{
      type: 'list',
      name: 'selected',
      message: 'Select a repository to classify:',
      choices: repos.map(r => ({ name: r.fullName, value: r })),
      pageSize: 15
    }]);
    targetRepo = selected;
  }

  if (!targetRepo) return;

  const categories = databaseService.getCategories();
  if (categories.length === 0) {
    console.log(chalk.yellow('No categories exist. Run: gsm analyze or gsm lists add <name>'));
    return;
  }

  const { category } = await ask([{
    type: 'list',
    name: 'category',
    message: `Classify "${targetRepo.fullName}" as:`,
    choices: [
      ...categories.map(c => ({ name: c.name, value: c })),
      { name: chalk.gray('(uncategorized)'), value: null }
    ]
  }]);

  if (category) {
    databaseService.saveClassification(targetRepo.id, category.id, 1.0, 'Manually classified', true);
    console.log(chalk.green(`✓ Classified "${targetRepo.fullName}" as [${category.name}]`));
  } else {
    databaseService.saveClassification(targetRepo.id, null, 0, 'Uncategorized', true);
    console.log(chalk.yellow(`✓ Removed classification from "${targetRepo.fullName}"`));
  }
}

export async function bulkClassify(filter?: string): Promise<void> {
  const classified = databaseService.getClassifiedRepos();
  const target = filter
    ? classified.filter(c =>
      c.repo.name.toLowerCase().includes(filter.toLowerCase()) ||
      c.categories.some(cat => cat.name.toLowerCase().includes(filter.toLowerCase()))
    )
    : classified;

  if (target.length === 0) {
    console.log(chalk.yellow('No matching repositories found'));
    return;
  }

  const categories = databaseService.getCategories();
  const { category } = await ask([{
    type: 'list',
    name: 'category',
    message: 'Select category to assign:',
    choices: categories.map(c => ({ name: c.name, value: c }))
  }]);

  for (const { repo } of target) {
    databaseService.saveClassification(repo.id, category.id, 1.0, 'Bulk classified', true);
    console.log(chalk.gray(`  ${repo.fullName} → [${category.name}]`));
  }

  console.log(chalk.green(`✓ Classified ${target.length} repositories as [${category.name}]`));
}
