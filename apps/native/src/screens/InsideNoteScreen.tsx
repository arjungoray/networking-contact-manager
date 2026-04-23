import React, { useState } from "react";
import { api } from "@packages/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View, TouchableOpacity, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

export default function InsideNoteScreen() {
  const router = useRouter();
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const note = useQuery(api.notes.getNote, {
    id: noteId ?? undefined,
  });
  const [activeTab, setActiveTab] = useState("original");
  const noteContentText = !note
    ? "Note not found"
    : activeTab === "original"
      ? note.content
      : note.summary
        ? note.summary
        : "No summary available";

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: 36,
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
          <View className="flex-1 px-4">
            <Text className="text-center font-montserrat text-[12px] uppercase tracking-[1.8px] text-ink/50">
              Note detail
            </Text>
            <Text
              className="mt-1 text-center font-display text-[22px] text-ink"
              numberOfLines={1}
            >
              {note?.title ?? "Loading note"}
            </Text>
          </View>
          <View className="h-12 w-12 rounded-2xl bg-transparent" />
        </View>

        <View className="rounded-[32px] bg-ink px-6 py-6">
          <Text className="font-display text-[32px] leading-9 text-white">
            {note?.title ?? "Loading..."}
          </Text>
          <Text className="mt-3 font-montserrat text-[15px] leading-6 text-white/72">
            Switch between the original note and its generated summary without leaving the page.
          </Text>
          <View className="mt-6 flex-row rounded-[22px] bg-white/10 p-1">
            <TouchableOpacity
              className={`flex-1 rounded-[18px] px-4 py-3 ${
                activeTab === "original" ? "bg-white" : "bg-transparent"
              }`}
              onPress={() => setActiveTab("original")}
            >
              <Text
                className={`text-center font-medium text-[14px] ${
                  activeTab === "original" ? "text-ink" : "text-white/70"
                }`}
              >
                Original
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-1 rounded-[18px] px-4 py-3 ${
                activeTab === "summary" ? "bg-white" : "bg-transparent"
              }`}
              onPress={() => setActiveTab("summary")}
            >
              <Text
                className={`text-center font-medium text-[14px] ${
                  activeTab === "summary" ? "text-ink" : "text-white/70"
                }`}
              >
                Summary
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="mt-6 rounded-[32px] border border-line bg-white px-5 py-5">
          <Text className="font-montserrat text-[13px] uppercase tracking-[1.8px] text-ink/50">
            {activeTab === "original" ? "Full note" : "AI summary"}
          </Text>
          <Text className="mt-4 font-montserrat text-[16px] leading-8 text-ink/85">
            {noteContentText}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
