# Orbit Linear Import

**Agents:** to decide *which* open issue to work on next, use the **live** API: `pnpm linear:next` (see the repo root [`AGENTS.md`](../../AGENTS.md)). The files below are for **offline** planning and CSV import, not a substitute for `linear:next` when a `LINEAR_API_KEY` is available.

This directory contains a reviewable Linear backlog for the Orbit spec plus the generated CSV that `@linear/import` can import.

Files:

- `orbit-linear-tasks.mjs`: editable source of truth for the backlog
- `orbit-linear-summary.md`: generated task breakdown for review
- `orbit-linear-import.csv`: generated Linear CSV import file

## Next open issue (Linear API, not these files)

To query the **live** backlog from Linear’s GraphQL API (instead of the CSV here), use the root script. You need `LINEAR_API_KEY` and **at least one** scope: `LINEAR_PROJECT` (exact name), `LINEAR_TEAM` (team key), or `LINEAR_TEAM_NAME` (e.g. `Engineering`). For discovery, run `LINEAR_DEBUG=1 pnpm linear:next` to list teams and projects.

```sh
export LINEAR_API_KEY=lin_api_...   # Settings → API in Linear
export LINEAR_TEAM_NAME=Engineering
# or: export LINEAR_PROJECT="Your project"
pnpm linear:next
```

You can put `LINEAR_API_KEY` and any `LINEAR_*` scoping vars in a repo root `.env` or `.env.local` (do not commit secrets). See also [`docs/orbit-code-layout.md`](../../docs/orbit-code-layout.md).

---

## CSV import commands

```sh
pnpm linear:generate:orbit
pnpm linear:import:orbit
```

If you want the import flow to skip the Linear API key and team prompts, set:

```sh
export LINEAR_API_KEY=lin_api_...
export LINEAR_TEAM=ENG
```

Optional environment variables:

```sh
export LINEAR_PROJECT="Orbit"
export LINEAR_SELF_ASSIGN=1
```

With `LINEAR_API_KEY` and `LINEAR_TEAM` set, the wrapper script auto-selects `orbit-linear-import.csv` and runs the importer against the chosen team.
