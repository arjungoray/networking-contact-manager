"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect } from "react";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";

export type OrbitSheetWebProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
};

const overlay: CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundColor: "var(--orbit-overlay)",
  zIndex: 50,
};

const sheet: CSSProperties = {
  position: "fixed",
  left: 0,
  right: 0,
  bottom: 0,
  maxHeight: "min(88vh, 640px)",
  backgroundColor: "var(--orbit-elevated)",
  color: "var(--orbit-fg)",
  borderTopLeftRadius: `${orbitRadius["2xl"]}px`,
  borderTopRightRadius: `${orbitRadius["2xl"]}px`,
  border: `1px solid var(--orbit-border)`,
  boxShadow: "0 -8px 32px rgba(0,0,0,0.12)",
  padding: `${orbitSpace[4]}px ${orbitSpace[4]}px max(${orbitSpace[6]}px, env(safe-area-inset-bottom))`,
  overflow: "auto",
};

export function OrbitSheetWeb({
  open,
  onOpenChange,
  title,
  children,
}: OrbitSheetWebProps) {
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
        style={sheet}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            width: 40,
            height: 4,
            borderRadius: 999,
            backgroundColor: "var(--orbit-borderStrong)",
            margin: `0 auto ${orbitSpace[4]}px`,
            opacity: 0.7,
          }}
        />
        {title ? (
          <h2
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
      </div>
    </div>
  );
}
