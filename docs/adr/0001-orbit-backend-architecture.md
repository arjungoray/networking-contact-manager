# ADR 0001: Orbit backend architecture and migration path

- **Status:** Accepted
- **Date:** 2026-04-23
- **Context:** [M1] Decide Orbit backend architecture and migration path ([`tooling/linear/orbit-linear-tasks.mjs`](../../tooling/linear/orbit-linear-tasks.mjs))

## Context

The monorepo is a **Turborepo + pnpm** workspace with:

- **Web:** `apps/web` — Next.js (App Router), Convex React client, Clerk.
- **Mobile:** `apps/native` — Expo, `ConvexProviderWithAuth` with Clerk JWT template `convex`.
- **Backend:** `packages/backend` — single Convex project (`convex dev` / `convex deploy`), Clerk JWT auth via `CLERK_JWT_ISSUER_DOMAIN`, current domain model is a minimal **notes** table keyed by `userId`.

The [Orbit](../../tooling/linear/orbit-linear-summary.md) roadmap assumes contacts, timelines, reminders, search, AI, imports, and notifications. This ADR locks **persistence, auth integration, and deployment shape** before that work fans out.

## Decision

1. **Keep [Convex](https://convex.dev) as the primary backend and database** for Orbit in this repository. Do not start a parallel Postgres/Supabase/Firebase stack unless a future ADR shows a hard requirement that Convex cannot meet.

2. **Keep [Clerk](https://clerk.com) as the identity provider** and continue to use the Convex–Clerk integration (JWT template `convex`, `CLERK_JWT_ISSUER_DOMAIN` in Convex env). Workspace bootstrap and org models will evolve inside Convex; Clerk remains the source of user identity and session UX on web and native.

3. **Use Convex-native capabilities** for planned Orbit features unless spiked otherwise:
   - **Realtime queries and subscriptions** for Today, timelines, and lists.
   - **[Scheduled functions and actions](https://docs.convex.dev)** for reminders, follow-ups, and async jobs.
   - **Convex file storage** for attachments; **Convex search** (and, where needed, vector search) for global search and command-style flows in later milestones.
   - **Actions** with external APIs (e.g. OpenAI already referenced in the template) for AI-assisted flows.

4. **Hosting:** Continue **Convex Cloud** for the backend; **Vercel** for the Next.js app (see root `README.md` deploy example); **EAS** or Expo’s model for native builds. No change to that split for MVP.

## Package and service map

| Unit | Responsibility | Notes |
|------|----------------|--------|
| `apps/web` | Next.js UI, server/client env for `NEXT_PUBLIC_*`, Clerk, Convex `ConvexReactClient` | Primary dense UI for Orbit web. |
| `apps/native` | Expo UI, `EXPO_PUBLIC_*`, same Convex deployment URL and Clerk as web | Native UX; shares backend, not a second API. |
| `packages/backend` | Convex `schema`, queries, mutations, actions, `auth.config.ts`, internal modules | **Single** Convex project; all server-side business logic for Orbit lives here unless an ADR adds a new service. |
| `tooling/*` | Linear backlog generation, scripts | Product/process; not runtime. |

**Cross-cutting services (external):**

| Service | Role |
|---------|------|
| Clerk | Authentication, organizations (as needed), tokens for Convex. |
| Convex Cloud | Data, realtime, functions, storage, search (as configured). |
| OpenAI (optional) | AI features via Convex actions / env as today. |
| Vercel / EAS | App hosting and native distribution — not part of Orbit’s data plane. |

## Migration path (from current template to Orbit)

1. **Schema evolution in place:** Replace and extend the current `notes`-centric `convex/schema.ts` with the Orbit domain (contacts, interactions, companies, etc.) per backlog **“Model core Orbit entities and persistence schema”**. Prefer additive changes and [Convex migration practices](https://docs.convex.dev) over big-bang rewrites; use one Convex deployment per environment (dev/prod) with deploy discipline.

2. **Auth subject:** Map Clerk `userId` / identity claims to Orbit’s workspace and membership model in Convex; keep a single source of truth in Convex for workspace-scoped data. Refine `getAuthUserId` (or equivalent) usage consistently across all public functions.

3. **Client convergence:** Web and native both consume the **same** generated API from `packages/backend` (e.g. `convex/_generated/api` and data model types) to avoid drift.

4. **Feature rollout:** Follow the [Linear Orbit order](../../tooling/linear/orbit-linear-summary.md): M1 (foundation and schema) before M2 domain features; integrate calendar/email and heavy search in M3+ as the backlog describes.

5. **If a service is later extracted** (e.g. dedicated search or analytics): boundary at **Convex actions** calling HTTP/gRPC, not at replacing Convex as the system of record without a new ADR.

## Risks and open constraints

| Risk / constraint | Mitigation |
|-------------------|------------|
| **Vendor coupling to Convex** | Document exports and critical queries; keep domain logic in `packages/backend` with clear module boundaries so a future migration is a deliberate project, not a leak of app logic into clients. |
| **Advanced reporting / ad-hoc SQL** | Orbit’s roadmap may need **read replicas or ETL** later; if BI-style SQL is required, add an **export/sync** path in a later ADR, not a premature second database in MVP. |
| **Clerk + workspace model** | Multi-workspace and org features must be modeled explicitly in Convex (membership tables, RLS-style checks in every public function). |
| **Search scale and ranking** | Start with Convex search; re-evaluate if ranking or full-text needs exceed what Convex offers in this deployment. |
| **Long-running or bursty external sync** (email, calendar) | Use Convex **actions** with idempotency and backoff; watch timeouts and rate limits; chunk work with scheduled follow-ups. |
| **Regulatory / residency** | Convex region and DPA are deployment choices; if customers require specific regions, verify Convex deployment options before committing in contracts. |

## Consequences

- New Orbit feature work should default to **Convex queries/mutations/actions** in `packages/backend` and **shared types** derived from the Convex data model, not a new custom REST server in this monorepo for core CRUD.
- **Replacing Convex** is out of scope for normal backlog items; it would require a new ADR and likely a phased cutover.
- The next Linear M1 task (“Scaffold shared Orbit packages and repo conventions”) can proceed against this map.
