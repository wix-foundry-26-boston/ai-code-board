# Supabase Migration Changelog

## 001_initial.sql

Initial database schema for Agent Foundry.

### Tables

| Table | Description |
|-------|-------------|
| `public.profiles` | Extends `auth.users` with API keys and repo config. Auto-created on user signup via trigger. |
| `public.tasks` | Coding tasks with kanban status, retry tracking, sandbox references, and agent output. |

### Columns — `profiles`

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | PK, FK → `auth.users(id)` ON DELETE CASCADE |
| `anthropic_api_key` | text | Encrypted at rest (AES-256-GCM) |
| `github_api_key` | text | Encrypted at rest (AES-256-GCM) |
| `github_repo_url` | text | Format: `git@github.com:ORG/REPO.git` |
| `created_at` | timestamptz | Default `now()` |
| `updated_at` | timestamptz | Auto-updated via trigger |

### Columns — `tasks`

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | PK, default `uuid_generate_v4()` |
| `user_id` | uuid | FK → `profiles(id)` ON DELETE CASCADE |
| `title` | text | NOT NULL |
| `description` | text | NOT NULL |
| `status` | text | NOT NULL, default `'open'`. Check: `open`, `agent_backlog`, `agent_working`, `agent_done`, `agent_failed` |
| `retry_count` | integer | NOT NULL, default 0 |
| `max_retries` | integer | NOT NULL, default 3 |
| `agent_output` | jsonb | Claude Code JSON output |
| `error_message` | text | Last error from agent execution |
| `sandbox_id` | text | Vercel Sandbox ID (set while running) |
| `cmd_id` | text | Detached command ID (set while running) |
| `created_at` | timestamptz | Default `now()` |
| `updated_at` | timestamptz | Auto-updated via trigger |

### Indexes

| Index | Columns |
|-------|---------|
| `idx_tasks_status_created` | `(status, created_at ASC)` — supports FIFO backlog queries |
| `idx_tasks_user_id` | `(user_id)` — supports RLS and user-scoped queries |

### Triggers & Functions

| Trigger | Table | Function | Purpose |
|---------|-------|----------|---------|
| `tasks_updated_at` | tasks | `update_updated_at()` | Auto-set `updated_at` on update |
| `profiles_updated_at` | profiles | `update_updated_at()` | Auto-set `updated_at` on update |
| `on_auth_user_created` | auth.users | `handle_new_user()` | Auto-insert profile row on signup |

### Row Level Security

Both tables have RLS enabled. Users can only select/insert/update/delete their own rows (`auth.uid() = id` for profiles, `auth.uid() = user_id` for tasks).

### Known drift from live database

The following columns exist in the application code (`src/lib/types.ts`) but are **not** in this migration — they were likely added directly to the live Supabase database:

- `profiles.proxy_url` (text) — optional Anthropic API proxy URL
- `tasks.activity_log` (jsonb) — array of `{timestamp, event, detail}` entries
