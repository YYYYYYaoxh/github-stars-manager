/**
 * Import classifications from CSV file
 */

import * as fs from 'fs';
import { databaseService } from '../services/database-service';
import chalk from 'chalk';

interface CsvRow {
  repoName: string;
  category: string;
  description?: string;
}

function parseCsv(content: string): CsvRow[] {
  const lines = content.trim().split('\n');
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());

  const nameIdx = headers.findIndex(h => h === 'repo' || h === 'repo_name' || h === 'name' || h === 'repository' || h === 'full_name');
  const catIdx = headers.findIndex(h => h === 'category' || h === 'list' || h === 'group');
  const descIdx = headers.findIndex(h => h === 'description' || h === 'desc');

  if (nameIdx === -1 || catIdx === -1) {
    throw new Error('CSV must contain "repo" and "category" columns (headers: repo, category)');
  }

  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Simple CSV parsing - handle quoted fields
    const fields = parseCsvLine(line);
    const repoName = fields[nameIdx]?.trim();
    const category = fields[catIdx]?.trim();

    if (repoName && category) {
      rows.push({
        repoName,
        category,
        description: descIdx >= 0 ? fields[descIdx]?.trim() : undefined
      });
    }
  }

  return rows;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const prev = line[i - 1];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (inQuotes && prev !== '"') {
        inQuotes = false;
      } else {
        inQuotes = true;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  return fields;
}

export async function importCsv(filePath: string, options: { dryRun?: boolean } = {}): Promise<void> {
  if (!fs.existsSync(filePath)) {
    console.log(chalk.red(`File not found: ${filePath}`));
    process.exit(1);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  let rows: CsvRow[];

  try {
    rows = parseCsv(content);
  } catch (error: any) {
    console.log(chalk.red(`CSV parse error: ${error.message}`));
    process.exit(1);
  }

  if (rows.length === 0) {
    console.log(chalk.yellow('No valid rows found in CSV'));
    return;
  }

  console.log(chalk.blue(`Found ${rows.length} classification entries in CSV`));

  const repos = databaseService.getRepositories();
  const repoMap = new Map(repos.map(r => [r.fullName, r.id]));

  let created = 0;
  let matched = 0;
  let skipped = 0;

  // Pre-create categories
  const uniqueCategories = [...new Set(rows.map(r => r.category))];
  for (const catName of uniqueCategories) {
    const existing = databaseService.getCategoryByName(catName);
    if (!existing) {
      databaseService.createCategory(catName, null);
      created++;
    }
  }

  console.log(chalk.gray(`Created ${created} new categories`));

  for (const row of rows) {
    const repoId = repoMap.get(row.repoName);
    if (!repoId) {
      console.log(chalk.gray(`  Skip (not starred): ${row.repoName}`));
      skipped++;
      continue;
    }

    const cat = databaseService.getCategoryByName(row.category);
    if (!cat?.id) {
      console.log(chalk.gray(`  Skip (category missing): ${row.repoName} -> ${row.category}`));
      skipped++;
      continue;
    }

    if (options.dryRun) {
      console.log(chalk.gray(`  [dry-run] ${row.repoName} -> [${row.category}]`));
      continue;
    }

    databaseService.saveClassification(repoId, cat.id, 1.0, 'Imported from CSV', true);
    matched++;
  }

  console.log(chalk.green(`\n✓ Import complete: ${matched} matched, ${skipped} skipped`));
}
