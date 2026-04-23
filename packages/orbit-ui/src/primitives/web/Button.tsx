import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { orbitDuration, orbitEasing, orbitFontSize, orbitRadius } from "../../tokens";

const base: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  fontFamily: "inherit",
  fontWeight: 500,
  fontSize: `${orbitFontSize.sm}px`,
  lineHeight: 1.25,
  borderRadius: `${orbitRadius.md}px`,
  border: "1px solid transparent",
  cursor: "pointer",
  transitionProperty: "background-color, border-color, color, box-shadow",
  transitionDuration: `${orbitDuration.fast}ms`,
  transitionTimingFunction: orbitEasing.standard,
};

const variants: Record<
  "primary" | "secondary" | "ghost" | "danger",
  { idle: CSSProperties; hover?: CSSProperties }
> = {
  primary: {
    idle: {
      backgroundColor: "var(--orbit-accent)",
      color: "var(--orbit-fgOnAccent)",
      borderColor: "transparent",
    },
  },
  secondary: {
    idle: {
      backgroundColor: "var(--orbit-elevated)",
      color: "var(--orbit-fg)",
      borderColor: "var(--orbit-border)",
    },
  },
  ghost: {
    idle: {
      backgroundColor: "transparent",
      color: "var(--orbit-fg)",
      borderColor: "transparent",
    },
  },
  danger: {
    idle: {
      backgroundColor: "var(--orbit-danger)",
      color: "var(--orbit-dangerFg)",
      borderColor: "transparent",
    },
  },
};

const sizes: Record<"sm" | "md", CSSProperties> = {
  sm: { padding: "4px 10px", minHeight: 28 },
  md: { padding: "6px 12px", minHeight: 32 },
};

export type OrbitButtonWebProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function OrbitButtonWeb({
  variant = "primary",
  size = "md",
  children,
  style,
  disabled,
  type = "button",
  ...rest
}: OrbitButtonWebProps) {
  const v = variants[variant];
  return (
    <button
      type={type}
      disabled={disabled}
      style={{
        ...base,
        ...sizes[size],
        ...v.idle,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        outlineOffset: 2,
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
