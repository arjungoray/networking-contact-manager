# Agent instructions (monorepo)

## Convex backend

`packages/backend` is the Convex project. There, read **`packages/backend/AGENTS.md`** for Convex-specific rules (e.g. `convex/_generated/ai/guidelines.md`).

## Orbit architecture and layout

- [ADR 0001](docs/adr/0001-orbit-backend-architecture.md) — backend stack and migration.
- [Orbit code layout](docs/orbit-code-layout.md) — where app vs shared package code should live, env prefix rules, and **Linear** environment variables.

## Linear tasks: use the live API tool first

When the user wants the **next** backlog item, or you need the current “top” open issue, **use the Linear GraphQL integration** in this repo—**not** the static CSV/JS backlog files—as the default source of truth for *what* to work on next.

1. **Run** from the repository root (requires network and a personal API key):

   ```sh
   pnpm linear:next
   ```

   This executes [`tooling/scripts/linear-next-issue.mjs`](tooling/scripts/linear-next-issue.mjs), which:

   - Calls `https://api.linear.app/graphql`
   - Respects **all** `LINEAR_*` variables in the environment or in a repo root `.env` / `.env.local` (see [docs/orbit-code-layout.md](docs/orbit-code-layout.md#linear-api-next))
   - **Paginates** and **orders** issues (state preference, optional milestone labels, priority, due date, Linear `sortOrder`, `createdAt`) so the “next” task matches a sensible work order, not a random first page of results

2. **Before running** (first-time or CI): set at least `LINEAR_API_KEY` and a **scope** such as `LINEAR_TEAM_NAME` or `LINEAR_PROJECT`. Use `LINEAR_DEBUG=1 pnpm linear:next` to list team keys/names and project names if filters fail. Never commit real API keys; keep them in env or an untracked `.env.local`.

3. **Offline or no API key**: only then use the checklisted artifacts in [`tooling/linear/`](tooling/linear/) (`orbit-linear-tasks.mjs`, `orbit-linear-summary.md`, `orbit-linear-import.csv`) as a *planning* reference—not as a substitute for the live “next issue” when the API is available.

4. **Workflow**: use the `$linear-task-implementer` skill (or the same steps manually)—take **one** issue at a time through discovery, implementation, verification, and a short update.

### Related scripts

- `pnpm linear:generate:orbit` / `pnpm linear:import:orbit` — regenerate CSV and import into Linear; these do not replace `pnpm linear:next` for day-to-day “what’s next?”. Details in [`tooling/linear/README.md`](tooling/linear/README.md).

## Where per-package notes live

| Path | Notes |
|------|--------|
| [`packages/backend/AGENTS.md`](packages/backend/AGENTS.md) | Convex + links back here for Linear/Orbit |
| [`docs/orbit-code-layout.md`](docs/orbit-code-layout.md) | Monorepo layout and Linear env reference |
