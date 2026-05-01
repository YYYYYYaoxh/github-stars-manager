/**
 * Sync local classifications to GitHub Lists via GraphQL
 * GitHub Lists REST API is not public; GraphQL is used instead.
 */

import { databaseService } from '../services/database-service';
import { configService } from '../services/config-service';
import type { SyncOptions } from '../models/types';
import chalk from 'chalk';

const GRAPHQL_URL = 'https://api.github.com/graphql';

async function gql(
  token: string,
  query: string,
  variables?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Authorization': `token ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query, variables })
  });
  const json = await res.json() as { data?: Record<string, unknown>; errors?: unknown[] };
  if (json.errors) {
    throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data!;
}

async function fetchGitHubLists(token: string): Promise<Array<{ id: string; name: string }>> {
  const data = await gql(token, `{
    viewer {
      lists(first: 20) {
        nodes { id name }
      }
    }
  }`);
  const viewer = data.viewer as any;
  return viewer.lists.nodes as Array<{ id: string; name: string }>;
}

async function createGitHubList(token: string, name: string): Promise<string> {
  const data = await gql(token, `
    mutation($name: String!) {
      createUserList(input: { name: $name }) {
        list { id name }
      }
    }
  `, { name });
  const mutation = data.createUserList as any;
  return mutation.list.id as string;
}

async function resolveRepoNodeIds(
  token: string,
  fullNames: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const BATCH = 20;

  for (let i = 0; i < fullNames.length; i += BATCH) {
    const batch = fullNames.slice(i, i + BATCH);
    const aliases = batch.map((n, idx) => {
      const [owner, name] = n.split('/');
      return `r${idx}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { id nameWithOwner }`;
    }).join('\n');

    const data = await gql(token, `{ ${aliases} }`);
    for (const key of Object.keys(data)) {
      const repo = data[key] as { id: string; nameWithOwner: string } | null;
      if (repo) map.set(repo.nameWithOwner, repo.id);
    }
  }

  return map;
}

async function addItemsToList(token: string, listId: string, itemIds: string[], onProgress?: (done: number) => void): Promise<void> {
  let done = 0;
  for (const itemId of itemIds) {
    await gql(token, `
      mutation($itemId: ID!, $listIds: [ID!]!) {
        updateUserListsForItem(input: { itemId: $itemId, listIds: $listIds }) {
          item { ... on Repository { nameWithOwner } }
        }
      }
    `, { itemId, listIds: [listId] });
    done++;
    if (onProgress) onProgress(done);
  }
}

export async function syncToGitHub(options: SyncOptions): Promise<void> {
  const token = configService.getConfig().githubToken;
  if (!token) {
    console.log(chalk.red('Not authenticated. Run: gsm login <token>'));
    process.exit(1);
  }

  const classified = databaseService.getClassifiedRepos();
  const categories = databaseService.getCategories();

  if (categories.length === 0) {
    console.log(chalk.yellow('No categories to sync. Run: gsm analyze'));
    return;
  }

  // Build category -> repo full names
  const catReposMap = new Map<string, string[]>();
  for (const cat of categories) {
    const repoNames = classified
      .filter(c => c.categories.some(cg => cg.id === cat.id))
      .map(c => c.repo.fullName);
    if (repoNames.length > 0) catReposMap.set(cat.name, repoNames);
  }

  if (options.dryRun) {
    console.log(chalk.blue('[dry-run] Would sync:'));
    for (const [cat, repos] of catReposMap) {
      console.log(`  ${chalk.cyan(cat)}: ${repos.length} repos`);
    }
    return;
  }

  // Fetch GitHub Lists via GraphQL
  console.log(chalk.blue('Fetching GitHub Lists via GraphQL...'));
  const ghLists = await fetchGitHubLists(token);
  const listIdMap = new Map(ghLists.map(l => [l.name, l.id]));
  console.log(chalk.gray(`  Found ${ghLists.length} existing lists`));

  for (const [catName, repoNames] of catReposMap) {
    console.log(chalk.blue(`\nSyncing "${catName}" (${repoNames.length} repos)...`));

    // Get or create list
    let listId = listIdMap.get(catName);
    if (!listId) {
      console.log(chalk.gray(`  Creating list...`));
      listId = await createGitHubList(token, catName);
      listIdMap.set(catName, listId);
    }
    console.log(chalk.gray(`  List id: ${listId}`));

    // Resolve repo node IDs
    console.log(chalk.gray(`  Resolving repo node IDs...`));
    const repoIdMap = await resolveRepoNodeIds(token, repoNames);
    const foundIds = Array.from(repoIdMap.values());
    const notFound = repoNames.filter(n => !repoIdMap.has(n));

    if (notFound.length > 0) {
      console.log(chalk.yellow(`  Skipped ${notFound.length} repos (not resolvable):`));
      notFound.slice(0, 5).forEach(n => console.log(chalk.gray(`    - ${n}`)));
    }

    if (foundIds.length === 0) {
      console.log(chalk.gray(`  Nothing to add`));
      continue;
    }

    process.stdout.write(chalk.gray(`  Adding ${foundIds.length} repos: `));
    await addItemsToList(token, listId, foundIds, (done) => {
      if (done % 10 === 0 || done === foundIds.length) {
        process.stdout.write(chalk.gray(`${done}/${foundIds.length} `));
      }
    });
    process.stdout.write('\n');
    console.log(chalk.green(`  ✓ Done`));

    // Update local record
    const localList = databaseService.getListByName(catName);
    if (!localList) {
      databaseService.createList(catName, null, true);
    }
  }

  console.log(chalk.green('\n✓ Sync complete!'));
}
