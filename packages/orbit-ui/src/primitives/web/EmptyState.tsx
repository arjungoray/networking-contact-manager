import type { CSSProperties, ReactNode } from "react";
import { orbitFontSize, orbitSpace } from "../../tokens";
import { OrbitButtonWeb } from "./Button";

export type OrbitEmptyStateWebProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

const wrap: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  padding: `${orbitSpace[8]}px`,
  gap: `${orbitSpace[2]}px`,
  color: "var(--orbit-fg)",
  border: `1px dashed var(--orbit-border)`,
  borderRadius: 12,
  backgroundColor: "var(--orbit-elevated)",
};

export function OrbitEmptyStateWeb({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: OrbitEmptyStateWebProps) {
  return (
    <div style={wrap}>
      {icon ? <div style={{ color: "var(--orbit-fgSubtle)" }}>{icon}</div> : null}
      <h2
        style={{
          margin: 0,
          fontSize: `${orbitFontSize.lg}px`,
          fontWeight: 600,
        }}
      >
        {title}
      </h2>
      {description ? (
        <p
          style={{
            margin: 0,
            maxWidth: 360,
            fontSize: `${orbitFontSize.sm}px`,
            color: "var(--orbit-fgMuted)",
            lineHeight: 1.45,
          }}
        >
          {description}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <OrbitButtonWeb variant="primary" onClick={onAction}>
          {actionLabel}
        </OrbitButtonWeb>
      ) : null}
    </div>
  );
}
