import type { ReactNode } from "react";
import { Text, TextInput, View, type TextInputProps, type StyleProp, type ViewStyle } from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

export type OrbitTextFieldNativeProps = {
  label?: ReactNode;
  error?: string;
} & TextInputProps & {
  containerStyle?: StyleProp<ViewStyle>;
};

export function OrbitTextFieldNative({
  label,
  error,
  style,
  containerStyle,
  ...rest
}: OrbitTextFieldNativeProps) {
  const c = useOrbitSemanticColors();
  return (
    <View style={[{ width: "100%" }, containerStyle]}>
      {label != null && label !== false ? (
        typeof label === "string" || typeof label === "number" ? (
          <Text
            style={{
              fontSize: orbitFontSize.xs,
              fontWeight: "600",
              color: c.fgMuted,
              marginBottom: orbitSpace[1],
            }}
          >
            {label}
          </Text>
        ) : (
          <View style={{ marginBottom: orbitSpace[1] }}>{label}</View>
        )
      ) : null}
      <TextInput
        placeholderTextColor={c.fgSubtle}
        style={[
          {
            minHeight: 40,
            paddingVertical: orbitSpace[1.5],
            paddingHorizontal: orbitSpace[2],
            fontSize: orbitFontSize.sm,
            color: c.fg,
            backgroundColor: c.elevated,
            borderWidth: 1,
            borderColor: error ? c.danger : c.border,
            borderRadius: orbitRadius.md,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text
          style={{
            marginTop: orbitSpace[1],
            fontSize: orbitFontSize.xs,
            color: c.danger,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
