# GitHub Stars Manager (gsm)

AI-powered CLI tool for classifying and managing your GitHub starred repositories.

## Features

- **Fetch** all your starred repositories from GitHub with local SQLite caching
- **AI Analysis** automatically classifies repos into categories using OpenAI or Ollama
- **Manual Classification** interactive mode to review and adjust AI suggestions
- **GitHub Lists Sync** push local categories to GitHub Lists for native integration
- **Multiple AI Providers** support for OpenAI GPT models and local Ollama instances

## Installation

```bash
npm install
npm run build
npm link  # or use npx
```

## Quick Start

```bash
# 1. Authenticate with GitHub
gsm login <your-github-token>

# 2. Configure AI provider (OpenAI)
gsm config set aiProvider openai
gsm config set openaiApiKey <your-openai-key>

# Or use local Ollama
gsm config set aiProvider ollama
gsm config set ollamaBaseUrl http://localhost:11434

# 3. Fetch your stars
gsm fetch

# 4. AI classify
gsm analyze

# 5. Sync to GitHub Lists
gsm sync
```

## Self-Service Classification (CSV Import)

Import your own classifications from a CSV file without using AI:

```bash
# CSV format: repo,category (see examples/classifications.csv)
gsm import-csv examples/classifications.csv

# Dry run to preview changes
gsm import-csv my-classifications.csv --dry-run
```

## Commands

| Command | Description |
|---------|-------------|
| `gsm login <token>` | Authenticate with GitHub PAT |
| `gsm fetch [username]` | Download starred repos to local cache |
| `gsm show [filter]` | Display repos with categories |
| `gsm analyze` | AI classify all repositories |
| `gsm lists show` | Show local categories |
| `gsm lists add <name>` | Create a new category |
| `gsm classify [repo]` | Manually classify a repository |
| `gsm bulk-classify [filter]` | Bulk classify matching repositories |
| `gsm import-csv <file>` | Import classifications from CSV |
| `gsm sync` | Push categories to GitHub Lists |
| `gsm config show` | View current configuration |

## Configuration

Config is stored at `~/.github-stars-manager/config.json`.

### AI Provider Settings

- `aiProvider`: `openai` or `ollama`
- `aiModel`: model name (default: `gpt-4o-mini` / `llama3.2`)
- `openaiApiKey`: OpenAI API key
- `ollamaBaseUrl`: Ollama server URL (default: `http://localhost:11434`)

## Data Storage

Local SQLite database at `~/.github-stars-manager/stars.db`.

## License

MIT
