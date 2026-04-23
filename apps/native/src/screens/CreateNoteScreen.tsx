import React, { useState } from "react";
import {
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  ORBIT_ANALYTICS_EVENTS,
  trackOrbitEvent,
} from "@packages/analytics";
import { api } from "@packages/backend/convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CreateNoteScreen() {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const createNote = useMutation(api.notes.createNote);
  const openaiKeySet = useQuery(api.openai.openaiKeySet) ?? false;

  const [isAdvancedSummarizationEnabled, setIsAdvancedSummarizationEnabled] =
    useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteTitle, setNoteTitle] = useState("");

  const createUserNote = async () => {
    if (!noteTitle.trim() || !noteContent.trim()) {
      Alert.alert("Missing fields", "Please add both a title and content.");
      return;
    }

    if (isLoading) {
      Alert.alert(
        "Please wait",
        "Authenticating with backend, try again in a moment.",
      );
      return;
    }

    if (!isAuthenticated) {
      Alert.alert(
        "Not authenticated with backend",
        "Please wait a moment or re-open the app and try again.",
      );
      return;
    }

    try {
      await createNote({
        title: noteTitle,
        content: noteContent,
        isSummary: isAdvancedSummarizationEnabled,
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_NOTE, {
        surface: "native",
        has_ai_summary: isAdvancedSummarizationEnabled,
      });
      if (isAdvancedSummarizationEnabled) {
        trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.AI_NOTE_SUMMARY_REQUESTED, {
          surface: "native",
        });
      }
      router.replace("/");
    } catch (error) {
      Alert.alert("Failed to create note", String(error));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 16,
            paddingBottom: 140,
          }}
        >
          <View className="mb-6 flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => {
                router.back();
              }}
              className="h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white"
            >
              <Feather name="arrow-left" size={18} color="#112033" />
            </TouchableOpacity>
            <Text className="font-display text-[24px] text-ink">New note</Text>
            <View className="h-12 w-12 rounded-2xl bg-transparent" />
          </View>

          <View className="rounded-[32px] bg-ink px-6 py-6">
            <Text className="font-montserrat text-[13px] uppercase tracking-[2px] text-white/55">
              Compose
            </Text>
            <Text className="mt-3 font-display text-[34px] leading-10 text-white">
              Build a note worth keeping.
            </Text>
            <Text className="mt-3 font-montserrat text-[15px] leading-6 text-white/72">
              Give it a clear title, add the raw thought, then decide whether you want AI summarization.
            </Text>
          </View>

          <View className="mt-6 rounded-[32px] border border-line bg-white px-5 py-5">
            <Text className="font-montserratMedium text-[13px] uppercase tracking-[1.8px] text-ink/55">
              Title
            </Text>
            <TextInput
              value={noteTitle}
              onChangeText={(val: string) => setNoteTitle(val)}
              placeholder="Sprint review highlights"
              placeholderTextColor="#7B8794"
              className="mt-3 rounded-[24px] bg-surface px-5 py-4 font-display text-[24px] text-ink"
            />

            <Text className="mt-6 font-montserratMedium text-[13px] uppercase tracking-[1.8px] text-ink/55">
              Content
            </Text>
            <TextInput
              value={noteContent}
              onChangeText={(val: string) => setNoteContent(val)}
              placeholder="Write the full context, decisions, open questions, and next steps."
              placeholderTextColor="#7B8794"
              multiline
              textAlignVertical="top"
              className="mt-3 min-h-64 rounded-[28px] bg-surface px-5 py-5 font-montserrat text-[16px] leading-7 text-ink"
            />
          </View>

          <View className="mt-6 rounded-[32px] border border-line bg-cream px-5 py-5">
            <View className="flex-row items-start justify-between gap-4">
              <View className="flex-1">
                <Text className="font-display text-[24px] text-ink">AI summary</Text>
                <Text className="mt-2 font-montserrat text-[14px] leading-6 text-ink/65">
                  {openaiKeySet
                    ? "Generate a concise summary alongside the original note."
                    : "AI features are unavailable until OPENAI_API_KEY is configured."}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  setIsAdvancedSummarizationEnabled((current) => !current)
                }
                disabled={!openaiKeySet}
                className={`h-8 w-14 rounded-full px-1 ${
                  openaiKeySet
                    ? isAdvancedSummarizationEnabled
                      ? "bg-teal"
                      : "bg-line"
                    : "bg-line/70"
                }`}
              >
                <View
                  className={`mt-1 h-6 w-6 rounded-full bg-white ${
                    isAdvancedSummarizationEnabled ? "ml-6" : "ml-0"
                  }`}
                />
              </TouchableOpacity>
            </View>

            <View className="mt-5 rounded-[24px] bg-white px-4 py-4">
              <Text className="font-montserrat text-[14px] leading-6 text-ink/70">
                {isAdvancedSummarizationEnabled
                  ? "The note will be saved with summary generation requested."
                  : "The original note will be saved without AI summarization."}
              </Text>
            </View>
          </View>
        </ScrollView>

        <View className="border-t border-line bg-surface px-6 pb-8 pt-4">
          <TouchableOpacity
            onPress={createUserNote}
            className="min-h-16 flex-row items-center justify-center rounded-[24px] bg-coral px-6"
            style={{
              shadowColor: "#112033",
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.16,
              shadowRadius: 18,
              elevation: 8,
            }}
          >
            <Feather name="plus" size={18} color="#FFFFFF" />
            <Text className="ml-3 font-medium text-[16px] text-white">
              Create note
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
