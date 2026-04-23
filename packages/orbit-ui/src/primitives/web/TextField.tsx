import type { CSSProperties, InputHTMLAttributes, ReactNode } from "react";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";

const labelStyle: CSSProperties = {
  display: "block",
  fontSize: `${orbitFontSize.xs}px`,
  fontWeight: 500,
  color: "var(--orbit-fgMuted)",
  marginBottom: orbitSpace[1],
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: 32,
  padding: `${orbitSpace[1.5]}px ${orbitSpace[2]}px`,
  fontSize: `${orbitFontSize.sm}px`,
  lineHeight: 1.35,
  color: "var(--orbit-fg)",
  backgroundColor: "var(--orbit-elevated)",
  border: `1px solid var(--orbit-border)`,
  borderRadius: `${orbitRadius.md}px`,
  outline: "none",
};

export type OrbitTextFieldWebProps = {
  label?: ReactNode;
  error?: string;
} & InputHTMLAttributes<HTMLInputElement>;

export function OrbitTextFieldWeb({
  label,
  error,
  id,
  style,
  ...rest
}: OrbitTextFieldWebProps) {
  const inputId = id ?? rest.name;
  return (
    <div style={{ width: "100%" }}>
      {label ? (
        <label htmlFor={inputId} style={labelStyle}>
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        style={{
          ...inputStyle,
          borderColor: error ? "var(--orbit-danger)" : "var(--orbit-border)",
          boxShadow: error ? "0 0 0 1px var(--orbit-danger)" : undefined,
          ...style,
        }}
        {...rest}
      />
      {error ? (
        <p
          style={{
            margin: `${orbitSpace[1]}px 0 0`,
            fontSize: `${orbitFontSize.xs}px`,
            color: "var(--orbit-danger)",
          }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
