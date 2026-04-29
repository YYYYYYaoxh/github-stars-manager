/**
 * Manage categories / local lists
 */

import { databaseService } from '../services/database-service';
import chalk from 'chalk';

export function listCategories(): void {
  const cats = databaseService.getCategories();
  if (cats.length === 0) {
    console.log(chalk.yellow('No categories yet. Run: gsm analyze'));
    return;
  }

  console.log(chalk.bold('\nCategories:\n'));
  for (const cat of cats) {
    const count = databaseService.getCategoryRepoCount(cat.id!);
    console.log(`  ${chalk.cyan(cat.name)} ${chalk.gray(`(${count} repos)`)}${cat.description ? ` - ${cat.description}` : ''}`);
  }
}

export function addCategory(name: string, description?: string): void {
  try {
    const id = databaseService.createCategory(name, description);
    console.log(chalk.green(`✓ Created category "${name}" (id: ${id})`));
  } catch {
    console.log(chalk.yellow(`Category "${name}" already exists`));
  }
}

export function removeCategory(name: string): void {
  const cat = databaseService.getCategoryByName(name);
  if (!cat) {
    console.log(chalk.red(`Category "${name}" not found`));
    return;
  }
  databaseService.deleteCategory(cat.id!);
  console.log(chalk.green(`✓ Removed category "${name}"`));
}
