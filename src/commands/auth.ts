/**
 * Authentication commands
 */

import { configService } from '../services/config-service';
import { GitHubService } from '../services/github-service';
import chalk from 'chalk';

export async function login(token?: string): Promise<void> {
  if (token) {
    configService.setConfig('githubToken', token);
  }

  const currentToken = configService.getConfig().githubToken;
  if (!currentToken) {
    console.log(chalk.red('GitHub token is required. Get one at: https://github.com/settings/tokens'));
    console.log(chalk.yellow('Required scopes: read:user, repo'));
    console.log(chalk.gray('Usage: gsm login <token>'));
    process.exit(1);
  }

  try {
    const gh = new GitHubService(currentToken);
    const user = await gh.getAuthenticatedUser();
    console.log(chalk.green(`✓ Logged in as ${user.login}`));
  } catch (error: any) {
    console.log(chalk.red(`✗ Authentication failed: ${error.message}`));
    process.exit(1);
  }
}

export function logout(): void {
  configService.setConfig('githubToken', null);
  console.log(chalk.green('✓ Logged out'));
}

export function whoami(): void {
  const token = configService.getConfig().githubToken;
  if (token) {
    console.log(chalk.green('Authenticated with GitHub'));
  } else {
    console.log(chalk.yellow('Not authenticated. Run: gsm login <token>'));
  }
}
