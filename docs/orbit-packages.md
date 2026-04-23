# Orbit package map (monorepo)

This matches [ADR 0001](adr/0001-orbit-backend-architecture.md) and the ENG-2 scaffolding. Add new code under the package that best matches the concern; avoid reaching across apps for shared logic.

| Package | Path | When to use |
|---------|------|-------------|
| `web-app` | `apps/web` | Next.js UI, routes, `NEXT_PUBLIC_*` env, web-only components |
| `native-app` | `apps/native` | Expo / React Native UI, `EXPO_PUBLIC_*` env, mobile-only screens |
| `@packages/backend` | `packages/backend` | Convex schema, functions, `convex/_generated/*`, `auth.config.ts` |
| `@packages/tsconfig` | `packages/tsconfig` | Shared `tsconfig` bases (`base.json`, `dom.json`); extend from apps and libraries |
| `@packages/types` | `packages/types` | Branded types, DTOs, and client-safe aliases shared by apps and (optionally) Convex |
| `@packages/core` | `packages/core` | Platform-agnostic helpers (errors, guards, display helpers) — no React |
| `@packages/ui` | `packages/ui` | Design tokens, spacing, radii, and future headless or cross-surface UI primitives |
| `@packages/auth` | `packages/auth` | Session/user mapping helpers (e.g. Clerk `sub` → `OrbitUserId`); not a replacement for Clerk SDK in apps |
| `@packages/integrations` | `packages/integrations` | Ingestion and third-party client surfaces (M3+); start here before new integration deps |
| `@packages/ai` | `packages/ai` | Client-side prompt/types; model calls stay in Convex actions unless an ADR moves them |
| `@packages/analytics` | `packages/analytics` | Event names and shared analytics types; vendor SDKs wire in per app |
| `@packages/testing` | `packages/testing` | Shared test strings/helpers (Jest on native, add web tests as needed) |

## Environment

- **Convex & secrets**: set in the Convex dashboard / `npx convex env` for `@packages/backend`.
- **Clerk (web)**: `apps/web/.env.local` — publishable + secret as required by Next.js and Clerk.
- **Clerk (native)**: `apps/native` — use `.example.env` and Expo public keys only in client code.

## Commands

- Install: `pnpm install` at the repo root.
- Typecheck all workspaces: `pnpm typecheck` (Turbo `typecheck` pipeline).
- Convex dev: `pnpm --filter @packages/backend dev` (or `setup` for first run).

## TypeScript

- New library packages under `packages/*` should `extends` `../tsconfig/base.json` (or `packages/tsconfig/dom.json` for browser libraries).
- `apps/web` extends `@packages/tsconfig/dom.json` and keeps Next `paths` for `@/*` in that app only.
