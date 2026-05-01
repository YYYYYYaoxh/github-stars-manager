/**
 * Rule-based classification for 422 starred repos
 * Maps repos to user's 6 categories by keywords, topics, language, description
 */

import { databaseService } from '../src/services/database-service';
import * as fs from 'fs';

interface RuleSet {
  keywords: string[];
  topics: string[];
  languages: string[];
}

const RULES: Record<string, RuleSet> = {
  'AI & ML Tools': {
    keywords: [
      'ai', 'ml', 'machine learning', 'llm', 'chatgpt', 'gpt', 'neural', 'deep learning',
      'nlp', 'computer vision', 'cv', 'tensorflow', 'pytorch', 'sklearn', 'transformer',
      'generative', 'diffusion', 'stable-diffusion', 'whisper', 'ollama', 'langchain',
      'huggingface', 'openai', 'anthropic', 'llama', 'model', 'inference', 'finetune',
      'training', 'dataset', 'prompt', 'embedding', 'vector', 'rag', 'agent', 'copilot',
      'mcp', 'slm', 'small language', 'code completion', 'code generation'
    ],
    topics: ['ai', 'ml', 'machine-learning', 'llm', 'gpt', 'neural-network', 'nlp',
      'computer-vision', 'tensorflow', 'pytorch', 'huggingface', 'openai', 'diffusion',
      'generative-ai', 'llama', 'langchain', 'ollama', 'transformer'],
    languages: ['Python']
  },
  'Dev Tools': {
    keywords: [
      'dev', 'tool', 'cli', 'command line', 'editor', 'ide', 'build', 'deploy', 'ci/cd',
      'docker', 'kubernetes', 'k8s', 'git', 'test', 'linter', 'formatter', 'compiler',
      'debugger', 'profiler', 'package manager', 'terminal', 'shell', 'vim', 'neovim',
      'vscode', 'plugin', 'extension', 'workflow', 'automation', 'script', 'utility',
      'monitoring', 'logging', 'benchmark', 'performance', 'refactor', 'lint', 'format'
    ],
    topics: ['cli', 'tools', 'terminal', 'editor', 'ide', 'docker', 'git', 'testing',
      'linter', 'automation', 'workflow', 'devtools', 'debug', 'build', 'deploy'],
    languages: ['Go', 'Rust', 'Shell']
  },
  'Embedded & IoT': {
    keywords: [
      'embedded', 'iot', 'esp32', 'esp8266', 'arduino', 'raspberry', 'raspberry-pi',
      'stm32', 'mcu', 'microcontroller', 'firmware', 'rtos', 'hardware', 'pcb', 'circuit',
      'sensor', 'zigbee', 'zwave', 'modbus', 'can', 'uart', 'spi', 'i2c', 'arm', 'cortex',
      'mpu', 'soc', 'fpga', 'vhdl', 'verilog', 'baremetal', 'freertos', 'zephyr',
      'platformio', 'keil', 'jtag', 'probe', 'debugger', 'oscilloscope'
    ],
    topics: ['embedded', 'iot', 'esp32', 'arduino', 'stm32', 'firmware', 'rtos',
      'hardware', 'raspberry-pi', 'microcontroller', 'baremetal', 'zephyr'],
    languages: ['C', 'C++', 'Assembly']
  },
  'UI & Frontend': {
    keywords: [
      'ui', 'frontend', 'react', 'vue', 'angular', 'svelte', 'css', 'html', 'design',
      'web', 'app', 'framework', 'component', 'widget', 'icon', 'theme', 'tailwind',
      'bootstrap', 'material', 'antd', 'element', 'chart', 'visualization', 'dashboard',
      'mobile', 'android-ui', 'ios-ui', 'flutter', 'electron', 'tauri', 'qt', 'qml',
      'gtk', 'winui', 'wpf', 'figma', 'design system', 'animation', 'transition'
    ],
    topics: ['ui', 'frontend', 'react', 'vue', 'angular', 'css', 'design', 'component',
      'web', 'mobile', 'flutter', 'electron', 'tailwind', 'chart', 'dashboard'],
    languages: ['TypeScript', 'JavaScript', 'Dart']
  },
  'Gaming': {
    keywords: [
      'game', 'gaming', 'engine', 'unity', 'unreal', 'godot', 'bevy', 'sdl', 'raylib',
      'opengl', 'vulkan', 'directx', 'shader', 'physic', 'collision', 'sprite', 'tilemap',
      'roguelike', 'platformer', 'rpg', 'fps', 'mmorpg', 'puzzle', 'arcade', 'emulator',
      'retro', 'nes', 'snes', 'gba', 'pokemon', 'minecraft', 'cheat', 'hack', 'bot',
      'aimbot', 'esp', 'wallhack', 'mod', 'modding', 'rom', 'romhack'
    ],
    topics: ['game', 'gaming', 'game-engine', 'godot', 'unity', 'unreal', 'bevy',
      'emulator', 'retro', 'roguelike', 'rpg', 'fps', 'puzzle', 'platformer'],
    languages: ['C#', 'GDScript']
  },
  'Learning Resources': {
    keywords: [
      'learn', 'tutorial', 'awesome', 'book', 'course', 'resource', 'note', 'list',
      'collection', 'guide', 'handbook', 'docs', 'documentation', 'example', 'sample',
      'demo', 'playground', 'reference', 'cheat-sheet', 'roadmap', 'curriculum',
      'interview', 'algorithm', 'leetcode', 'coding', 'education', 'teach', 'training',
      'study', 'knowledge-base', 'wiki', 'repository', 'collection', 'awesome-list',
      'cs', 'computer science', 'programming', 'beginner', 'getting started',
      'how to', 'what is', 'explain', 'pattern', 'best practice', 'tip'
    ],
    topics: ['awesome', 'tutorial', 'learning', 'education', 'resources', 'notes',
      'roadmap', 'interview', 'algorithm', 'examples', 'beginner', 'guide'],
    languages: ['Markdown']
  }
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[-_]/g, ' ');
}

function scoreRepo(repo: any, rules: RuleSet): number {
  let score = 0;
  const desc = normalize(repo.description || '');
  const name = normalize(repo.name || '');
  const fullText = `${name} ${desc}`;
  const topics = (repo.topics || []).map((t: string) => t.toLowerCase());

  // Keyword matching in name/description
  for (const kw of rules.keywords) {
    if (fullText.includes(normalize(kw))) score += 2;
  }

  // Topic matching
  for (const t of topics) {
    if (rules.topics.includes(t)) score += 3;
  }

  // Language matching (bonus if matches primary languages)
  if (repo.language && rules.languages.includes(repo.language)) {
    score += 2;
  }

  return score;
}

function classifyRepo(repo: any): string | null {
  let bestCategory: string | null = null;
  let bestScore = 3; // Threshold to be considered classified

  for (const [cat, rules] of Object.entries(RULES)) {
    const score = scoreRepo(repo, rules);
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  return bestCategory;
}

function main() {
  const repos = databaseService.getRepositories();
  const results: { repo: any; category: string | null }[] = [];

  // First pass: classify with rules
  for (const repo of repos) {
    const cat = classifyRepo(repo);
    results.push({ repo, category: cat });
  }

  // Count unclassified
  const unclassified = results.filter(r => !r.category);
  console.log(`Total: ${repos.length}`);
  console.log(`Classified: ${repos.length - unclassified.length}`);
  console.log(`Unclassified: ${unclassified.length}`);

  // Second pass: heuristic for unclassified based on language
  for (const r of unclassified) {
    const lang = r.repo.language;
    if (lang === 'TypeScript' || lang === 'JavaScript') {
      r.category = 'UI & Frontend';
    } else if (lang === 'Python') {
      r.category = 'Dev Tools';
    } else if (lang === 'C' || lang === 'C++') {
      r.category = 'Embedded & IoT';
    } else if (lang === 'Go') {
      r.category = 'Dev Tools';
    } else if (lang === 'Rust') {
      r.category = 'Dev Tools';
    } else {
      r.category = 'Learning Resources'; // Default fallback
    }
  }

  // Save to database
  console.log('\nSaving classifications...');
  for (const { repo, category } of results) {
    if (!category) continue;

    // Ensure category exists
    const existing = databaseService.getCategoryByName(category);
    let catId: number;
    if (!existing) {
      catId = databaseService.createCategory(category, RULES[category] ? 'Auto-classified' : null);
    } else {
      catId = existing.id!;
    }

    databaseService.saveClassification(repo.id, catId, 0.8, 'Rule-based classification', false);
  }

  // Generate CSV
  const csvLines: string[] = ['repo,category,description'];
  for (const { repo, category } of results) {
    if (category) {
      const desc = (repo.description || '').replace(/"/g, '""').replace(/,/g, ' ').slice(0, 100);
      csvLines.push(`"${repo.fullName}","${category}","${desc}"`);
    }
  }

  const csvPath = './classifications-auto.csv';
  fs.writeFileSync(csvPath, csvLines.join('\n'));

  console.log(`\nCSV saved to: ${csvPath}`);
  console.log(`Run: gsm import-csv ${csvPath} --dry-run`);

  // Stats
  const stats: Record<string, number> = {};
  for (const r of results) {
    if (r.category) {
      stats[r.category] = (stats[r.category] || 0) + 1;
    }
  }
  console.log('\nDistribution:');
  for (const [cat, count] of Object.entries(stats).sort((a,b) => b[1]-a[1])) {
    console.log(`  ${cat}: ${count}`);
  }
}

main();
