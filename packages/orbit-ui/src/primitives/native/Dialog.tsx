import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  Text,
  View,
  type ModalProps,
} from "react-native";
import { orbitFontSize, orbitRadius, orbitSpace } from "../../tokens";
import { useOrbitSemanticColors } from "../../native/use-orbit-colors";
import { OrbitButtonNative } from "./Button";

export type OrbitDialogNativeProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
} & Pick<ModalProps, "animationType">;

export function OrbitDialogNative({
  open,
  onOpenChange,
  title,
  children,
  footer,
  animationType = "fade",
}: OrbitDialogNativeProps) {
  const c = useOrbitSemanticColors();
  return (
    <Modal
      visible={open}
      transparent
      animationType={animationType}
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable
        style={{
          flex: 1,
          backgroundColor: c.overlay,
          alignItems: "center",
          justifyContent: "center",
          padding: orbitSpace[4],
        }}
        onPress={() => onOpenChange(false)}
      >
        <Pressable
          style={{
            width: "100%",
            maxWidth: 400,
            backgroundColor: c.elevated,
            borderRadius: orbitRadius.xl,
            borderWidth: 1,
            borderColor: c.border,
            padding: orbitSpace[4],
          }}
          onPress={(e) => e.stopPropagation()}
        >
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
          {footer !== undefined ? (
            <View
              style={{
                marginTop: orbitSpace[4],
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: orbitSpace[2],
              }}
            >
              {footer}
            </View>
          ) : (
            <View style={{ marginTop: orbitSpace[4], alignItems: "flex-end" }}>
              <OrbitButtonNative variant="secondary" onPress={() => onOpenChange(false)}>
                Close
              </OrbitButtonNative>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
