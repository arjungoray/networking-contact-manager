import { Id } from "@packages/backend/convex/_generated/dataModel";
import { Pin, Users } from "lucide-react";
import Link from "next/link";
import DeleteNote from "./DeleteNote";

export interface NoteProps {
  note: {
    title: string;
    content: string;
    summary?: string;
    _id: Id<"notes">;
    _creationTime: number;
    pinnedAt?: number;
    noteKind?: "freeform" | "meeting";
  };
  deleteNote: (args: { noteId: Id<"notes"> }) => Promise<unknown>;
}

const NoteItem = ({ note, deleteNote }: NoteProps) => {
  return (
    <article className="rounded-[30px] border border-line bg-cream px-5 py-5 transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(17,32,51,0.06)] sm:px-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <Link href={`/notes/${note._id}`} className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-montserrat text-xs uppercase tracking-[0.22em] text-ink/48">
            <span>{new Date(Number(note._creationTime)).toLocaleDateString()}</span>
            {note.pinnedAt ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-amber-900">
                <Pin className="h-3 w-3" />
                Pinned
              </span>
            ) : null}
            {note.noteKind === "meeting" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal/15 px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-teal">
                <Users className="h-3 w-3" />
                Meeting
              </span>
            ) : null}
          </p>
          <h3 className="mt-3 font-montserrat text-3xl font-semibold tracking-[-0.05em] text-ink">
            {note.title}
          </h3>
          <p className="mt-4 max-w-3xl font-inter text-[16px] leading-8 text-ink/68">
            {note.content.slice(0, 180)}
            {note.content.length > 180 ? "..." : ""}
          </p>
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-full bg-white px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-ink/58">
            {note.summary ? "Summary ready" : "Original only"}
          </div>
          <DeleteNote deleteAction={() => deleteNote({ noteId: note._id })} />
        </div>
      </div>
    </article>
  );
};

export default NoteItem;
