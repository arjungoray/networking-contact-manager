"use client";

import { api } from "@packages/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import CreateNote from "./CreateNote";
import NoteItem from "./NoteItem";

const Notes = () => {
  const [search, setSearch] = useState("");

  const allNotes = useQuery(api.notes.getNotes);
  const deleteNote = useMutation(api.notes.deleteNote);

  const finalNotes = useMemo(
    () =>
      search
        ? allNotes?.filter(
            (note) =>
              note.title.toLowerCase().includes(search.toLowerCase()) ||
              note.content.toLowerCase().includes(search.toLowerCase()),
          )
        : allNotes,
    [allNotes, search],
  );

  const noteCount = allNotes?.length ?? 0;
  const summaryCount = allNotes?.filter((note) => Boolean(note.summary)).length ?? 0;

  return (
    <section className="container py-8 sm:py-12">
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-[38px] bg-ink px-6 py-7 text-white sm:px-8 sm:py-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.24em] text-white/68">
            <Sparkles className="h-4 w-4" />
            Workspace
          </div>
          <h1 className="mt-5 font-montserrat text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            Your notes now feel like a product, not a placeholder.
          </h1>
          <p className="mt-5 max-w-2xl font-inter text-lg leading-8 text-white/72">
            Search your archive, open a note instantly, and move between raw writing and AI summaries without the usual visual clutter.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[32px] border border-white/60 bg-white/76 px-6 py-6 shadow-[0_16px_40px_rgba(17,32,51,0.06)]">
            <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
              Total notes
            </p>
            <p className="mt-4 font-montserrat text-5xl font-semibold tracking-[-0.06em] text-ink">
              {noteCount}
            </p>
          </div>
          <div className="rounded-[32px] border border-white/60 bg-white/76 px-6 py-6 shadow-[0_16px_40px_rgba(17,32,51,0.06)]">
            <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
              AI summaries
            </p>
            <p className="mt-4 font-montserrat text-5xl font-semibold tracking-[-0.06em] text-teal">
              {summaryCount}
            </p>
          </div>
          <div className="rounded-[32px] border border-white/60 bg-white/76 px-6 py-6 shadow-[0_16px_40px_rgba(17,32,51,0.06)] sm:col-span-2">
            <CreateNote />
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-[34px] border border-white/60 bg-white/78 p-4 shadow-[0_18px_44px_rgba(17,32,51,0.05)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
              Search
            </p>
            <h2 className="mt-2 font-montserrat text-3xl font-semibold tracking-[-0.05em] text-ink">
              Browse the archive
            </h2>
          </div>
          <div className="flex w-full max-w-xl items-center gap-3 rounded-full border border-line bg-surface px-5 py-4">
            <Search className="h-5 w-5 text-ink/50" />
            <input
              type="text"
              placeholder="Search titles or note content"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border-0 bg-transparent font-inter text-base text-ink placeholder:text-ink/42 focus:outline-none focus:ring-0"
            />
          </div>
        </div>

        <div className="mt-8 space-y-4">
          {allNotes === undefined ? (
            <div className="rounded-[28px] border border-dashed border-line bg-cream px-6 py-12 text-center font-inter text-ink/60">
              Loading notes...
            </div>
          ) : finalNotes && finalNotes.length > 0 ? (
            finalNotes.map((note) => (
              <NoteItem key={note._id} note={note} deleteNote={deleteNote} />
            ))
          ) : (
            <div className="rounded-[28px] border border-dashed border-line bg-cream px-6 py-12 text-center">
              <p className="font-montserrat text-3xl font-semibold tracking-[-0.05em] text-ink">
                No notes yet
              </p>
              <p className="mt-3 font-inter text-lg leading-8 text-ink/66">
                Create the first note to start using the redesigned dashboard.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Notes;
