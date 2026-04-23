import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { useSSO } from "@clerk/clerk-expo";
import { AntDesign } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

type OAuthStrategy = "oauth_google" | "oauth_apple";

const LoginScreen = () => {
  const router = useRouter();
  const { startSSOFlow } = useSSO();

  const onPress = async ({ strategy }: { strategy: OAuthStrategy }) => {
    try {
      const { createdSessionId, setActive } = await startSSOFlow({ strategy });
      if (!createdSessionId || !setActive) return;

      await setActive({ session: createdSessionId });
      router.replace("/");
    } catch (err) {
      const message = String(err);
      if (message.includes("already signed in")) return;

      console.error("OAuth error", err);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="absolute left-[-40] top-[-10] h-72 w-72 rounded-full bg-mint/80" />
      <View className="absolute right-[-70] top-32 h-80 w-80 rounded-full bg-sky/75" />
      <View className="flex-1 px-6 pb-8">
        <View className="mt-4 rounded-[32px] border border-white/70 bg-white/85 px-6 py-7 shadow-card">
          <View className="mb-8 flex-row items-center gap-4">
            <View className="h-16 w-16 items-center justify-center rounded-[22px] bg-ink">
              <Image
                source={require("../assets/icons/logo.png")}
                className="h-9 w-9"
              />
            </View>
            <View className="flex-1">
              <Text className="font-display text-[28px] text-ink">
                Capture clear thinking.
              </Text>
              <Text className="mt-2 font-montserrat text-[15px] leading-6 text-ink/70">
                Notes, summaries, and your full workspace in one focused mobile flow.
              </Text>
            </View>
          </View>

          <View className="rounded-[28px] bg-ink px-5 py-6">
            <Text className="font-display text-[32px] leading-9 text-white">
              Sign in
            </Text>
            <Text className="mt-3 font-montserrat text-[15px] leading-6 text-white/72">
              Continue with your preferred provider and jump straight back into your notes.
            </Text>
            <View className="mt-6 gap-3">
              <TouchableOpacity
                className="min-h-14 flex-row items-center justify-center rounded-2xl bg-white px-4"
                onPress={() => {
                  onPress({ strategy: "oauth_google" });
                }}
              >
                <Image
                  className="mr-3 h-6 w-6"
                  source={require("../assets/icons/google.png")}
                />
                <Text className="font-medium text-[15px] text-ink">
                  Continue with Google
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="min-h-14 flex-row items-center justify-center rounded-2xl border border-white/20 bg-white/10 px-4"
                onPress={() => {
                  onPress({ strategy: "oauth_apple" });
                }}
              >
                <AntDesign name="apple" size={20} color="#FFFFFF" />
                <Text className="ml-3 font-medium text-[15px] text-white">
                  Continue with Apple
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-8 rounded-[28px] border border-line bg-cream px-5 py-5">
            <Text className="font-display text-[20px] text-ink">
              Why this feels better
            </Text>
            <Text className="mt-3 font-montserrat text-[14px] leading-6 text-ink/70">
              Fast capture, calmer navigation, and AI summaries that stay close to the original note.
            </Text>
            <View className="mt-5 flex-row gap-3">
              <View className="flex-1 rounded-2xl bg-white px-4 py-4">
                <Text className="font-display text-[24px] text-teal">01</Text>
                <Text className="mt-2 font-montserrat text-[13px] leading-5 text-ink/70">
                  Cleaner note browsing
                </Text>
              </View>
              <View className="flex-1 rounded-2xl bg-white px-4 py-4">
                <Text className="font-display text-[24px] text-coral">AI</Text>
                <Text className="mt-2 font-montserrat text-[13px] leading-5 text-ink/70">
                  Summary support when enabled
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default LoginScreen;
