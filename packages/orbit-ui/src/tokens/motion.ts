export const orbitDuration = {
  instant: 0,
  fast: 120,
  base: 180,
  slow: 260,
} as const;

/** Standard easing — subtle, not bouncy. */
export const orbitEasing = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  emphasized: "cubic-bezier(0.2, 0, 0, 1)",
} as const;
