import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Auth } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import { insertAuditLog } from "./lib/audit";
import { requireWorkspaceMember } from "./lib/workspaceAccess";

async function getUserId({ auth }: { auth: Auth }) {
  return (await auth.getUserIdentity())?.subject ?? null;
}

async function requireUserId({ auth }: { auth: Auth }) {
  const userId = await getUserId({ auth });
  if (userId) return userId;
  throw new Error(
    "Authenticated user was required, but no Clerk subject was found",
  );
}

const sourceProvenanceValidator = v.object({
  type: v.string(),
  ref: v.optional(v.string()),
  detail: v.optional(v.string()),
  capturedAt: v.optional(v.number()),
});

const contactStatusValidator = v.union(
  v.literal("active"),
  v.literal("archived"),
  v.literal("needs_follow_up"),
);

function normalizeEmail(raw: string | undefined): string | undefined {
  if (raw == null || !String(raw).trim()) return undefined;
  const t = String(raw).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) {
    throw new Error("Invalid primary email address");
  }
  return t;
}

function normalizePhone(raw: string | undefined): string | undefined {
  if (raw == null || !String(raw).trim()) return undefined;
  return String(raw).trim();
}

function normalizeDisplayName(raw: string): string {
  const t = raw.trim();
  if (!t) throw new Error("Display name is required");
  if (t.length > 500) throw new Error("Display name is too long");
  return t;
}

async function assertCompanyInWorkspace(
  ctx: { db: QueryCtx["db"] },
  workspaceId: Id<"workspaces">,
  companyId: Id<"companies">,
) {
  const company = await ctx.db.get(companyId);
  if (!company) throw new Error("Company not found");
  if (company.workspaceId !== workspaceId) {
    throw new Error("Company does not belong to this workspace");
  }
}

export const listContacts = query({
  args: {
    workspaceId: v.id("workspaces"),
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, { workspaceId, includeArchived }) => {
    const userId = await getUserId(ctx);
    if (!userId) return [];

    await requireWorkspaceMember(ctx, userId, workspaceId);

    const rows = await ctx.db
      .query("contacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();

    if (includeArchived) return rows;

    return rows.filter((c) => c.status !== "archived");
  },
});

export const getContact = query({
  args: { contactId: v.id("contacts") },
  handler: async (ctx, { contactId }) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    const contact = await ctx.db.get(contactId);
    if (!contact) return null;

    try {
      await requireWorkspaceMember(ctx, userId, contact.workspaceId);
    } catch {
      return null;
    }
    return contact;
  },
});

export const createContact = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    displayName: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    middleName: v.optional(v.string()),
    suffix: v.optional(v.string()),
    primaryEmail: v.optional(v.string()),
    primaryPhone: v.optional(v.string()),
    jobTitle: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    twitterHandle: v.optional(v.string()),
    companyId: v.optional(v.id("companies")),
    status: v.optional(contactStatusValidator),
    source: v.optional(sourceProvenanceValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const now = Date.now();
    const displayName = normalizeDisplayName(args.displayName);
    const primaryEmail = normalizeEmail(args.primaryEmail);
    const primaryPhone = normalizePhone(args.primaryPhone);

    if (args.companyId) {
      await assertCompanyInWorkspace(
        ctx,
        args.workspaceId,
        args.companyId,
      );
    }

    const status = args.status ?? "active";
    const contactId = await ctx.db.insert("contacts", {
      workspaceId: args.workspaceId,
      displayName,
      firstName: args.firstName?.trim() || undefined,
      lastName: args.lastName?.trim() || undefined,
      middleName: args.middleName?.trim() || undefined,
      suffix: args.suffix?.trim() || undefined,
      primaryEmail,
      primaryPhone,
      jobTitle: args.jobTitle?.trim() || undefined,
      linkedinUrl: args.linkedinUrl?.trim() || undefined,
      twitterHandle: args.twitterHandle?.trim() || undefined,
      companyId: args.companyId,
      source: args.source,
      status,
      archivedAt: status === "archived" ? now : undefined,
      updatedAt: now,
      updatedByUserId: userId,
    });

    await insertAuditLog(ctx, {
      workspaceId: args.workspaceId,
      actorUserId: userId,
      action: "contact.created",
      targetType: "contact",
      targetId: contactId,
    });

    return contactId;
  },
});

export const updateContact = mutation({
  args: {
    contactId: v.id("contacts"),
    displayName: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    middleName: v.optional(v.string()),
    suffix: v.optional(v.string()),
    primaryEmail: v.optional(v.union(v.string(), v.null())),
    primaryPhone: v.optional(v.union(v.string(), v.null())),
    jobTitle: v.optional(v.union(v.string(), v.null())),
    linkedinUrl: v.optional(v.union(v.string(), v.null())),
    twitterHandle: v.optional(v.union(v.string(), v.null())),
    companyId: v.optional(v.union(v.id("companies"), v.null())),
    status: v.optional(contactStatusValidator),
    source: v.optional(sourceProvenanceValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(args.contactId);
    if (!existing) throw new Error("Contact not found");

    await requireWorkspaceMember(ctx, userId, existing.workspaceId);

    const patch: Partial<Doc<"contacts">> = {
      updatedAt: Date.now(),
      updatedByUserId: userId,
    };

    if (args.displayName !== undefined) {
      patch.displayName = normalizeDisplayName(args.displayName);
    }
    if (args.firstName !== undefined)
      patch.firstName = args.firstName?.trim() || undefined;
    if (args.lastName !== undefined)
      patch.lastName = args.lastName?.trim() || undefined;
    if (args.middleName !== undefined)
      patch.middleName = args.middleName?.trim() || undefined;
    if (args.suffix !== undefined)
      patch.suffix = args.suffix?.trim() || undefined;

    if (args.primaryEmail !== undefined) {
      patch.primaryEmail =
        args.primaryEmail === null
          ? undefined
          : normalizeEmail(args.primaryEmail);
    }
    if (args.primaryPhone !== undefined) {
      patch.primaryPhone =
        args.primaryPhone === null
          ? undefined
          : normalizePhone(args.primaryPhone);
    }
    if (args.jobTitle !== undefined) {
      patch.jobTitle =
        args.jobTitle === null ? undefined : args.jobTitle.trim() || undefined;
    }
    if (args.linkedinUrl !== undefined) {
      patch.linkedinUrl =
        args.linkedinUrl === null
          ? undefined
          : args.linkedinUrl.trim() || undefined;
    }
    if (args.twitterHandle !== undefined) {
      patch.twitterHandle =
        args.twitterHandle === null
          ? undefined
          : args.twitterHandle.trim() || undefined;
    }

    if (args.companyId !== undefined) {
      if (args.companyId === null) {
        patch.companyId = undefined;
      } else {
        await assertCompanyInWorkspace(
          ctx,
          existing.workspaceId,
          args.companyId,
        );
        patch.companyId = args.companyId;
      }
    }

    if (args.status !== undefined) {
      patch.status = args.status;
      if (args.status === "archived") {
        patch.archivedAt = Date.now();
      } else {
        patch.archivedAt = undefined;
      }
    }

    if (args.source !== undefined) {
      patch.source = args.source;
    }

    await ctx.db.patch(args.contactId, patch);

    await insertAuditLog(ctx, {
      workspaceId: existing.workspaceId,
      actorUserId: userId,
      action: "contact.updated",
      targetType: "contact",
      targetId: args.contactId,
    });

    return args.contactId;
  },
});

export const archiveContact = mutation({
  args: { contactId: v.id("contacts") },
  handler: async (ctx, { contactId }) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(contactId);
    if (!existing) throw new Error("Contact not found");

    await requireWorkspaceMember(ctx, userId, existing.workspaceId);

    const now = Date.now();
    await ctx.db.patch(contactId, {
      status: "archived",
      archivedAt: now,
      updatedAt: now,
      updatedByUserId: userId,
    });

    await insertAuditLog(ctx, {
      workspaceId: existing.workspaceId,
      actorUserId: userId,
      action: "contact.archived",
      targetType: "contact",
      targetId: contactId,
    });
  },
});

export const deleteContact = mutation({
  args: { contactId: v.id("contacts") },
  handler: async (ctx, { contactId }) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(contactId);
    if (!existing) throw new Error("Contact not found");

    await requireWorkspaceMember(ctx, userId, existing.workspaceId);

    if (
      existing.status !== "archived" ||
      existing.archivedAt == null
    ) {
      throw new Error(
        "Only archived contacts can be permanently deleted. Archive the contact first.",
      );
    }

    await insertAuditLog(ctx, {
      workspaceId: existing.workspaceId,
      actorUserId: userId,
      action: "contact.deleted",
      targetType: "contact",
      targetId: contactId,
    });

    await ctx.db.delete(contactId);
  },
});

const BULK_CONTACT_LIMIT = 200;

export const listWorkspaceTags = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }) => {
    const userId = await getUserId(ctx);
    if (!userId) return [];

    await requireWorkspaceMember(ctx, userId, workspaceId);

    return await ctx.db
      .query("tags")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();
  },
});

export const listWorkspaceCompanies = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }) => {
    const userId = await getUserId(ctx);
    if (!userId) return [];

    await requireWorkspaceMember(ctx, userId, workspaceId);

    return await ctx.db
      .query("companies")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();
  },
});

export const listPeopleIndexRows = query({
  args: {
    workspaceId: v.id("workspaces"),
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, { workspaceId, includeArchived }) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    await requireWorkspaceMember(ctx, userId, workspaceId);

    const contacts = await ctx.db
      .query("contacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();

    const visible = includeArchived
      ? contacts
      : contacts.filter((c) => c.status !== "archived");

    const companyIds = [
      ...new Set(
        visible
          .map((c) => c.companyId)
          .filter((id): id is NonNullable<typeof id> => id != null),
      ),
    ];
    const companyMap = new Map<Id<"companies">, string>();
    for (const cid of companyIds) {
      const co = await ctx.db.get(cid);
      if (co && co.workspaceId === workspaceId) {
        companyMap.set(cid, co.name);
      }
    }

    const tagLinks = await ctx.db
      .query("tagOnContacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();

    const tagIds = [...new Set(tagLinks.map((l) => l.tagId))];
    const tagDocMap = new Map<Id<"tags">, Doc<"tags">>();
    for (const tid of tagIds) {
      const t = await ctx.db.get(tid);
      if (t && t.workspaceId === workspaceId) {
        tagDocMap.set(tid, t);
      }
    }

    const tagsByContact = new Map<
      Id<"contacts">,
      Array<{ _id: Id<"tags">; name: string; color?: string }>
    >();
    for (const link of tagLinks) {
      const tag = tagDocMap.get(link.tagId);
      if (!tag) continue;
      const list = tagsByContact.get(link.contactId) ?? [];
      list.push({
        _id: tag._id,
        name: tag.name,
        color: tag.color,
      });
      tagsByContact.set(link.contactId, list);
    }

    return visible.map((c) => ({
      ...c,
      companyName: c.companyId ? (companyMap.get(c.companyId) ?? null) : null,
      tags: tagsByContact.get(c._id) ?? [],
    }));
  },
});

export const createWorkspaceTag = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    name: v.string(),
    color: v.optional(v.string()),
  },
  handler: async (ctx, { workspaceId, name, color }) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    const trimmed = name.trim();
    if (!trimmed) throw new Error("Tag name is required");
    if (trimmed.length > 80) throw new Error("Tag name is too long");

    const now = Date.now();
    const tagId = await ctx.db.insert("tags", {
      workspaceId,
      name: trimmed,
      color: color?.trim() || undefined,
      updatedAt: now,
    });

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "tag.created",
      targetType: "tag",
      targetId: tagId,
    });

    return tagId;
  },
});

export const bulkApplyTagToContacts = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    tagId: v.id("tags"),
    contactIds: v.array(v.id("contacts")),
  },
  handler: async (ctx, { workspaceId, tagId, contactIds }) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    if (contactIds.length === 0) return { applied: 0 };
    if (contactIds.length > BULK_CONTACT_LIMIT) {
      throw new Error(`Select at most ${BULK_CONTACT_LIMIT} contacts`);
    }

    const tag = await ctx.db.get(tagId);
    if (!tag || tag.workspaceId !== workspaceId) {
      throw new Error("Tag not found");
    }

    const existing = await ctx.db
      .query("tagOnContacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();
    const pairSet = new Set(
      existing.map((e) => `${e.contactId}:${e.tagId}`),
    );

    let applied = 0;
    const now = Date.now();

    for (const contactId of contactIds) {
      const contact = await ctx.db.get(contactId);
      if (!contact || contact.workspaceId !== workspaceId) continue;

      const key = `${contactId}:${tagId}`;
      if (pairSet.has(key)) continue;

      await ctx.db.insert("tagOnContacts", {
        workspaceId,
        tagId,
        contactId,
      });
      pairSet.add(key);
      applied++;
    }

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "contacts.bulk_tag_applied",
      targetType: "tag",
      targetId: tagId,
      metadata: {
        contactCount: String(applied),
        updatedAt: String(now),
      },
    });

    return { applied };
  },
});

export const bulkRemoveTagFromContacts = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    tagId: v.id("tags"),
    contactIds: v.array(v.id("contacts")),
  },
  handler: async (ctx, { workspaceId, tagId, contactIds }) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    if (contactIds.length === 0) return { removed: 0 };
    if (contactIds.length > BULK_CONTACT_LIMIT) {
      throw new Error(`Select at most ${BULK_CONTACT_LIMIT} contacts`);
    }

    const tag = await ctx.db.get(tagId);
    if (!tag || tag.workspaceId !== workspaceId) {
      throw new Error("Tag not found");
    }

    const contactSet = new Set(contactIds);
    const links = await ctx.db
      .query("tagOnContacts")
      .withIndex("by_tagId", (q) => q.eq("tagId", tagId))
      .collect();

    let removed = 0;
    for (const row of links) {
      if (row.workspaceId !== workspaceId) continue;
      if (!contactSet.has(row.contactId)) continue;
      await ctx.db.delete(row._id);
      removed++;
    }

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "contacts.bulk_tag_removed",
      targetType: "tag",
      targetId: tagId,
      metadata: { contactCount: String(removed) },
    });

    return { removed };
  },
});

export const bulkCreateRemindersForContacts = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    contactIds: v.array(v.id("contacts")),
    title: v.string(),
    dueAt: v.number(),
    body: v.optional(v.string()),
  },
  handler: async (ctx, { workspaceId, contactIds, title, dueAt, body }) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    if (contactIds.length === 0) return { created: 0 };
    if (contactIds.length > BULK_CONTACT_LIMIT) {
      throw new Error(`Select at most ${BULK_CONTACT_LIMIT} contacts`);
    }

    const t = title.trim();
    if (!t) throw new Error("Reminder title is required");
    if (t.length > 200) throw new Error("Title is too long");

    const now = Date.now();
    let created = 0;

    for (const contactId of contactIds) {
      const contact = await ctx.db.get(contactId);
      if (!contact || contact.workspaceId !== workspaceId) continue;

      await ctx.db.insert("reminders", {
        workspaceId,
        title: t,
        body: body?.trim() || undefined,
        dueAt,
        status: "open",
        contactId,
        updatedAt: now,
      });
      created++;
    }

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "contacts.bulk_reminders_created",
      targetType: "workspace",
      targetId: workspaceId,
      metadata: { reminderCount: String(created) },
    });

    return { created };
  },
});

export const getContactProfileShell = query({
  args: { contactId: v.id("contacts") },
  handler: async (ctx, { contactId }) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    const contact = await ctx.db.get(contactId);
    if (!contact) return null;

    try {
      await requireWorkspaceMember(ctx, userId, contact.workspaceId);
    } catch {
      return null;
    }

    const workspaceId = contact.workspaceId;

    let companyName: string | null = null;
    if (contact.companyId) {
      const co = await ctx.db.get(contact.companyId);
      if (co && co.workspaceId === workspaceId) {
        companyName = co.name;
      }
    }

    const tagLinks = await ctx.db
      .query("tagOnContacts")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .collect();

    const tags: Array<{ _id: Id<"tags">; name: string; color?: string }> = [];
    for (const link of tagLinks) {
      if (link.workspaceId !== workspaceId) continue;
      const tag = await ctx.db.get(link.tagId);
      if (!tag || tag.workspaceId !== workspaceId) continue;
      tags.push({ _id: tag._id, name: tag.name, color: tag.color });
    }

    const byPrimary = await ctx.db
      .query("interactions")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .collect();
    const junctionLinks = await ctx.db
      .query("interactionContacts")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .collect();
    const interactionById = new Map<
      Id<"interactions">,
      Doc<"interactions">
    >();
    for (const i of byPrimary) {
      if (i.workspaceId === workspaceId) interactionById.set(i._id, i);
    }
    for (const link of junctionLinks) {
      if (link.workspaceId !== workspaceId) continue;
      const row = await ctx.db.get(link.interactionId);
      if (row && row.workspaceId === workspaceId) {
        interactionById.set(row._id, row);
      }
    }
    const interactions = [...interactionById.values()].sort(
      (a, b) => b.occurredAt - a.occurredAt,
    );
    const lastInteraction = interactions[0] ?? null;
    const interactionPreview = interactions.slice(0, 12);

    const allReminders = await ctx.db
      .query("reminders")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .collect();
    const openReminders = allReminders
      .filter(
        (r) => r.workspaceId === workspaceId && r.status === "open",
      )
      .sort((a, b) => a.dueAt - b.dueAt);
    const nextReminder = openReminders[0] ?? null;

    const allTasks = await ctx.db
      .query("tasks")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .collect();
    const openTasks = allTasks
      .filter(
        (t) =>
          t.workspaceId === workspaceId &&
          (t.status === "todo" || t.status === "in_progress"),
      )
      .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity))
      .slice(0, 15);

    const noteDocs = await ctx.db
      .query("notes")
      .withIndex("by_contactId", (q) => q.eq("contactId", contactId))
      .order("desc")
      .take(40);
    const notesPreview = noteDocs
      .filter((n) => n.userId === userId)
      .sort((a, b) => {
        const pa = a.pinnedAt ?? 0;
        const pb = b.pinnedAt ?? 0;
        if (pa !== pb) return pb - pa;
        const ua = a.updatedAt ?? a._creationTime;
        const ub = b.updatedAt ?? b._creationTime;
        return ub - ua;
      })
      .slice(0, 15);

    const edgesA = await ctx.db
      .query("contactConnectionEdges")
      .withIndex("by_contactA", (q) => q.eq("contactAId", contactId))
      .collect();
    const edgesB = await ctx.db
      .query("contactConnectionEdges")
      .withIndex("by_contactB", (q) => q.eq("contactBId", contactId))
      .collect();

    const relationshipByOther = new Map<
      Id<"contacts">,
      {
        edgeId: Id<"contactConnectionEdges">;
        otherContactId: Id<"contacts">;
        otherName: string;
        label?: string;
      }
    >();

    for (const e of edgesA) {
      if (e.workspaceId !== workspaceId) continue;
      const otherId = e.contactBId;
      const other = await ctx.db.get(otherId);
      if (!other || other.workspaceId !== workspaceId) continue;
      relationshipByOther.set(otherId, {
        edgeId: e._id,
        otherContactId: otherId,
        otherName: other.displayName,
        label: e.label,
      });
    }
    for (const e of edgesB) {
      if (e.workspaceId !== workspaceId) continue;
      const otherId = e.contactAId;
      const other = await ctx.db.get(otherId);
      if (!other || other.workspaceId !== workspaceId) continue;
      if (!relationshipByOther.has(otherId)) {
        relationshipByOther.set(otherId, {
          edgeId: e._id,
          otherContactId: otherId,
          otherName: other.displayName,
          label: e.label,
        });
      }
    }

    const relationships = [...relationshipByOther.values()];

    return {
      contact,
      companyName,
      tags,
      lastInteraction,
      interactionPreview,
      nextReminder,
      openTasks,
      notesPreview,
      relationships,
    };
  },
});
