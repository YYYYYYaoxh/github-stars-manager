/**
 * Sync local classifications to GitHub Lists
 */

import { GitHubService } from '../services/github-service';
import { databaseService } from '../services/database-service';
import { configService } from '../services/config-service';
import type { SyncOptions } from '../models/types';
import chalk from 'chalk';

export async function syncToGitHub(options: SyncOptions): Promise<void> {
  const token = configService.getConfig().githubToken;
  if (!token) {
    console.log(chalk.red('Not authenticated. Run: gsm login <token>'));
    process.exit(1);
  }

  const gh = new GitHubService(token);
  const classified = databaseService.getClassifiedRepos();
  const categories = databaseService.getCategories();

  if (categories.length === 0) {
    console.log(chalk.yellow('No categories to sync. Run: gsm analyze'));
    return;
  }

  // Get existing GitHub lists
  console.log(chalk.blue('Fetching existing GitHub lists...'));
  const existingLists = await gh.getLists();

  for (const cat of categories) {
    const catRepos = classified.filter(c => c.categories.some(cg => cg.id === cat.id));
    if (catRepos.length === 0) continue;

    console.log(chalk.blue(`\nSyncing category "${cat.name}" (${catRepos.length} repos)...`));

    if (options.dryRun) {
      for (const { repo } of catRepos) {
        console.log(chalk.gray(`  [dry-run] Would add ${repo.fullName} to list "${cat.name}"`));
      }
      continue;
    }

    let listId: number;
    const existing = existingLists.find(l => l.name === cat.name);

    if (existing) {
      listId = existing.id;
      console.log(chalk.gray(`  Using existing list #${listId}`));
    } else {
      listId = await gh.createList(cat.name);
      console.log(chalk.green(`  Created list "${cat.name}" (#${listId})`));
    }

    // Add repos to list
    for (const { repo } of catRepos) {
      const [owner, name] = repo.fullName.split('/');
      try {
        await gh.addRepoToList(listId, owner, name);
        console.log(chalk.gray(`  ✓ ${repo.fullName}`));
      } catch (error: any) {
        if (error.status === 422) {
          console.log(chalk.gray(`  ✓ ${repo.fullName} (already in list)`));
        } else {
          console.log(chalk.red(`  ✗ ${repo.fullName}: ${error.message}`));
        }
      }
    }

    // Update local sync status
    const localList = databaseService.getListByName(cat.name);
    if (localList) {
      databaseService.updateListSyncStatus(localList.id!, listId, true);
    } else {
      databaseService.createList(cat.name, listId, true);
    }
  }

  console.log(chalk.green('\n✓ Sync complete!'));
}
