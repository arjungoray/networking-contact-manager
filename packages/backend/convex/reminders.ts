import { mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Auth } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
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

function snoozeDueAt(now: number, preset: "tomorrow" | "in3days" | "nextweek") {
  const dayMs = 86400000;
  if (preset === "tomorrow") {
    const nextMorning =
      startOfUtcDay(now + dayMs) + 9 * 60 * 60 * 1000;
    return nextMorning > now ? nextMorning : nextMorning + dayMs;
  }
  if (preset === "in3days") {
    return startOfUtcDay(now + 3 * dayMs) + 9 * 60 * 60 * 1000;
  }
  return startOfUtcDay(now + 7 * dayMs) + 9 * 60 * 60 * 1000;
}

const sourceProvenanceValidator = v.object({
  type: v.string(),
  ref: v.optional(v.string()),
  detail: v.optional(v.string()),
  capturedAt: v.optional(v.number()),
});

const contextSnapshotValidator = v.object({
  summary: v.optional(v.string()),
  contactDisplayName: v.optional(v.string()),
  interactionTitle: v.optional(v.string()),
  interactionOccurredAt: v.optional(v.number()),
});

const recurrenceValidator = v.object({
  frequency: v.union(
    v.literal("daily"),
    v.literal("weekly"),
    v.literal("monthly"),
  ),
  interval: v.number(),
  untilAt: v.optional(v.number()),
});

function nextDueForRecurrence(
  fromMs: number,
  rule: { frequency: "daily" | "weekly" | "monthly"; interval: number },
): number {
  const interval = Math.max(1, Math.floor(rule.interval));
  const day = 86400000;
  if (rule.frequency === "daily") return fromMs + interval * day;
  if (rule.frequency === "weekly") return fromMs + interval * 7 * day;
  return fromMs + interval * 30 * day;
}

async function assertInteractionInWorkspace(
  ctx: { db: { get: (id: Id<"interactions">) => Promise<Doc<"interactions"> | null> } },
  workspaceId: Id<"workspaces">,
  interactionId: Id<"interactions">,
) {
  const row = await ctx.db.get(interactionId);
  if (!row || row.workspaceId !== workspaceId) {
    throw new Error("Interaction not found in this workspace");
  }
  return row;
}

export const createReminder = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    dueAt: v.number(),
    body: v.optional(v.string()),
    contactId: v.optional(v.id("contacts")),
    interactionId: v.optional(v.id("interactions")),
    contextSnapshot: v.optional(contextSnapshotValidator),
    status: v.optional(v.union(v.literal("draft"), v.literal("open"))),
    recurrence: v.optional(recurrenceValidator),
    queueVisibleAt: v.optional(v.number()),
    activateWhenContactLogsInteraction: v.optional(v.boolean()),
    resurfaceOnlyIfQuietForDays: v.optional(v.number()),
    source: v.optional(sourceProvenanceValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const title = args.title.trim();
    if (!title) throw new Error("Reminder title is required");
    if (title.length > 200) throw new Error("Title is too long");

    if (args.contactId) {
      const contact = await ctx.db.get(args.contactId);
      if (!contact || contact.workspaceId !== args.workspaceId) {
        throw new Error("Contact not found in this workspace");
      }
    }

    if (args.activateWhenContactLogsInteraction && !args.contactId) {
      throw new Error(
        "activateWhenContactLogsInteraction requires a contactId",
      );
    }

    let interactionRow: Doc<"interactions"> | null = null;
    if (args.interactionId) {
      interactionRow = await assertInteractionInWorkspace(
        ctx,
        args.workspaceId,
        args.interactionId,
      );
    }

    const now = Date.now();
    const status = args.status ?? "open";

    let contextSnapshot = args.contextSnapshot;
    if (args.interactionId && interactionRow && !contextSnapshot) {
      const c = interactionRow.contactId
        ? await ctx.db.get(interactionRow.contactId)
        : null;
      contextSnapshot = {
        interactionTitle: interactionRow.title,
        interactionOccurredAt: interactionRow.occurredAt,
        contactDisplayName: c?.displayName,
      };
    }

    let recurrence: Doc<"reminders">["recurrence"] = undefined;
    if (args.recurrence) {
      const iv = Math.floor(args.recurrence.interval);
      if (!Number.isFinite(iv) || iv < 1) {
        throw new Error("Recurrence interval must be a positive integer");
      }
      recurrence = {
        frequency: args.recurrence.frequency,
        interval: iv,
        untilAt: args.recurrence.untilAt,
      };
    }

    const reminderId = await ctx.db.insert("reminders", {
      workspaceId: args.workspaceId,
      title,
      body: args.body?.trim() || undefined,
      dueAt: args.dueAt,
      status,
      contactId: args.contactId,
      interactionId: args.interactionId,
      contextSnapshot,
      recurrence,
      queueVisibleAt: args.queueVisibleAt,
      activateWhenContactLogsInteraction:
        args.activateWhenContactLogsInteraction,
      resurfaceOnlyIfQuietForDays: args.resurfaceOnlyIfQuietForDays,
      source: args.source ?? { type: "mobile_quick_capture", capturedAt: now },
      updatedAt: now,
    });

    await insertAuditLog(ctx, {
      workspaceId: args.workspaceId,
      actorUserId: userId,
      action: status === "draft" ? "reminder.draft_created" : "reminder.created",
      targetType: "reminder",
      targetId: reminderId,
    });

    return reminderId;
  },
});

export const publishReminder = mutation({
  args: {
    reminderId: v.id("reminders"),
    dueAt: v.optional(v.number()),
  },
  handler: async (ctx, { reminderId, dueAt }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(reminderId);
    if (!row) throw new Error("Reminder not found");
    await requireWorkspaceMember(ctx, userId, row.workspaceId);
    if (row.status !== "draft") {
      throw new Error("Only draft reminders can be published");
    }
    const now = Date.now();
    await ctx.db.patch(reminderId, {
      status: "open",
      dueAt: dueAt ?? row.dueAt,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: row.workspaceId,
      actorUserId: userId,
      action: "reminder.published",
      targetType: "reminder",
      targetId: reminderId,
    });
    return reminderId;
  },
});

export const rescheduleReminder = mutation({
  args: {
    reminderId: v.id("reminders"),
    dueAt: v.number(),
    queueVisibleAt: v.optional(v.number()),
    clearQueueVisibleAt: v.optional(v.boolean()),
  },
  handler: async (ctx, { reminderId, dueAt, queueVisibleAt, clearQueueVisibleAt }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(reminderId);
    if (!row) throw new Error("Reminder not found");
    await requireWorkspaceMember(ctx, userId, row.workspaceId);
    if (row.status !== "open") {
      throw new Error("Only open reminders can be rescheduled");
    }
    const now = Date.now();
    const nextQueue =
      clearQueueVisibleAt === true
        ? undefined
        : queueVisibleAt !== undefined
          ? queueVisibleAt
          : row.queueVisibleAt;
    await ctx.db.patch(reminderId, {
      dueAt,
      queueVisibleAt: nextQueue,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: row.workspaceId,
      actorUserId: userId,
      action: "reminder.rescheduled",
      targetType: "reminder",
      targetId: reminderId,
    });
    return reminderId;
  },
});

export const completeReminder = mutation({
  args: { reminderId: v.id("reminders") },
  handler: async (ctx, { reminderId }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(reminderId);
    if (!row) throw new Error("Reminder not found");
    await requireWorkspaceMember(ctx, userId, row.workspaceId);
    if (row.status !== "open") {
      throw new Error("Only open reminders can be completed");
    }
    const now = Date.now();
    const rule = row.recurrence;
    if (rule) {
      const nextDue = nextDueForRecurrence(now, {
        frequency: rule.frequency,
        interval: rule.interval,
      });
      if (rule.untilAt != null && nextDue > rule.untilAt) {
        await ctx.db.patch(reminderId, {
          status: "done",
          completedAt: now,
          recurrence: undefined,
          lastRecurrenceCompletedAt: now,
          updatedAt: now,
        });
        await insertAuditLog(ctx, {
          workspaceId: row.workspaceId,
          actorUserId: userId,
          action: "reminder.completed",
          targetType: "reminder",
          targetId: reminderId,
          metadata: { reason: "recurrence_end" },
        });
      } else {
        await ctx.db.patch(reminderId, {
          dueAt: nextDue,
          lastRecurrenceCompletedAt: now,
          updatedAt: now,
        });
        await insertAuditLog(ctx, {
          workspaceId: row.workspaceId,
          actorUserId: userId,
          action: "reminder.recurrence_advanced",
          targetType: "reminder",
          targetId: reminderId,
        });
      }
      return reminderId;
    }

    await ctx.db.patch(reminderId, {
      status: "done",
      completedAt: now,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: row.workspaceId,
      actorUserId: userId,
      action: "reminder.completed",
      targetType: "reminder",
      targetId: reminderId,
    });
    return reminderId;
  },
});

export const snoozeReminder = mutation({
  args: {
    reminderId: v.id("reminders"),
    preset: v.optional(
      v.union(
        v.literal("tomorrow"),
        v.literal("in3days"),
        v.literal("nextweek"),
      ),
    ),
    dueAt: v.optional(v.number()),
  },
  handler: async (ctx, { reminderId, preset, dueAt }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(reminderId);
    if (!row) throw new Error("Reminder not found");
    await requireWorkspaceMember(ctx, userId, row.workspaceId);
    if (row.status !== "open") {
      throw new Error("Only open reminders can be snoozed");
    }
    const hasPreset = preset != null;
    const hasDue = dueAt != null;
    if (hasPreset === hasDue) {
      throw new Error("Provide exactly one of preset or dueAt");
    }
    const now = Date.now();
    const nextDue = hasDue
      ? (dueAt as number)
      : snoozeDueAt(now, preset as "tomorrow" | "in3days" | "nextweek");
    if (nextDue <= now) {
      throw new Error("Snoozed due time must be in the future");
    }
    const snoozeCount = (row.snoozeCount ?? 0) + 1;
    await ctx.db.patch(reminderId, {
      dueAt: nextDue,
      snoozeCount,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: row.workspaceId,
      actorUserId: userId,
      action: "reminder.snoozed",
      targetType: "reminder",
      targetId: reminderId,
      metadata: {
        mode: hasDue ? "absolute" : "preset",
        preset: preset != null ? String(preset) : "",
      },
    });
    return reminderId;
  },
});

export const dismissReminder = mutation({
  args: { reminderId: v.id("reminders") },
  handler: async (ctx, { reminderId }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(reminderId);
    if (!row) throw new Error("Reminder not found");
    await requireWorkspaceMember(ctx, userId, row.workspaceId);
    if (row.status !== "open") {
      throw new Error("Only open reminders can be dismissed");
    }
    const now = Date.now();
    await ctx.db.patch(reminderId, {
      status: "dismissed",
      recurrence: undefined,
      updatedAt: now,
    });
    await insertAuditLog(ctx, {
      workspaceId: row.workspaceId,
      actorUserId: userId,
      action: "reminder.dismissed",
      targetType: "reminder",
      targetId: reminderId,
    });
    return reminderId;
  },
});
