import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, FlatList } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useUser } from "@clerk/clerk-expo";
import { api } from "@packages/backend/convex/_generated/api";
import { type Doc } from "@packages/backend/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { orbitTheme } from "@packages/ui";
import {
  ORBIT_ANALYTICS_EVENTS,
  searchQueryLengthBucket,
  trackOrbitEvent,
} from "@packages/analytics";
import { withOrbitTestPrefix } from "@packages/testing";
import { type Href, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

const NotesDashboardScreen = () => {
  const router = useRouter();
  const user = useUser();
  const imageUrl = user?.user?.imageUrl;
  const firstName = user?.user?.firstName;

  const allNotes = useQuery(api.notes.getNotes);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.SEARCH_NOTES_FILTER, {
        surface: "native",
        query_length_bucket: searchQueryLengthBucket(q.length),
      });
    }, 500);
    return () => clearTimeout(t);
  }, [search]);

  const finalNotes = useMemo(
    () =>
      search && allNotes
        ? allNotes.filter(
            (note) =>
              note.title.toLowerCase().includes(search.toLowerCase()) ||
              note.content.toLowerCase().includes(search.toLowerCase()),
          )
        : (allNotes ?? []),
    [allNotes, search],
  );

  const noteCount = allNotes?.length ?? 0;
  const summarizedCount =
    allNotes?.filter((note) => Boolean(note.summary)).length ?? 0;

  const renderItem = ({ item }: { item: Doc<"notes"> }) => (
    <TouchableOpacity
      onPress={() => {
        router.push(`/notes/${item._id}` as Href);
      }}
      activeOpacity={0.9}
      className="mb-4 rounded-[28px] border border-line bg-white px-5 py-5"
    >
      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1">
          <Text className="font-display text-[22px] text-ink">{item.title}</Text>
          <Text className="mt-2 font-montserrat text-[14px] leading-6 text-ink/65">
            {item.content.slice(0, 120)}
            {item.content.length > 120 ? "..." : ""}
          </Text>
        </View>
        <View className="rounded-full bg-sky px-3 py-2">
          <Text className="font-medium text-[12px] uppercase tracking-[1.2px] text-teal">
            Open
          </Text>
        </View>
      </View>
      <View className="mt-5 flex-row items-center justify-between">
        <Text className="font-montserrat text-[13px] text-ink/50">
          {new Date(item._creationTime).toLocaleDateString()}
        </Text>
        <Text className="font-montserrat text-[13px] text-ink/60">
          {item.summary ? "Summary ready" : "Original only"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="absolute left-[-60] top-[-20] h-72 w-72 rounded-full bg-mint/80" />
      <View className="absolute right-[-90] top-20 h-96 w-96 rounded-full bg-sky/85" />
      <FlatList
        data={finalNotes}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: orbitTheme.spacing.lg,
          paddingTop: 14 + orbitTheme.spacing.xs,
          paddingBottom: 220,
        }}
        testID={withOrbitTestPrefix("notes-list")}
        ListHeaderComponent={
          <View>
            <View className="mb-6 flex-row items-center justify-between">
              <View className="flex-row items-center gap-4">
                <View className="h-14 w-14 items-center justify-center rounded-[20px] bg-ink">
                  <Image
                    source={require("../assets/icons/logo2small.png")}
                    className="h-8 w-8"
                  />
                </View>
                <View>
                  <Text className="font-montserrat text-[13px] uppercase tracking-[2px] text-ink/55">
                    Notes dashboard
                  </Text>
                  <Text className="font-display text-[28px] text-ink">
                    Your workspace
                  </Text>
                </View>
              </View>
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} className="h-12 w-12 rounded-2xl" />
              ) : (
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white">
                  <Text className="font-display text-[20px] text-ink">
                    {firstName?.[0] ?? "N"}
                  </Text>
                </View>
              )}
            </View>

            <View className="rounded-[32px] bg-ink px-6 py-6">
              <Text className="font-montserrat text-[13px] uppercase tracking-[2px] text-white/55">
                Welcome back
              </Text>
              <Text className="mt-3 font-display text-[34px] leading-10 text-white">
                {firstName ? `${firstName}, keep the signal.` : "Keep the signal."}
              </Text>
              <Text className="mt-3 font-montserrat text-[15px] leading-6 text-white/72">
                Search, review, and refine your notes from one calmer dashboard.
              </Text>

              <View className="mt-6 flex-row gap-3">
                <View className="flex-1 rounded-[24px] bg-white/10 px-4 py-4">
                  <Text className="font-display text-[30px] text-white">{noteCount}</Text>
                  <Text className="mt-1 font-montserrat text-[13px] text-white/70">
                    Total notes
                  </Text>
                </View>
                <View className="flex-1 rounded-[24px] bg-white px-4 py-4">
                  <Text className="font-display text-[30px] text-teal">
                    {summarizedCount}
                  </Text>
                  <Text className="mt-1 font-montserrat text-[13px] text-ink/65">
                    AI summaries
                  </Text>
                </View>
              </View>
            </View>

            <View className="mt-6 rounded-[28px] border border-line bg-white px-4 py-4">
              <View className="flex-row items-center gap-3 rounded-[20px] bg-surface px-4 py-3">
                <Feather name="search" size={18} color="#4A5B70" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search notes by title or content"
                  placeholderTextColor="#7B8794"
                  className="flex-1 font-montserrat text-[15px] text-ink"
                />
              </View>
            </View>

            <View className="mb-5 mt-6 flex-row items-center justify-between">
              <Text className="font-display text-[24px] text-ink">Recent notes</Text>
              <Text className="font-montserrat text-[13px] uppercase tracking-[1.8px] text-ink/50">
                {finalNotes.length} showing
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View className="rounded-[32px] border border-dashed border-line bg-white/80 px-6 py-12">
            <Text className="text-center font-display text-[28px] text-ink">
              No notes yet
            </Text>
            <Text className="mt-3 text-center font-montserrat text-[15px] leading-6 text-ink/65">
              Create your first note to start building a cleaner archive.
            </Text>
          </View>
        }
      />

      <View className="absolute bottom-8 left-0 right-0 gap-3 px-6">
        <TouchableOpacity
          onPress={() => {
            router.push("/capture" as Href);
          }}
          className="min-h-16 flex-row items-center justify-center rounded-[24px] bg-coral px-6"
          style={{
            shadowColor: "#112033",
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.16,
            shadowRadius: 18,
            elevation: 8,
          }}
        >
          <Feather name="zap" size={18} color="#FFFFFF" />
          <Text className="ml-3 font-medium text-[16px] text-white">
            Quick capture
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            router.push("/notes/new");
          }}
          className="min-h-12 flex-row items-center justify-center rounded-[20px] border border-line bg-white px-6"
        >
          <Feather name="file-text" size={16} color="#112033" />
          <Text className="ml-2 font-montserratMedium text-[14px] text-ink">
            New note (full editor)
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default NotesDashboardScreen;
