"use client";

import { api } from "@packages/backend/convex/_generated/api";
import { Id } from "@packages/backend/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface NoteDetailsProps {
  noteId: Id<"notes">;
}

const NoteDetails = ({ noteId }: NoteDetailsProps) => {
  const [isSummary, setIsSummary] = useState(false);
  const currentNote = useQuery(api.notes.getNote, { id: noteId });

  const body = !currentNote
    ? "Loading note..."
    : isSummary
      ? currentNote.summary ?? "No summary available"
      : currentNote.content;

  return (
    <section className="container py-8 sm:py-12">
      <div className="flex items-center justify-between">
        <Link
          href="/notes"
          className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/75 px-4 py-3 font-montserrat text-sm font-medium text-ink transition hover:border-ink/30"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to notes
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
        <aside className="rounded-[36px] bg-ink px-7 py-8 text-white">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-white/68">
            <Sparkles className="h-4 w-4" />
            Detail view
          </div>
          <h1 className="mt-5 font-montserrat text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
            {currentNote?.title ?? "Loading note"}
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
        </aside>

        <article className="rounded-[36px] border border-white/60 bg-white/80 px-6 py-7 shadow-[0_18px_50px_rgba(17,32,51,0.06)] sm:px-8">
          <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
            {isSummary ? "AI summary" : "Full note"}
          </p>
          <div className="mt-5 rounded-[28px] bg-cream px-5 py-5">
            <p className="font-inter text-[17px] leading-9 text-ink/82">{body}</p>
          </div>
        </article>
      </div>
    </section>
  );
};

export default NoteDetails;
