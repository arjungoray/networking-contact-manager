import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { type Auth, type UserIdentity } from "convex/server";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { isNoteOwner, ownerKeys } from "./lib/auth";
import { getOrCreatePersonalWorkspaceId, workspaceIdsForIdentity } from "./workspaces";

export async function getUserId({ auth }: { auth: Auth }) {
  return (await auth.getUserIdentity())?.subject ?? null;
}

async function requireIdentity({ auth }: { auth: Auth }) {
  const identity = await auth.getUserIdentity();
  if (!identity?.tokenIdentifier) {
    throw new Error(
      "Authenticated user was required, but no Clerk identity was found",
    );
  }
  return identity;
}

async function canAccessNoteRow(
  ctx: QueryCtx,
  identity: UserIdentity,
  note: Doc<"notes">,
) {
  if (note.workspaceId !== undefined) {
    const allowed = await workspaceIdsForIdentity(ctx, identity.tokenIdentifier);
    return allowed.some((id) => id === note.workspaceId);
  }
  return isNoteOwner(identity, note.userId);
}

export const getNotes = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity?.tokenIdentifier) return [];

    const workspaceIds = await workspaceIdsForIdentity(
      ctx,
      identity.tokenIdentifier,
    );
    const byId = new Map<string, Doc<"notes">>();

    for (const wid of workspaceIds) {
      const chunk = await ctx.db
        .query("notes")
        .withIndex("by_workspaceId", (q) => q.eq("workspaceId", wid))
        .order("desc")
        .collect();
      for (const row of chunk) {
        byId.set(row._id, row);
      }
    }

    for (const userId of ownerKeys(identity)) {
      const legacy = await ctx.db
        .query("notes")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .collect();
      for (const row of legacy) {
        if (row.workspaceId === undefined) {
          byId.set(row._id, row);
        }
      }
    }

    return [...byId.values()]
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, 100);
  },
});

export const getNote = query({
  args: {
    id: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id } = args;
    if (!id) return null;

    const normalizedId = ctx.db.normalizeId("notes", id);
    if (!normalizedId) return null;

    const identity = await ctx.auth.getUserIdentity();
    if (!identity?.tokenIdentifier) return null;

    const note = await ctx.db.get(normalizedId);
    if (!note) return null;

    const allowed = await canAccessNoteRow(ctx, identity, note);
    if (!allowed) return null;

    return note;
  },
});

export const createNote = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    isSummary: v.boolean(),
  },
  handler: async (ctx, { title, content, isSummary }) => {
    const identity = await requireIdentity(ctx);
    const workspaceId = await getOrCreatePersonalWorkspaceId(ctx);
    const noteId = await ctx.db.insert("notes", {
      userId: identity.tokenIdentifier,
      workspaceId,
      title,
      content,
    });

    if (isSummary) {
      await ctx.scheduler.runAfter(0, internal.openai.summary, {
        id: noteId,
        title,
        content,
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
    const identity = await requireIdentity(ctx);
    const note = await ctx.db.get(noteId);

    if (!note) throw new Error(`Note '${noteId}' could not be found`);

    const allowed = await canAccessNoteRow(ctx, identity, note);
    if (!allowed) {
      throw new Error(`User cannot delete note '${noteId}'`);
    }

    await ctx.db.delete(noteId);
  },
});
