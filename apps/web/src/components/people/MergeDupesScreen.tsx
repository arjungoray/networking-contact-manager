"use client";

import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeftRight, GitMerge } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Candidate = {
  aId: Id<"contacts">;
  bId: Id<"contacts">;
  score: number;
  reasons: string[];
  aName: string;
  bName: string;
};

function FieldRow({
  label,
  left,
  right,
}: {
  label: string;
  left: string;
  right: string;
}) {
  const l = left.trim() || "—";
  const r = right.trim() || "—";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-line/60 py-2.5 last:border-0 sm:grid-cols-[100px_1fr_1fr] sm:gap-4">
      <div className="col-span-2 text-[0.65rem] font-montserrat uppercase tracking-[0.2em] text-ink/45 sm:col-span-1 sm:pt-0.5">
        {label}
      </div>
      <p className="min-w-0 break-words font-inter text-sm text-ink/90 sm:text-right">{l}</p>
      <p className="min-w-0 break-words font-inter text-sm text-ink/90 sm:text-left">{r}</p>
    </div>
  );
}

export function MergeDupesScreen() {
  const workspace = useQuery(api.onboarding.getDefaultWorkspace, {});
  const workspaceId = workspace?.workspaceId;

  const candidatesQ = useQuery(
    api.dedupe.listLikelyDuplicatePairs,
    workspaceId ? { workspaceId, limit: 40 } : "skip",
  );
  const candidates: Candidate[] = useMemo(
    () => (candidatesQ?.candidates ?? []) as Candidate[],
    [candidatesQ],
  );

  const [selected, setSelected] = useState<Candidate | null>(null);
  const [survivorId, setSurvivorId] = useState<Id<"contacts"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const detail = useQuery(
    api.dedupe.getDuplicatePairDetail,
    workspaceId && selected
      ? {
          workspaceId,
          contactAId: selected.aId,
          contactBId: selected.bId,
        }
      : "skip",
  );

  const merge = useMutation(api.dedupe.mergeContacts);

  useEffect(() => {
    if (!detail) return;
    setSurvivorId(detail.suggestedSurvivor);
  }, [detail, selected?.aId, selected?.bId]);

  const onPick = useCallback((c: Candidate) => {
    setSelected(c);
    setError(null);
    setDoneMsg(null);
    setSurvivorId(null);
  }, []);

  const swap = useCallback(() => {
    if (!selected) return;
    setSurvivorId((s) => {
      if (s === selected.aId) return selected.bId;
      return selected.aId;
    });
  }, [selected]);

  const onMerge = async () => {
    if (!workspaceId || !selected || !survivorId) return;
    setBusy(true);
    setError(null);
    setDoneMsg(null);
    const drop = survivorId === selected.aId ? selected.bId : selected.aId;
    try {
      await merge({ workspaceId, survivorId, dropId: drop });
      setDoneMsg("Merged. Related notes, tasks, and reminders were moved to the kept profile.");
      setSelected(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Merge failed");
    } finally {
      setBusy(false);
    }
  };

  if (!workspace) {
    return (
      <p className="font-inter text-sm text-ink/60">Loading workspace…</p>
    );
  }

  const a = detail?.contacts.a;
  const b = detail?.contacts.b;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="font-montserrat text-xs uppercase tracking-[0.24em] text-ink/50">
          {workspace.workspaceName}
        </p>
        <h1 className="mt-1 font-montserrat text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
          Merge review
        </h1>
        <p className="mt-2 max-w-2xl font-inter text-sm text-ink/65">
          We score likely duplicates from email, phone, LinkedIn, import IDs, and name
          similarity. Review side by side, choose which record to keep, and merge. Provenance
          is preserved on the kept contact.
        </p>
        <p className="mt-2 font-inter text-xs text-ink/50">
          <Link href="/people" className="text-teal hover:underline">
            ← Back to People
          </Link>
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-coral/40 bg-coral/5 px-4 py-3 font-inter text-sm text-ink">
          {error}
        </div>
      ) : null}
      {doneMsg ? (
        <div className="rounded-2xl border border-teal/40 bg-teal/5 px-4 py-3 font-inter text-sm text-ink">
          {doneMsg}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,280px)_1fr]">
        <div className="glass-panel rounded-3xl border border-line bg-white/80 p-4">
          <h2 className="font-montserrat text-xs font-semibold uppercase tracking-[0.2em] text-ink/45">
            Suggested pairs
          </h2>
          {candidates.length === 0 ? (
            <p className="mt-3 font-inter text-sm text-ink/55">
              No likely duplicates in this workspace yet. Add contacts with the same email or
              phone to test scoring.
            </p>
          ) : (
            <ul className="mt-3 flex max-h-[60vh] flex-col gap-1.5 overflow-y-auto pr-1">
              {candidates.map((c) => {
                const active =
                  selected &&
                  c.aId === selected.aId &&
                  c.bId === selected.bId;
                return (
                  <li key={`${c.aId}-${c.bId}`}>
                    <button
                      type="button"
                      onClick={() => onPick(c)}
                      className={`w-full rounded-2xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-ink bg-ink/5"
                          : "border-line/80 bg-white/50 hover:border-ink/20"
                      }`}
                    >
                      <p className="truncate font-inter text-sm font-medium text-ink">
                        {c.aName} · {c.bName}
                      </p>
                      <p className="mt-1 line-clamp-1 font-montserrat text-[0.6rem] uppercase tracking-[0.12em] text-ink/45">
                        {Math.round(c.score * 100) / 100} match · {c.reasons.slice(0, 2).join(" · ")}
                        {c.reasons.length > 2 ? "…" : ""}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          {!selected || !a || !b ? (
            <div className="glass-panel rounded-3xl border border-dashed border-line bg-white/50 p-8 text-center font-inter text-sm text-ink/50">
              Select a pair to compare fields.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-montserrat text-xs uppercase tracking-[0.2em] text-ink/50">
                  Score {Math.round((detail?.score ?? 0) * 100) / 100}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={swap}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-white/90 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.12em] text-ink/80 transition hover:border-ink/20"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Swap kept
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onMerge}
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-montserrat text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-teal disabled:opacity-50"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    {busy ? "Merging…" : "Merge into kept"}
                  </button>
                </div>
              </div>
              <p className="font-inter text-xs text-ink/55">
                <span className="font-medium text-ink/80">Kept profile: </span>
                {survivorId === a._id ? a.displayName : b.displayName}
                {" — "}
                the other contact is removed after references are moved.
              </p>
              <div className="glass-panel rounded-3xl border border-line bg-white/80 p-4 sm:p-6">
                <div className="mb-4 grid grid-cols-2 gap-2 border-b border-line/70 pb-4 sm:grid-cols-[1fr_auto_1fr]">
                  <div className="text-center sm:text-left">
                    <p className="font-montserrat text-[0.6rem] uppercase tracking-[0.2em] text-ink/45">
                      {survivorId === a._id ? "Kept" : "Merged away"}
                    </p>
                    <p className="mt-0.5 font-montserrat text-sm font-medium text-ink">
                      {a.displayName}
                    </p>
                  </div>
                  <div className="hidden w-8 sm:block" />
                  <div className="text-center sm:text-right">
                    <p className="font-montserrat text-[0.6rem] uppercase tracking-[0.2em] text-ink/45">
                      {survivorId === b._id ? "Kept" : "Merged away"}
                    </p>
                    <p className="mt-0.5 font-montserrat text-sm font-medium text-ink">
                      {b.displayName}
                    </p>
                  </div>
                </div>
                <div>
                  <FieldRow
                    label="Email"
                    left={a.primaryEmail ?? ""}
                    right={b.primaryEmail ?? ""}
                  />
                  <FieldRow
                    label="Phone"
                    left={a.primaryPhone ?? ""}
                    right={b.primaryPhone ?? ""}
                  />
                  <FieldRow label="Title" left={a.jobTitle ?? ""} right={b.jobTitle ?? ""} />
                  <FieldRow
                    label="LinkedIn"
                    left={a.linkedinUrl ?? ""}
                    right={b.linkedinUrl ?? ""}
                  />
                  <FieldRow
                    label="X / Twitter"
                    left={a.twitterHandle ?? ""}
                    right={b.twitterHandle ?? ""}
                  />
                </div>
                {a.source || b.source ? (
                  <div className="mt-4 rounded-2xl border border-line/80 bg-ink/4 px-3 py-2 font-inter text-xs text-ink/70">
                    <span className="font-montserrat text-[0.6rem] uppercase tracking-[0.15em] text-ink/40">
                      Source
                    </span>
                    <p className="mt-1 break-words">
                      {(a.source?.ref || b.source?.ref) && (
                        <>
                          Ref: {a.source?.ref ?? b.source?.ref}
                          <br />
                        </>
                      )}
                      After merge, provenance is combined in the record we keep.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
