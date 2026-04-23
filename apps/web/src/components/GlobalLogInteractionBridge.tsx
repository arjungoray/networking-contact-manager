"use client";

import { api } from "@packages/backend/convex/_generated/api";
import type { Id } from "@packages/backend/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LogInteractionDialog } from "@/components/timeline/TimelineScreen";

const LOG_EVENT = "orbit:quick-action-log-interaction";

export function GlobalLogInteractionBridge() {
  const pathname = usePathname();
  const workspace = useQuery(api.onboarding.getDefaultWorkspace, {});
  const [open, setOpen] = useState(false);

  const profileContactId = useMemo((): Id<"contacts"> | undefined => {
    if (!pathname?.startsWith("/people/")) return undefined;
    const segment = pathname.slice("/people/".length).split("/")[0] ?? "";
    if (!segment || segment === "merge-dupes") return undefined;
    return segment as Id<"contacts">;
  }, [pathname]);

  const contactFromPath = useQuery(
    api.contacts.getContact,
    profileContactId ? { contactId: profileContactId } : "skip",
  );

  const people = useQuery(
    api.contacts.listPeopleIndexRows,
    workspace?.workspaceId
      ? { workspaceId: workspace.workspaceId, includeArchived: true }
      : "skip",
  );

  useEffect(() => {
    const onLog = () => setOpen(true);
    window.addEventListener(LOG_EVENT, onLog);
    return () => window.removeEventListener(LOG_EVENT, onLog);
  }, []);

  if (!workspace?.workspaceId) return null;

  const peoplePick = !people
    ? []
    : [...people]
        .sort((a, b) => a.displayName.localeCompare(b.displayName))
        .slice(0, 400)
        .map((p) => ({ _id: p._id, displayName: p.displayName }));

  const fixedFromProfile =
    contactFromPath &&
    contactFromPath.workspaceId === workspace.workspaceId
      ? {
          fixedContactId: contactFromPath._id,
          fixedContactName: contactFromPath.displayName,
        }
      : { fixedContactId: undefined, fixedContactName: undefined };

  return (
    <LogInteractionDialog
      open={open}
      onClose={() => setOpen(false)}
      workspaceId={workspace.workspaceId}
      fixedContactId={fixedFromProfile.fixedContactId}
      fixedContactName={fixedFromProfile.fixedContactName}
      peopleOptions={peoplePick}
    />
  );
}
