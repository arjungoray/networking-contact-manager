import type { OrbitUserId } from "@packages/types";

export const ORBIT_APP_NAME = "Orbit" as const;

export function assertNever(x: never, message = "unexpected branch"): never {
  throw new Error(`${message}: ${String(x)}`);
}

/** For logging or display only — does not verify the subject. */
export function displayUserId(id: OrbitUserId | string): string {
  return String(id);
}
