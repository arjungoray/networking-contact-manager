import { Image, Text, View } from "react-native";
import { orbitFontSize } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

const sizes = { sm: 28, md: 36, lg: 44 } as const;

export type OrbitAvatarNativeProps = {
  size?: keyof typeof sizes;
  source?: { uri: string } | number;
  fallback?: string;
  label?: string;
};

export function OrbitAvatarNative({
  size = "md",
  source,
  fallback,
  label = "",
}: OrbitAvatarNativeProps) {
  const c = useOrbitSemanticColors();
  const dim = sizes[size];
  const initials = (fallback ?? label ?? "?").slice(0, 2).toUpperCase();

  const shell = {
    width: dim,
    height: dim,
    borderRadius: 9999,
    backgroundColor: c.muted,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  if (source && typeof source === "object" && "uri" in source && source.uri) {
    return (
      <View style={shell} accessibilityLabel={label}>
        <Image
          source={source}
          style={{ width: dim, height: dim }}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }

  return (
    <View style={shell} accessibilityLabel={label} accessibilityRole="image">
      <Text style={{ fontSize: orbitFontSize.xs, fontWeight: "700", color: c.fgMuted }}>
        {initials}
      </Text>
    </View>
  );
}
