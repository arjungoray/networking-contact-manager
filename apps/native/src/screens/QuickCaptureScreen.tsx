import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { type Href, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@packages/backend/convex/_generated/api";
import {
  ORBIT_ANALYTICS_EVENTS,
  trackOrbitEvent,
} from "@packages/analytics";
import { orbitTheme } from "@packages/ui";

type HubMode = "hub" | "contact" | "meeting" | "interaction" | "reminder";

const interactionChips: {
  key: "meeting" | "call" | "message" | "email" | "other";
  label: string;
}[] = [
  { key: "meeting", label: "Meeting" },
  { key: "call", label: "Call" },
  { key: "message", label: "Message" },
  { key: "email", label: "Email" },
  { key: "other", label: "Other" },
];

function dueTonight(): number {
  const d = new Date();
  d.setHours(20, 0, 0, 0);
  if (d.getTime() <= Date.now()) {
    d.setDate(d.getDate() + 1);
  }
  return d.getTime();
}

function dueTomorrowMorning(): number {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

function dueInThreeDays(): number {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
}

export default function QuickCaptureScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<HubMode>("hub");

  const workspace = useQuery(api.onboarding.getDefaultWorkspace);
  const ensureMyWorkspace = useMutation(api.onboarding.ensureMyWorkspace);
  const createContact = useMutation(api.contacts.createContact);
  const createNote = useMutation(api.notes.createNote);
  const createInteraction = useMutation(api.interactions.createInteraction);
  const createReminder = useMutation(api.reminders.createReminder);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [meetingBody, setMeetingBody] = useState("");

  const [ixType, setIxType] =
    useState<(typeof interactionChips)[number]["key"]>("meeting");
  const [ixTitle, setIxTitle] = useState("");
  const [ixBody, setIxBody] = useState("");

  const [remTitle, setRemTitle] = useState("");
  const [remDueAt, setRemDueAt] = useState<number | null>(null);

  const resolveWorkspaceId = useCallback(async () => {
    if (workspace?.workspaceId) return workspace.workspaceId;
    const { workspaceId } = await ensureMyWorkspace();
    return workspaceId;
  }, [workspace?.workspaceId, ensureMyWorkspace]);

  const hubCards = useMemo(
    () =>
      [
        {
          id: "contact" as const,
          title: "Person",
          subtitle: "Name plus one detail",
          icon: "user-plus" as const,
        },
        {
          id: "meeting" as const,
          title: "Post-meeting",
          subtitle: "Dump notes before they fade",
          icon: "coffee" as const,
        },
        {
          id: "interaction" as const,
          title: "Interaction",
          subtitle: "Log a touchpoint",
          icon: "activity" as const,
        },
        {
          id: "reminder" as const,
          title: "Reminder",
          subtitle: "Nudge your future self",
          icon: "bell" as const,
        },
        {
          id: "note" as const,
          title: "Full note",
          subtitle: "Title, body, optional AI",
          icon: "file-text" as const,
        },
        {
          id: "voice" as const,
          title: "Voice",
          subtitle: "Coming soon",
          icon: "mic" as const,
        },
      ] as const,
    [],
  );

  const onSaveContact = async () => {
    const name = displayName.trim();
    if (!name) {
      Alert.alert("Add a name", "A display name is enough to save someone.");
      return;
    }
    try {
      const workspaceId = await resolveWorkspaceId();
      await createContact({
        workspaceId,
        displayName: name,
        primaryEmail: email.trim() || undefined,
        primaryPhone: phone.trim() || undefined,
        source: { type: "mobile_quick_capture", capturedAt: Date.now() },
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_CONTACT, {
        surface: "native",
        flow: "quick_capture",
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.QUICK_ACTION_INVOKED, {
        surface: "native",
        action: "quick_contact_saved",
      });
      Alert.alert("Saved", "Contact added to your workspace.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Could not save", String(e));
    }
  };

  const onSaveMeeting = async () => {
    const body = meetingBody.trim();
    if (!body) {
      Alert.alert("Add a recap", "Even a rough bullet list helps.");
      return;
    }
    const title = `Meeting recap · ${new Date().toLocaleDateString()}`;
    try {
      await createNote({ title, content: body, isSummary: false });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_NOTE, {
        surface: "native",
        flow: "post_meeting_quick",
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.QUICK_ACTION_INVOKED, {
        surface: "native",
        action: "post_meeting_note_saved",
      });
      Alert.alert("Saved", "Recap saved as a note.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Could not save", String(e));
    }
  };

  const onSaveInteraction = async () => {
    const title = ixTitle.trim();
    if (!title) {
      Alert.alert("Add a title", "A short title anchors this interaction.");
      return;
    }
    try {
      const workspaceId = await resolveWorkspaceId();
      await createInteraction({
        workspaceId,
        type: ixType,
        title,
        body: ixBody.trim() || undefined,
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_INTERACTION, {
        surface: "native",
        flow: "quick_capture",
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.INTERACTION_LOGGED, {
        surface: "native",
      });
      Alert.alert("Saved", "Interaction logged to your workspace.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Could not save", String(e));
    }
  };

  const onSaveReminder = async () => {
    const title = remTitle.trim();
    if (!title) {
      Alert.alert("Add a title", "What should we remind you about?");
      return;
    }
    const dueAt = remDueAt ?? dueTomorrowMorning();
    try {
      const workspaceId = await resolveWorkspaceId();
      await createReminder({
        workspaceId,
        title,
        dueAt,
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_REMINDER, {
        surface: "native",
        flow: "quick_capture",
      });
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.REMINDER_CREATED, {
        surface: "native",
      });
      Alert.alert("Saved", "Reminder added.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Could not save", String(e));
    }
  };

  const goHub = () => {
    setMode("hub");
    setDisplayName("");
    setEmail("");
    setPhone("");
    setMeetingBody("");
    setIxTitle("");
    setIxBody("");
    setIxType("meeting");
    setRemTitle("");
    setRemDueAt(null);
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
            paddingHorizontal: orbitTheme.spacing.lg,
            paddingTop: 12,
            paddingBottom: 120,
          }}
        >
          <View className="mb-6 flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => {
                if (mode === "hub") router.back();
                else goHub();
              }}
              className="h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white"
            >
              <Feather name="arrow-left" size={18} color="#112033" />
            </TouchableOpacity>
            <Text className="font-display text-[22px] text-ink">
              {mode === "hub" ? "Quick capture" : "Capture"}
            </Text>
            <View className="h-12 w-12" />
          </View>

          <View className="rounded-[28px] bg-ink px-5 py-5">
            <Text className="font-montserrat text-[12px] uppercase tracking-[2px] text-white/55">
              On the move
            </Text>
            <Text className="mt-2 font-display text-[28px] leading-8 text-white">
              Capture before context slips.
            </Text>
            <Text className="mt-2 font-montserrat text-[14px] leading-6 text-white/72">
              Fewer fields, faster saves. Voice capture arrives in a later release.
            </Text>
          </View>

          {mode === "hub" ? (
            <View className="mt-6 flex-row flex-wrap justify-between gap-y-4">
              {hubCards.map((card) => (
                <TouchableOpacity
                  key={card.id}
                  onPress={() => {
                    trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.QUICK_ACTION_INVOKED, {
                      surface: "native",
                      action: `quick_capture_open_${card.id}`,
                    });
                    if (card.id === "note") {
                      router.push("/notes/new" as Href);
                      return;
                    }
                    if (card.id === "voice") {
                      Alert.alert(
                        "Voice capture",
                        "Recording-based capture will ship in a future update.",
                      );
                      return;
                    }
                    setMode(card.id);
                  }}
                  activeOpacity={0.9}
                  className="w-[48%] rounded-[24px] border border-line bg-white px-4 py-5"
                >
                  <View className="h-10 w-10 items-center justify-center rounded-2xl bg-sky/90">
                    <Feather name={card.icon} size={18} color="#112033" />
                  </View>
                  <Text className="mt-3 font-display text-[18px] text-ink">
                    {card.title}
                  </Text>
                  <Text className="mt-1 font-montserrat text-[12px] leading-5 text-ink/60">
                    {card.subtitle}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {mode === "contact" ? (
            <View className="mt-6 rounded-[28px] border border-line bg-white px-5 py-5">
              <Text className="font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Display name
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Jordan Lee"
                placeholderTextColor="#7B8794"
                className="mt-2 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[16px] text-ink"
              />
              <Text className="mt-5 font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Email (optional)
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="name@company.com"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor="#7B8794"
                className="mt-2 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[16px] text-ink"
              />
              <Text className="mt-5 font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Phone (optional)
              </Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+1 …"
                keyboardType="phone-pad"
                placeholderTextColor="#7B8794"
                className="mt-2 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[16px] text-ink"
              />
              <TouchableOpacity
                onPress={onSaveContact}
                className="mt-6 min-h-14 flex-row items-center justify-center rounded-[22px] bg-coral px-4"
              >
                <Feather name="check" size={18} color="#FFFFFF" />
                <Text className="ml-2 font-medium text-[15px] text-white">
                  Save contact
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {mode === "meeting" ? (
            <View className="mt-6 rounded-[28px] border border-line bg-white px-5 py-5">
              <Text className="font-montserrat text-[14px] leading-6 text-ink/70">
                What changed? Who owns follow-ups? Capture it raw—we will store it as a dated
                note.
              </Text>
              <TextInput
                value={meetingBody}
                onChangeText={setMeetingBody}
                placeholder="Decisions, risks, people to ping…"
                placeholderTextColor="#7B8794"
                multiline
                textAlignVertical="top"
                className="mt-4 min-h-48 rounded-[22px] bg-surface px-4 py-4 font-montserrat text-[16px] leading-7 text-ink"
              />
              <TouchableOpacity
                onPress={onSaveMeeting}
                className="mt-5 min-h-14 flex-row items-center justify-center rounded-[22px] bg-coral px-4"
              >
                <Feather name="check" size={18} color="#FFFFFF" />
                <Text className="ml-2 font-medium text-[15px] text-white">
                  Save recap as note
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {mode === "interaction" ? (
            <View className="mt-6 rounded-[28px] border border-line bg-white px-5 py-5">
              <Text className="font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Type
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-3"
                contentContainerStyle={{ gap: 8 }}
              >
                {interactionChips.map((c) => (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setIxType(c.key)}
                    className={`rounded-full px-4 py-2 ${
                      ixType === c.key ? "bg-ink" : "bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-montserrat text-[13px] ${
                        ixType === c.key ? "text-white" : "text-ink"
                      }`}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text className="mt-5 font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Title
              </Text>
              <TextInput
                value={ixTitle}
                onChangeText={setIxTitle}
                placeholder="Coffee with Alex"
                placeholderTextColor="#7B8794"
                className="mt-2 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[16px] text-ink"
              />
              <Text className="mt-5 font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Details (optional)
              </Text>
              <TextInput
                value={ixBody}
                onChangeText={setIxBody}
                placeholder="Topics, tone, next step…"
                placeholderTextColor="#7B8794"
                multiline
                textAlignVertical="top"
                className="mt-2 min-h-28 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[15px] leading-6 text-ink"
              />
              <TouchableOpacity
                onPress={onSaveInteraction}
                className="mt-5 min-h-14 flex-row items-center justify-center rounded-[22px] bg-coral px-4"
              >
                <Feather name="check" size={18} color="#FFFFFF" />
                <Text className="ml-2 font-medium text-[15px] text-white">
                  Log interaction
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {mode === "reminder" ? (
            <View className="mt-6 rounded-[28px] border border-line bg-white px-5 py-5">
              <Text className="font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                Title
              </Text>
              <TextInput
                value={remTitle}
                onChangeText={setRemTitle}
                placeholder="Send the recap deck"
                placeholderTextColor="#7B8794"
                className="mt-2 rounded-[20px] bg-surface px-4 py-3 font-montserrat text-[16px] text-ink"
              />
              <Text className="mt-5 font-montserratMedium text-[12px] uppercase tracking-[1.6px] text-ink/55">
                When
              </Text>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {[
                  { label: "Tonight", at: dueTonight() },
                  { label: "Tomorrow 9a", at: dueTomorrowMorning() },
                  { label: "In 3 days", at: dueInThreeDays() },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => setRemDueAt(opt.at)}
                    className={`rounded-full px-4 py-2 ${
                      remDueAt === opt.at ? "bg-ink" : "bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-montserrat text-[13px] ${
                        remDueAt === opt.at ? "text-white" : "text-ink"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text className="mt-3 font-montserrat text-[12px] text-ink/55">
                Defaults to tomorrow 9:00 if you do not pick a time.
              </Text>
              <TouchableOpacity
                onPress={onSaveReminder}
                className="mt-5 min-h-14 flex-row items-center justify-center rounded-[22px] bg-coral px-4"
              >
                <Feather name="check" size={18} color="#FFFFFF" />
                <Text className="ml-2 font-medium text-[15px] text-white">
                  Save reminder
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
