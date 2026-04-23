/**
 * Cross-platform type aliases and branding helpers for Orbit.
 * Domain tables and Convex DTOs should extend from here as APIs stabilize (see ENG-3).
 */
export type Brand<T, B extends string> = T & { readonly __brand: B };

/** Clerk JWT `sub` and Convex `userId` for single-user / personal-workspace rows. */
export type OrbitUserId = Brand<string, "OrbitUserId">;

export function toOrbitUserId(subject: string): OrbitUserId {
  return subject as OrbitUserId;
}

// --- Contacts (Convex `contacts` table; keep in sync with schema + `convex/contacts` validators) ---

export type OrbitContactStatus =
  | "active"
  | "archived"
  | "needs_follow_up";

export type OrbitSourceProvenance = {
  type: string;
  ref?: string;
  detail?: string;
  capturedAt?: number;
};

/** Minimal create payload for forms and API clients (Convex IDs serialized as strings). */
export type OrbitContactCreateInput = {
  workspaceId: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  middleName?: string;
  suffix?: string;
  primaryEmail?: string;
  primaryPhone?: string;
  jobTitle?: string;
  linkedinUrl?: string;
  twitterHandle?: string;
  companyId?: string;
  status?: OrbitContactStatus;
  source?: OrbitSourceProvenance;
};

/**
 * Partial update: use `null` on optional scalar fields to clear them (matches Convex mutation args).
 */
export type OrbitContactUpdateInput = {
  displayName?: string;
  firstName?: string;
  lastName?: string;
  middleName?: string;
  suffix?: string;
  primaryEmail?: string | null;
  primaryPhone?: string | null;
  jobTitle?: string | null;
  linkedinUrl?: string | null;
  twitterHandle?: string | null;
  companyId?: string | null;
  status?: OrbitContactStatus;
  source?: OrbitSourceProvenance;
};
