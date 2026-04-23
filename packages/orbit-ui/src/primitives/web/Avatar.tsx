import type { CSSProperties, ImgHTMLAttributes } from "react";
import { orbitFontSize, orbitRadius } from "../../tokens";

const sizes = { sm: 28, md: 36, lg: 44 } as const;

export type OrbitAvatarWebProps = {
  size?: keyof typeof sizes;
  fallback?: string;
} & ImgHTMLAttributes<HTMLImageElement>;

export function OrbitAvatarWeb({
  size = "md",
  src,
  alt = "",
  fallback,
  style,
  ...rest
}: OrbitAvatarWebProps) {
  const dim = sizes[size];
  const base: CSSProperties = {
    width: dim,
    height: dim,
    borderRadius: orbitRadius.full,
    objectFit: "cover",
    backgroundColor: "var(--orbit-muted)",
    color: "var(--orbit-fgMuted)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: `${orbitFontSize.xs}px`,
    fontWeight: 600,
    flexShrink: 0,
    border: "1px solid var(--orbit-border)",
  };

  if (!src) {
    const initials = (fallback ?? alt ?? "?").slice(0, 2).toUpperCase();
    return (
      <span style={{ ...base, ...style }} role="img" aria-label={alt}>
        {initials}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={dim}
      height={dim}
      style={{ ...base, ...style }}
      {...rest}
    />
  );
}
