"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect } from "react";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { OrbitButtonWeb } from "./Button";

export type OrbitDialogWebProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
};

const overlay: CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundColor: "var(--orbit-overlay)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: `${orbitSpace[4]}px`,
  zIndex: 50,
};

const panel: CSSProperties = {
  width: "100%",
  maxWidth: 400,
  backgroundColor: "var(--orbit-elevated)",
  color: "var(--orbit-fg)",
  borderRadius: `${orbitRadius.xl}px`,
  border: `1px solid var(--orbit-border)`,
  boxShadow: "0 16px 48px rgba(0,0,0,0.18)",
  padding: `${orbitSpace[4]}px`,
};

export function OrbitDialogWeb({
  open,
  onOpenChange,
  title,
  children,
  footer,
}: OrbitDialogWebProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      style={overlay}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? "orbit-dialog-title" : undefined}
        style={panel}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {title ? (
          <h2
            id="orbit-dialog-title"
            style={{
              margin: `0 0 ${orbitSpace[3]}px`,
              fontSize: `${orbitFontSize.lg}px`,
              fontWeight: 600,
            }}
          >
            {title}
          </h2>
        ) : null}
        <div style={{ fontSize: `${orbitFontSize.sm}px`, lineHeight: 1.45 }}>
          {children}
        </div>
        {footer !== undefined ? (
          <div
            style={{
              marginTop: `${orbitSpace[4]}px`,
              display: "flex",
              justifyContent: "flex-end",
              gap: `${orbitSpace[2]}px`,
            }}
          >
            {footer}
          </div>
        ) : (
          <div
            style={{
              marginTop: `${orbitSpace[4]}px`,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <OrbitButtonWeb variant="secondary" onClick={() => onOpenChange(false)}>
              Close
            </OrbitButtonWeb>
          </div>
        )}
      </div>
    </div>
  );
}
