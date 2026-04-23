import { mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { getUserId } from "./notes";
import { bootstrapUserWorkspaceCore } from "./workspaceBootstrap";
import { insertAuditLog } from "./lib/audit";

const onboardFields = v.object({
  currentStep: v.number(),
  workspaceName: v.optional(v.string()),
  importChoice: v.optional(
    v.union(
      v.literal("skipped"),
      v.literal("csv_planned"),
      v.literal("ready"),
    ),
  ),
  calendarChoice: v.optional(
    v.union(
      v.literal("skipped"),
      v.literal("later"),
      v.literal("connected"),
    ),
  ),
  reminderStyle: v.optional(
    v.union(v.literal("gentle"), v.literal("balanced"), v.literal("direct")),
  ),
  priorityContactName: v.optional(v.string()),
  completedAt: v.optional(v.number()),
  updatedAt: v.number(),
});

async function hasExistingNotes(
  ctx: QueryCtx | MutationCtx,
  userId: string,
) {
  const one = await ctx.db
    .query("notes")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();
  return one != null;
}

function isOnboardingComplete(
  row: { onboarding?: { completedAt?: number } } | null,
) {
  return Boolean(row?.onboarding?.completedAt);
}

export const getOnboardingStatus = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) {
      return { kind: "signed_out" as const };
    }

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    if (await hasExistingNotes(ctx, userId)) {
      return {
        kind: "ready" as const,
        hasCompleted: true,
        reason: "has_notes" as const,
        draft: profile?.onboarding ?? null,
        currentStep: 0,
      };
    }

    if (isOnboardingComplete(profile)) {
      return {
        kind: "ready" as const,
        hasCompleted: true,
        reason: "completed" as const,
        draft: profile?.onboarding ?? null,
        currentStep: 0,
      };
    }

    if (profile?.defaultWorkspaceId && !profile.onboarding) {
      return {
        kind: "ready" as const,
        hasCompleted: true,
        reason: "legacy_workspace" as const,
        draft: null,
        currentStep: 0,
      };
    }

    const o = profile?.onboarding;
    return {
      kind: "needs_onboarding" as const,
      hasCompleted: false,
      currentStep: o?.currentStep ?? 0,
      draft: o ?? null,
    };
  },
});

export const saveOnboardingProgress = mutation({
  args: {
    patch: onboardFields,
  },
  handler: async (ctx, { patch }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    if (await hasExistingNotes(ctx, userId)) {
      return { skipped: true as const, reason: "has_notes" as const };
    }

    const now = Date.now();
    const next = { ...patch, updatedAt: now };

    const existing = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    if (existing) {
      if (isOnboardingComplete(existing)) {
        return { ok: true as const, profileId: existing._id };
      }
      await ctx.db.patch(existing._id, {
        onboarding: next,
        updatedAt: now,
      });
      return { ok: true as const, profileId: existing._id };
    }

    const profileId = await ctx.db.insert("userProfiles", {
      userId,
      onboarding: next,
      updatedAt: now,
    });
    return { ok: true as const, profileId };
  },
});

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

function endOfUtcDay(t: number) {
  const d = new Date(t);
  return Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    23,
    59,
    59,
    999,
  );
}

export const completeOnboarding = mutation({
  args: {
    final: v.object({
      workspaceName: v.string(),
      importChoice: v.union(
        v.literal("skipped"),
        v.literal("csv_planned"),
        v.literal("ready"),
      ),
      calendarChoice: v.union(
        v.literal("skipped"),
        v.literal("later"),
        v.literal("connected"),
      ),
      reminderStyle: v.union(
        v.literal("gentle"),
        v.literal("balanced"),
        v.literal("direct"),
      ),
      priorityContactName: v.optional(v.string()),
    }),
  },
  handler: async (ctx, { final }) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new Error("Not signed in");

    const existing = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (isOnboardingComplete(existing) && existing?.defaultWorkspaceId) {
      if (final.workspaceName.trim()) {
        await ctx.db.patch(existing.defaultWorkspaceId, {
          name: final.workspaceName.trim(),
          updatedAt: Date.now(),
        });
      }
      return {
        workspaceId: existing.defaultWorkspaceId,
        focusContactId: undefined,
        alreadyComplete: true as const,
      };
    }

    const now = Date.now();
    const completedOnboarding = {
      currentStep: 6,
      workspaceName: final.workspaceName,
      importChoice: final.importChoice,
      calendarChoice: final.calendarChoice,
      reminderStyle: final.reminderStyle,
      priorityContactName: final.priorityContactName,
      completedAt: now,
      updatedAt: now,
    };

    const { workspaceId } = await bootstrapUserWorkspaceCore(
      ctx,
      userId,
      final.workspaceName.trim() || "My workspace",
    );

    let focusContactId = undefined;
    if (final.priorityContactName?.trim()) {
      focusContactId = await ctx.db.insert("contacts", {
        workspaceId,
        displayName: final.priorityContactName.trim(),
        status: "active",
        updatedAt: now,
        updatedByUserId: userId,
      });
    }

    const startDay = startOfUtcDay(now);
    const endDay = endOfUtcDay(now);
    /** Keep in Today’s “same calendar day” (UTC) window for the new Today list. */
    const dueEvening = endDay - 2 * 60 * 60 * 1000;
    const dueAfternoon = startDay + 15 * 60 * 60 * 1000;

    await ctx.db.insert("reminders", {
      workspaceId,
      title: "Revisit your Orbit setup checklist",
      body: "You can open Settings → setup anytime to connect calendar or import contacts.",
      dueAt: dueEvening,
      status: "open",
      updatedAt: now,
    });

    const cadence = final.reminderStyle;
    const bodyHint =
      cadence === "gentle"
        ? "A light nudge that fits a gentle follow-up style."
        : cadence === "direct"
          ? "You picked a direct nudge: block 15m for one reach-out today."
          : "Balanced follow-up: one touch base before end of day.";

    await ctx.db.insert("reminders", {
      workspaceId,
      title: "Priority relationship touchpoint",
      body: final.priorityContactName
        ? `Check in with ${final.priorityContactName} — ${bodyHint}`
        : bodyHint,
      dueAt: dueAfternoon,
      status: "open",
      contactId: focusContactId,
      updatedAt: now,
    });

    await ctx.db.insert("tasks", {
      workspaceId,
      title: "Capture one interaction in Orbit",
      body: "Jot a note or log a call so your Today list stays current.",
      status: "todo",
      dueAt: startDay + 4 * 60 * 60 * 1000,
      priority: "medium",
      contactId: focusContactId,
      updatedAt: now,
    });

    const welcomeTitle = "Welcome to your workspace";
    const welcomeContent =
      "This note was created when you finished setup. " +
      "Use Today for reminders and tasks, Notes for long-form capture, and Settings → setup to add imports or a calendar when you are ready.";

    await ctx.db.insert("notes", {
      userId,
      title: welcomeTitle,
      content: welcomeContent,
      workspaceId,
      contactId: focusContactId,
      updatedAt: now,
      updatedByUserId: userId,
    });

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    if (profile) {
      await ctx.db.patch(profile._id, {
        onboarding: completedOnboarding,
        defaultWorkspaceId: workspaceId,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("userProfiles", {
        userId,
        defaultWorkspaceId: workspaceId,
        onboarding: completedOnboarding,
        updatedAt: now,
      });
    }

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "onboarding.completed",
      targetType: "workspace",
      targetId: workspaceId,
      metadata: {
        importChoice: final.importChoice,
        calendarChoice: final.calendarChoice,
        reminderStyle: final.reminderStyle,
        hasPriorityContact: final.priorityContactName?.trim() ? "true" : "false",
      },
    });

    return { workspaceId, focusContactId };
  },
});

function canAccessWorkspaceArea(
  profile: { onboarding?: { completedAt?: number }; defaultWorkspaceId?: unknown } | null,
  hasNotes: boolean,
): boolean {
  if (hasNotes) return true;
  if (isOnboardingComplete(profile)) return true;
  if (profile?.defaultWorkspaceId && !profile.onboarding) return true;
  return false;
}

/**
 * Ensures the signed-in user has a default workspace (creates one if missing).
 * Safe for mobile quick-capture and other flows that need a workspace id.
 */
export const ensureMyWorkspace = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) throw new Error("Not signed in");
    return await bootstrapUserWorkspaceCore(ctx, userId);
  },
});

export const getDefaultWorkspace = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    if (!profile?.defaultWorkspaceId) return null;

    const ws = await ctx.db.get(profile.defaultWorkspaceId);
    return {
      workspaceId: profile.defaultWorkspaceId,
      workspaceName: ws?.name ?? "Workspace",
    };
  },
});

async function reminderSurfaceableToday(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  r: Doc<"reminders">,
  now: number,
): Promise<boolean> {
  if (r.queueVisibleAt != null && r.queueVisibleAt > now) return false;
  const days = r.resurfaceOnlyIfQuietForDays;
  if (!days || !r.contactId) return true;
  const cutoff = now - days * 86400000;
  const interactions = await ctx.db
    .query("interactions")
    .withIndex("by_contactId", (q) => q.eq("contactId", r.contactId!))
    .collect();
  const noisy = interactions.some(
    (i) => i.workspaceId === workspaceId && i.occurredAt >= cutoff,
  );
  return !noisy;
}

export const getToday = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    const hasNotes = await hasExistingNotes(ctx, userId);
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    if (!canAccessWorkspaceArea(profile, hasNotes)) return null;

    if (!profile?.defaultWorkspaceId) {
      return {
        kind: "legacy" as const,
        workspaceId: null,
        workspaceName: "Your workspace",
        reminderStyle: null,
        reminders: [] as const,
        tasks: [] as const,
      };
    }

    const wid = profile.defaultWorkspaceId;
    const now = Date.now();
    const start = startOfUtcDay(now);
    const endExclusive = endOfUtcDay(now) + 1;

    const openReminderRows = await ctx.db
      .query("reminders")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", wid))
      .filter((q) => q.eq(q.field("status"), "open"))
      .take(120);

    const openRemindersForQueue: Doc<"reminders">[] = [];
    for (const r of openReminderRows) {
      if (await reminderSurfaceableToday(ctx, wid, r, now)) {
        openRemindersForQueue.push(r);
      }
    }

    const remindersOverdue = openRemindersForQueue
      .filter((r) => r.dueAt < start)
      .sort((a, b) => a.dueAt - b.dueAt);
    const remindersDueToday = openRemindersForQueue
      .filter((r) => r.dueAt >= start && r.dueAt < endExclusive)
      .sort((a, b) => a.dueAt - b.dueAt);

    const allTasks = await ctx.db
      .query("tasks")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", wid))
      .filter((q) =>
        q.or(
          q.eq(q.field("status"), "todo"),
          q.eq(q.field("status"), "in_progress"),
        ),
      )
      .take(40);

    const windowMs = 14 * 86400000;
    const recentInteractions = await ctx.db
      .query("interactions")
      .withIndex("by_workspaceId_occurredAt", (q) =>
        q.eq("workspaceId", wid).gte("occurredAt", now - windowMs),
      )
      .order("desc")
      .take(50);

    const meetings = recentInteractions.filter((i) => i.type === "meeting");

    const userNotes = await ctx.db
      .query("notes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    const interactionIdsWithNotes = new Set(
      userNotes
        .filter((n) => n.workspaceId === wid && n.interactionId)
        .map((n) => String(n.interactionId)),
    );

    const meetingsNeedingNotesRaw = meetings
      .filter((m) => !interactionIdsWithNotes.has(String(m._id)))
      .slice(0, 15);

    const reconnectContacts = await ctx.db
      .query("contacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", wid))
      .filter((q) => q.eq(q.field("status"), "needs_follow_up"))
      .take(18);

    const contactIds = new Set<Id<"contacts">>();
    for (const r of openRemindersForQueue) {
      if (r.contactId) contactIds.add(r.contactId);
    }
    for (const t of allTasks) {
      if (t.contactId) contactIds.add(t.contactId);
    }
    for (const m of meetingsNeedingNotesRaw) {
      if (m.contactId) contactIds.add(m.contactId);
    }

    const contactHints = new Map<
      Id<"contacts">,
      { displayName: string; primaryEmail?: string }
    >();
    for (const cid of contactIds) {
      const c = await ctx.db.get(cid);
      if (c && c.workspaceId === wid) {
        contactHints.set(cid, {
          displayName: c.displayName,
          primaryEmail: c.primaryEmail ?? undefined,
        });
      }
    }

    const attachContact = <
      T extends { contactId?: Id<"contacts"> | undefined },
    >(
      row: T,
    ) => {
      const hint = row.contactId ? contactHints.get(row.contactId) : undefined;
      return { ...row, contact: hint ?? null };
    };

    return {
      kind: "ready" as const,
      workspaceId: wid,
      workspaceName: (await ctx.db.get(wid))?.name ?? "Workspace",
      reminderStyle: profile.onboarding?.reminderStyle ?? null,
      remindersOverdue: remindersOverdue.map(attachContact),
      remindersDueToday: remindersDueToday.map(attachContact),
      meetingsNeedingNotes: meetingsNeedingNotesRaw.map((m) => ({
        _id: m._id,
        title: m.title,
        occurredAt: m.occurredAt,
        contactId: m.contactId,
        contact:
          m.contactId && contactHints.get(m.contactId)
            ? contactHints.get(m.contactId)!
            : null,
      })),
      reconnectContacts: reconnectContacts.map((c) => ({
        _id: c._id,
        displayName: c.displayName,
        primaryEmail: c.primaryEmail ?? undefined,
        status: c.status ?? ("active" as const),
      })),
      tasks: allTasks.map(attachContact),
    };
  },
});
