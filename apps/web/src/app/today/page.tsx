"use client";

import Header from "@/components/Header";
import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import {
  AlarmClock,
  CalendarClock,
  CheckCircle2,
  ListTodo,
  MessageSquare,
  StickyNote,
  Sun,
  Users,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type SnoozePreset = "tomorrow" | "in3days" | "nextweek";

function formatShortDate(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(ts));
}

function formatTime(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ts));
}

function actionButtonClass(disabled?: boolean) {
  return [
    "inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 font-montserrat text-xs font-medium transition",
    disabled
      ? "cursor-not-allowed border-line/50 text-ink/35"
      : "border-line text-ink/80 hover:border-teal hover:text-teal",
  ].join(" ");
}

type ContactHint = {
  displayName: string;
  primaryEmail?: string;
} | null;

type TodayReminderRowData = {
  _id: Id<"reminders">;
  title: string;
  body?: string;
  dueAt: number;
  contactId?: Id<"contacts">;
  contact: ContactHint;
  contextSnapshot?: {
    summary?: string;
    interactionTitle?: string;
    interactionOccurredAt?: number;
    contactDisplayName?: string;
  };
  recurrence?: {
    frequency: "daily" | "weekly" | "monthly";
    interval: number;
    untilAt?: number;
  };
};

function toDatetimeLocalValue(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function TodayReminderRow(props: {
  r: TodayReminderRowData;
  bucket: "overdue" | "today";
  workspaceId: Id<"workspaces">;
  pending: string | null;
  run: (key: string, fn: () => Promise<unknown>) => void;
  completeReminder: (args: { reminderId: Id<"reminders"> }) => Promise<unknown>;
  snoozeReminder: (args: {
    reminderId: Id<"reminders">;
    preset?: SnoozePreset;
    dueAt?: number;
  }) => Promise<unknown>;
  rescheduleReminder: (args: {
    reminderId: Id<"reminders">;
    dueAt: number;
    clearQueueVisibleAt?: boolean;
  }) => Promise<unknown>;
  createLinkedNote: (args: {
    workspaceId: Id<"workspaces">;
    title: string;
    content: string;
    contactId?: Id<"contacts">;
    isSummary: boolean;
  }) => Promise<unknown>;
  createReminder: (args: {
    workspaceId: Id<"workspaces">;
    title: string;
    dueAt: number;
    contactId?: Id<"contacts">;
  }) => Promise<unknown>;
}) {
  const {
    r,
    bucket,
    workspaceId,
    pending,
    run,
    completeReminder,
    snoozeReminder,
    rescheduleReminder,
    createLinkedNote,
    createReminder,
  } = props;
  const [customDue, setCustomDue] = useState(() => toDatetimeLocalValue(r.dueAt));
  useEffect(() => {
    setCustomDue(toDatetimeLocalValue(r.dueAt));
  }, [r._id, r.dueAt]);

  const c = r.contact as ContactHint;
  const mailto = c?.primaryEmail
    ? `mailto:${encodeURIComponent(c.primaryEmail)}`
    : null;
  const peopleHref = r.contactId ? `/people/${r.contactId}` : null;
  const busy =
    pending === `r:${r._id}` ||
    pending === `r:${r._id}:note` ||
    pending === `r:${r._id}:sched` ||
    pending === `r:${r._id}:due`;

  const applyCustomDue = (mode: "snooze" | "reschedule") => {
    const ms = new Date(customDue).getTime();
    if (!Number.isFinite(ms) || ms <= Date.now()) return;
    const fn =
      mode === "snooze"
        ? () => snoozeReminder({ reminderId: r._id, dueAt: ms })
        : () =>
            rescheduleReminder({
              reminderId: r._id,
              dueAt: ms,
              clearQueueVisibleAt: true,
            });
    void run(`r:${r._id}:due`, fn);
  };

  return (
    <li className="rounded-2xl border border-line bg-cream px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-montserrat text-sm font-semibold text-ink">
            {r.title}
          </p>
          {r.body ? (
            <p className="mt-1 font-inter text-sm text-ink/60">{r.body}</p>
          ) : null}
          {r.contextSnapshot?.summary ? (
            <p className="mt-1 font-inter text-xs text-ink/55">
              {r.contextSnapshot.summary}
            </p>
          ) : r.contextSnapshot?.interactionTitle ? (
            <p className="mt-1 font-inter text-xs text-ink/55">
              From: {r.contextSnapshot.interactionTitle}
              {r.contextSnapshot.interactionOccurredAt
                ? ` · ${formatShortDate(r.contextSnapshot.interactionOccurredAt)}`
                : ""}
            </p>
          ) : null}
          {r.recurrence ? (
            <p className="mt-1 font-inter text-xs text-teal/90">
              Repeats every{" "}
              {r.recurrence.interval > 1 ? `${r.recurrence.interval} ` : ""}
              {r.recurrence.frequency === "daily"
                ? "day(s)"
                : r.recurrence.frequency === "weekly"
                  ? "week(s)"
                  : "month(s)"}
              {r.recurrence.untilAt
                ? ` · until ${formatShortDate(r.recurrence.untilAt)}`
                : ""}
            </p>
          ) : null}
          <p className="mt-2 font-inter text-xs text-ink/50">
            {bucket === "overdue" ? "Overdue · " : "Due · "}
            {formatShortDate(r.dueAt)} {formatTime(r.dueAt)}
            {c ? ` · ${c.displayName}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          className={actionButtonClass(busy)}
          onClick={() =>
            run(`r:${r._id}`, () => completeReminder({ reminderId: r._id }))
          }
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {r.recurrence ? "Done this cycle" : "Done"}
        </button>
        <details className="relative">
          <summary
            className={`${actionButtonClass(busy)} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
          >
            <AlarmClock className="h-3.5 w-3.5" />
            Snooze
          </summary>
          <div className="absolute left-0 z-20 mt-1 w-[min(100vw-2rem,14rem)] rounded-xl border border-line bg-white py-1 shadow-lg">
            {(
              [
                ["tomorrow", "Tomorrow"],
                ["in3days", "In 3 days"],
                ["nextweek", "Next week"],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                className="block w-full px-3 py-2 text-left font-inter text-xs text-ink hover:bg-cream"
                onClick={() => {
                  void run(`r:${r._id}`, () =>
                    snoozeReminder({ reminderId: r._id, preset }),
                  );
                }}
              >
                {label}
              </button>
            ))}
            <div className="border-t border-line px-3 py-2">
              <p className="font-inter text-[10px] font-medium uppercase tracking-wide text-ink/45">
                Custom time
              </p>
              <input
                type="datetime-local"
                className="mt-1 w-full rounded-lg border border-line bg-cream px-2 py-1 font-inter text-xs text-ink"
                value={customDue}
                onChange={(e) => setCustomDue(e.target.value)}
              />
              <button
                type="button"
                disabled={busy}
                className="mt-2 w-full rounded-lg bg-ink py-1.5 font-montserrat text-xs font-medium text-white disabled:opacity-40"
                onClick={() => applyCustomDue("snooze")}
              >
                Snooze to time
              </button>
            </div>
          </div>
        </details>
        <button
          type="button"
          disabled={busy}
          className={actionButtonClass(busy)}
          onClick={() => applyCustomDue("reschedule")}
        >
          Reschedule
        </button>
        <a
          href={mailto ?? undefined}
          className={actionButtonClass(!mailto)}
          aria-disabled={!mailto}
          onClick={(e) => {
            if (!mailto) e.preventDefault();
          }}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Message
        </a>
        <button
          type="button"
          disabled={busy}
          className={actionButtonClass(busy)}
          onClick={() =>
            run(`r:${r._id}:note`, () =>
              createLinkedNote({
                workspaceId,
                title: `Note · ${r.title}`.slice(0, 200),
                content: [
                  "Captured from Today.",
                  `Reminder: ${r.title}`,
                  r.body ?? "",
                  `Due ${formatShortDate(r.dueAt)} ${formatTime(r.dueAt)}.`,
                ]
                  .filter((s) => s.length > 0)
                  .join("\n\n"),
                contactId: r.contactId,
                isSummary: false,
              }),
            )
          }
        >
          <StickyNote className="h-3.5 w-3.5" />
          Note
        </button>
        <button
          type="button"
          disabled={busy}
          className={actionButtonClass(busy)}
          onClick={() =>
            run(`r:${r._id}:sched`, () =>
              createReminder({
                workspaceId,
                title: `Follow up: ${r.title}`.slice(0, 200),
                dueAt: Date.now() + 7 * 86400000,
                contactId: r.contactId,
              }),
            )
          }
        >
          <CalendarClock className="h-3.5 w-3.5" />
          Schedule
        </button>
        {peopleHref ? (
          <Link href={peopleHref} className={actionButtonClass()}>
            <Users className="h-3.5 w-3.5" />
            Profile
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export default function TodayPage() {
  const today = useQuery(api.onboarding.getToday, {});
  const [pending, setPending] = useState<string | null>(null);

  const completeReminder = useMutation(api.reminders.completeReminder);
  const snoozeReminder = useMutation(api.reminders.snoozeReminder);
  const rescheduleReminder = useMutation(api.reminders.rescheduleReminder);
  const createReminder = useMutation(api.reminders.createReminder);
  const completeTask = useMutation(api.tasks.completeTask);
  const snoozeTask = useMutation(api.tasks.snoozeTask);
  const createLinkedNote = useMutation(api.notes.createLinkedNote);
  const updateContact = useMutation(api.contacts.updateContact);

  const run = useCallback(
    async (key: string, fn: () => Promise<unknown>) => {
      setPending(key);
      try {
        await fn();
      } finally {
        setPending(null);
      }
    },
    [],
  );

  if (today === undefined) {
    return (
      <main className="min-h-screen pb-16">
        <Header />
        <div className="container flex min-h-[40vh] items-center justify-center font-montserrat text-ink/55">
          Loading Today…
        </div>
      </main>
    );
  }

  if (today === null) {
    return (
      <main className="min-h-screen pb-16">
        <Header />
        <div className="container max-w-2xl py-16">
          <h1 className="font-montserrat text-3xl font-semibold text-ink">
            Today
          </h1>
          <p className="mt-4 font-inter text-ink/70">
            Finish onboarding to get your personal Today list, or use Notes if
            you are already set up.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-montserrat text-sm font-medium text-white"
          >
            Continue setup
          </Link>
        </div>
      </main>
    );
  }

  if (today.kind === "legacy") {
    return (
      <main className="min-h-screen pb-16">
        <Header />
        <div className="container max-w-3xl py-10 sm:py-14">
          <div className="rounded-[32px] border border-line bg-amber-50/80 px-6 py-5 font-inter text-sm text-ink/80">
            You have notes, but a workspace profile is not linked yet. Open{" "}
            <Link className="text-teal underline" href="/notes">
              Notes
            </Link>{" "}
            to keep working, or start{" "}
            <Link className="text-teal underline" href="/onboarding">
              setup
            </Link>{" "}
            to unlock reminders and tasks on Today.
          </div>
        </div>
      </main>
    );
  }

  const {
    workspaceId,
    workspaceName,
    reminderStyle,
    remindersOverdue,
    remindersDueToday,
    meetingsNeedingNotes,
    reconnectContacts,
    tasks,
  } = today;

  const queueTotal =
    remindersOverdue.length +
    remindersDueToday.length +
    meetingsNeedingNotes.length +
    reconnectContacts.length +
    tasks.length;

  const reminderRowProps = {
    workspaceId,
    pending,
    run,
    completeReminder,
    snoozeReminder,
    rescheduleReminder,
    createLinkedNote,
    createReminder,
  };

  const TaskRow = (props: { t: (typeof tasks)[number] }) => {
    const { t } = props;
    const c = t.contact as ContactHint;
    const peopleHref = t.contactId ? `/people/${t.contactId}` : null;
    const busy =
      pending === `t:${t._id}` ||
      pending === `t:${t._id}:note` ||
      pending === `t:${t._id}:snooze` ||
      pending === `t:${t._id}:sched`;

    return (
      <li className="rounded-2xl border border-line bg-cream px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <p className="font-montserrat text-sm font-semibold text-ink">
            {t.title}
          </p>
          {t.body ? (
            <p className="mt-1 font-inter text-sm text-ink/60">{t.body}</p>
          ) : null}
          <p className="mt-2 font-inter text-xs text-ink/50">
            {t.dueAt
              ? `Due ${formatShortDate(t.dueAt)} · ${formatTime(t.dueAt)}`
              : "No due date"}
            {c ? ` · ${c.displayName}` : ""}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            className={actionButtonClass(busy)}
            onClick={() =>
              run(`t:${t._id}`, () => completeTask({ taskId: t._id }))
            }
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Done
          </button>
          <details className="relative">
            <summary
              className={`${actionButtonClass(busy)} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
            >
              <AlarmClock className="h-3.5 w-3.5" />
              Snooze
            </summary>
            <div className="absolute left-0 z-20 mt-1 min-w-[10rem] rounded-xl border border-line bg-white py-1 shadow-lg">
              {(
                [
                  ["tomorrow", "Tomorrow"],
                  ["in3days", "In 3 days"],
                  ["nextweek", "Next week"],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  className="block w-full px-3 py-2 text-left font-inter text-xs text-ink hover:bg-cream"
                  onClick={() => {
                    void run(`t:${t._id}:snooze`, () =>
                      snoozeTask({ taskId: t._id, preset }),
                    );
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </details>
          <button
            type="button"
            disabled={busy}
            className={actionButtonClass(busy)}
            onClick={() =>
              run(`t:${t._id}:note`, () =>
                createLinkedNote({
                  workspaceId,
                  title: `Note · ${t.title}`.slice(0, 200),
                  content: [
                    "Captured from Today.",
                    `Task: ${t.title}`,
                    t.body ?? "",
                    t.dueAt
                      ? `Due ${formatShortDate(t.dueAt)} · ${formatTime(t.dueAt)}.`
                      : "",
                  ]
                    .filter((s) => s.length > 0)
                    .join("\n\n"),
                  contactId: t.contactId,
                  isSummary: false,
                }),
              )
            }
          >
            <StickyNote className="h-3.5 w-3.5" />
            Note
          </button>
          <button
            type="button"
            disabled={busy}
            className={actionButtonClass(busy)}
            onClick={() =>
              run(`t:${t._id}:sched`, () =>
                createReminder({
                  workspaceId,
                  title: `Follow up on task: ${t.title}`.slice(0, 200),
                  dueAt: Date.now() + 7 * 86400000,
                  contactId: t.contactId,
                }),
              )
            }
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Schedule
          </button>
          {peopleHref ? (
            <Link href={peopleHref} className={actionButtonClass()}>
              <Users className="h-3.5 w-3.5" />
              Profile
            </Link>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-3xl py-8 sm:py-12">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-white">
            <Sun className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="font-montserrat text-xs uppercase tracking-[0.24em] text-ink/50">
              {workspaceName}
            </p>
            <h1 className="mt-1 font-montserrat text-4xl font-semibold tracking-[-0.04em] text-ink sm:text-5xl">
              Today
            </h1>
            <p className="mt-3 max-w-2xl font-inter text-lg text-ink/65">
              Work the queue in place: clear what is overdue, capture meeting
              notes, nudge reconnects, and close tasks. Reminder tone:{" "}
              <span className="font-medium text-ink">
                {reminderStyle ?? "balanced"}
              </span>
              .
            </p>
            <p className="mt-2 font-inter text-sm text-ink/50">
              {queueTotal === 0
                ? "Nothing in queue — quick review done."
                : `${queueTotal} item${queueTotal === 1 ? "" : "s"} in your queue`}
            </p>
          </div>
        </div>

        <div className="mt-10 space-y-10">
          {remindersOverdue.length > 0 ? (
            <section>
              <h2 className="flex items-center gap-2 font-montserrat text-lg font-semibold text-ink">
                <AlarmClock className="h-5 w-5 text-coral" />
                Overdue
              </h2>
              <p className="mt-1 font-inter text-sm text-ink/55">
                Clear these first — they are past due.
              </p>
              <ul className="mt-4 space-y-3">
                {remindersOverdue.map((r) => (
                  <TodayReminderRow
                    key={r._id}
                    r={r}
                    bucket="overdue"
                    {...reminderRowProps}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {remindersDueToday.length > 0 ? (
            <section>
              <h2 className="flex items-center gap-2 font-montserrat text-lg font-semibold text-ink">
                <CheckCircle2 className="h-5 w-5 text-teal" />
                Due today
              </h2>
              <p className="mt-1 font-inter text-sm text-ink/55">
                Timed for your day — snooze if you need space.
              </p>
              <ul className="mt-4 space-y-3">
                {remindersDueToday.map((r) => (
                  <TodayReminderRow
                    key={r._id}
                    r={r}
                    bucket="today"
                    {...reminderRowProps}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {meetingsNeedingNotes.length > 0 ? (
            <section>
              <h2 className="flex items-center gap-2 font-montserrat text-lg font-semibold text-ink">
                <Video className="h-5 w-5 text-ink/70" />
                Meetings needing notes
              </h2>
              <p className="mt-1 font-inter text-sm text-ink/55">
                Recent meetings without a linked debrief note.
              </p>
              <ul className="mt-4 space-y-3">
                {meetingsNeedingNotes.map((m) => {
                  const href = m.contactId
                    ? `/people/${m.contactId}`
                    : null;
                  const mailto = m.contact?.primaryEmail
                    ? `mailto:${encodeURIComponent(m.contact.primaryEmail)}`
                    : null;
                  const busy =
                    pending === `m:${m._id}:deb` ||
                    pending === `m:${m._id}:sched`;
                  return (
                    <li
                      key={m._id}
                      className="rounded-2xl border border-line bg-cream px-4 py-3 sm:px-5 sm:py-4"
                    >
                      <p className="font-montserrat text-sm font-semibold text-ink">
                        {m.title}
                      </p>
                      <p className="mt-1 font-inter text-xs text-ink/50">
                        {formatShortDate(m.occurredAt)} ·{" "}
                        {m.contact?.displayName ?? "No contact linked"}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          className={actionButtonClass(busy)}
                          onClick={() =>
                            run(`m:${m._id}:deb`, () =>
                              createLinkedNote({
                                workspaceId,
                                title: `Debrief · ${m.title}`.slice(0, 200),
                                content: [
                                  "Meeting debrief captured from Today.",
                                  m.title,
                                  `When: ${formatShortDate(m.occurredAt)}`,
                                  "Polish details in Notes when you have time.",
                                ].join("\n\n"),
                                interactionId: m._id,
                                isSummary: false,
                              }),
                            )
                          }
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                          Quick debrief
                        </button>
                        <a
                          href={mailto ?? undefined}
                          className={actionButtonClass(!mailto)}
                          aria-disabled={!mailto}
                          onClick={(e) => {
                            if (!mailto) e.preventDefault();
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          className={actionButtonClass(busy)}
                          onClick={() =>
                            run(`m:${m._id}:sched`, () =>
                              createReminder({
                                workspaceId,
                                title: `Follow up: ${m.title}`.slice(0, 200),
                                dueAt: Date.now() + 7 * 86400000,
                                contactId: m.contactId,
                              }),
                            )
                          }
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          Schedule
                        </button>
                        {href ? (
                          <Link href={href} className={actionButtonClass()}>
                            <Users className="h-3.5 w-3.5" />
                            Profile
                          </Link>
                        ) : null}
                        <Link
                          href="/notes"
                          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-line/80 px-3 py-1.5 font-montserrat text-xs font-medium text-ink/55 hover:border-teal hover:text-teal"
                        >
                          Full editor
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {reconnectContacts.length > 0 ? (
            <section>
              <h2 className="flex items-center gap-2 font-montserrat text-lg font-semibold text-ink">
                <Users className="h-5 w-5 text-teal" />
                Reconnect
              </h2>
              <p className="mt-1 font-inter text-sm text-ink/55">
                People flagged for follow-up.
              </p>
              <ul className="mt-4 space-y-3">
                {reconnectContacts.map((c) => {
                  const mailto = c.primaryEmail
                    ? `mailto:${encodeURIComponent(c.primaryEmail)}`
                    : null;
                  const busy =
                    pending === `c:${c._id}:note` ||
                    pending === `c:${c._id}:sched` ||
                    pending === `c:${c._id}:clear`;
                  return (
                    <li
                      key={c._id}
                      className="rounded-2xl border border-line bg-cream px-4 py-3 sm:px-5 sm:py-4"
                    >
                      <p className="font-montserrat text-sm font-semibold text-ink">
                        {c.displayName}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={mailto ?? undefined}
                          className={actionButtonClass(!mailto)}
                          aria-disabled={!mailto}
                          onClick={(e) => {
                            if (!mailto) e.preventDefault();
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          className={actionButtonClass(busy)}
                          onClick={() =>
                            run(`c:${c._id}:note`, () =>
                              createLinkedNote({
                                workspaceId,
                                title: `Note · ${c.displayName}`.slice(0, 200),
                                content: [
                                  "Captured from Today.",
                                  `Reconnect: ${c.displayName}`,
                                ].join("\n\n"),
                                contactId: c._id,
                                isSummary: false,
                              }),
                            )
                          }
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                          Note
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className={actionButtonClass(busy)}
                          onClick={() =>
                            run(`c:${c._id}:sched`, () =>
                              createReminder({
                                workspaceId,
                                title: `Reconnect: ${c.displayName}`.slice(
                                  0,
                                  200,
                                ),
                                dueAt: Date.now() + 5 * 86400000,
                                contactId: c._id,
                              }),
                            )
                          }
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          Schedule
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className={actionButtonClass(busy)}
                          onClick={() =>
                            run(`c:${c._id}:clear`, () =>
                              updateContact({
                                contactId: c._id,
                                status: "active",
                              }),
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Cleared
                        </button>
                        <Link
                          href={`/people/${c._id}`}
                          className={actionButtonClass()}
                        >
                          Profile
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section>
            <h2 className="flex items-center gap-2 font-montserrat text-lg font-semibold text-ink">
              <ListTodo className="h-5 w-5 text-coral" />
              Tasks
            </h2>
            <p className="mt-1 font-inter text-sm text-ink/55">
              Lightweight commitments still open.
            </p>
            {tasks.length === 0 ? (
              <p className="mt-4 font-inter text-ink/55">No open tasks.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {tasks.map((t) => (
                  <TaskRow key={t._id} t={t} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <p className="mt-10 font-inter text-sm text-ink/50">
          Imports, calendar, and reminder style:{" "}
          <Link href="/settings/setup" className="text-teal hover:underline">
            Settings → setup
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
