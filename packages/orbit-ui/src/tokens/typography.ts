/** System stacks — native feels platform-native; web stays readable at small sizes. */
export const orbitFontFamily = {
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
} as const;

export const orbitFontSize = {
  xs: 11,
  sm: 12,
  md: 13,
  base: 14,
  lg: 16,
  xl: 18,
  "2xl": 20,
} as const;

export const orbitLineHeight = {
  tight: 1.2,
  snug: 1.35,
  normal: 1.45,
  relaxed: 1.55,
} as const;
