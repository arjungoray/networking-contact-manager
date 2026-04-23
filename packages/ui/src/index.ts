/**
 * Design tokens and non-framework UI primitives consumable from web and native.
 * React-specific components can be added in colocated `react/` modules later.
 */
export const orbitTheme = {
  radii: { sm: 4, md: 8, lg: 12 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24 },
} as const;

export type OrbitTheme = typeof orbitTheme;

/**
 * Returns a style-friendly radius for React Native (number) and CSS (add `px` in web).
 */
export function mapRadius(orbitRadius: keyof OrbitTheme["radii"]): number {
  return orbitTheme.radii[orbitRadius];
}
