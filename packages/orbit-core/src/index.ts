/**
 * @orbit/core — shared types, small pure helpers, and auth-related TypeScript contracts.
 * Server authority and persistence remain in @packages/backend (Convex); Clerk drives identity UX in apps.
 */
export const ORBIT_CORE_VERSION = "0.0.0" as const;

/** Opaque id strings from Convex, Clerk, or other providers — narrow at the edge when validating. */
export type EntityId = string & { readonly _brand: "entityId" };

export function assertOrbitCoreLoaded(): true {
  return true;
}
