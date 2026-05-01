#!/usr/bin/env node
/**
 * GitHub Stars Manager CLI
 */

import { Command } from 'commander';
import { login, logout, whoami } from './commands/auth';
import { fetchStars } from './commands/fetch';
import { showStars } from './commands/show';
import { analyzeRepos } from './commands/analyze';
import { listCategories, addCategory, removeCategory } from './commands/lists';
import { classifyRepo, bulkClassify } from './commands/classify';
import { syncToGitHub } from './commands/sync';
import { importCsv } from './commands/import-csv';
import { configService } from './services/config-service';
import chalk from 'chalk';

const program = new Command();

program
  .name('gsm')
  .description('AI-powered GitHub stars classification and management CLI')
  .version('1.0.0');

// Auth commands
program
  .command('login [token]')
  .description('Authenticate with GitHub (or set GSM_TOKEN env var)')
  .action(async (token?: string) => {
    await login(token || process.env.GSM_TOKEN);
  });

program
  .command('logout')
  .description('Remove GitHub authentication')
  .action(logout);

program
  .command('whoami')
  .description('Show current authentication status')
  .action(whoami);

// Fetch command
program
  .command('fetch [username]')
  .description('Fetch starred repositories from GitHub')
  .option('-f, --force', 'Force refresh all data')
  .action(async (username?: string, options: { force?: boolean } = {}) => {
    await fetchStars({ username, forceRefresh: options.force });
  });

// Show command
program
  .command('show [filter]')
  .description('Show starred repositories (optionally filtered)')
  .action((filter?: string) => {
    showStars(filter);
  });

// Analyze command
program
  .command('analyze')
  .description('Analyze and classify repositories with AI')
  .option('-i, --interactive', 'Review each classification interactively')
  .option('-b, --batch-size <size>', 'Batch size for AI analysis', '5')
  .action(async (options: { interactive?: boolean; batchSize?: string }) => {
    await analyzeRepos({
      interactive: options.interactive,
      batchSize: parseInt(options.batchSize || '5', 10)
    });
  });

// Lists / categories commands
const listsCmd = program
  .command('lists')
  .description('Manage categories / local lists');

listsCmd
  .command('show')
  .description('Show all categories')
  .action(listCategories);

listsCmd
  .command('add <name>')
  .description('Add a new category')
  .option('-d, --description <desc>', 'Category description')
  .action((name: string, options: { description?: string }) => {
    addCategory(name, options.description);
  });

listsCmd
  .command('remove <name>')
  .description('Remove a category')
  .action((name: string) => {
    removeCategory(name);
  });

// Classify commands
program
  .command('classify [repo]')
  .description('Manually classify a repository')
  .action(async (repo?: string) => {
    await classifyRepo(repo);
  });

program
  .command('bulk-classify [filter]')
  .description('Bulk classify repositories matching filter')
  .action(async (filter?: string) => {
    await bulkClassify(filter);
  });

// Sync command
program
  .command('sync')
  .description('Sync local classifications to GitHub Lists')
  .option('--dry-run', 'Show what would be synced without making changes')
  .action(async (options: { dryRun?: boolean }) => {
    await syncToGitHub({ dryRun: options.dryRun });
  });

// Import CSV command
program
  .command('import-csv <file>')
  .description('Import classifications from CSV file (columns: repo, category)')
  .option('--dry-run', 'Show what would be imported without making changes')
  .action(async (file: string, options: { dryRun?: boolean }) => {
    await importCsv(file, { dryRun: options.dryRun });
  });

// Config commands
const configCmd = program
  .command('config')
  .description('Manage configuration');

configCmd
  .command('show')
  .description('Show current configuration')
  .action(() => {
    const config = configService.getConfig();
    console.log(chalk.bold('\nConfiguration:'));
    console.log(`  AI Provider: ${config.aiProvider}`);
    console.log(`  AI Model: ${config.aiModel}`);
    console.log(`  GitHub Token: ${config.githubToken ? chalk.green('set') : chalk.red('not set')}`);
    console.log(`  OpenAI Key: ${config.openaiApiKey ? chalk.green('set') : chalk.gray('not set')}`);
    console.log(`  MiniMax Key: ${config.minimaxApiKey ? chalk.green('set') : chalk.gray('not set')}`);
    console.log(`  Ollama URL: ${config.ollamaBaseUrl}`);
    console.log(`  Config Dir: ${configService.getConfigDir()}`);
  });

configCmd
  .command('set <key> <value>')
  .description('Set a configuration value')
  .action((key: string, value: string) => {
    const allowedKeys = [
      'aiProvider', 'aiModel', 'openaiApiKey',
      'openaiBaseUrl', 'ollamaBaseUrl', 'minimaxApiKey'
    ];
    if (!allowedKeys.includes(key)) {
      console.log(chalk.red(`Unknown key: ${key}`));
      console.log(chalk.gray(`Allowed keys: ${allowedKeys.join(', ')}`));
      process.exit(1);
    }
    configService.setConfig(key as any, value);
    console.log(chalk.green(`✓ Set ${key} = ${key.includes('Key') || key.includes('Token') ? '***' : value}`));
  });

// Error handling
program.exitOverride();

try {
  program.parse();
} catch (error: any) {
  if (error.code !== 'commander.help' && error.code !== 'commander.version') {
    console.error(chalk.red(`Error: ${error.message}`));
    process.exit(1);
  }
}
