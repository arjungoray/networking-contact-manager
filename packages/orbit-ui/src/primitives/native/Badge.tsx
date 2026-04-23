import { Text, View, type ViewProps } from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

export type OrbitBadgeNativeProps = {
  variant?: "neutral" | "accent" | "danger" | "success";
  /** Plain text works best on RN; wrap custom content in a single Text upstream if needed. */
  children: string;
} & ViewProps;

export function OrbitBadgeNative({
  variant = "neutral",
  children,
  style,
  ...rest
}: OrbitBadgeNativeProps) {
  const c = useOrbitSemanticColors();
  const colors = {
    neutral: { bg: c.muted, fg: c.fgMuted },
    accent: { bg: c.accentMuted, fg: c.accent },
    danger: { bg: c.dangerFg, fg: c.danger },
    success: { bg: "rgba(22, 163, 74, 0.18)", fg: c.success },
  }[variant];

  return (
    <View
      style={[
        {
          alignSelf: "flex-start",
          paddingVertical: orbitSpace[0.5],
          paddingHorizontal: orbitSpace[1.5],
          borderRadius: orbitRadius.sm,
          backgroundColor: colors.bg,
        },
        style,
      ]}
      {...rest}
    >
      <Text style={{ fontSize: orbitFontSize.xs, fontWeight: "700", color: colors.fg }}>
        {children}
      </Text>
    </View>
  );
}
