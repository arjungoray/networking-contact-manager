<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->

## Orbit architecture

Target backend stack and migration path are recorded in [`../../docs/adr/0001-orbit-backend-architecture.md`](../../docs/adr/0001-orbit-backend-architecture.md) (ADR 0001). Package boundaries for app vs shared code are in [`../../docs/orbit-code-layout.md`](../../docs/orbit-code-layout.md). Implement feature work in alignment with those documents unless a newer ADR supersedes them.

**Monorepo-wide agent notes** (Linear API tool, Orbit process): see **[`../../AGENTS.md`](../../AGENTS.md)** at the repository root.

## Linear task execution

When working through backlog items or Linear-style issues one at a time, use the `$linear-task-implementer` skill and prefer task sources in this order:

1. **Live Linear API — `pnpm linear:next` from the repo root** (script: [`../../tooling/scripts/linear-next-issue.mjs`](../../tooling/scripts/linear-next-issue.mjs)). This is the default way to get the *next* open issue the team should do (ordered backlog, not the static CSV). Requires `LINEAR_API_KEY` and a scope such as `LINEAR_TEAM_NAME` or `LINEAR_PROJECT`; see [`../../docs/orbit-code-layout.md`](../../docs/orbit-code-layout.md#linear-api-next).
2. A pasted Linear issue title and description (or issue URL) from the user
3. A local export or copied issue markdown
4. **Offline only:** the planning artifacts in [`../../tooling/linear/orbit-linear-summary.md`](../../tooling/linear/orbit-linear-summary.md), [`../../tooling/linear/orbit-linear-tasks.mjs`](../../tooling/linear/orbit-linear-tasks.mjs), and [`../../tooling/linear/orbit-linear-import.csv`](../../tooling/linear/orbit-linear-import.csv) — use when the API is unavailable; they are not a substitute for `pnpm linear:next` when the key is set.

Use the skill to take a single issue through codebase discovery, implementation, verification, and a concise progress update before moving to the next task.
