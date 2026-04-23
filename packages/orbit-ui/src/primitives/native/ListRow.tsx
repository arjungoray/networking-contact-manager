import type { ReactNode } from "react";
import { Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

export type OrbitListRowNativeProps = {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
} & Omit<PressableProps, "children" | "style"> & {
  style?: StyleProp<ViewStyle>;
};

export function OrbitListRowNative({
  leading,
  title,
  subtitle,
  trailing,
  style,
  ...rest
}: OrbitListRowNativeProps) {
  const c = useOrbitSemanticColors();
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: orbitSpace[2],
          minHeight: 48,
          paddingVertical: orbitSpace[2],
          paddingHorizontal: orbitSpace[3],
          borderRadius: orbitRadius.md,
          backgroundColor: pressed ? c.muted : c.elevated,
          borderWidth: 1,
          borderColor: c.border,
        },
        style,
      ]}
      {...rest}
    >
      {leading ? <View style={{ flexShrink: 0 }}>{leading}</View> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof title === "string" ? (
          <Text
            style={{ fontSize: orbitFontSize.sm, fontWeight: "600", color: c.fg }}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : (
          <View style={{ flexShrink: 1 }}>{title}</View>
        )}
        {subtitle != null && subtitle !== false ? (
          typeof subtitle === "string" ? (
            <Text
              style={{
                marginTop: 2,
                fontSize: orbitFontSize.xs,
                color: c.fgSubtle,
              }}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : (
            <View style={{ marginTop: 2 }}>{subtitle}</View>
          )
        ) : null}
      </View>
      {trailing ? <View style={{ flexShrink: 0 }}>{trailing}</View> : null}
    </Pressable>
  );
}
