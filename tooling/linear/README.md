# Orbit Linear Import

This directory contains a reviewable Linear backlog for the Orbit spec plus the generated CSV that `@linear/import` can import.

Files:

- `orbit-linear-tasks.mjs`: editable source of truth for the backlog
- `orbit-linear-summary.md`: generated task breakdown for review
- `orbit-linear-import.csv`: generated Linear CSV import file

Commands:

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
