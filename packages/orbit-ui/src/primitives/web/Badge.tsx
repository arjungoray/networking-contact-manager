import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";

export type OrbitBadgeWebProps = {
  variant?: "neutral" | "accent" | "danger" | "success";
  children: ReactNode;
} & HTMLAttributes<HTMLSpanElement>;

const variantStyle: Record<
  NonNullable<OrbitBadgeWebProps["variant"]>,
  CSSProperties
> = {
  neutral: {
    backgroundColor: "var(--orbit-muted)",
    color: "var(--orbit-fgMuted)",
  },
  accent: {
    backgroundColor: "var(--orbit-accentMuted)",
    color: "var(--orbit-accent)",
  },
  danger: {
    backgroundColor: "var(--orbit-dangerFg)",
    color: "var(--orbit-danger)",
  },
  success: {
    backgroundColor: "rgba(22, 163, 74, 0.12)",
    color: "var(--orbit-success)",
  },
};

export function OrbitBadgeWeb({
  variant = "neutral",
  children,
  style,
  ...rest
}: OrbitBadgeWebProps) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: `${orbitSpace[0.5]}px ${orbitSpace[1.5]}px`,
        fontSize: `${orbitFontSize.xs}px`,
        fontWeight: 600,
        lineHeight: 1.2,
        borderRadius: `${orbitRadius.sm}px`,
        ...variantStyle[variant],
        ...style,
      }}
      {...rest}
    >
      {children}
    </span>
  );
}
