import type { ReactNode } from "react";
import { Modal, Pressable, Text, View, type ModalProps } from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";

export type OrbitSheetNativeProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
} & Pick<ModalProps, "animationType">;

export function OrbitSheetNative({
  open,
  onOpenChange,
  title,
  children,
  animationType = "slide",
}: OrbitSheetNativeProps) {
  const c = useOrbitSemanticColors();
  return (
    <Modal
      visible={open}
      transparent
      animationType={animationType}
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: c.overlay, justifyContent: "flex-end" }}
        onPress={() => onOpenChange(false)}
      >
        <Pressable
          style={{
            backgroundColor: c.elevated,
            borderTopLeftRadius: orbitRadius["2xl"],
            borderTopRightRadius: orbitRadius["2xl"],
            borderTopWidth: 1,
            borderColor: c.border,
            paddingHorizontal: orbitSpace[4],
            paddingTop: orbitSpace[4],
            paddingBottom: orbitSpace[8],
            maxHeight: "88%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 999,
              backgroundColor: c.borderStrong,
              alignSelf: "center",
              marginBottom: orbitSpace[4],
              opacity: 0.75,
            }}
          />
          {title ? (
            <Text
              style={{
                marginBottom: orbitSpace[3],
                fontSize: orbitFontSize.lg,
                fontWeight: "700",
                color: c.fg,
              }}
            >
              {title}
            </Text>
          ) : null}
          <View>{children}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
