/** Semantic surface colors — calm, dense defaults for light and dark. */
export type OrbitSemanticColors = {
  canvas: string;
  elevated: string;
  muted: string;
  overlay: string;
  fg: string;
  fgMuted: string;
  fgSubtle: string;
  fgOnAccent: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentHover: string;
  accentMuted: string;
  danger: string;
  dangerHover: string;
  dangerFg: string;
  success: string;
  ring: string;
};

export const orbitColorsLight: OrbitSemanticColors = {
  canvas: "#f4f4f5",
  elevated: "#ffffff",
  muted: "#e4e4e7",
  overlay: "rgba(9, 9, 11, 0.45)",
  fg: "#18181b",
  fgMuted: "#52525b",
  fgSubtle: "#71717a",
  fgOnAccent: "#fafafa",
  border: "#d4d4d8",
  borderStrong: "#a1a1aa",
  accent: "#2563eb",
  accentHover: "#1d4ed8",
  accentMuted: "rgba(37, 99, 235, 0.12)",
  danger: "#dc2626",
  dangerHover: "#b91c1c",
  dangerFg: "#fef2f2",
  success: "#16a34a",
  ring: "rgba(37, 99, 235, 0.45)",
};

export const orbitColorsDark: OrbitSemanticColors = {
  canvas: "#09090b",
  elevated: "#18181b",
  muted: "#27272a",
  overlay: "rgba(9, 9, 11, 0.72)",
  fg: "#fafafa",
  fgMuted: "#a1a1aa",
  fgSubtle: "#71717a",
  fgOnAccent: "#fafafa",
  border: "#3f3f46",
  borderStrong: "#52525b",
  accent: "#3b82f6",
  accentHover: "#60a5fa",
  accentMuted: "rgba(59, 130, 246, 0.18)",
  danger: "#ef4444",
  dangerHover: "#f87171",
  dangerFg: "#fef2f2",
  success: "#4ade80",
  ring: "rgba(96, 165, 250, 0.5)",
};
