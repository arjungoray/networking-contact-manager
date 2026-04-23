"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { Plus, Sparkles } from "lucide-react";
import {
  ORBIT_ANALYTICS_EVENTS,
  trackOrbitEvent,
} from "@packages/analytics";
import { api } from "@packages/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";

type NoteKind = "freeform" | "meeting";

export default function CreateNote() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const [noteKind, setNoteKind] = useState<NoteKind>("freeform");
  const [meetingAttendees, setMeetingAttendees] = useState("");
  const [meetingAgenda, setMeetingAgenda] = useState("");
  const [meetingDecisions, setMeetingDecisions] = useState("");
  const [meetingFollowUps, setMeetingFollowUps] = useState("");

  const cancelButtonRef = useRef(null);

  const createNote = useMutation(api.notes.createNote);
  const openaiKeySet = useQuery(api.openai.openaiKeySet) ?? false;
  const defaultWs = useQuery(api.onboarding.getDefaultWorkspace);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("orbit:open-add-note", onOpen);
    return () => window.removeEventListener("orbit:open-add-note", onOpen);
  }, []);

  const createUserNote = async () => {
    if (!title.trim() || !content.trim()) return;

    const meetingTemplate =
      noteKind === "meeting"
        ? {
            attendees: meetingAttendees.trim() || undefined,
            agenda: meetingAgenda.trim() || undefined,
            decisions: meetingDecisions.trim() || undefined,
            followUps: meetingFollowUps.trim() || undefined,
          }
        : undefined;

    await createNote({
      title,
      content,
      isSummary: isChecked,
      workspaceId: defaultWs?.workspaceId,
      noteKind,
      meetingTemplate,
    });

    trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_NOTE, {
      surface: "web",
      has_ai_summary: isChecked,
    });
    if (isChecked) {
      trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.AI_NOTE_SUMMARY_REQUESTED, {
        surface: "web",
      });
    }

    setTitle("");
    setContent("");
    setIsChecked(false);
    setNoteKind("freeform");
    setMeetingAttendees("");
    setMeetingAgenda("");
    setMeetingDecisions("");
    setMeetingFollowUps("");
    setOpen(false);
  };

  return (
    <>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
            Create
          </p>
          <h2 className="mt-2 font-montserrat text-3xl font-semibold tracking-[-0.05em] text-ink">
            Start a sharper note
          </h2>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center justify-center gap-3 rounded-full bg-coral px-6 py-4 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
        >
          <Plus className="h-4 w-4" />
          New note
        </button>
      </div>

      <Transition.Root show={open} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-10"
          initialFocus={cancelButtonRef}
          onClose={setOpen}
        >
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-[rgba(17,32,51,0.45)] transition-opacity" />
          </Transition.Child>

          <div className="fixed inset-0 z-10 overflow-y-auto p-4">
            <div className="flex min-h-full items-center justify-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                enterTo="opacity-100 translate-y-0 sm:scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 translate-y-0 sm:scale-100"
                leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              >
                <Dialog.Panel className="w-full max-w-3xl overflow-hidden rounded-[36px] border border-white/60 bg-[#fff8ef] shadow-[0_30px_90px_rgba(17,32,51,0.16)]">
                  <div className="grid gap-0 lg:grid-cols-[0.9fr_1.1fr]">
                    <div className="bg-ink px-7 py-8 text-white">
                      <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-white/70">
                        <Sparkles className="h-4 w-4" />
                        Compose
                      </div>
                      <Dialog.Title className="mt-5 font-montserrat text-4xl font-semibold tracking-[-0.05em]">
                        Create a note with better structure.
                      </Dialog.Title>
                      <p className="mt-5 font-inter text-base leading-8 text-white/72">
                        Capture the full thought, then optionally generate a summary if your backend has AI configured.
                      </p>
                    </div>

                    <div className="px-6 py-7 sm:px-8">
                      <div className="space-y-5">
                        <div>
                          <label
                            htmlFor="title"
                            className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50"
                          >
                            Title
                          </label>
                          <input
                            id="title"
                            name="title"
                            type="text"
                            placeholder="Decision memo highlights"
                            autoComplete="off"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="mt-3 w-full rounded-[24px] border border-line bg-white px-5 py-4 font-montserrat text-2xl font-semibold tracking-[-0.04em] text-ink outline-none transition focus:border-ink/35"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2">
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
                            Meeting template
                          </button>
                        </div>

                        <div>
                          <label
                            htmlFor="description"
                            className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50"
                          >
                            {noteKind === "meeting"
                              ? "Discussion / narrative"
                              : "Note"}
                          </label>
                          <textarea
                            id="description"
                            name="description"
                            rows={8}
                            placeholder="Write the full context, reasoning, and next steps."
                            className="mt-3 block w-full rounded-[28px] border border-line bg-white px-5 py-4 font-inter text-base leading-8 text-ink outline-none transition focus:border-ink/35"
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                          />
                        </div>

                        {noteKind === "meeting" ? (
                          <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50 sm:col-span-2">
                              Attendees
                              <textarea
                                rows={2}
                                value={meetingAttendees}
                                onChange={(e) => setMeetingAttendees(e.target.value)}
                                className="mt-2 block w-full rounded-[20px] border border-line bg-white px-4 py-3 font-inter text-sm text-ink"
                              />
                            </label>
                            <label className="block font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50 sm:col-span-2">
                              Agenda
                              <textarea
                                rows={3}
                                value={meetingAgenda}
                                onChange={(e) => setMeetingAgenda(e.target.value)}
                                className="mt-2 block w-full rounded-[20px] border border-line bg-white px-4 py-3 font-inter text-sm text-ink"
                              />
                            </label>
                            <label className="block font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50 sm:col-span-2">
                              Decisions
                              <textarea
                                rows={3}
                                value={meetingDecisions}
                                onChange={(e) => setMeetingDecisions(e.target.value)}
                                className="mt-2 block w-full rounded-[20px] border border-line bg-white px-4 py-3 font-inter text-sm text-ink"
                              />
                            </label>
                            <label className="block font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50 sm:col-span-2">
                              Follow-ups
                              <textarea
                                rows={3}
                                value={meetingFollowUps}
                                onChange={(e) => setMeetingFollowUps(e.target.value)}
                                className="mt-2 block w-full rounded-[20px] border border-line bg-white px-4 py-3 font-inter text-sm text-ink"
                              />
                            </label>
                          </div>
                        ) : null}

                        {defaultWs?.workspaceId ? (
                          <p className="font-inter text-xs text-ink/50">
                            New notes are filed in <strong>{defaultWs.workspaceName}</strong> when you have a default workspace.
                          </p>
                        ) : null}

                        <div className="rounded-[28px] border border-line bg-white px-5 py-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <p className="font-montserrat text-lg font-semibold text-ink">
                                AI summary
                              </p>
                              <p className="mt-2 max-w-md font-inter text-sm leading-7 text-ink/65">
                                {openaiKeySet
                                  ? "Generate an AI summary alongside the original note."
                                  : "OPENAI_API_KEY is not configured, so summary generation is disabled."}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => setIsChecked((current) => !current)}
                              disabled={!openaiKeySet}
                              className={`inline-flex h-9 w-16 rounded-full p-1 transition ${
                                openaiKeySet
                                  ? isChecked
                                    ? "bg-teal"
                                    : "bg-line"
                                  : "cursor-not-allowed bg-line/70"
                              }`}
                            >
                              <span
                                className={`h-7 w-7 rounded-full bg-white transition ${
                                  isChecked ? "translate-x-7" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">
                        <button
                          type="button"
                          className="rounded-full border border-ink/12 px-5 py-3 font-montserrat text-sm font-medium text-ink"
                          onClick={() => setOpen(false)}
                          ref={cancelButtonRef}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="rounded-full bg-coral px-5 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal disabled:cursor-not-allowed disabled:bg-line"
                          onClick={createUserNote}
                          disabled={!title.trim() || !content.trim()}
                        >
                          Create note
                        </button>
                      </div>
                    </div>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition.Root>
    </>
  );
}
