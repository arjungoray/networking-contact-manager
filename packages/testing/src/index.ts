import { toOrbitUserId, type OrbitUserId } from "@packages/types";

/**
 * Shared test harness helpers. Shared packages run Vitest from `@packages/testing`;
 * web and mobile may use their own runners but can import these utilities.
 */
export function withOrbitTestPrefix(name: string): string {
  return `Orbit: ${name}`;
}

/** Stable subject string for unit tests; use `toOrbitUserId` in assertions when a branded id is required. */
export const TEST_CLERK_SUB = "user_test_clerk_sub_01" as const;

export function testOrbitUserId(overrides?: string): OrbitUserId {
  return toOrbitUserId(overrides ?? TEST_CLERK_SUB);
}
