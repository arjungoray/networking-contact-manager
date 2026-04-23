/** Shared test helpers; app-level Jest/Expo test setup remains in each app. */
export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
