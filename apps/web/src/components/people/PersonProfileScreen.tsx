"use client";

import { Dialog, Transition } from "@headlessui/react";
import { api } from "@packages/backend/convex/_generated/api";
import type { Doc, Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Bell,
  Building2,
  CalendarClock,
  ChevronRight,
  Mail,
  Pencil,
  Phone,
  Pin,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useMemo, useRef, useState } from "react";

import { TimelineScreen } from "@/components/timeline/TimelineScreen";

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "timeline", label: "Timeline" },
  { id: "notes", label: "Notes" },
  { id: "tasks", label: "Tasks" },
  { id: "relationships", label: "Relationships" },
  { id: "details", label: "Details" },
] as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusLabel(s: "active" | "archived" | "needs_follow_up" | undefined) {
  if (s === "archived") return "Archived";
  if (s === "needs_follow_up") return "Needs follow-up";
  return "Active";
}

function EditContactSidePanel({
  contact,
  onClose,
  cancelRef,
}: {
  contact: Doc<"contacts">;
  onClose: () => void;
  cancelRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const updateContact = useMutation(api.contacts.updateContact);
  const [saveBusy, setSaveBusy] = useState(false);
  const [displayName, setDisplayName] = useState(contact.displayName);
  const [jobTitle, setJobTitle] = useState(contact.jobTitle ?? "");
  const [primaryEmail, setPrimaryEmail] = useState(contact.primaryEmail ?? "");
  const [primaryPhone, setPrimaryPhone] = useState(contact.primaryPhone ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(contact.linkedinUrl ?? "");
  const [twitterHandle, setTwitterHandle] = useState(contact.twitterHandle ?? "");

  const onSave = async () => {
    const t = displayName.trim();
    if (!t) return;
    setSaveBusy(true);
    try {
      await updateContact({
        contactId: contact._id,
        displayName: t,
        jobTitle: jobTitle.trim() || null,
        primaryEmail: primaryEmail.trim() || null,
        primaryPhone: primaryPhone.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        twitterHandle: twitterHandle.trim() || null,
      });
      onClose();
    } finally {
      setSaveBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-6 py-8 sm:px-8">
      <Dialog.Title className="font-montserrat text-xl font-semibold text-ink">
        Edit person
      </Dialog.Title>
      <p className="mt-1 font-inter text-sm text-ink/60">
        Changes save to this workspace contact. The profile behind this panel stays as you left it.
      </p>

      <label className="mt-8 block font-inter text-xs text-ink/55">
        Display name
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>
      <label className="mt-4 block font-inter text-xs text-ink/55">
        Job title
        <input
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>
      <label className="mt-4 block font-inter text-xs text-ink/55">
        Email
        <input
          type="email"
          value={primaryEmail}
          onChange={(e) => setPrimaryEmail(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>
      <label className="mt-4 block font-inter text-xs text-ink/55">
        Phone
        <input
          value={primaryPhone}
          onChange={(e) => setPrimaryPhone(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>
      <label className="mt-4 block font-inter text-xs text-ink/55">
        LinkedIn URL
        <input
          value={linkedinUrl}
          onChange={(e) => setLinkedinUrl(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>
      <label className="mt-4 block font-inter text-xs text-ink/55">
        Twitter / X handle
        <input
          value={twitterHandle}
          onChange={(e) => setTwitterHandle(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
        />
      </label>

      <div className="mt-auto flex justify-end gap-2 pt-10">
        <button
          type="button"
          ref={cancelRef}
          onClick={onClose}
          className="rounded-full px-4 py-2 font-montserrat text-xs text-ink/70"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saveBusy || !displayName.trim()}
          onClick={() => void onSave()}
          className="rounded-full bg-teal px-5 py-2 font-montserrat text-xs font-medium text-white disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  );
}

export function PersonProfileScreen() {
  const params = useParams<{ contactId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  const rawId = params.contactId;
  const contactId = (Array.isArray(rawId) ? rawId[0] : rawId) as Id<"contacts">;

  const shell = useQuery(api.contacts.getContactProfileShell, { contactId });
  const createReminders = useMutation(api.contacts.bulkCreateRemindersForContacts);

  const editOpen = searchParams.get("edit") === "1";

  const setEditOpen = useCallback(
    (open: boolean) => {
      const next = new URLSearchParams(searchParams.toString());
      if (open) next.set("edit", "1");
      else next.delete("edit");
      const q = next.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState("Follow up");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [reminderBusy, setReminderBusy] = useState(false);

  const runReminder = async () => {
    if (!shell?.contact || !reminderDate) return;
    const due = new Date(`${reminderDate}T${reminderTime}`).getTime();
    if (Number.isNaN(due)) return;
    setReminderBusy(true);
    try {
      await createReminders({
        workspaceId: shell.contact.workspaceId,
        contactIds: [shell.contact._id],
        title: reminderTitle.trim() || "Follow up",
        dueAt: due,
      });
      setReminderOpen(false);
    } finally {
      setReminderBusy(false);
    }
  };

  const overviewSummary = useMemo(() => {
    if (!shell) return "";
    const bits: string[] = [];
    if (shell.companyName) bits.push(shell.companyName);
    if (shell.tags.length) bits.push(`${shell.tags.length} tag(s)`);
    return bits.join(" · ");
  }, [shell]);

  if (shell === undefined) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-montserrat text-sm text-ink/55">
        Loading profile…
      </div>
    );
  }

  if (shell === null) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="font-inter text-ink/70">
          This person could not be loaded. They may have been removed or you may not have access.
        </p>
        <Link
          href="/people"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-montserrat text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to People
        </Link>
      </div>
    );
  }

  const { contact, companyName, tags, lastInteraction, nextReminder, openTasks, notesPreview, relationships } =
    shell;

  return (
    <div className="pb-28">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/people"
          className="inline-flex items-center gap-1.5 font-montserrat text-xs uppercase tracking-[0.14em] text-ink/50 transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          People
        </Link>
      </div>

      <header className="mt-6 rounded-[28px] border border-line bg-cream/90 p-6 shadow-[0_12px_40px_rgba(17,32,51,0.06)] sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-ink font-montserrat text-xl font-semibold text-white sm:h-20 sm:w-20 sm:text-2xl">
              {initials(contact.displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-montserrat text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
                  {contact.displayName}
                </h1>
                <span className="rounded-full border border-line bg-white px-2.5 py-0.5 font-montserrat text-[11px] uppercase tracking-[0.12em] text-ink/60">
                  {statusLabel(contact.status)}
                </span>
              </div>
              {contact.jobTitle ? (
                <p className="mt-1 font-inter text-sm text-ink/70">{contact.jobTitle}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-inter text-sm text-ink/60">
                {companyName ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-ink/40" />
                    {companyName}
                  </span>
                ) : (
                  <span className="text-ink/40">No company</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 font-montserrat text-xs font-medium uppercase tracking-[0.12em] text-white transition hover:bg-teal"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setReminderOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 font-montserrat text-xs font-medium uppercase tracking-[0.12em] text-ink transition hover:bg-mint/30"
              >
                <Bell className="h-3.5 w-3.5" />
                Remind
              </button>
              <Link
                href="/notes"
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 font-montserrat text-xs font-medium uppercase tracking-[0.12em] text-ink transition hover:bg-mint/30"
              >
                Notes app
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <dl className="mt-8 grid gap-4 border-t border-line/80 pt-6 sm:grid-cols-3">
          <div>
            <dt className="font-montserrat text-[11px] uppercase tracking-[0.14em] text-ink/45">
              Last touchpoint
            </dt>
            <dd className="mt-1 font-inter text-sm text-ink">
              {lastInteraction ? (
                <>
                  {lastInteraction.title}
                  <span className="mt-0.5 block text-xs text-ink/50">
                    {formatWhen(lastInteraction.occurredAt)} · {lastInteraction.type}
                  </span>
                </>
              ) : (
                <span className="text-ink/45">No interactions yet</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-montserrat text-[11px] uppercase tracking-[0.14em] text-ink/45">
              Next follow-up
            </dt>
            <dd className="mt-1 font-inter text-sm text-ink">
              {nextReminder ? (
                <>
                  {nextReminder.title}
                  <span className="mt-0.5 block text-xs text-ink/50">
                    Due {formatWhen(nextReminder.dueAt)}
                  </span>
                </>
              ) : (
                <span className="text-ink/45">None scheduled</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-montserrat text-[11px] uppercase tracking-[0.14em] text-ink/45">
              Record
            </dt>
            <dd className="mt-1 font-inter text-sm text-ink">
              Updated {formatWhen(contact.updatedAt)}
              {overviewSummary ? (
                <span className="mt-0.5 block text-xs text-ink/50">{overviewSummary}</span>
              ) : null}
            </dd>
          </div>
        </dl>
      </header>

      <nav
        aria-label="Profile sections"
        className="sticky top-[72px] z-20 mt-8 flex gap-1 overflow-x-auto rounded-full border border-line bg-white/90 px-2 py-2 shadow-sm backdrop-blur sm:top-[80px]"
      >
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="shrink-0 rounded-full px-3 py-2 font-montserrat text-[11px] uppercase tracking-[0.12em] text-ink/55 transition hover:bg-mint/25 hover:text-ink"
          >
            {s.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        <section id="overview" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Overview</h2>
          <p className="mt-2 max-w-2xl font-inter text-sm text-ink/65">
            Relationship context at a glance. Deeper history and commitments live in the sections below—without leaving this workspace.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white/80 p-5">
              <p className="font-montserrat text-xs uppercase tracking-[0.14em] text-ink/45">Tags</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {tags.length === 0 ? (
                  <span className="font-inter text-sm text-ink/45">No tags</span>
                ) : (
                  tags.map((t) => (
                    <span
                      key={t._id}
                      className="inline-flex rounded-full border border-line bg-cream px-3 py-1 font-inter text-xs text-ink/80"
                    >
                      {t.name}
                    </span>
                  ))
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-white/80 p-5">
              <p className="font-montserrat text-xs uppercase tracking-[0.14em] text-ink/45">Quick contact</p>
              <ul className="mt-3 space-y-2 font-inter text-sm text-ink/80">
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-ink/40" />
                  {contact.primaryEmail ?? "—"}
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-ink/40" />
                  {contact.primaryPhone ?? "—"}
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section id="timeline" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Timeline</h2>
          <p className="mt-2 font-inter text-sm text-ink/60">
            Interactions and touchpoints for this person (workspace-scoped).
          </p>
          <div className="mt-6">
            <TimelineScreen
              embedded
              workspaceId={contact.workspaceId}
              contactScopeId={contact._id}
              contactDisplayName={contact.displayName}
            />
          </div>
        </section>

        <section id="notes" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Notes</h2>
          <p className="mt-2 font-inter text-sm text-ink/60">
            Notes linked to this contact. Pinned notes appear first.
          </p>
          <ul className="mt-6 space-y-2">
            {notesPreview.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-line bg-white/50 px-4 py-8 text-center font-inter text-sm text-ink/50">
                No linked notes yet. Create a note from Notes with your workspace selected, or add one from Today.
              </li>
            ) : (
              notesPreview.map((n) => (
                <li key={n._id}>
                  <Link
                    href={`/notes/${n._id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/90 px-4 py-3 transition hover:border-ink/20 hover:bg-mint/20"
                  >
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      {n.pinnedAt ? (
                        <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Pinned" />
                      ) : null}
                      {n.noteKind === "meeting" ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal/15 px-2 py-0.5 font-montserrat text-[10px] font-semibold uppercase tracking-wide text-teal">
                          <Users className="h-3 w-3" />
                          Meeting
                        </span>
                      ) : null}
                      <span className="min-w-0 font-medium text-ink">{n.title}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink/35" />
                  </Link>
                </li>
              ))
            )}
          </ul>
        </section>

        <section id="tasks" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Tasks</h2>
          <p className="mt-2 font-inter text-sm text-ink/60">Open commitments tied to this person.</p>
          <ul className="mt-6 space-y-2">
            {openTasks.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-line bg-white/50 px-4 py-8 text-center font-inter text-sm text-ink/50">
                No open tasks.
              </li>
            ) : (
              openTasks.map((t) => (
                <li
                  key={t._id}
                  className="rounded-2xl border border-line bg-white/90 px-4 py-3 font-inter text-sm text-ink"
                >
                  <span className="font-medium">{t.title}</span>
                  <span className="ml-2 text-xs uppercase tracking-wide text-ink/45">{t.status.replace("_", " ")}</span>
                  {t.dueAt ? (
                    <span className="mt-1 block text-xs text-ink/50">Due {formatWhen(t.dueAt)}</span>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </section>

        <section id="relationships" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Relationships</h2>
          <p className="mt-2 font-inter text-sm text-ink/60">
            Mutual connections and relationship edges when modeled in Orbit.
          </p>
          <ul className="mt-6 space-y-2">
            {relationships.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-line bg-white/50 px-4 py-8 text-center font-inter text-sm text-ink/50">
                No relationship edges yet.
              </li>
            ) : (
              relationships.map((r) => (
                <li key={r.edgeId}>
                  <Link
                    href={`/people/${r.otherContactId}`}
                    className="flex items-center justify-between rounded-2xl border border-line bg-white/90 px-4 py-3 transition hover:border-ink/20 hover:bg-mint/20"
                  >
                    <span className="flex items-center gap-2 font-inter text-sm text-ink">
                      <UserRound className="h-4 w-4 text-ink/40" />
                      {r.otherName}
                      {r.label ? (
                        <span className="rounded-full bg-mint/40 px-2 py-0.5 text-[11px] text-ink/70">{r.label}</span>
                      ) : null}
                    </span>
                    <ChevronRight className="h-4 w-4 text-ink/35" />
                  </Link>
                </li>
              ))
            )}
          </ul>
        </section>

        <section id="details" className="scroll-mt-36">
          <h2 className="font-montserrat text-lg font-semibold text-ink">Details</h2>
          <p className="mt-2 font-inter text-sm text-ink/60">
            Full record fields. Use Edit for side-panel changes—your scroll position and section stay intact.
          </p>
          <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white/90">
            {[
              ["Display name", contact.displayName],
              ["Job title", contact.jobTitle ?? "—"],
              ["Email", contact.primaryEmail ?? "—"],
              ["Phone", contact.primaryPhone ?? "—"],
              ["LinkedIn", contact.linkedinUrl ?? "—"],
              ["Twitter / X", contact.twitterHandle ?? "—"],
              ["Company", companyName ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr] sm:items-center">
                <dt className="font-montserrat text-xs uppercase tracking-[0.12em] text-ink/45">{label}</dt>
                <dd className="font-inter text-sm text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 font-inter text-xs text-ink/45">
            Future: analytics tiles and attachments will slot under Overview and Details without restructuring this page.
          </p>
        </section>
      </div>

      <Transition.Root show={editOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" initialFocus={cancelRef} onClose={() => setEditOpen(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-[rgba(17,32,51,0.45)]" aria-hidden="true" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-hidden">
            <div className="absolute inset-0 overflow-hidden">
              <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10 sm:pl-16">
                <Transition.Child
                  as={Fragment}
                  enter="transform transition ease-out duration-300"
                  enterFrom="translate-x-full"
                  enterTo="translate-x-0"
                  leave="transform transition ease-in duration-200"
                  leaveFrom="translate-x-0"
                  leaveTo="translate-x-full"
                >
                  <Dialog.Panel className="pointer-events-auto w-screen max-w-md border-l border-line bg-cream shadow-2xl">
                    <EditContactSidePanel
                      key={contact.updatedAt}
                      contact={contact}
                      onClose={() => setEditOpen(false)}
                      cancelRef={cancelRef}
                    />
                  </Dialog.Panel>
                </Transition.Child>
              </div>
            </div>
          </div>
        </Dialog>
      </Transition.Root>

      {reminderOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/25 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-heading"
        >
          <div className="w-full max-w-md rounded-[24px] border border-line bg-cream p-6 shadow-xl">
            <h2 id="reminder-heading" className="font-montserrat text-lg font-semibold text-ink">
              Schedule follow-up
            </h2>
            <p className="mt-1 font-inter text-sm text-ink/60">
              Creates an open reminder for {contact.displayName}.
            </p>
            <label className="mt-4 block font-inter text-xs text-ink/55">
              Title
              <input
                value={reminderTitle}
                onChange={(e) => setReminderTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm"
              />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="font-inter text-xs text-ink/55">
                Date
                <input
                  type="date"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
                />
              </label>
              <label className="font-inter text-xs text-ink/55">
                Time
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReminderOpen(false)}
                className="rounded-full px-4 py-2 font-montserrat text-xs text-ink/70"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reminderDate || reminderBusy}
                onClick={() => void runReminder()}
                className="inline-flex items-center gap-2 rounded-full bg-teal px-4 py-2 font-montserrat text-xs font-medium text-white disabled:opacity-40"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Create reminder
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
