# ADR 0001: Orbit backend architecture and migration path

## Status

Accepted — 2026-04-23

## Context

The monorepo is a Turborepo workspace with:

- **Web**: `apps/web` — Next.js (App Router), React 19, Clerk, Convex client
- **Mobile**: `apps/native` — Expo / Expo Router, React 19, Clerk, Convex client
- **Backend**: `packages/backend` — Convex (`convex/schema.ts`, functions under `convex/`)

Auth today is **Clerk** with Convex’s JWT integration (`convex/auth.config.ts`). Data is scoped per authenticated user (e.g. `notes.userId` matches Clerk’s `subject`). The Convex schema is intentionally minimal: a `notes` table plus optional AI summaries scheduled via `ctx.scheduler` and internal actions.

The **Orbit** product spec (milestones M1–M6 and the domain work ahead) calls for a much larger domain: contacts, companies, interactions, timelines, reminders, tasks, integrations, search, and auditability. That gap must be bridged without speculative rewrites.

## Decision

1. **Keep Convex as the primary backend and system of record** for Orbit through MVP and the milestones defined in the local backlog (M1–M6), unless a future ADR records a forcing reason to change (see “Revisit triggers” below).

2. **Evolve the Convex schema incrementally** by domain area (auth/workspace bootstrap → core entities → workflows → integrations). Prefer additive tables and indexes over premature generic “entity” indirection.

3. **Identity and tenancy**
   - **Short term**: Continue to use Clerk `subject` as `userId` (and enforce per-user access in queries/mutations) as today.
   - **Orbit alignment**: Introduce explicit **workspace** records when the product requires more than a single implicit personal workspace; attach domain rows to `workspaceId` and keep Clerk `subject` as the actor for authorization rules.

4. **Jobs and async work**
   - Use **Convex scheduler** (`runAfter` / cron) and **internal** functions for background work (same pattern as the existing OpenAI note summary pipeline).
   - For integration sync (calendars, email metadata), model sync state in Convex and run bounded incremental jobs; avoid requiring a separate job runner for MVP.

5. **Search (M4)**
   - Default path: **Convex-backed search** (built-in search indexes / queries as appropriate to the Convex version in use) for cross-entity MVP search.
   - If ranking or scale outgrows that, introduce a dedicated search service in a later ADR; do not block M1–M3 on that choice.

6. **Observability**
   - Product analytics and structured logging remain **client and Convex-oriented** (events from apps, structured logs from functions, optional third-party error reporting wired in M1 observability tasks).

## Package and service map (M1 baseline)

This table is the agreed ownership map for Orbit work until superseded by a later ADR or ENG-2 scaffolding changes.

| Workspace package | Path               | Role |
|-------------------|--------------------|------|
| `web-app`         | `apps/web`         | Next.js App Router UI, Clerk session, Convex client and subscriptions |
| `native-app`      | `apps/native`      | Expo / Expo Router UI, Clerk session, Convex client and subscriptions |
| `@packages/backend` | `packages/backend` | Convex `schema.ts`, queries, mutations, actions, crons, `convex/auth.config.ts` |
| `@packages/tsconfig` | `packages/tsconfig` | Shared TypeScript config fragments (`base.json`, `dom.json`) |
| `@packages/types` | `packages/types`   | Branded and shared client types (e.g. `OrbitUserId`) |
| `@packages/core`  | `packages/core`   | Platform-agnostic utilities |
| `@packages/ui`     | `packages/ui`     | Design tokens and future shared UI primitives |
| `@packages/auth`   | `packages/auth`   | Clerk / session id mapping helpers (apps still own Clerk provider usage) |
| `@packages/integrations` | `packages/integrations` | Import and integration client surfaces (M3+) |
| `@packages/ai`     | `packages/ai`     | Client AI-adjacent types; server actions stay in Convex by default |
| `@packages/analytics` | `packages/analytics` | Event naming and shared analytics types |
| `@packages/testing` | `packages/testing` | Shared test utilities |

**Deployment:** Convex hosts the backend API and data plane. Next.js ships to Vercel (or equivalent). Native ships via EAS. No dedicated long-lived Node API process is assumed for MVP.

**Migration constraint:** Both apps import Convex generated types from `@packages/backend`; keep API surfaces stable or version mutations when schema grows.

## Migration path from the notes template

1. **M1**: Workspace/bootstrap and design-system work happen in apps; backend adds workspace and audit foundations as needed.
2. **M1 data model**: Replace the single `notes` table mental model with Orbit entities **additively** — new tables and indexes; migrate or alias notes into the notes/memory subsystem when that milestone is executed.
3. **M2+**: Implement domain APIs (contacts, interactions, reminders, etc.) entirely in Convex unless this ADR is superseded.

Existing notes features remain valid consumers of Convex until explicitly ported.

## Revisit triggers (when to replace or split the backend)

- Hard **data residency** or compliance requirements Convex cannot meet.
- **Search / graph** scale or ranking needs that are impractical in the chosen Convex search approach.
- **Integration** volume requiring a different ingestion architecture (still evaluate Convex actions + queues first).

## Consequences

### Positive

- One opinionated platform for data, authz checks, real-time subscriptions, and scheduled jobs.
- Fast iteration for a small team; aligns with the current repo and skills.
- Clear extension path: schema growth + optional future ADRs for search or export.

### Negative / risks

- Large schema and index churn must be managed carefully (migrations, backfills).
- Heavy integration or search workloads may eventually need supplementary services.
- Team must internalize Convex limits and pricing as usage grows.

### Open risks and migration constraints (pre-implementation)

- **Workspace tenancy:** Until `workspaceId` exists on domain tables, authorization remains “per Clerk `userId`”; introducing shared workspaces will require a careful data migration and rule audit.
- **Notes template debt:** The live schema is still the minimal `notes` table; Orbit entities must be added without breaking existing note flows until ENG-3 explicitly models and migrates them.
- **Search ceiling:** M4 may require revisiting the default Convex-only search path if ranking, fuzzy matching, or volume exceeds what we can express efficiently in Convex queries.
- **Integration throughput:** Calendar and email sync may stress action timeouts; design bounded batches and durable sync cursors early (still inside Convex unless an ADR says otherwise).

## References

- Convex + Clerk: https://docs.convex.dev/auth/clerk
