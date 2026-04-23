import { useColorScheme } from "react-native";
import {
  orbitColorsDark,
  orbitColorsLight,
  type OrbitSemanticColors,
} from "../tokens/colors";

export function useOrbitSemanticColors(): OrbitSemanticColors {
  const scheme = useColorScheme();
  return scheme === "dark" ? orbitColorsDark : orbitColorsLight;
}
