# Orbit code layout (monorepo)

This document maps product areas to packages so new work lands in predictable places. It aligns with [ADR 0001](adr/0001-orbit-backend-architecture.md).

## Runtime apps

| Path | Use for |
|------|---------|
| `apps/web` | Next.js pages, app router, `NEXT_PUBLIC_*` and Clerk for web. |
| `apps/native` | Expo / React Native, `EXPO_PUBLIC_*` and the same Clerk + Convex URL as web. |
| `packages/backend` | Convex: schema, `query` / `mutation` / `action`, auth, jobs. **Authoritative** for data and invariants. |

## Shared Orbit packages

| Package | Use for | Not for |
|---------|---------|--------|
| `@orbit/core` | Shared types, small pure helpers, app-wide constants | Convex functions or secrets |
| `@orbit/ui` | Cross-platform design tokens and shared UI primitives (future) | App-specific page layout |
| `@orbit/platform` | Integration, AI, and analytics *surfaces* (constants, client wiring) | Storing data or calling third parties without going through Convex |
| `@orbit/test` | Reusable test utilities (`assertNever`, etc.) | Replacing Jest/Expo test config in each app |

`@packages/backend` is the template name for the Convex package; it remains the only server **package** in this repo unless an ADR adds another.

## Environment conventions

| Prefix | Where |
|--------|--------|
| `NEXT_PUBLIC_*` | web — embedded in the browser bundle. |
| `EXPO_PUBLIC_*` | native — embedded in the client. |
| Convex dashboard / `convex env` | Server secrets (`OPENAI_API_KEY`, `CLERK_JWT_ISSUER_DOMAIN`, etc.). |

Never read server-only secrets from `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`.

## TypeScript and Turbo

- `tsconfig.base.json` is the shared root; `apps/web` extends it. Expo keeps `expo/tsconfig.base` with matching strictness where needed. The native app may use a slightly older `typescript` devDependency than web to stay within Expo’s peer range; language level remains aligned via `strict` and shared packages.
- `pnpm dev` and `pnpm typecheck` at the root run the Turbo graph; new workspace packages are picked up when they include a `typecheck` script in `package.json`.

<a id="linear-api-next"></a>

## Linear: next issue (API, not the CSV in `tooling/linear/`)

To see the next open task from the **Linear API**, set a **scope** (at least one of the following) plus the API key:

| Variable | Meaning |
|----------|--------|
| `LINEAR_API_KEY` | Required. Create under Linear → Settings → API. |
| `LINEAR_PROJECT` | Optional. **Exact** project name in Linear. Omit if you only filter by team. |
| `LINEAR_TEAM` | Optional. Team **key** (short code from team settings). |
| `LINEAR_TEAM_NAME` | Optional. Team **display name** (e.g. `Engineering`) if you do not use the key. |
| `LINEAR_DEBUG=1` | List team `name`/`key` and project names, then exit (use to fix wrong filters). |
| `LINEAR_ALLOW_WIDE=1` | Match any open issue in the workspace (capped), no project/team filter. |
| `LINEAR_NEXT_STATE_ORDER` | `backlog_first` (default) or `wip_first` — whether to prefer not-yet-started work or in-progress work. |
| `LINEAR_PHASE_ORDER` | Comma-separated milestone order (e.g. `MVP,M1,M2,…`) used to sort by labels like `[M1]`. |
| `LINEAR_NEXT_EXPLAIN=1` | Include a `sorting` object in the JSON output (why that issue won). |

Example: team **“Engineering”**, no project filter:

```sh
export LINEAR_API_KEY=lin_api_...
export LINEAR_TEAM_NAME=Engineering
pnpm linear:next
```

All `LINEAR_*` values can live in a repo root `.env` or `.env.local` (uncommitted); the script loads them before calling `https://api.linear.app/graphql`.

The CSV in `tooling/linear/` is for offline planning and the `@linear/import` flow, not the live backlog.
