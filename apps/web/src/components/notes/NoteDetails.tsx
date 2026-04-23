"use client";

import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Bell,
  Check,
  ListTodo,
  Pencil,
  Pin,
  PinOff,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface NoteDetailsProps {
  noteId: Id<"notes">;
}

type MeetingFields = {
  attendees: string;
  agenda: string;
  decisions: string;
  followUps: string;
};

const emptyMeeting: MeetingFields = {
  attendees: "",
  agenda: "",
  decisions: "",
  followUps: "",
};

function meetingFromDoc(
  m?: {
    attendees?: string;
    agenda?: string;
    decisions?: string;
    followUps?: string;
  } | null,
): MeetingFields {
  if (!m) return { ...emptyMeeting };
  return {
    attendees: m.attendees ?? "",
    agenda: m.agenda ?? "",
    decisions: m.decisions ?? "",
    followUps: m.followUps ?? "",
  };
}

export default function NoteDetails({ noteId }: NoteDetailsProps) {
  const [isSummary, setIsSummary] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [noteKind, setNoteKind] = useState<"freeform" | "meeting">("freeform");
  const [meeting, setMeeting] = useState<MeetingFields>(emptyMeeting);
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [busy, setBusy] = useState<string | null>(null);

  const currentNote = useQuery(api.notes.getNote, { id: noteId });
  const updateNote = useMutation(api.notes.updateNote);
  const setNotePinned = useMutation(api.notes.setNotePinned);
  const promoteNoteToTask = useMutation(api.tasks.promoteNoteToTask);
  const createReminder = useMutation(api.reminders.createReminder);

  useEffect(() => {
    if (!currentNote || editing) return;
    setTitle(currentNote.title);
    setContent(currentNote.content);
    setNoteKind(currentNote.noteKind ?? "freeform");
    setMeeting(meetingFromDoc(currentNote.meetingTemplate));
  }, [currentNote, editing]);

  const startEdit = useCallback(() => {
    if (!currentNote) return;
    setTitle(currentNote.title);
    setContent(currentNote.content);
    setNoteKind(currentNote.noteKind ?? "freeform");
    setMeeting(meetingFromDoc(currentNote.meetingTemplate));
    setEditing(true);
  }, [currentNote]);

  const cancelEdit = useCallback(() => {
    setEditing(false);
  }, []);

  const saveEdit = useCallback(async () => {
    if (!currentNote) return;
    setBusy("save");
    try {
      await updateNote({
        noteId: currentNote._id,
        title: title.trim(),
        content: content.trim(),
        noteKind,
        meetingTemplate:
          noteKind === "meeting"
            ? {
                attendees: meeting.attendees.trim() || undefined,
                agenda: meeting.agenda.trim() || undefined,
                decisions: meeting.decisions.trim() || undefined,
                followUps: meeting.followUps.trim() || undefined,
              }
            : undefined,
      });
      setEditing(false);
    } finally {
      setBusy(null);
    }
  }, [currentNote, title, content, noteKind, meeting, updateNote]);

  const togglePin = useCallback(async () => {
    if (!currentNote) return;
    setBusy("pin");
    try {
      await setNotePinned({
        noteId: currentNote._id,
        pinned: !currentNote.pinnedAt,
      });
    } finally {
      setBusy(null);
    }
  }, [currentNote, setNotePinned]);

  const onPromoteTask = useCallback(async () => {
    if (!currentNote) return;
    setBusy("task");
    try {
      await promoteNoteToTask({ noteId: currentNote._id });
    } finally {
      setBusy(null);
    }
  }, [currentNote, promoteNoteToTask]);

  const onCreateReminder = useCallback(async () => {
    if (!currentNote?.workspaceId || !reminderDate) return;
    const due = new Date(`${reminderDate}T${reminderTime}`).getTime();
    if (!Number.isFinite(due)) return;
    setBusy("reminder");
    try {
      await createReminder({
        workspaceId: currentNote.workspaceId,
        title: `Follow up · ${currentNote.title}`.slice(0, 200),
        dueAt: due,
        body: currentNote.content.slice(0, 1200),
        contactId: currentNote.contactId,
        interactionId: currentNote.interactionId,
        contextSnapshot: {
          summary: currentNote.content.slice(0, 400),
        },
        source: { type: "web_note", ref: String(currentNote._id) },
      });
    } finally {
      setBusy(null);
    }
  }, [currentNote, reminderDate, reminderTime, createReminder]);

  const body = !currentNote
    ? "Loading note..."
    : isSummary
      ? currentNote.summary ?? "No summary available"
      : currentNote.content;

  const canWorkManagement = Boolean(currentNote?.workspaceId);
  const pinned = Boolean(currentNote?.pinnedAt);

  return (
    <section className="container py-8 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/notes"
          className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/75 px-4 py-3 font-montserrat text-sm font-medium text-ink transition hover:border-ink/30"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to notes
        </Link>
        {currentNote ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void togglePin()}
              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 font-montserrat text-xs font-medium text-ink/80 transition hover:border-teal hover:text-teal disabled:opacity-40"
            >
              {pinned ? (
                <>
                  <PinOff className="h-3.5 w-3.5" />
                  Unpin
                </>
              ) : (
                <>
                  <Pin className="h-3.5 w-3.5" />
                  Pin
                </>
              )}
            </button>
            {!editing ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={startEdit}
                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 font-montserrat text-xs font-medium text-ink/80 transition hover:border-teal hover:text-teal disabled:opacity-40"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={cancelEdit}
                  className="rounded-full border border-line px-4 py-2 font-montserrat text-xs font-medium text-ink/70"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy !== null || !title.trim() || !content.trim()}
                  onClick={() => void saveEdit()}
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 font-montserrat text-xs font-medium text-white disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
        <aside className="rounded-[36px] bg-ink px-7 py-8 text-white">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-white/68">
            <Sparkles className="h-4 w-4" />
            Detail view
          </div>
          <h1 className="mt-5 font-montserrat text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            {editing ? title || "Untitled" : (currentNote?.title ?? "Loading note")}
          </h1>
          <p className="mt-5 font-inter text-lg leading-8 text-white/72">
            Read the original writing or switch into the AI summary without losing the context of the note.
          </p>
          <div className="mt-8 flex rounded-full bg-white/10 p-1">
            <button
              className={`flex-1 rounded-full px-5 py-3 font-montserrat text-sm font-medium transition ${
                !isSummary ? "bg-white text-ink" : "text-white/70"
              }`}
              onClick={() => setIsSummary(false)}
              type="button"
            >
              Original
            </button>
            <button
              className={`flex-1 rounded-full px-5 py-3 font-montserrat text-sm font-medium transition ${
                isSummary ? "bg-white text-ink" : "text-white/70"
              }`}
              onClick={() => setIsSummary(true)}
              type="button"
            >
              Summary
            </button>
          </div>

          {currentNote && canWorkManagement ? (
            <div className="mt-10 space-y-4 border-t border-white/15 pt-8">
              <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-white/55">
                Downstream
              </p>
              <button
                type="button"
                disabled={busy !== null || editing}
                onClick={() => void onPromoteTask()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white/12 px-4 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
              >
                <ListTodo className="h-4 w-4" />
                Add task from note
              </button>
              <div className="rounded-2xl bg-white/8 px-4 py-4">
                <p className="font-montserrat text-xs uppercase tracking-[0.2em] text-white/55">
                  Reminder
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 font-inter text-sm text-white"
                  />
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 font-inter text-sm text-white sm:w-36"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy !== null || !reminderDate || editing}
                  onClick={() => void onCreateReminder()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-teal px-4 py-2.5 font-montserrat text-xs font-semibold text-white disabled:opacity-40"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Create reminder
                </button>
              </div>
            </div>
          ) : currentNote && !canWorkManagement ? (
            <p className="mt-8 border-t border-white/15 pt-6 font-inter text-sm text-white/55">
              Link this note from a workspace capture (contact or Today) to add tasks and reminders here.
            </p>
          ) : null}
        </aside>

        <article className="rounded-[36px] border border-white/60 bg-white/80 px-6 py-7 shadow-[0_18px_50px_rgba(17,32,51,0.06)] sm:px-8">
          <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
            {isSummary ? "AI summary" : editing ? "Editing" : "Full note"}
          </p>

          {editing ? (
            <div className="mt-5 space-y-4">
              <label className="block font-inter text-xs text-ink/55">
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-line bg-cream px-4 py-3 font-montserrat text-xl font-semibold text-ink"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNoteKind("freeform")}
                  className={`rounded-full px-4 py-2 font-montserrat text-xs font-medium ${
                    noteKind === "freeform"
                      ? "bg-ink text-white"
                      : "border border-line text-ink/70"
                  }`}
                >
                  Freeform
                </button>
                <button
                  type="button"
                  onClick={() => setNoteKind("meeting")}
                  className={`rounded-full px-4 py-2 font-montserrat text-xs font-medium ${
                    noteKind === "meeting"
                      ? "bg-ink text-white"
                      : "border border-line text-ink/70"
                  }`}
                >
                  Meeting
                </button>
              </div>
              <label className="block font-inter text-xs text-ink/55">
                {noteKind === "meeting" ? "Discussion / narrative" : "Body"}
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={8}
                  className="mt-1 w-full rounded-2xl border border-line bg-cream px-4 py-3 font-inter text-[15px] leading-8 text-ink"
                />
              </label>
              {noteKind === "meeting" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["attendees", "Attendees"],
                      ["agenda", "Agenda"],
                      ["decisions", "Decisions"],
                      ["followUps", "Follow-ups"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block font-inter text-xs text-ink/55 sm:col-span-2">
                      {label}
                      <textarea
                        value={meeting[key]}
                        onChange={(e) =>
                          setMeeting((m) => ({ ...m, [key]: e.target.value }))
                        }
                        rows={3}
                        className="mt-1 w-full rounded-2xl border border-line bg-cream px-4 py-2 font-inter text-sm text-ink"
                      />
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-5 rounded-[28px] bg-cream px-5 py-5">
              {!isSummary &&
              currentNote?.noteKind === "meeting" &&
              currentNote.meetingTemplate ? (
                <div className="space-y-4">
                  <p className="font-inter text-[17px] leading-9 text-ink/82 whitespace-pre-wrap">
                    {body}
                  </p>
                  {currentNote.meetingTemplate.attendees ? (
                    <div>
                      <p className="font-montserrat text-xs uppercase tracking-[0.18em] text-ink/45">
                        Attendees
                      </p>
                      <p className="mt-1 whitespace-pre-wrap font-inter text-sm text-ink/75">
                        {currentNote.meetingTemplate.attendees}
                      </p>
                    </div>
                  ) : null}
                  {currentNote.meetingTemplate.agenda ? (
                    <div>
                      <p className="font-montserrat text-xs uppercase tracking-[0.18em] text-ink/45">
                        Agenda
                      </p>
                      <p className="mt-1 whitespace-pre-wrap font-inter text-sm text-ink/75">
                        {currentNote.meetingTemplate.agenda}
                      </p>
                    </div>
                  ) : null}
                  {currentNote.meetingTemplate.decisions ? (
                    <div>
                      <p className="font-montserrat text-xs uppercase tracking-[0.18em] text-ink/45">
                        Decisions
                      </p>
                      <p className="mt-1 whitespace-pre-wrap font-inter text-sm text-ink/75">
                        {currentNote.meetingTemplate.decisions}
                      </p>
                    </div>
                  ) : null}
                  {currentNote.meetingTemplate.followUps ? (
                    <div>
                      <p className="font-montserrat text-xs uppercase tracking-[0.18em] text-ink/45">
                        Follow-ups
                      </p>
                      <p className="mt-1 whitespace-pre-wrap font-inter text-sm text-ink/75">
                        {currentNote.meetingTemplate.followUps}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="font-inter text-[17px] leading-9 text-ink/82 whitespace-pre-wrap">
                  {body}
                </p>
              )}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
