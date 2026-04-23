import { mutation, query, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { type Auth } from "convex/server";
import { internal } from "./_generated/api";
import { defaultWorkspaceIdForUser, insertAuditLog } from "./lib/audit";
import { requireWorkspaceMember } from "./lib/workspaceAccess";

const meetingTemplateValidator = v.object({
  attendees: v.optional(v.string()),
  agenda: v.optional(v.string()),
  decisions: v.optional(v.string()),
  followUps: v.optional(v.string()),
});

const noteKindValidator = v.union(
  v.literal("freeform"),
  v.literal("meeting"),
);

function composeNoteTextForSummary(
  content: string,
  meetingTemplate?: {
    attendees?: string;
    agenda?: string;
    decisions?: string;
    followUps?: string;
  } | null,
) {
  if (!meetingTemplate) return content;
  const parts = [
    content.trim(),
    meetingTemplate.attendees
      ? `Attendees:\n${meetingTemplate.attendees}`
      : "",
    meetingTemplate.agenda ? `Agenda:\n${meetingTemplate.agenda}` : "",
    meetingTemplate.decisions
      ? `Decisions:\n${meetingTemplate.decisions}`
      : "",
    meetingTemplate.followUps
      ? `Follow-ups:\n${meetingTemplate.followUps}`
      : "",
  ].filter((p) => p.length > 0);
  return parts.join("\n\n");
}

export async function getUserId({ auth }: { auth: Auth }) {
  return (await auth.getUserIdentity())?.subject ?? null;
}

async function requireUserId({ auth }: { auth: Auth }) {
  const userId = await getUserId({ auth });
  if (userId) return userId;

  throw new Error(
    "Authenticated user was required, but no Clerk subject was found",
  );
}

// Get all notes for a specific user
export const getNotes = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) return [];

    const rows = await ctx.db
      .query("notes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .take(100);
    return [...rows].sort((a, b) => {
      const pa = a.pinnedAt ?? 0;
      const pb = b.pinnedAt ?? 0;
      if (pa !== pb) return pb - pa;
      return b._creationTime - a._creationTime;
    });
  },
});

// Get note for a specific note
export const getNote = query({
  args: {
    id: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id } = args;
    if (!id) return null;

    const normalizedId = ctx.db.normalizeId("notes", id);
    if (!normalizedId) return null;

    const userId = await getUserId(ctx);
    if (!userId) return null;

    const note = await ctx.db.get(normalizedId);
    if (!note || note.userId !== userId) return null;

    return note;
  },
});

async function resolveLinkedNoteTargets(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  contactId: Id<"contacts"> | undefined,
  interactionId: Id<"interactions"> | undefined,
) {
  let resolvedContactId = contactId;
  if (interactionId) {
    const row = await ctx.db.get(interactionId);
    if (!row || row.workspaceId !== workspaceId) {
      throw new Error("Interaction not found in this workspace");
    }
    if (
      resolvedContactId &&
      row.contactId &&
      resolvedContactId !== row.contactId
    ) {
      throw new Error("Contact does not match this interaction");
    }
    if (row.contactId) {
      resolvedContactId = row.contactId;
    }
  }

  if (resolvedContactId) {
    const c = await ctx.db.get(resolvedContactId);
    if (!c || c.workspaceId !== workspaceId) {
      throw new Error("Contact not found in this workspace");
    }
  }
  return resolvedContactId;
}

// Create a new note for a user
export const createNote = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    isSummary: v.boolean(),
    workspaceId: v.optional(v.id("workspaces")),
    contactId: v.optional(v.id("contacts")),
    interactionId: v.optional(v.id("interactions")),
    noteKind: v.optional(noteKindValidator),
    meetingTemplate: v.optional(meetingTemplateValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const {
      title,
      content,
      isSummary,
      workspaceId: widArg,
      contactId,
      interactionId,
      noteKind,
      meetingTemplate,
    } = args;

    const t = title.trim();
    const body = content.trim();
    if (!t) throw new Error("Title is required");
    if (!body) throw new Error("Content is required");
    if (t.length > 200) throw new Error("Title is too long");

    const kind = noteKind ?? "freeform";

    const now = Date.now();
    let workspaceId = widArg;
    let resolvedContactId: Id<"contacts"> | undefined;
    let resolvedInteractionId = interactionId;

    if (workspaceId) {
      await requireWorkspaceMember(ctx, userId, workspaceId);
      resolvedContactId = await resolveLinkedNoteTargets(
        ctx,
        workspaceId,
        contactId,
        interactionId,
      );
    } else if (contactId || interactionId) {
      throw new Error(
        "workspaceId is required when linking a contact or interaction",
      );
    }

    const noteId = await ctx.db.insert("notes", {
      userId,
      title: t,
      content: body,
      noteKind: kind,
      ...(kind === "meeting"
        ? { meetingTemplate: meetingTemplate ?? {} }
        : meetingTemplate
          ? { meetingTemplate }
          : {}),
      ...(workspaceId ? { workspaceId } : {}),
      ...(resolvedContactId ? { contactId: resolvedContactId } : {}),
      ...(resolvedInteractionId ? { interactionId: resolvedInteractionId } : {}),
      updatedAt: now,
      updatedByUserId: userId,
    });

    const summarySource = composeNoteTextForSummary(
      body,
      kind === "meeting" ? (meetingTemplate ?? {}) : meetingTemplate,
    );

    const auditWs =
      workspaceId ?? (await defaultWorkspaceIdForUser(ctx, userId));
    if (auditWs) {
      await insertAuditLog(ctx, {
        workspaceId: auditWs,
        actorUserId: userId,
        action: isSummary ? "note.created_with_ai_summary" : "note.created",
        targetType: "note",
        targetId: noteId,
        metadata: {
          isSummary: isSummary ? "true" : "false",
          noteKind: kind,
        },
      });
    }

    if (isSummary) {
      await ctx.scheduler.runAfter(0, internal.openai.summary, {
        id: noteId,
        title: t,
        content: summarySource,
      });
    }

    return noteId;
  },
});

/**
 * Creates a note scoped to a workspace with optional contact / interaction links.
 * Used by Today and other surfaces so users can capture without leaving the queue.
 */
export const createLinkedNote = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    content: v.string(),
    contactId: v.optional(v.id("contacts")),
    interactionId: v.optional(v.id("interactions")),
    isSummary: v.boolean(),
    noteKind: v.optional(noteKindValidator),
    meetingTemplate: v.optional(meetingTemplateValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const {
      workspaceId,
      title,
      content,
      contactId,
      interactionId,
      isSummary,
      noteKind,
      meetingTemplate,
    } = args;
    await requireWorkspaceMember(ctx, userId, workspaceId);

    const resolvedContactId = await resolveLinkedNoteTargets(
      ctx,
      workspaceId,
      contactId,
      interactionId,
    );

    const t = title.trim();
    const body = content.trim();
    if (!t) throw new Error("Title is required");
    if (!body) throw new Error("Content is required");
    if (t.length > 200) throw new Error("Title is too long");

    const kind = noteKind ?? "freeform";
    const now = Date.now();
    const noteId = await ctx.db.insert("notes", {
      userId,
      title: t,
      content: body,
      noteKind: kind,
      ...(kind === "meeting"
        ? { meetingTemplate: meetingTemplate ?? {} }
        : meetingTemplate
          ? { meetingTemplate }
          : {}),
      workspaceId,
      contactId: resolvedContactId,
      interactionId,
      updatedAt: now,
      updatedByUserId: userId,
    });

    const summarySource = composeNoteTextForSummary(
      body,
      kind === "meeting" ? (meetingTemplate ?? {}) : meetingTemplate,
    );

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: isSummary ? "note.created_with_ai_summary" : "note.created",
      targetType: "note",
      targetId: noteId,
      metadata: {
        isSummary: isSummary ? "true" : "false",
        linked: interactionId ? "interaction" : resolvedContactId ? "contact" : "none",
        noteKind: kind,
      },
    });

    if (isSummary) {
      await ctx.scheduler.runAfter(0, internal.openai.summary, {
        id: noteId,
        title: t,
        content: summarySource,
      });
    }

    return noteId;
  },
});

export const updateNote = mutation({
  args: {
    noteId: v.id("notes"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    noteKind: v.optional(noteKindValidator),
    meetingTemplate: v.optional(meetingTemplateValidator),
  },
  handler: async (ctx, { noteId, title, content, noteKind, meetingTemplate }) => {
    const userId = await requireUserId(ctx);
    const note = await ctx.db.get(noteId);
    if (!note || note.userId !== userId) {
      throw new Error("Note not found");
    }
    const now = Date.now();
    const patch: Partial<Doc<"notes">> = {
      updatedAt: now,
      updatedByUserId: userId,
    };
    if (title !== undefined) {
      const t = title.trim();
      if (!t) throw new Error("Title is required");
      if (t.length > 200) throw new Error("Title is too long");
      patch.title = t;
    }
    if (content !== undefined) {
      const b = content.trim();
      if (!b) throw new Error("Content is required");
      patch.content = b;
    }
    if (noteKind !== undefined) {
      patch.noteKind = noteKind;
      if (noteKind === "meeting" && meetingTemplate === undefined) {
        patch.meetingTemplate = note.meetingTemplate ?? {};
      }
      if (noteKind === "freeform") {
        patch.meetingTemplate = undefined;
      }
    }
    if (meetingTemplate !== undefined) {
      patch.meetingTemplate = meetingTemplate;
    }
    await ctx.db.patch(noteId, patch);

    const workspaceId =
      note.workspaceId ?? (await defaultWorkspaceIdForUser(ctx, userId));
    if (workspaceId) {
      await insertAuditLog(ctx, {
        workspaceId,
        actorUserId: userId,
        action: "note.updated",
        targetType: "note",
        targetId: noteId,
      });
    }

    return noteId;
  },
});

export const setNotePinned = mutation({
  args: {
    noteId: v.id("notes"),
    pinned: v.boolean(),
  },
  handler: async (ctx, { noteId, pinned }) => {
    const userId = await requireUserId(ctx);
    const note = await ctx.db.get(noteId);
    if (!note || note.userId !== userId) {
      throw new Error("Note not found");
    }
    const now = Date.now();
    await ctx.db.patch(noteId, {
      pinnedAt: pinned ? now : undefined,
      updatedAt: now,
      updatedByUserId: userId,
    });

    const workspaceId =
      note.workspaceId ?? (await defaultWorkspaceIdForUser(ctx, userId));
    if (workspaceId) {
      await insertAuditLog(ctx, {
        workspaceId,
        actorUserId: userId,
        action: pinned ? "note.pinned" : "note.unpinned",
        targetType: "note",
        targetId: noteId,
      });
    }

    return noteId;
  },
});

export const deleteNote = mutation({
  args: {
    noteId: v.id("notes"),
  },
  handler: async (ctx, { noteId }) => {
    const userId = await requireUserId(ctx);
    const note = await ctx.db.get(noteId);

    if (!note) throw new Error(`Note '${noteId}' could not be found`);

    if (note.userId !== userId)
      throw new Error(`User '${userId}' cannot delete note '${noteId}'`);

    const workspaceId =
      note.workspaceId ?? (await defaultWorkspaceIdForUser(ctx, userId));
    if (workspaceId) {
      await insertAuditLog(ctx, {
        workspaceId,
        actorUserId: userId,
        action: "note.deleted",
        targetType: "note",
        targetId: noteId,
      });
    }

    await ctx.db.delete(noteId);
  },
});
