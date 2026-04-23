import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";

export type OrbitListRowWebProps = {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
} & HTMLAttributes<HTMLDivElement>;

const row: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: `${orbitSpace[2]}px`,
  minHeight: 44,
  padding: `${orbitSpace[2]}px ${orbitSpace[3]}px`,
  borderRadius: `${orbitRadius.md}px`,
  backgroundColor: "var(--orbit-elevated)",
  border: `1px solid var(--orbit-border)`,
  color: "var(--orbit-fg)",
};

export function OrbitListRowWeb({
  leading,
  title,
  subtitle,
  trailing,
  style,
  tabIndex = 0,
  role = "button",
  ...rest
}: OrbitListRowWebProps) {
  return (
    <div
      role={role}
      tabIndex={tabIndex}
      style={{
        ...row,
        cursor: "pointer",
        outlineColor: "var(--orbit-ring)",
        ...style,
      }}
      {...rest}
    >
      {leading ? <div style={{ flexShrink: 0 }}>{leading}</div> : null}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: `${orbitFontSize.sm}px`,
            fontWeight: 500,
            lineHeight: 1.3,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div
            style={{
              marginTop: 2,
              fontSize: `${orbitFontSize.xs}px`,
              color: "var(--orbit-fgSubtle)",
              lineHeight: 1.35,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
      {trailing ? <div style={{ flexShrink: 0 }}>{trailing}</div> : null}
    </div>
  );
}
