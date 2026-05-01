# GitHub Stars Manager (gsm)

AI-powered CLI tool for classifying and managing your GitHub starred repositories.

## Features

- **Fetch** all your starred repositories from GitHub with local SQLite caching
- **AI Analysis** automatically classifies repos using OpenAI, MiniMax, or local Ollama
- **CSV Import** self-service classification by importing a CSV file without AI
- **Manual Classification** interactive mode to review and override AI suggestions
- **GitHub Lists Sync** push local categories to GitHub Lists via GraphQL API
- **Multiple AI Providers** OpenAI-compatible models, MiniMax (MiniMax-M2.7), and Ollama

## Installation

```bash
npm install
npm run build
npm link  # makes `gsm` available globally
```

## Quick Start

```bash
# 1. Authenticate with GitHub
gsm login <your-github-token>

# 2. Configure AI provider

# Option A: OpenAI
gsm config set aiProvider openai
gsm config set openaiApiKey <your-openai-key>
gsm config set aiModel gpt-4o-mini

# Option B: MiniMax
gsm config set aiProvider minimax
gsm config set minimaxApiKey <your-minimax-key>
gsm config set aiModel MiniMax-M2.7

# Option C: Local Ollama
gsm config set aiProvider ollama
gsm config set ollamaBaseUrl http://localhost:11434
gsm config set aiModel llama3.2

# 3. Fetch your stars
gsm fetch

# 4. AI classify all repos
gsm analyze

# 5. Sync to GitHub Lists
gsm sync
```

## Self-Service Classification (CSV Import)

Skip AI and import classifications directly from a CSV file:

```bash
# CSV format: repo,category,description (header row required)
# See examples/classifications.csv for reference

gsm import-csv examples/classifications.csv

# Preview without saving
gsm import-csv my-classifications.csv --dry-run
```

## Commands

| Command | Description |
|---------|-------------|
| `gsm login <token>` | Authenticate with GitHub PAT |
| `gsm logout` | Remove stored authentication |
| `gsm whoami` | Show current auth status |
| `gsm fetch [username]` | Download starred repos to local cache |
| `gsm show [filter]` | Display repos with categories |
| `gsm analyze` | AI classify all repositories |
| `gsm analyze -i` | AI classify with interactive review |
| `gsm lists show` | Show local categories and repo counts |
| `gsm lists add <name>` | Create a new category |
| `gsm lists remove <name>` | Remove a category |
| `gsm classify [repo]` | Manually classify a repository |
| `gsm bulk-classify [filter]` | Bulk classify matching repositories |
| `gsm import-csv <file>` | Import classifications from CSV |
| `gsm sync` | Push categories to GitHub Lists |
| `gsm sync --dry-run` | Preview sync without making changes |
| `gsm config show` | View current configuration |
| `gsm config set <key> <value>` | Update a configuration value |

## Configuration

Config is stored at `~/.github-stars-manager/config.json`.

### AI Provider Settings

| Key | Description | Default |
|-----|-------------|---------|
| `aiProvider` | `openai` \| `minimax` \| `ollama` | `openai` |
| `aiModel` | Model name | `gpt-4o-mini` |
| `openaiApiKey` | OpenAI API key | - |
| `openaiBaseUrl` | Custom OpenAI-compatible endpoint | - |
| `minimaxApiKey` | MiniMax Token Plan API key | - |
| `ollamaBaseUrl` | Ollama server URL | `http://localhost:11434` |

### Category Configuration

Default categories are stored in `defaultCategories` inside the config file.  
You can also manage categories with `gsm lists add/remove`.

## GitHub Lists Sync

Sync uses the **GitHub GraphQL API** (`updateUserListsForItem` mutation).  
The GitHub Lists REST API is not publicly available.

Required GitHub token scopes: `repo`, `user`

## Data Storage

| Path | Description |
|------|-------------|
| `~/.github-stars-manager/config.json` | App configuration and API keys |
| `~/.github-stars-manager/stars.db` | Local SQLite cache of repos and classifications |

Both files are outside the repository and never committed to git.

## License

MIT
