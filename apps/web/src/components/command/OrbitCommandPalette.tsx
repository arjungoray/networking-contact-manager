"use client";

import {
  createContext,
  type ReactNode,
  type SetStateAction,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { Dialog, Transition } from "@headlessui/react";
import { Command } from "cmdk";
import {
  BookOpen,
  CalendarPlus,
  Contact,
  FilePlus2,
  GitMerge,
  Home,
  Import,
  MessageCircle,
  ScrollText,
} from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { api } from "@packages/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import {
  ORBIT_ANALYTICS_EVENTS,
  searchQueryLengthBucket,
  trackOrbitEvent,
} from "@packages/analytics";
import { cn } from "@/lib/utils";
import { pushRecentSearch, readRecentSearches } from "@/lib/recentSearches";
import { SEED_CONTACTS, SEED_INTERACTIONS } from "@/lib/seedCommandEntities";

const QUICK_ACTIONS = [
  { id: "create-contact", label: "Create contact", icon: Contact, event: "orbit:quick-action-create-contact" },
  { id: "log-interaction", label: "Log interaction", icon: MessageCircle, event: "orbit:quick-action-log-interaction" },
  { id: "add-note", label: "Add note", icon: FilePlus2, event: "orbit:open-add-note" },
  { id: "create-followup", label: "Create follow-up", icon: CalendarPlus, event: "orbit:quick-action-follow-up" },
  { id: "merge-dupes", label: "Merge duplicates", icon: GitMerge, event: "orbit:quick-action-merge" },
  { id: "import", label: "Import contacts", icon: Import, event: "orbit:quick-action-import" },
] as const;

const NAV_LINKS = [
  { id: "nav-home", label: "Home", href: "/", icon: Home },
  { id: "nav-notes", label: "Notes workspace", href: "/notes", icon: BookOpen },
] as const;

type Ctx = {
  setOpen: (value: SetStateAction<boolean>) => void;
  openPalette: () => void;
};

const CommandPaletteContext = createContext<Ctx | null>(null);

function fireEvent(name: string) {
  window.dispatchEvent(new Event(name));
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);

  const onPaletteOpenChange = useCallback((value: SetStateAction<boolean>) => {
    setOpen((prev) => {
      const next = typeof value === "function" ? (value as (b: boolean) => boolean)(prev) : value;
      if (next && !prev) {
        setSession((s) => s + 1);
      }
      return next;
    });
  }, []);

  const value: Ctx = {
    setOpen: onPaletteOpenChange,
    openPalette: () => {
      setOpen((p) => {
        if (!p) {
          setSession((s) => s + 1);
        }
        return true;
      });
    },
  };

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      <OrbitCommandPaletteDialog key={session} open={open} onOpenChange={onPaletteOpenChange} />
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx) {
    throw new Error("useCommandPalette must be used under CommandPaletteProvider");
  }
  return ctx;
}

function OrbitCommandPaletteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (value: SetStateAction<boolean>) => void;
}) {
  const [search, setSearch] = useState("");
  const [actionHint, setActionHint] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const notes = useQuery(api.notes.getNotes) ?? undefined;

  const recents = open ? readRecentSearches() : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "k" && e.key !== "K") return;
      if (!e.metaKey && !e.ctrlKey) return;
      e.preventDefault();
      onOpenChange((prev) => !prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  const hint = useCallback((message: string) => {
    setActionHint(message);
    window.setTimeout(() => setActionHint(null), 3200);
  }, []);

  const goNotesIfNeeded = useCallback(
    (after?: () => void) => {
      if (pathname !== "/notes" && !pathname?.startsWith("/notes/")) {
        router.push("/notes");
      }
      window.setTimeout(() => after?.(), 0);
    },
    [pathname, router],
  );

  const onSelect = useCallback(
    (id: string) => {
      const [kind, key] = id.split(":", 2) as [string, string | undefined];
      const q = search.trim();
      if (q.length) {
        pushRecentSearch(q);
        trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.SEARCH_COMMAND_PALETTE, {
          surface: "web",
          query_length_bucket: searchQueryLengthBucket(q.length),
        });
      }

      if (kind === "action" && key) {
        const a = QUICK_ACTIONS.find((x) => x.id === key);
        if (a) {
          trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.QUICK_ACTION_INVOKED, {
            surface: "web",
            action_id: a.id,
          });
          if (a.id === "log-interaction") {
            trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.CREATION_INTERACTION, {
              surface: "web",
              source: "command_palette",
            });
          }
          if (a.id === "add-note") {
            goNotesIfNeeded(() => fireEvent("orbit:open-add-note"));
            hint("Opening new note");
          } else if (a.id === "log-interaction") {
            fireEvent(a.event);
            hint("Opening log interaction");
          } else if (a.id === "merge-dupes") {
            router.push("/people/merge-dupes");
            hint("Opening merge review");
          } else {
            goNotesIfNeeded(() => {
              fireEvent(a.event);
              hint(`${a.label} — connect flows from upcoming CRM work`);
            });
          }
        }
        onOpenChange(false);
        return;
      }

      if (kind === "nav" && key) {
        const n = NAV_LINKS.find((x) => x.id === key);
        if (n) {
          trackOrbitEvent(ORBIT_ANALYTICS_EVENTS.NAV_COMMAND, {
            surface: "web",
            href: n.href,
          });
          router.push(n.href);
          hint(n.label);
        }
        onOpenChange(false);
        return;
      }

      if (kind === "recent" && key) {
        setSearch(key);
        return;
      }

      if (kind === "note" && key) {
        const noteId = key as Id<"notes">;
        router.push(`/notes/${noteId}`);
        onOpenChange(false);
        hint("Opening note");
        return;
      }

      if (kind === "contact" && key) {
        const c = SEED_CONTACTS.find((x) => x.id === key);
        hint(c ? `Contact: ${c.name} (index sync: ENG-30)` : "Contact");
        onOpenChange(false);
        return;
      }

      if (kind === "interaction" && key) {
        const i = SEED_INTERACTIONS.find((x) => x.id === key);
        hint(i ? `${i.title} (timeline: ENG-30)` : "Interaction");
        onOpenChange(false);
        return;
      }
    },
    [goNotesIfNeeded, hint, onOpenChange, router, search],
  );

  const valueForNote = (title: string, content: string) => `${title} ${content}`.trim();

  const hasNotes = (notes?.length ?? 0) > 0;

  const listClass = cn(
    "max-h-[min(64vh,420px)] overflow-y-auto p-1",
    "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-montserrat [&_[cmdk-group-heading]]:text-[0.65rem] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.2em] [&_[cmdk-group-heading]]:text-ink/40",
  );

  const itemClass = cn(
    "group flex w-full cursor-pointer select-none items-center gap-3 rounded-2xl px-3 py-2.5 font-inter text-sm text-ink",
    "data-[selected=true]:bg-ink/6 aria-selected:bg-ink/6",
  );

  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog as="div" className="relative z-[100]" onClose={() => onOpenChange(false)}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-[rgba(17,32,51,0.48)] transition-opacity" aria-hidden />
        </Transition.Child>

        <div className="fixed inset-0 z-[101] flex items-start justify-center overflow-y-auto p-4 sm:p-6">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0 scale-[0.98] translate-y-1"
            enterTo="opacity-100 scale-100 translate-y-0"
            leave="ease-in duration-150"
            leaveFrom="opacity-100 scale-100 translate-y-0"
            leaveTo="opacity-0 scale-[0.98] translate-y-1"
          >
            <Dialog.Panel className="mt-[8vh] w-full max-w-xl">
              <Command
                className="overflow-hidden rounded-[32px] border border-white/60 bg-[#fff8ef] shadow-[0_30px_90px_rgba(17,32,51,0.18)]"
                label="Orbit command palette"
                shouldFilter
              >
                <div className="border-b border-line/80 px-4 py-3">
                  <p className="font-montserrat text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ink/45">
                    Search &amp; quick actions
                  </p>
                  <div className="mt-2 flex items-center gap-2 rounded-2xl border border-line/90 bg-surface/80 px-3 py-2.5">
                    <ScrollText className="h-4 w-4 shrink-0 text-ink/35" aria-hidden />
                    <Command.Input
                      value={search}
                      onValueChange={setSearch}
                      placeholder="Search people, notes, and actions…"
                      className="w-full min-w-0 border-0 bg-transparent font-inter text-base text-ink placeholder:text-ink/32 focus:ring-0 focus:outline-hidden"
                    />
                  </div>
                </div>
                {actionHint && (
                  <p className="border-b border-line/50 px-4 py-2 font-inter text-xs text-teal" role="status">
                    {actionHint}
                  </p>
                )}

                <Command.List className={listClass}>
                  <Command.Empty className="px-3 py-8 text-center font-inter text-sm text-ink/45">
                    No matches. Try a person&apos;s name, a note title, or an action.
                  </Command.Empty>

                  <Command.Group heading="Quick actions">
                    {QUICK_ACTIONS.map((a) => {
                      const Icon = a.icon;
                      return (
                        <Command.Item
                          key={a.id}
                          value={`action ${a.label} ${a.id}`.toLowerCase()}
                          keywords={["action", a.label, a.id]}
                          onSelect={() => onSelect(`action:${a.id}`)}
                          className={itemClass}
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/5 text-ink/70">
                            <Icon className="h-4 w-4" aria-hidden />
                          </span>
                          <span className="flex-1 text-left font-medium">{a.label}</span>
                          <span className="text-[0.7rem] text-ink/35">Action</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>

                  {recents.length > 0 && (
                    <Command.Group heading="Recent searches">
                      {recents.map((r) => (
                        <Command.Item
                          key={r}
                          value={`recent ${r}`.toLowerCase()}
                          keywords={["recent", r]}
                          onSelect={() => onSelect(`recent:${r}`)}
                          className={itemClass}
                        >
                          <span className="flex-1 text-left text-ink/85">{r}</span>
                          <span className="text-[0.7rem] text-ink/35">Recent</span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}

                  {hasNotes && (
                    <Command.Group heading="Notes">
                      {notes?.map((n) => {
                        const v = valueForNote(n.title, n.content);
                        return (
                          <Command.Item
                            key={n._id}
                            value={v}
                            keywords={[n.title, n.content.slice(0, 200)]}
                            onSelect={() => onSelect(`note:${n._id}`)}
                            className={itemClass}
                          >
                            <span className="line-clamp-1 flex-1 text-left font-medium">{n.title}</span>
                            <span className="text-[0.7rem] text-ink/35">Note</span>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                  )}

                  <Command.Group heading="Contacts (preview)">
                    {SEED_CONTACTS.map((c) => (
                      <Command.Item
                        key={c.id}
                        value={`${c.name} ${c.detail} contact`}
                        keywords={[c.name, c.detail, "person"]}
                        onSelect={() => onSelect(`contact:${c.id}`)}
                        className={itemClass}
                      >
                        <span className="line-clamp-1 flex-1 text-left">
                          <span className="font-medium">{c.name}</span>
                          <span className="text-ink/45"> · {c.detail}</span>
                        </span>
                        <span className="text-[0.7rem] text-ink/35">Contact</span>
                      </Command.Item>
                    ))}
                  </Command.Group>

                  <Command.Group heading="Interactions (preview)">
                    {SEED_INTERACTIONS.map((i) => (
                      <Command.Item
                        key={i.id}
                        value={`${i.title} ${i.detail} interaction log`}
                        keywords={[i.title, i.detail, "meeting", "call"]}
                        onSelect={() => onSelect(`interaction:${i.id}`)}
                        className={itemClass}
                      >
                        <span className="line-clamp-1 flex-1 text-left text-sm">{i.title}</span>
                        <span className="text-[0.7rem] text-ink/35">Log</span>
                      </Command.Item>
                    ))}
                  </Command.Group>

                  <Command.Group heading="Go to">
                    {NAV_LINKS.map((n) => {
                      const Icon = n.icon;
                      return (
                        <Command.Item
                          key={n.id}
                          value={`${n.label} page ${n.href} navigation`.trim()}
                          keywords={["go", n.label, n.href, n.href === "/" ? "home" : "notes", "root"]}
                          onSelect={() => onSelect(`nav:${n.id}`)}
                          className={itemClass}
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/5 text-ink/70">
                            <Icon className="h-4 w-4" aria-hidden />
                          </span>
                          <span className="flex-1 text-left font-medium">{n.label}</span>
                          <span className="text-[0.7rem] text-ink/35">Page</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                </Command.List>

                <div className="border-t border-line/50 px-4 py-2.5">
                  <p className="text-center font-inter text-xs text-ink/38">
                    <kbd className="rounded border border-line bg-surface/80 px-1.5 font-sans text-ink/50">esc</kbd> to
                    close ·{" "}
                    <kbd className="rounded border border-line bg-surface/80 px-1.5 font-sans text-ink/50">↑</kbd>{" "}
                    <kbd className="rounded border border-line bg-surface/80 px-1.5 font-sans text-ink/50">↓</kbd> to move
                  </p>
                </div>
              </Command>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  );
}

export function OrbitCommandPaletteButton({ className }: { className?: string }) {
  const { openPalette } = useCommandPalette();
  return (
    <button
      type="button"
      onClick={openPalette}
      className={cn(
        "font-montserrat text-[0.65rem] font-medium uppercase tracking-[0.18em] text-ink/45 transition hover:text-ink/70",
        className,
      )}
      title="Command palette (⌘K or Ctrl+K)"
    >
      <span className="sm:hidden">Search</span>
      <kbd className="hidden rounded-md border border-line bg-surface/90 px-1.5 py-0.5 text-[0.6rem] font-sans text-ink/50 sm:inline">
        {typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
