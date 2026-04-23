import type { ReactNode } from "react";
import {
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

export type OrbitButtonNativeProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  children: ReactNode;
} & Omit<PressableProps, "children" | "style"> & {
  style?: StyleProp<ViewStyle>;
};

export function OrbitButtonNative({
  variant = "primary",
  size = "md",
  children,
  disabled,
  style,
  ...rest
}: OrbitButtonNativeProps) {
  const c = useOrbitSemanticColors();
  const padV = size === "sm" ? orbitSpace[1] : orbitSpace[1.5];
  const padH = size === "sm" ? orbitSpace[2.5] : orbitSpace[3];
  const minH = size === "sm" ? 28 : 32;

  const bg = (): string => {
    if (variant === "primary") return c.accent;
    if (variant === "secondary") return c.elevated;
    if (variant === "ghost") return "transparent";
    return c.danger;
  };
  const fg = (): string => {
    if (variant === "primary" || variant === "danger") return c.fgOnAccent;
    return c.fg;
  };
  const border = (): string => {
    if (variant === "secondary") return c.border;
    return "transparent";
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        {
          opacity: disabled ? 0.5 : 1,
          minHeight: minH,
          paddingVertical: padV,
          paddingHorizontal: padH,
          borderRadius: orbitRadius.md,
          backgroundColor: pressed ? (variant === "primary" ? c.accentHover : variant === "danger" ? c.dangerHover : c.muted) : bg(),
          borderWidth: variant === "secondary" ? 1 : 0,
          borderColor: border(),
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
      {...rest}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {typeof children === "string" ? (
          <Text
            style={{
              fontSize: orbitFontSize.sm,
              fontWeight: "600",
              color: fg(),
            }}
          >
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </Pressable>
  );
}
