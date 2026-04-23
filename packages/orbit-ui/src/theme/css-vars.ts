import {
  orbitColorsDark,
  orbitColorsLight,
  type OrbitSemanticColors,
} from "../tokens/colors";

const CSS_VAR_MAP: (keyof OrbitSemanticColors)[] = [
  "canvas",
  "elevated",
  "muted",
  "overlay",
  "fg",
  "fgMuted",
  "fgSubtle",
  "fgOnAccent",
  "border",
  "borderStrong",
  "accent",
  "accentHover",
  "accentMuted",
  "danger",
  "dangerHover",
  "dangerFg",
  "success",
  "ring",
];

export function semanticColorsToCssVars(colors: OrbitSemanticColors): string {
  const lines = CSS_VAR_MAP.map(
    (key) => `  --orbit-${key}: ${colors[key]};`,
  );
  return lines.join("\n");
}

/**
 * Global stylesheet for light/dark using `prefers-color-scheme`.
 * Inject via `<style dangerouslySetInnerHTML={{ __html: orbitThemeStylesheet() }} />` in the document head or body.
 */
export function orbitThemeStylesheet(): string {
  return `:root {
${semanticColorsToCssVars(orbitColorsLight)}
}

@media (prefers-color-scheme: dark) {
  :root {
${semanticColorsToCssVars(orbitColorsDark)}
  }
}

html[data-orbit-color-scheme="light"] {
${semanticColorsToCssVars(orbitColorsLight)}
}

html[data-orbit-color-scheme="dark"] {
${semanticColorsToCssVars(orbitColorsDark)}
}
`;
}
