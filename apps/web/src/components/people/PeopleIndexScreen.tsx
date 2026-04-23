"use client";

import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Clock3,
  LayoutGrid,
  List,
  Search,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type ViewMode = "list" | "recent" | "grouped";
type GroupBy = "company" | "status";
type StatusFilter = "all" | "active" | "needs_follow_up" | "archived";
type SortField = "name" | "updated";

type PersonRow = {
  _id: Id<"contacts">;
  displayName: string;
  primaryEmail?: string;
  jobTitle?: string;
  status?: "active" | "archived" | "needs_follow_up";
  updatedAt: number;
  companyName: string | null;
  tags: Array<{ _id: Id<"tags">; name: string; color?: string }>;
};

function statusLabel(s: PersonRow["status"]) {
  if (s === "archived") return "Archived";
  if (s === "needs_follow_up") return "Needs follow-up";
  return "Active";
}

export function PeopleIndexScreen() {
  const workspace = useQuery(api.onboarding.getDefaultWorkspace, {});
  const workspaceId = workspace?.workspaceId;

  const [includeArchived, setIncludeArchived] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [groupBy, setGroupBy] = useState<GroupBy>("company");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [tagFilterId, setTagFilterId] = useState<string>("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState("Follow up");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [newTagName, setNewTagName] = useState("");
  const [applyTagId, setApplyTagId] = useState("");
  const [removeTagId, setRemoveTagId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);

  const loadArchived =
    includeArchived || statusFilter === "archived";

  const rows = useQuery(
    api.contacts.listPeopleIndexRows,
    workspaceId
      ? { workspaceId, includeArchived: loadArchived }
      : "skip",
  );
  const tags = useQuery(
    api.contacts.listWorkspaceTags,
    workspaceId ? { workspaceId } : "skip",
  );

  const applyTag = useMutation(api.contacts.bulkApplyTagToContacts);
  const removeTag = useMutation(api.contacts.bulkRemoveTagFromContacts);
  const createReminders = useMutation(api.contacts.bulkCreateRemindersForContacts);
  const createTag = useMutation(api.contacts.createWorkspaceTag);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSelected(new Set());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = search.trim().toLowerCase();
    const co = companyFilter.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && (r.status ?? "active") !== statusFilter) {
        return false;
      }
      if (tagFilterId) {
        const has = r.tags.some((t) => t._id === tagFilterId);
        if (!has) return false;
      }
      if (co && !(r.companyName ?? "").toLowerCase().includes(co)) {
        return false;
      }
      if (!q) return true;
      const blob = [
        r.displayName,
        r.primaryEmail,
        r.jobTitle,
        r.companyName,
        ...r.tags.map((t) => t.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [rows, search, statusFilter, tagFilterId, companyFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    if (viewMode === "recent") {
      copy.sort((a, b) => b.updatedAt - a.updatedAt);
      return copy;
    }
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (sortField === "updated") {
        return (a.updatedAt - b.updatedAt) * dir;
      }
      return a.displayName.localeCompare(b.displayName) * dir;
    });
    return copy;
  }, [filtered, viewMode, sortField, sortDir]);

  const grouped = useMemo(() => {
    if (viewMode !== "grouped") return null;
    const map = new Map<string, PersonRow[]>();
    for (const r of sorted) {
      const key =
        groupBy === "company"
          ? r.companyName?.trim() || "No company"
          : statusLabel(r.status);
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    const keys = [...map.keys()].sort((a, b) => a.localeCompare(b));
    return keys.map((k) => ({ key: k, items: map.get(k)! }));
  }, [sorted, viewMode, groupBy]);

  const toggleOne = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAllVisible = useCallback(() => {
    setSelected((prev) => {
      const ids = sorted.map((r) => r._id);
      const allOn = ids.length > 0 && ids.every((id) => prev.has(id));
      if (allOn) return new Set();
      return new Set(ids);
    });
  }, [sorted]);

  const selectedIds = useMemo(
    () => [...selected] as Id<"contacts">[],
    [selected],
  );

  const runApplyTag = async () => {
    if (!workspaceId || !applyTagId || selectedIds.length === 0) return;
    setBusy("tag");
    try {
      await applyTag({
        workspaceId,
        tagId: applyTagId as Id<"tags">,
        contactIds: selectedIds,
      });
    } finally {
      setBusy(null);
    }
  };

  const runRemoveTag = async () => {
    if (!workspaceId || !removeTagId || selectedIds.length === 0) return;
    setBusy("untag");
    try {
      await removeTag({
        workspaceId,
        tagId: removeTagId as Id<"tags">,
        contactIds: selectedIds,
      });
    } finally {
      setBusy(null);
    }
  };

  const runCreateTagAndApply = async () => {
    if (!workspaceId || !newTagName.trim() || selectedIds.length === 0) return;
    setBusy("newtag");
    try {
      const tagId = await createTag({
        workspaceId,
        name: newTagName.trim(),
      });
      await applyTag({
        workspaceId,
        tagId,
        contactIds: selectedIds,
      });
      setNewTagName("");
    } finally {
      setBusy(null);
    }
  };

  const runReminders = async () => {
    if (!workspaceId || !reminderDate || selectedIds.length === 0) return;
    const due = new Date(`${reminderDate}T${reminderTime}`).getTime();
    if (Number.isNaN(due)) return;
    setBusy("remind");
    try {
      await createReminders({
        workspaceId,
        contactIds: selectedIds,
        title: reminderTitle,
        dueAt: due,
      });
      setReminderOpen(false);
      setSelected(new Set());
    } finally {
      setBusy(null);
    }
  };

  if (workspace === undefined) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-montserrat text-sm text-ink/55">
        Loading workspace…
      </div>
    );
  }

  if (workspace === null) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="font-inter text-ink/70">
          No default workspace is linked to your profile yet. Finish{" "}
          <Link href="/onboarding" className="text-teal underline">
            onboarding
          </Link>{" "}
          to manage people.
        </p>
      </div>
    );
  }

  const allSelected =
    sorted.length > 0 && sorted.every((r) => selected.has(r._id));

  const renderTable = (items: PersonRow[]) => (
    <div className="overflow-x-auto rounded-2xl border border-line bg-cream/90">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-white/80 font-montserrat text-xs uppercase tracking-[0.14em] text-ink/50">
            <th className="w-10 px-2 py-2">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAllVisible}
                aria-label="Select all visible"
                className="h-3.5 w-3.5 rounded border-line accent-teal"
              />
            </th>
            <th className="px-2 py-2 font-medium">Name</th>
            <th className="px-2 py-2 font-medium">Company</th>
            <th className="px-2 py-2 font-medium">Email</th>
            <th className="px-2 py-2 font-medium">Status</th>
            <th className="px-2 py-2 font-medium">Tags</th>
            <th className="px-2 py-2 font-medium text-right">Updated</th>
          </tr>
        </thead>
        <tbody className="font-inter text-ink">
          {items.map((r) => (
            <tr
              key={r._id}
              className="border-b border-line/80 transition hover:bg-mint/25"
            >
              <td className="px-2 py-1.5 align-middle">
                <input
                  type="checkbox"
                  checked={selected.has(r._id)}
                  onChange={() => toggleOne(r._id)}
                  aria-label={`Select ${r.displayName}`}
                  className="h-3.5 w-3.5 rounded border-line accent-teal"
                />
              </td>
              <td className="px-2 py-1.5 align-middle">
                <Link
                  href={`/people/${r._id}`}
                  className="group inline-block max-w-full"
                >
                  <span className="font-medium text-ink group-hover:text-teal">
                    {r.displayName}
                  </span>
                  {r.jobTitle ? (
                    <span className="mt-0.5 block text-xs text-ink/55 group-hover:text-ink/65">
                      {r.jobTitle}
                    </span>
                  ) : null}
                </Link>
              </td>
              <td className="max-w-[160px] truncate px-2 py-1.5 align-middle text-ink/75">
                {r.companyName ?? "—"}
              </td>
              <td className="max-w-[200px] truncate px-2 py-1.5 align-middle text-ink/70">
                {r.primaryEmail ?? "—"}
              </td>
              <td className="whitespace-nowrap px-2 py-1.5 align-middle text-xs text-ink/65">
                {statusLabel(r.status)}
              </td>
              <td className="px-2 py-1.5 align-middle">
                <div className="flex flex-wrap gap-1">
                  {r.tags.length === 0 ? (
                    <span className="text-ink/40">—</span>
                  ) : (
                    r.tags.map((t) => (
                      <span
                        key={t._id}
                        className="inline-flex max-w-[120px] truncate rounded-full border border-line bg-white px-2 py-0.5 text-[11px] text-ink/80"
                        title={t.name}
                      >
                        {t.name}
                      </span>
                    ))
                  )}
                </div>
              </td>
              <td className="whitespace-nowrap px-2 py-1.5 text-right align-middle text-xs text-ink/50">
                {new Date(r.updatedAt).toLocaleDateString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="pb-28">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-montserrat text-xs uppercase tracking-[0.24em] text-ink/50">
            {workspace.workspaceName}
          </p>
          <h1 className="mt-1 font-montserrat text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
            People
          </h1>
          <p className="mt-2 max-w-2xl font-inter text-sm text-ink/65">
            Dense directory for scanning and bulk follow-up. Press{" "}
            <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-xs">
              /
            </kbd>{" "}
            to search,{" "}
            <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-xs">
              Esc
            </kbd>{" "}
            to clear selection.{" "}
            <Link
              href="/people/merge-dupes"
              className="whitespace-nowrap text-teal underline decoration-teal/40 decoration-1 underline-offset-2 hover:decoration-teal"
            >
              Review duplicate pairs
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 font-montserrat text-xs uppercase tracking-[0.12em] ${
              viewMode === "list"
                ? "border-ink bg-ink text-white"
                : "border-line bg-white/80 text-ink/70 hover:border-ink/25"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("recent")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 font-montserrat text-xs uppercase tracking-[0.12em] ${
              viewMode === "recent"
                ? "border-ink bg-ink text-white"
                : "border-line bg-white/80 text-ink/70 hover:border-ink/25"
            }`}
          >
            <Clock3 className="h-3.5 w-3.5" />
            Recent
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grouped")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 font-montserrat text-xs uppercase tracking-[0.12em] ${
              viewMode === "grouped"
                ? "border-ink bg-ink text-white"
                : "border-line bg-white/80 text-ink/70 hover:border-ink/25"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grouped
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, title, tags…"
            className="w-full rounded-2xl border border-line bg-white/90 py-2.5 pl-10 pr-3 font-inter text-sm text-ink outline-none ring-teal/30 focus:ring-2"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as StatusFilter)
          }
          className="rounded-2xl border border-line bg-white/90 px-3 py-2.5 font-inter text-sm text-ink"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="needs_follow_up">Needs follow-up</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={tagFilterId}
          onChange={(e) => setTagFilterId(e.target.value)}
          className="rounded-2xl border border-line bg-white/90 px-3 py-2.5 font-inter text-sm text-ink"
        >
          <option value="">Any tag</option>
          {(tags ?? []).map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
        <input
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          placeholder="Company contains…"
          className="min-w-[160px] rounded-2xl border border-line bg-white/90 px-3 py-2.5 font-inter text-sm text-ink"
        />
        <label className="inline-flex items-center gap-2 font-inter text-xs text-ink/65">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-line accent-teal"
          />
          Load archived
        </label>
      </div>

      {viewMode === "grouped" ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-montserrat text-xs uppercase tracking-[0.14em] text-ink/45">
            Group by
          </span>
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupBy)}
            className="rounded-xl border border-line bg-white/90 px-2 py-1.5 font-inter text-sm"
          >
            <option value="company">Company</option>
            <option value="status">Status</option>
          </select>
        </div>
      ) : null}

      {viewMode === "list" ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-montserrat text-xs uppercase tracking-[0.14em] text-ink/45">
            Sort
          </span>
          <select
            value={sortField}
            onChange={(e) => setSortField(e.target.value as SortField)}
            className="rounded-xl border border-line bg-white/90 px-2 py-1.5 font-inter text-sm"
          >
            <option value="name">Name</option>
            <option value="updated">Updated</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setSortDir((d) => (d === "asc" ? "desc" : "asc"))
            }
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-white/90 px-2 py-1.5 font-inter text-xs text-ink hover:bg-mint/30"
          >
            {sortDir === "asc" ? (
              <ArrowDownAZ className="h-3.5 w-3.5" />
            ) : (
              <ArrowUpAZ className="h-3.5 w-3.5" />
            )}
            {sortDir === "asc" ? "Ascending" : "Descending"}
          </button>
        </div>
      ) : null}

      <p className="mt-3 font-inter text-xs text-ink/45">
        Showing {sorted.length} of {rows?.length ?? 0} loaded contacts
        {selected.size > 0 ? ` · ${selected.size} selected` : ""}
      </p>

      {rows === undefined ? (
        <p className="mt-8 font-montserrat text-sm text-ink/55">Loading…</p>
      ) : sorted.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-[28px] border border-dashed border-line bg-white/50 px-6 py-14 text-center">
          <Users className="h-10 w-10 text-ink/25" />
          <p className="mt-3 font-montserrat text-lg text-ink/70">
            No people match
          </p>
          <p className="mt-1 max-w-sm font-inter text-sm text-ink/55">
            Adjust filters or add contacts from your capture flows.
          </p>
        </div>
      ) : viewMode === "grouped" && grouped ? (
        <div className="mt-6 space-y-8">
          {grouped.map(({ key, items }) => (
            <section key={key}>
              <h2 className="mb-2 font-montserrat text-sm font-semibold text-ink/80">
                {key}
                <span className="ml-2 font-inter text-xs font-normal text-ink/45">
                  ({items.length})
                </span>
              </h2>
              {renderTable(items)}
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-6">{renderTable(sorted)}</div>
      )}

      {selected.size > 0 ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-cream/95 px-4 py-3 shadow-[0_-8px_32px_rgba(17,32,51,0.08)] backdrop-blur-md">
          <div className="container flex max-h-[50vh] flex-col gap-3 overflow-y-auto lg:flex-row lg:items-center lg:justify-between">
            <p className="shrink-0 font-montserrat text-sm font-medium text-ink">
              {selected.size} selected
            </p>
            <div className="flex flex-1 flex-col flex-wrap gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <Tag className="h-4 w-4 text-ink/40" />
                <select
                  value={applyTagId}
                  onChange={(e) => setApplyTagId(e.target.value)}
                  className="max-w-[160px] rounded-xl border border-line bg-white px-2 py-1.5 font-inter text-sm"
                >
                  <option value="">Tag to add…</option>
                  {(tags ?? []).map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!applyTagId || busy !== null}
                  onClick={() => void runApplyTag()}
                  className="rounded-full bg-teal px-3 py-1.5 font-montserrat text-xs font-medium text-white disabled:opacity-40"
                >
                  Apply tag
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-line sm:border-l sm:pl-3">
                <select
                  value={removeTagId}
                  onChange={(e) => setRemoveTagId(e.target.value)}
                  className="max-w-[160px] rounded-xl border border-line bg-white px-2 py-1.5 font-inter text-sm"
                >
                  <option value="">Tag to remove…</option>
                  {(tags ?? []).map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!removeTagId || busy !== null}
                  onClick={() => void runRemoveTag()}
                  className="rounded-full border border-line bg-white px-3 py-1.5 font-montserrat text-xs font-medium text-ink disabled:opacity-40"
                >
                  Remove tag
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:border-l sm:pl-3">
                <input
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="New tag"
                  className="w-28 rounded-xl border border-line bg-white px-2 py-1.5 font-inter text-sm"
                />
                <button
                  type="button"
                  disabled={!newTagName.trim() || busy !== null}
                  onClick={() => void runCreateTagAndApply()}
                  className="rounded-full border border-ink/20 bg-ink px-3 py-1.5 font-montserrat text-xs font-medium text-white disabled:opacity-40"
                >
                  Create &amp; apply
                </button>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setReminderOpen(true)}
                className="rounded-full bg-coral px-4 py-1.5 font-montserrat text-xs font-medium text-white disabled:opacity-40"
              >
                Remind…
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="font-inter text-xs text-ink/55 underline"
              >
                Clear selection
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {reminderOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/25 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-title"
        >
          <div className="w-full max-w-md rounded-[24px] border border-line bg-cream p-6 shadow-xl">
            <h2
              id="reminder-title"
              className="font-montserrat text-lg font-semibold text-ink"
            >
              Bulk reminder
            </h2>
            <p className="mt-1 font-inter text-sm text-ink/60">
              Creates one open reminder per selected contact.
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
                disabled={!reminderDate || busy !== null}
                onClick={() => void runReminders()}
                className="rounded-full bg-teal px-4 py-2 font-montserrat text-xs font-medium text-white disabled:opacity-40"
              >
                Create reminders
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
