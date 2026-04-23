import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { orbitFontSize, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";
import { OrbitButtonNative } from "./Button";

export type OrbitEmptyStateNativeProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function OrbitEmptyStateNative({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: OrbitEmptyStateNativeProps) {
  const c = useOrbitSemanticColors();
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        padding: orbitSpace[8],
        gap: orbitSpace[2],
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: c.border,
        borderRadius: 12,
        backgroundColor: c.elevated,
      }}
    >
      {icon ? <View style={{ opacity: 0.85 }}>{icon}</View> : null}
      <Text
        style={{
          fontSize: orbitFontSize.lg,
          fontWeight: "700",
          color: c.fg,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={{
            textAlign: "center",
            maxWidth: 320,
            fontSize: orbitFontSize.sm,
            color: c.fgMuted,
            lineHeight: orbitFontSize.sm * 1.45,
          }}
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <OrbitButtonNative variant="primary" onPress={onAction}>
          {actionLabel}
        </OrbitButtonNative>
      ) : null}
    </View>
  );
}
