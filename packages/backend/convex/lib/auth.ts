import type { UserIdentity } from "convex/server";

/** Stable keys for legacy rows (subject) vs newer rows (tokenIdentifier). */
export function ownerKeys(identity: UserIdentity | null): string[] {
  if (!identity) return [];
  const keys = [identity.tokenIdentifier, identity.subject];
  return keys[0] === keys[1] ? [keys[0]] : keys;
}

export function isNoteOwner(identity: UserIdentity | null, storedUserId: string): boolean {
  if (!identity) return false;
  return (
    storedUserId === identity.tokenIdentifier || storedUserId === identity.subject
  );
}
