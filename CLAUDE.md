# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Code Board ("Agent Foundry") — a task board web app where users create coding tasks that get executed by Claude Code running inside Vercel Sandboxes. Tasks flow through a kanban-style pipeline: Open -> Agent Backlog -> Agent Working -> Agent Done/Failed.

Live at: https://wix-foundry-26-boston.vercel.app/

## Commands

```bash
yarn dev              # Start Next.js dev server (port 3000)
yarn build            # Production build
yarn lint             # ESLint (flat config, Next.js rules)
yarn test             # Vitest unit/integration tests (single run)
yarn test:watch       # Vitest in watch mode
yarn test:e2e         # Playwright e2e tests (needs dev server running or auto-starts it)
```

Run a single test file: `yarn vitest run tests/api/tasks.test.ts`
Run a single e2e test: `yarn playwright test tests/e2e/login.spec.ts`

Pre-commit hook (husky): runs `yarn lint && yarn test` before every commit.

## Architecture

### Stack
- **Next.js 16** (App Router) with React 19, TypeScript, Tailwind CSS v4
- **Supabase** for auth (email/password) and Postgres database (project: `wix-foundry-26-boston`)
- **Vercel Sandbox** (`@vercel/sandbox`) for running Claude Code agents in isolated containers
- **Vercel AI SDK** (`ai` package) with gateway for AI-generated task titles (Gemini Flash)
- Deployed on **Vercel** (project: `wix-foundry-26-boston`)

### Key Architectural Patterns

**Three Supabase clients** for different contexts:
- `src/lib/supabase/client.ts` — browser client (React components)
- `src/lib/supabase/server.ts` — server client (Server Components, Route Handlers with user auth)
- `src/lib/supabase/admin.ts` — service-role client (cron jobs, bypasses RLS)

**Cron-driven task processing** — Vercel cron (`vercel.json`) hits `/api/cron/process-tasks` every minute. This endpoint does two things in sequence:
1. Checks all `agent_working` tasks for completion/failure via sandbox status
2. Picks tasks from `agent_backlog` (FIFO) and starts new sandboxes up to `MAX_WORKERS`

Failed tasks retry up to `max_retries` (default 3) by moving back to `agent_backlog`.

**Sandbox execution flow** (`src/lib/sandbox/agent-runner.ts`):
Creates a Vercel Sandbox -> installs Claude Code -> clones the user's repo -> runs `claude -p` in detached mode with `--dangerously-skip-permissions` and `--output-format json`.

**Encryption** — API keys (Anthropic, GitHub) are encrypted at rest with AES-256-GCM (`src/lib/crypto.ts`). Requires `ENCRYPTION_KEY` env var (hex-encoded 32-byte key).

**Auth middleware** (`src/middleware.ts`) — protects all routes except `/login`, `/auth/*`, and `/api/cron/*`. Cron endpoints use `CRON_SECRET` bearer token instead.

**Row Level Security** — Supabase RLS ensures users can only access their own tasks and profile. The cron endpoints use the admin client to bypass RLS.

### Database Schema (Supabase)
Two tables with RLS enabled:
- `profiles` — extends `auth.users` with `anthropic_api_key`, `github_api_key`, `github_repo_url`, `proxy_url`
- `tasks` — `user_id`, `title`, `description`, `status`, `retry_count`, `max_retries`, `agent_output` (jsonb), `error_message`, `sandbox_id`, `cmd_id`, `activity_log` (jsonb array)

Auto-created profile on user signup via database trigger.

### API Routes
- `POST /api/tasks` — creates task, auto-generates title via Vercel AI Gateway
- `PATCH/DELETE /api/tasks/[id]` — update/delete (open tasks only)
- `POST /api/tasks/[id]/move` — move open task to agent_backlog (validates settings exist)
- `POST /api/tasks/[id]/retry` — retry a failed task with optional updated description
- `GET/PUT /api/settings` — read/update user profile (keys returned masked)
- `GET /api/settings/reveal` — returns decrypted key values
- `GET /api/workers/status` — returns active/max worker counts
- `GET /api/cron/process-tasks` — main cron: checks workers + starts new tasks
- `GET /api/cron/check-workers` — secondary cron: checks running sandboxes

### Frontend
Dashboard polls `/api/tasks` and `/api/workers/status` every 5 seconds. On first load, if the user is missing API keys or repo URL, the Settings dialog opens automatically.

### Testing
- **Unit/integration tests** (`tests/api/`, `tests/components/`): Vitest + jsdom + Testing Library. Tests mock Supabase and Next.js internals.
- **E2E tests** (`tests/e2e/`): Playwright against localhost:3000.
- Test setup in `tests/setup.ts` loads `@testing-library/jest-dom/vitest` matchers.

### Environment Variables
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase client config
- `SUPABASE_SERVICE_ROLE_KEY` — admin access (server-side only)
- `ENCRYPTION_KEY` — hex-encoded 32-byte AES key for encrypting stored API keys
- `CRON_SECRET` — bearer token for cron endpoint auth
- `MAX_WORKERS` — max concurrent sandbox workers (default 5)

### CSS/Theming
Dark theme with custom color tokens defined in `src/app/globals.css` using Tailwind v4's `@theme inline` directive. Key tokens: `bg-primary`, `bg-secondary`, `purple`, `cyan`, `green`, `red`. The `.glass` utility class provides frosted-glass card styling.

### Package Manager
Yarn 4 (Berry) — use `yarn` not `npm`. Vercel deploy overrides to public npm registry via `vercel.json` `installCommand`.
