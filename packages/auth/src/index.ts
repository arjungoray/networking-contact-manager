import type { OrbitUserId } from "@packages/types";
import { toOrbitUserId } from "@packages/types";

/**
 * Map Clerk session claims to the shared Orbit user id.
 * Use after Clerk confirms the session is valid in app code.
 */
export function subjectToOrbitUserId(subject: string | undefined | null): OrbitUserId | null {
  if (subject == null || subject.length === 0) return null;
  return toOrbitUserId(subject);
}
