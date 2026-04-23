/** Cross-surface guidance: web stays dense; native stays platform-native; tokens stay shared. */
export const orbitUiCrossPlatformGuidance =
  "Use shared tokens for color, spacing, radius, type, and motion. On web, pair `orbitThemeStylesheet()` with Orbit web primitives for compact keyboard-friendly layouts. On native, use Orbit RN primitives for touch targets and system affordances while keeping semantic colors aligned with the same token source." as const;
