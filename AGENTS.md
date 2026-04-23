# Agent instructions (repository-wide)

This document is the **single canonical workflow** for every automated agent (Cursor, Codex, Claude Code, Copilot, and similar) when this repo is the workspace root.

## Working on tasks

1. **Plan** — Short internal plan: goal, acceptance criteria, files to touch, and how you will verify. Use your product’s “plan mode” when available.
2. **Implement** — Land the smallest change that satisfies acceptance criteria; match existing repo patterns.
3. **Verify** — Run targeted checks (for example `pnpm typecheck`, package-scoped scripts, or tests) relevant to the change.

If your environment has a one-issue-at-a-time or backlog skill (for example a task-implementer flow), you may use it; it should still follow the steps above.

---

## Linear (issues)

This repo uses **[`@schpet/linear-cli`](https://github.com/schpet/linear-cli)** as the only CLI for day-to-day Linear work (list, view, create, update, comments). After `pnpm install` at the repo root:

```sh
pnpm linear <subcommand> [options]
```

- **Auth:** set **`LINEAR_API_KEY`** (create one under [Linear → Settings → API](https://linear.app/settings/api)), or run `pnpm linear auth` for interactive setup.
- **Team:** when the CLI needs a team, use `pnpm linear team list` to discover keys. Orbit work in this repo often uses **`ENG`** — pass `--team ENG` if required.

**Examples**

```sh
pnpm linear issue query --team ENG -l Orbit -s unstarted --sort priority --limit 30 --json --no-pager
pnpm linear issue view ENG-42 --no-pager
pnpm linear issue update ENG-42 -s started
pnpm linear issue update ENG-42 -s completed
pnpm linear issue comment add ENG-42 --body "Summary: … Verification: …"
```

**Help:** `pnpm linear --help`, `pnpm linear issue --help`. Prefer the CLI over ad hoc GraphQL for normal issue operations.

---

## Convex backend (package-specific)

When the task touches **`packages/backend`** / Convex, also read **`packages/backend/AGENTS.md`** and Convex’s generated **`packages/backend/convex/_generated/ai/guidelines.md`** before editing.
