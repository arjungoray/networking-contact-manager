import { mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Auth } from "convex/server";
import { insertAuditLog } from "./lib/audit";
import { requireWorkspaceMember } from "./lib/workspaceAccess";

async function requireUserId({ auth }: { auth: Auth }) {
  const userId = (await auth.getUserIdentity())?.subject;
  if (!userId) {
    throw new Error(
      "Authenticated user was required, but no Clerk subject was found",
    );
  }
  return userId;
}

function startOfUtcDay(t: number) {
  const d = new Date(t);
  return Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    0,
    0,
    0,
    0,
  );
}

function snoozeDueAt(
  now: number,
  preset: "tomorrow" | "in3days" | "nextweek",
) {
  const dayMs = 86400000;
  if (preset === "tomorrow") {
    const nextMorning = startOfUtcDay(now + dayMs) + 9 * 60 * 60 * 1000;
    return nextMorning > now ? nextMorning : nextMorning + dayMs;
  }
  if (preset === "in3days") {
    return startOfUtcDay(now + 3 * dayMs) + 9 * 60 * 60 * 1000;
  }
  return startOfUtcDay(now + 7 * dayMs) + 9 * 60 * 60 * 1000;
}

export const completeTask = mutation({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, { taskId }) => {
    const userId = await requireUserId(ctx);
    const task = await ctx.db.get(taskId);
    if (!task) throw new Error("Task not found");
    await requireWorkspaceMember(ctx, userId, task.workspaceId);
    if (task.status === "done" || task.status === "canceled") {
      throw new Error("Task is already closed");
    }
    const now = Date.now();
    await ctx.db.patch(taskId, {
      status: "done",
      completedAt: now,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: task.workspaceId,
      actorUserId: userId,
      action: "task.completed",
      targetType: "task",
      targetId: taskId,
    });
    return taskId;
  },
});

export const snoozeTask = mutation({
  args: {
    taskId: v.id("tasks"),
    preset: v.union(
      v.literal("tomorrow"),
      v.literal("in3days"),
      v.literal("nextweek"),
    ),
  },
  handler: async (ctx, { taskId, preset }) => {
    const userId = await requireUserId(ctx);
    const task = await ctx.db.get(taskId);
    if (!task) throw new Error("Task not found");
    await requireWorkspaceMember(ctx, userId, task.workspaceId);
    if (task.status === "done" || task.status === "canceled") {
      throw new Error("Task is already closed");
    }
    const now = Date.now();
    const dueAt = snoozeDueAt(now, preset);
    await ctx.db.patch(taskId, {
      dueAt,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: task.workspaceId,
      actorUserId: userId,
      action: "task.snoozed",
      targetType: "task",
      targetId: taskId,
      metadata: { preset: String(preset) },
    });
    return taskId;
  },
});

export const createTask = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    body: v.optional(v.string()),
    dueAt: v.optional(v.number()),
    priority: v.optional(
      v.union(v.literal("low"), v.literal("medium"), v.literal("high")),
    ),
    contactId: v.optional(v.id("contacts")),
    originNoteId: v.optional(v.id("notes")),
  },
  handler: async (
    ctx,
    { workspaceId, title, body, dueAt, priority, contactId, originNoteId },
  ) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    const t = title.trim();
    if (!t) throw new Error("Title is required");
    if (t.length > 300) throw new Error("Title is too long");

    if (contactId) {
      const c = await ctx.db.get(contactId);
      if (!c || c.workspaceId !== workspaceId) {
        throw new Error("Contact not found in this workspace");
      }
    }

    if (originNoteId) {
      const n = await ctx.db.get(originNoteId);
      if (!n || n.userId !== userId) {
        throw new Error("Note not found");
      }
      if (n.workspaceId && n.workspaceId !== workspaceId) {
        throw new Error("Note belongs to a different workspace");
      }
    }

    const now = Date.now();
    const taskId = await ctx.db.insert("tasks", {
      workspaceId,
      title: t,
      body: body?.trim() || undefined,
      status: "todo",
      dueAt,
      priority: priority ?? "medium",
      contactId,
      originNoteId,
      updatedAt: now,
    });

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "task.created",
      targetType: "task",
      targetId: taskId,
      metadata: originNoteId ? { originNoteId: String(originNoteId) } : {},
    });

    return taskId;
  },
});

export const promoteNoteToTask = mutation({
  args: {
    noteId: v.id("notes"),
    title: v.optional(v.string()),
    body: v.optional(v.string()),
    dueAt: v.optional(v.number()),
  },
  handler: async (ctx, { noteId, title, body, dueAt }) => {
    const userId = await requireUserId(ctx);
    const note = await ctx.db.get(noteId);
    if (!note || note.userId !== userId) {
      throw new Error("Note not found");
    }
    if (!note.workspaceId) {
      throw new Error(
        "Link this note to a workspace by attaching a contact or creating it from a workspace capture",
      );
    }
    await requireWorkspaceMember(ctx, userId, note.workspaceId);

    const t = (title ?? note.title).trim();
    if (!t) throw new Error("Title is required");

    const excerpt = body?.trim()
      ? body.trim()
      : note.content.slice(0, 2000) + (note.content.length > 2000 ? "…" : "");

    const now = Date.now();
    const taskId = await ctx.db.insert("tasks", {
      workspaceId: note.workspaceId,
      title: t,
      body: excerpt || undefined,
      status: "todo",
      dueAt,
      priority: "medium",
      contactId: note.contactId,
      originNoteId: noteId,
      updatedAt: now,
    });

    await insertAuditLog(ctx, {
      workspaceId: note.workspaceId,
      actorUserId: userId,
      action: "task.promoted_from_note",
      targetType: "task",
      targetId: taskId,
      metadata: { originNoteId: String(noteId) },
    });

    return taskId;
  },
});
