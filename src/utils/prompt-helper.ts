/**
 * Helper to wrap inquirer prompts with relaxed typing
 */

import inquirer from 'inquirer';

export async function ask(questions: any[]): Promise<any> {
  return inquirer.prompt(questions);
}
