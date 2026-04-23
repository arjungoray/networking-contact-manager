"use client";

import { Dialog, Transition } from "@headlessui/react";
import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import {
  CalendarRange,
  Filter,
  MessageSquarePlus,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useMemo, useRef, useState } from "react";

const INTERACTION_TYPES = [
  "meeting",
  "call",
  "email",
  "message",
  "event",
  "conference",
  "intro",
  "favor",
  "shared_doc",
  "follow_up",
  "other",
] as const;

type InteractionType = (typeof INTERACTION_TYPES)[number];

function startOfDayMs(isoDate: string) {
  const d = new Date(`${isoDate}T00:00:00`);
  const t = d.getTime();
  return Number.isNaN(t) ? undefined : t;
}

function endOfDayMs(isoDate: string) {
  const d = new Date(`${isoDate}T23:59:59.999`);
  const t = d.getTime();
  return Number.isNaN(t) ? undefined : t;
}

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDay(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function typeLabel(t: string) {
  const labels: Record<string, string> = {
    message: "Text / message",
    shared_doc: "Shared doc",
    follow_up: "Follow-up",
    conference: "Conference",
    intro: "Introduction",
    favor: "Favor",
  };
  if (labels[t]) return labels[t];
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, " ");
}

type TimelineScreenProps = {
  workspaceId: Id<"workspaces">;
  /** Per-contact profile: scopes feed and prefills logging. */
  contactScopeId?: Id<"contacts">;
  contactDisplayName?: string;
  /** Omit page-level hero; use under an existing section heading. */
  embedded?: boolean;
};

export function LogInteractionDialog({
  open,
  onClose,
  workspaceId,
  fixedContactId,
  fixedContactName,
  peopleOptions,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: Id<"workspaces">;
  fixedContactId?: Id<"contacts">;
  fixedContactName?: string;
  peopleOptions: Array<{ _id: Id<"contacts">; displayName: string }>;
}) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const createInteraction = useMutation(api.interactions.createInteraction);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<InteractionType>("meeting");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [occurredLocal, setOccurredLocal] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [linkContactId, setLinkContactId] = useState<string>(
    fixedContactId ?? "",
  );

  const reset = useCallback(() => {
    setType("meeting");
    setTitle("");
    setBody("");
    setLinkContactId(fixedContactId ?? "");
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    setOccurredLocal(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
    );
  }, [fixedContactId]);

  const onSubmit = async () => {
    const t = title.trim();
    if (!t) return;
    const occurredAt = new Date(occurredLocal).getTime();
    if (Number.isNaN(occurredAt)) return;
    setBusy(true);
    try {
      const contactId =
        fixedContactId ??
        (linkContactId ? (linkContactId as Id<"contacts">) : undefined);
      await createInteraction({
        workspaceId,
        type,
        title: t,
        body: body.trim() || undefined,
        occurredAt,
        contactId,
        source: { type: "web_timeline", capturedAt: Date.now() },
      });
      reset();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog
        as="div"
        className="relative z-50"
        initialFocus={cancelRef}
        onClose={onClose}
      >
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-[rgba(17,32,51,0.45)]" aria-hidden />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto p-4 sm:p-8">
          <div className="flex min-h-full items-end justify-center sm:items-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 translate-y-2 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-2 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="w-full max-w-lg rounded-[24px] border border-line bg-cream p-6 shadow-2xl sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Dialog.Title className="font-montserrat text-lg font-semibold text-ink">
                      Log interaction
                    </Dialog.Title>
                    <p className="mt-1 font-inter text-sm text-ink/60">
                      {fixedContactName
                        ? `Recorded for ${fixedContactName}.`
                        : "Optionally link this touchpoint to someone in your workspace."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full p-1 text-ink/50 hover:bg-white/80 hover:text-ink"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <label className="mt-6 block font-inter text-xs text-ink/55">
                  Type
                  <select
                    value={type}
                    onChange={(e) =>
                      setType(e.target.value as InteractionType)
                    }
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
                  >
                    {INTERACTION_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {typeLabel(x)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mt-4 block font-inter text-xs text-ink/55">
                  Title
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Coffee, intro call, check-in…"
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
                  />
                </label>

                <label className="mt-4 block font-inter text-xs text-ink/55">
                  When
                  <input
                    type="datetime-local"
                    value={occurredLocal}
                    onChange={(e) => setOccurredLocal(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
                  />
                </label>

                <label className="mt-4 block font-inter text-xs text-ink/55">
                  Notes
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={3}
                    className="mt-1 w-full resize-none rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
                  />
                </label>

                {!fixedContactId ? (
                  <label className="mt-4 block font-inter text-xs text-ink/55">
                    Link to person (optional)
                    <select
                      value={linkContactId}
                      onChange={(e) => setLinkContactId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 font-inter text-sm text-ink"
                    >
                      <option value="">— None —</option>
                      {peopleOptions.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.displayName}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <div className="mt-8 flex justify-end gap-2">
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
                    disabled={busy || !title.trim()}
                    onClick={() => void onSubmit()}
                    className="rounded-full bg-teal px-5 py-2 font-montserrat text-xs font-medium text-white disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  );
}

export function TimelineScreen({
  workspaceId,
  contactScopeId,
  contactDisplayName,
  embedded = false,
}: TimelineScreenProps) {
  const [logOpen, setLogOpen] = useState(false);
  const [activeTypeSet, setActiveTypeSet] = useState<
    Set<InteractionType>
  >(() => new Set(INTERACTION_TYPES));
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [participantId, setParticipantId] = useState("");
  const [tagId, setTagId] = useState("");
  const [companyId, setCompanyId] = useState("");

  const tags = useQuery(api.contacts.listWorkspaceTags, { workspaceId });
  const companies = useQuery(api.contacts.listWorkspaceCompanies, {
    workspaceId,
  });
  const people = useQuery(api.contacts.listPeopleIndexRows, {
    workspaceId,
    includeArchived: true,
  });

  const queryArgs = useMemo(() => {
    const types =
      activeTypeSet.size < INTERACTION_TYPES.length
        ? [...activeTypeSet]
        : undefined;
    const occurredAfter = dateFrom ? startOfDayMs(dateFrom) : undefined;
    const occurredBefore = dateTo ? endOfDayMs(dateTo) : undefined;
    return {
      workspaceId,
      contactScopeId,
      participantContactId:
        !contactScopeId && participantId
          ? (participantId as Id<"contacts">)
          : undefined,
      types,
      occurredAfter,
      occurredBefore,
      tagId: tagId ? (tagId as Id<"tags">) : undefined,
      companyId: companyId ? (companyId as Id<"companies">) : undefined,
      limit: 160,
    };
  }, [
    workspaceId,
    contactScopeId,
    participantId,
    activeTypeSet,
    dateFrom,
    dateTo,
    tagId,
    companyId,
  ]);

  const data = useQuery(api.interactions.listTimelineInteractions, queryArgs);

  const peoplePick = useMemo(() => {
    if (!people) return [];
    return [...people]
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .slice(0, 400)
      .map((p) => ({ _id: p._id, displayName: p.displayName }));
  }, [people]);

  const sortedCompanies = useMemo(() => {
    if (!companies) return [];
    return [...companies].sort((a, b) => a.name.localeCompare(b.name));
  }, [companies]);

  const toggleType = (t: InteractionType) => {
    setActiveTypeSet((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      if (next.size === 0) return new Set(INTERACTION_TYPES);
      return next;
    });
  };

  const clearFilters = () => {
    setActiveTypeSet(new Set(INTERACTION_TYPES));
    setDateFrom("");
    setDateTo("");
    setParticipantId("");
    setTagId("");
    setCompanyId("");
  };

  const hasFilters =
    activeTypeSet.size < INTERACTION_TYPES.length ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(participantId) ||
    Boolean(tagId) ||
    Boolean(companyId);

  const entries = data?.entries ?? [];

  let lastDay = "";
  const rows = entries.map((row) => {
    const day = formatDay(row.occurredAt);
    const showDay = day !== lastDay;
    if (showDay) lastDay = day;
    return { row, showDay, day };
  });

  const logButton = (
    <button
      type="button"
      onClick={() => setLogOpen(true)}
      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 font-montserrat text-xs font-medium uppercase tracking-[0.12em] text-white transition hover:bg-teal"
    >
      <MessageSquarePlus className="h-4 w-4" />
      Log interaction
    </button>
  );

  return (
    <div>
      {embedded ? (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          {logButton}
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-montserrat text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
              {contactScopeId ? "Timeline" : "Global timeline"}
            </h1>
            <p className="mt-2 max-w-xl font-inter text-sm text-ink/60">
              {contactScopeId
                ? `Touchpoints with ${contactDisplayName ?? "this person"}. Filters stay scoped to them.`
                : "Every logged touchpoint in this workspace—dense, filterable, and quick to extend."}
            </p>
          </div>
          {logButton}
        </div>
      )}

      <div
        className={`space-y-4 rounded-[24px] border border-line bg-cream/95 p-4 shadow-sm backdrop-blur sm:p-5 ${
          embedded
            ? "relative mt-2"
            : "sticky top-[72px] z-10 mt-8 sm:top-[80px]"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-montserrat text-[11px] uppercase tracking-[0.14em] text-ink/45">
            <Filter className="h-3.5 w-3.5" />
            Type
          </span>
          {INTERACTION_TYPES.map((t) => {
            const active = activeTypeSet.has(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleType(t)}
                className={`rounded-full border px-3 py-1 font-inter text-xs transition ${
                  active
                    ? "border-teal bg-teal/15 text-ink"
                    : "border-line/60 bg-white/50 text-ink/40 line-through"
                }`}
              >
                {typeLabel(t)}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block font-inter text-[11px] text-ink/55">
            <span className="mb-1 flex items-center gap-1">
              <CalendarRange className="h-3 w-3" />
              From
            </span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
            />
          </label>
          <label className="block font-inter text-[11px] text-ink/55">
            To
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
            />
          </label>
          {!contactScopeId ? (
            <label className="block font-inter text-[11px] text-ink/55">
              <span className="mb-1 flex items-center gap-1">
                <UserRound className="h-3 w-3" />
                Participant
              </span>
              <select
                value={participantId}
                onChange={(e) => setParticipantId(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
              >
                <option value="">Anyone</option>
                {peoplePick.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="hidden lg:block" />
          )}
          <label className="block font-inter text-[11px] text-ink/55">
            Tag on person
            <select
              value={tagId}
              onChange={(e) => setTagId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
            >
              <option value="">Any</option>
              {(tags ?? []).map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-inter text-[11px] text-ink/55 sm:col-span-2 lg:col-span-1">
            Company
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-white px-2 py-2 font-inter text-sm"
            >
              <option value="">Any</option>
              {sortedCompanies.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {hasFilters ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="font-montserrat text-[11px] uppercase tracking-[0.12em] text-teal hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : null}
      </div>

      {data === undefined ? (
        <p className="mt-10 font-montserrat text-sm text-ink/55">
          Loading timeline…
        </p>
      ) : null}

      {data?.truncated ? (
        <p className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-2 font-inter text-xs text-ink/75">
          Showing the most recent matches. Narrow date or filters to dig
          deeper—older rows may be beyond this fetch window.
        </p>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-[24px] border border-line bg-white/90">
        <div className="grid grid-cols-[minmax(0,1fr)] border-b border-line bg-mint/15 px-3 py-2 text-[10px] font-montserrat uppercase tracking-[0.14em] text-ink/50 sm:grid-cols-[92px_76px_minmax(0,1fr)_minmax(0,140px)] sm:gap-3 sm:px-4">
          <span className="hidden sm:inline">When</span>
          <span className="hidden sm:inline">Type</span>
          <span>Summary</span>
          <span className="hidden sm:inline">Who / org</span>
        </div>
        {rows.length === 0 ? (
          <div className="px-4 py-14 text-center font-inter text-sm text-ink/50">
            No interactions match these filters.
          </div>
        ) : (
          <ul className="divide-y divide-line/80">
            {rows.map(({ row, showDay, day }) => (
              <li key={row._id}>
                {showDay ? (
                  <div className="bg-cream/80 px-3 py-2 font-montserrat text-[11px] uppercase tracking-[0.12em] text-ink/45 sm:px-4">
                    {day}
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-1 px-3 py-2.5 sm:grid-cols-[92px_76px_minmax(0,1fr)_minmax(0,140px)] sm:items-start sm:gap-3 sm:px-4 sm:py-2">
                  <div className="font-mono text-[11px] leading-snug text-ink/55 sm:text-xs">
                    {formatWhen(row.occurredAt)}
                  </div>
                  <div>
                    <span className="inline-flex rounded-full border border-line bg-white px-2 py-0.5 font-montserrat text-[10px] font-medium uppercase tracking-wide text-ink/75">
                      {row.type}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-inter text-sm font-medium leading-snug text-ink">
                      {row.title}
                    </p>
                    {row.body ? (
                      <p className="mt-0.5 line-clamp-2 font-inter text-xs leading-snug text-ink/55">
                        {row.body}
                      </p>
                    ) : null}
                  </div>
                  <div className="min-w-0 font-inter text-xs text-ink/60">
                    {row.participantContacts.length > 0 ? (
                      <div className="space-y-0.5">
                        {row.participantContacts.slice(0, 3).map((p) => (
                          <Link
                            key={p.contactId}
                            href={`/people/${p.contactId}`}
                            className="block truncate font-medium text-ink underline-offset-2 hover:text-teal hover:underline"
                          >
                            {p.displayName}
                          </Link>
                        ))}
                        {row.participantContacts.length > 3 ? (
                          <span className="text-ink/40">
                            +{row.participantContacts.length - 3} more
                          </span>
                        ) : null}
                      </div>
                    ) : row.contactId ? (
                      <Link
                        href={`/people/${row.contactId}`}
                        className="font-medium text-ink underline-offset-2 hover:text-teal hover:underline"
                      >
                        {row.contactDisplayName ?? "Person"}
                      </Link>
                    ) : (
                      <span className="text-ink/40">Unlinked</span>
                    )}
                    {row.companyName ? (
                      <span className="mt-0.5 block truncate text-ink/45">
                        {row.companyName}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <LogInteractionDialog
        open={logOpen}
        onClose={() => setLogOpen(false)}
        workspaceId={workspaceId}
        fixedContactId={contactScopeId}
        fixedContactName={contactDisplayName}
        peopleOptions={peoplePick}
      />
    </div>
  );
}
