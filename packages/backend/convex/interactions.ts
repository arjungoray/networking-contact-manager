import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { v } from "convex/values";
import type { Auth } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import { insertAuditLog } from "./lib/audit";
import { requireWorkspaceMember } from "./lib/workspaceAccess";

async function getUserId({ auth }: { auth: Auth }) {
  return (await auth.getUserIdentity())?.subject ?? null;
}

async function requireUserId({ auth }: { auth: Auth }) {
  const userId = (await auth.getUserIdentity())?.subject;
  if (!userId) {
    throw new Error(
      "Authenticated user was required, but no Clerk subject was found",
    );
  }
  return userId;
}

const sourceProvenanceValidator = v.object({
  type: v.string(),
  ref: v.optional(v.string()),
  detail: v.optional(v.string()),
  capturedAt: v.optional(v.number()),
});

const channelValidator = v.object({
  medium: v.optional(v.string()),
  label: v.optional(v.string()),
  externalRef: v.optional(v.string()),
});

const interactionTypeValidator = v.union(
  v.literal("meeting"),
  v.literal("call"),
  v.literal("email"),
  v.literal("message"),
  v.literal("event"),
  v.literal("conference"),
  v.literal("intro"),
  v.literal("favor"),
  v.literal("shared_doc"),
  v.literal("follow_up"),
  v.literal("other"),
);

async function loadParticipantContactIds(
  ctx: QueryCtx | MutationCtx,
  interaction: Doc<"interactions">,
): Promise<Id<"contacts">[]> {
  const links = await ctx.db
    .query("interactionContacts")
    .withIndex("by_interactionId", (q) => q.eq("interactionId", interaction._id))
    .collect();
  const fromLinks = links
    .filter((l) => l.workspaceId === interaction.workspaceId)
    .map((l) => l.contactId);
  const set = new Set<Id<"contacts">>(fromLinks);
  if (interaction.contactId) set.add(interaction.contactId);
  return [...set];
}

async function replaceInteractionParticipants(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  interactionId: Id<"interactions">,
  orderedContactIds: Id<"contacts">[],
) {
  const existing = await ctx.db
    .query("interactionContacts")
    .withIndex("by_interactionId", (q) => q.eq("interactionId", interactionId))
    .collect();
  for (const row of existing) {
    if (row.workspaceId === workspaceId) {
      await ctx.db.delete(row._id);
    }
  }
  const seen = new Set<string>();
  for (let i = 0; i < orderedContactIds.length; i++) {
    const cid = orderedContactIds[i]!;
    const key = String(cid);
    if (seen.has(key)) continue;
    seen.add(key);
    await ctx.db.insert("interactionContacts", {
      workspaceId,
      interactionId,
      contactId: cid,
      role: i === 0 ? "primary" : "participant",
    });
  }
}

async function replaceInteractionTags(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  interactionId: Id<"interactions">,
  tagIds: Id<"tags">[],
) {
  const existing = await ctx.db
    .query("tagOnInteractions")
    .withIndex("by_interactionId", (q) => q.eq("interactionId", interactionId))
    .collect();
  for (const row of existing) {
    if (row.workspaceId === workspaceId) {
      await ctx.db.delete(row._id);
    }
  }
  const seen = new Set<string>();
  for (const tid of tagIds) {
    const key = String(tid);
    if (seen.has(key)) continue;
    seen.add(key);
    await ctx.db.insert("tagOnInteractions", {
      workspaceId,
      interactionId,
      tagId: tid,
    });
  }
}

/** Full detail for edit surfaces and linked notes. */
export const getInteraction = query({
  args: {
    workspaceId: v.id("workspaces"),
    interactionId: v.id("interactions"),
  },
  handler: async (ctx, args) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const row = await ctx.db.get(args.interactionId);
    if (!row || row.workspaceId !== args.workspaceId) return null;

    const participantIds = await loadParticipantContactIds(ctx, row);
    const participants: Array<{
      contactId: Id<"contacts">;
      displayName: string;
      role?: "primary" | "participant" | "cc";
    }> = [];

    const linkRows = await ctx.db
      .query("interactionContacts")
      .withIndex("by_interactionId", (q) => q.eq("interactionId", row._id))
      .collect();

    const roleByContact = new Map<
      Id<"contacts">,
      "primary" | "participant" | "cc"
    >();
    for (const l of linkRows) {
      if (l.workspaceId !== args.workspaceId) continue;
      if (l.role) roleByContact.set(l.contactId, l.role);
    }

    for (const cid of participantIds) {
      const c = await ctx.db.get(cid);
      if (!c || c.workspaceId !== args.workspaceId) continue;
      participants.push({
        contactId: cid,
        displayName: c.displayName,
        role:
          roleByContact.get(cid) ??
          (cid === row.contactId ? "primary" : undefined),
      });
    }

    const tagLinks = await ctx.db
      .query("tagOnInteractions")
      .withIndex("by_interactionId", (q) => q.eq("interactionId", row._id))
      .collect();
    const tags: Array<{ _id: Id<"tags">; name: string; color?: string }> =
      [];
    for (const tl of tagLinks) {
      if (tl.workspaceId !== args.workspaceId) continue;
      const tag = await ctx.db.get(tl.tagId);
      if (!tag || tag.workspaceId !== args.workspaceId) continue;
      tags.push({ _id: tag._id, name: tag.name, color: tag.color });
    }

    const attachmentDocs = await ctx.db
      .query("attachments")
      .withIndex("by_subject", (q) =>
        q.eq("subjectType", "interaction").eq("subjectId", String(row._id)),
      )
      .collect();
    const attachments = attachmentDocs.filter(
      (a) => a.workspaceId === args.workspaceId,
    ).length;

    let companyName: string | null = null;
    const resolvedCompanyId =
      row.companyId ??
      (row.contactId
        ? (await ctx.db.get(row.contactId))?.companyId
        : undefined);
    if (resolvedCompanyId) {
      const co = await ctx.db.get(resolvedCompanyId);
      companyName =
        co && co.workspaceId === args.workspaceId ? co.name : null;
    }

    return {
      ...row,
      participants,
      tags,
      attachmentCount: attachments,
      companyName,
      resolvedCompanyId: resolvedCompanyId ?? null,
    };
  },
});

export const listTimelineInteractions = query({
  args: {
    workspaceId: v.id("workspaces"),
    /** When set, only interactions linked to this contact (per-contact timeline). */
    contactScopeId: v.optional(v.id("contacts")),
    /** Primary person on the interaction (global timeline filter). */
    participantContactId: v.optional(v.id("contacts")),
    types: v.optional(v.array(interactionTypeValidator)),
    occurredAfter: v.optional(v.number()),
    occurredBefore: v.optional(v.number()),
    /** Tag applied to the interaction and/or primary contact via tag-on-contact. */
    tagId: v.optional(v.id("tags")),
    companyId: v.optional(v.id("companies")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getUserId(ctx);
    if (!userId) return null;

    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const lim = Math.min(Math.max(args.limit ?? 140, 1), 250);
    const scanCap = 520;

    let interactionIdsForTag: Set<string> | null = null;
    if (args.tagId) {
      interactionIdsForTag = new Set();
      const tagLinks = await ctx.db
        .query("tagOnInteractions")
        .withIndex("by_tagId", (q) => q.eq("tagId", args.tagId!))
        .collect();
      for (const link of tagLinks) {
        if (link.workspaceId === args.workspaceId) {
          interactionIdsForTag.add(String(link.interactionId));
        }
      }
    }

    let tagContactKeys: Set<string> | null = null;
    if (args.tagId) {
      tagContactKeys = new Set();
      const links = await ctx.db
        .query("tagOnContacts")
        .withIndex("by_tagId", (q) => q.eq("tagId", args.tagId!))
        .collect();
      for (const link of links) {
        if (link.workspaceId === args.workspaceId) {
          tagContactKeys.add(String(link.contactId));
        }
      }
    }

    let participantAllowIds: Set<string> | null = null;
    if (args.participantContactId) {
      participantAllowIds = new Set<string>();
      const leg = await ctx.db
        .query("interactions")
        .withIndex("by_contactId", (q) =>
          q.eq("contactId", args.participantContactId!),
        )
        .collect();
      for (const i of leg) {
        if (i.workspaceId === args.workspaceId) {
          participantAllowIds.add(String(i._id));
        }
      }
      const jn = await ctx.db
        .query("interactionContacts")
        .withIndex("by_contactId", (q) =>
          q.eq("contactId", args.participantContactId!),
        )
        .collect();
      for (const row of jn) {
        if (row.workspaceId === args.workspaceId) {
          participantAllowIds.add(String(row.interactionId));
        }
      }
    }

    let raw: Doc<"interactions">[];
    if (args.contactScopeId) {
      const byPrimary = await ctx.db
        .query("interactions")
        .withIndex("by_contactId", (q) =>
          q.eq("contactId", args.contactScopeId!),
        )
        .collect();
      const junctionLinks = await ctx.db
        .query("interactionContacts")
        .withIndex("by_contactId", (q) =>
          q.eq("contactId", args.contactScopeId!),
        )
        .collect();

      const byId = new Map<Id<"interactions">, Doc<"interactions">>();
      for (const i of byPrimary) {
        if (i.workspaceId === args.workspaceId) byId.set(i._id, i);
      }
      for (const link of junctionLinks) {
        if (link.workspaceId !== args.workspaceId) continue;
        const doc = await ctx.db.get(link.interactionId);
        if (doc && doc.workspaceId === args.workspaceId) {
          byId.set(doc._id, doc);
        }
      }
      raw = [...byId.values()].sort((a, b) => b.occurredAt - a.occurredAt);
    } else {
      raw = await ctx.db
        .query("interactions")
        .withIndex("by_workspaceId_occurredAt", (q) => {
          if (
            args.occurredAfter != null &&
            args.occurredBefore != null
          ) {
            return q
              .eq("workspaceId", args.workspaceId)
              .gte("occurredAt", args.occurredAfter)
              .lte("occurredAt", args.occurredBefore);
          }
          if (args.occurredAfter != null) {
            return q
              .eq("workspaceId", args.workspaceId)
              .gte("occurredAt", args.occurredAfter);
          }
          if (args.occurredBefore != null) {
            return q
              .eq("workspaceId", args.workspaceId)
              .lte("occurredAt", args.occurredBefore);
          }
          return q.eq("workspaceId", args.workspaceId);
        })
        .order("desc")
        .take(scanCap);
    }

    const typeSet =
      args.types && args.types.length > 0 ? new Set(args.types) : null;

    const stage1: Doc<"interactions">[] = [];
    for (const i of raw) {
      if (
        args.occurredAfter != null &&
        i.occurredAt < args.occurredAfter
      ) {
        continue;
      }
      if (
        args.occurredBefore != null &&
        i.occurredAt > args.occurredBefore
      ) {
        continue;
      }
      if (typeSet && !typeSet.has(i.type)) continue;
      if (
        participantAllowIds &&
        !participantAllowIds.has(String(i._id))
      ) {
        continue;
      }
      if (args.tagId && interactionIdsForTag && tagContactKeys) {
        const onInteraction = interactionIdsForTag.has(String(i._id));
        const onPrimaryContact =
          Boolean(i.contactId) &&
          tagContactKeys.has(String(i.contactId));
        if (!onInteraction && !onPrimaryContact) continue;
      }
      stage1.push(i);
    }

    const contactIds = new Set<Id<"contacts">>();
    for (const i of stage1) {
      if (i.contactId) contactIds.add(i.contactId);
    }
    const contactById = new Map<Id<"contacts">, Doc<"contacts">>();
    for (const cid of contactIds) {
      const c = await ctx.db.get(cid);
      if (c && c.workspaceId === args.workspaceId) {
        contactById.set(cid, c);
      }
    }

    const stage2: Doc<"interactions">[] = [];
    for (const i of stage1) {
      if (args.companyId) {
        const contact = i.contactId ? contactById.get(i.contactId) : undefined;
        const resolvedCompany =
          i.companyId ?? contact?.companyId ?? undefined;
        if (resolvedCompany !== args.companyId) continue;
      }
      stage2.push(i);
    }

    const companyNameCache = new Map<Id<"companies">, string | null>();
    async function resolveCompanyName(
      id: Id<"companies"> | undefined,
    ): Promise<string | null> {
      if (!id) return null;
      if (companyNameCache.has(id)) return companyNameCache.get(id)!;
      const co = await ctx.db.get(id);
      const n = co && co.workspaceId === args.workspaceId ? co.name : null;
      companyNameCache.set(id, n);
      return n;
    }

    const out: Array<{
      _id: Id<"interactions">;
      type: Doc<"interactions">["type"];
      title: string;
      body?: string;
      occurredAt: number;
      endAt?: number;
      contactId?: Id<"contacts">;
      contactDisplayName: string | null;
      participantContacts: Array<{
        contactId: Id<"contacts">;
        displayName: string;
      }>;
      tags: Array<{ _id: Id<"tags">; name: string; color?: string }>;
      channel?: Doc<"interactions">["channel"];
      outcomeSummary?: string;
      source?: Doc<"interactions">["source"];
      companyId: Id<"companies"> | null;
      companyName: string | null;
    }> = [];

    for (const i of stage2) {
      if (out.length >= lim) break;

      const pids = await loadParticipantContactIds(ctx, i);
      const participantContacts: Array<{
        contactId: Id<"contacts">;
        displayName: string;
      }> = [];
      for (const pid of pids) {
        let doc = contactById.get(pid);
        if (!doc) {
          const c = await ctx.db.get(pid);
          if (c && c.workspaceId === args.workspaceId) {
            contactById.set(pid, c);
            doc = c;
          }
        }
        if (doc) {
          participantContacts.push({
            contactId: pid,
            displayName: doc.displayName,
          });
        }
      }

      const tagLinks = await ctx.db
        .query("tagOnInteractions")
        .withIndex("by_interactionId", (q) => q.eq("interactionId", i._id))
        .collect();
      const tags: Array<{ _id: Id<"tags">; name: string; color?: string }> =
        [];
      for (const tl of tagLinks) {
        if (tl.workspaceId !== args.workspaceId) continue;
        const tag = await ctx.db.get(tl.tagId);
        if (!tag || tag.workspaceId !== args.workspaceId) continue;
        tags.push({ _id: tag._id, name: tag.name, color: tag.color });
      }

      const contact = i.contactId ? contactById.get(i.contactId) : undefined;
      const resolvedCompanyId =
        i.companyId ?? contact?.companyId ?? null;
      const coName = await resolveCompanyName(resolvedCompanyId ?? undefined);
      out.push({
        _id: i._id,
        type: i.type,
        title: i.title,
        body: i.body,
        occurredAt: i.occurredAt,
        endAt: i.endAt,
        contactId: i.contactId,
        contactDisplayName: contact?.displayName ?? null,
        participantContacts,
        tags,
        channel: i.channel,
        outcomeSummary: i.outcomeSummary,
        source: i.source,
        companyId: resolvedCompanyId,
        companyName: coName,
      });
    }

    return {
      entries: out,
      truncated: raw.length >= scanCap,
    };
  },
});

export const createInteraction = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    type: interactionTypeValidator,
    title: v.string(),
    body: v.optional(v.string()),
    occurredAt: v.optional(v.number()),
    endAt: v.optional(v.number()),
    contactId: v.optional(v.id("contacts")),
    contactIds: v.optional(v.array(v.id("contacts"))),
    companyId: v.optional(v.id("companies")),
    channel: v.optional(channelValidator),
    outcomeSummary: v.optional(v.string()),
    tagIds: v.optional(v.array(v.id("tags"))),
    source: v.optional(sourceProvenanceValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const title = args.title.trim();
    if (!title) throw new Error("Title is required");
    if (title.length > 500) throw new Error("Title is too long");

    const outcomeSummary = args.outcomeSummary?.trim();

    let orderedContacts: Id<"contacts">[] = [];
    if (args.contactIds && args.contactIds.length > 0) {
      orderedContacts = [...args.contactIds];
    } else if (args.contactId) {
      orderedContacts = [args.contactId];
    }

    const contactDocs: Doc<"contacts">[] = [];
    const seenC = new Set<string>();
    for (const cid of orderedContacts) {
      const key = String(cid);
      if (seenC.has(key)) continue;
      seenC.add(key);
      const contact = await ctx.db.get(cid);
      if (!contact || contact.workspaceId !== args.workspaceId) {
        throw new Error("Contact not found in this workspace");
      }
      contactDocs.push(contact);
    }

    const primaryContactId = orderedContacts[0];

    let resolvedCompanyId = args.companyId ?? contactDocs[0]?.companyId;
    if (resolvedCompanyId) {
      const co = await ctx.db.get(resolvedCompanyId);
      if (!co || co.workspaceId !== args.workspaceId) {
        throw new Error("Company not found in this workspace");
      }
    }

    if (args.tagIds && args.tagIds.length > 0) {
      const seenT = new Set<string>();
      for (const tid of args.tagIds) {
        const key = String(tid);
        if (seenT.has(key)) continue;
        seenT.add(key);
        const tag = await ctx.db.get(tid);
        if (!tag || tag.workspaceId !== args.workspaceId) {
          throw new Error("Tag not found in this workspace");
        }
      }
    }

    const now = Date.now();
    const occurredAt = args.occurredAt ?? now;

    const interactionId = await ctx.db.insert("interactions", {
      workspaceId: args.workspaceId,
      type: args.type,
      title,
      body: args.body?.trim() || undefined,
      occurredAt,
      endAt: args.endAt,
      contactId: primaryContactId,
      companyId: resolvedCompanyId ?? undefined,
      channel: args.channel,
      outcomeSummary: outcomeSummary || undefined,
      source: args.source ?? { type: "mobile_quick_capture", capturedAt: now },
      updatedAt: now,
      updatedByUserId: userId,
    });

    if (orderedContacts.length > 0) {
      await replaceInteractionParticipants(
        ctx,
        args.workspaceId,
        interactionId,
        orderedContacts,
      );
    }

    if (args.tagIds && args.tagIds.length > 0) {
      await replaceInteractionTags(
        ctx,
        args.workspaceId,
        interactionId,
        args.tagIds,
      );
    }

    await insertAuditLog(ctx, {
      workspaceId: args.workspaceId,
      actorUserId: userId,
      action: "interaction.created",
      targetType: "interaction",
      targetId: interactionId,
    });

    if (contactDocs.length > 0) {
      const drafts = await ctx.db
        .query("reminders")
        .withIndex("by_workspaceId_status", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("status", "draft"),
        )
        .collect();
      for (const r of drafts) {
        if (!r.activateWhenContactLogsInteraction || !r.contactId) continue;
        const contact = contactDocs.find((c) => c._id === r.contactId);
        if (!contact) continue;
        const snap =
          r.contextSnapshot ??
          {
            interactionTitle: title,
            interactionOccurredAt: occurredAt,
            contactDisplayName: contact.displayName,
          };
        await ctx.db.patch(r._id, {
          status: "open",
          interactionId: r.interactionId ?? interactionId,
          contextSnapshot: snap,
          activateWhenContactLogsInteraction: undefined,
          updatedAt: now,
        });
        await insertAuditLog(ctx, {
          workspaceId: args.workspaceId,
          actorUserId: userId,
          action: "reminder.published_from_interaction",
          targetType: "reminder",
          targetId: r._id,
          metadata: { interactionId: String(interactionId) },
        });
      }
    }

    return interactionId;
  },
});

export const updateInteraction = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    interactionId: v.id("interactions"),
    type: v.optional(interactionTypeValidator),
    title: v.optional(v.string()),
    body: v.optional(v.union(v.string(), v.null())),
    occurredAt: v.optional(v.number()),
    endAt: v.optional(v.union(v.number(), v.null())),
    contactId: v.optional(v.id("contacts")),
    contactIds: v.optional(v.array(v.id("contacts"))),
    companyId: v.optional(v.union(v.id("companies"), v.null())),
    channel: v.optional(v.union(channelValidator, v.null())),
    outcomeSummary: v.optional(v.union(v.string(), v.null())),
    tagIds: v.optional(v.array(v.id("tags"))),
    source: v.optional(sourceProvenanceValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const row = await ctx.db.get(args.interactionId);
    if (!row || row.workspaceId !== args.workspaceId) {
      throw new Error("Interaction not found");
    }

    const now = Date.now();
    const patch: Record<string, unknown> = {
      updatedAt: now,
      updatedByUserId: userId,
    };

    if (args.title !== undefined) {
      const t = args.title.trim();
      if (!t) throw new Error("Title is required");
      if (t.length > 500) throw new Error("Title is too long");
      patch.title = t;
    }

    if (args.body !== undefined) {
      patch.body =
        args.body === null ? undefined : args.body.trim() || undefined;
    }

    if (args.type !== undefined) patch.type = args.type;
    if (args.occurredAt !== undefined) patch.occurredAt = args.occurredAt;

    if (args.endAt !== undefined) {
      patch.endAt = args.endAt === null ? undefined : args.endAt;
    }

    if (args.channel !== undefined) {
      patch.channel =
        args.channel === null ? undefined : args.channel;
    }

    if (args.outcomeSummary !== undefined) {
      patch.outcomeSummary =
        args.outcomeSummary === null
          ? undefined
          : args.outcomeSummary.trim() || undefined;
    }

    if (args.source !== undefined) {
      patch.source = args.source;
    }

    let orderedContacts: Id<"contacts">[] | null = null;
    if (args.contactIds !== undefined) {
      orderedContacts = [...args.contactIds];
    } else if (args.contactId !== undefined) {
      orderedContacts = [args.contactId];
    }

    if (orderedContacts) {
      for (const cid of orderedContacts) {
        const c = await ctx.db.get(cid);
        if (!c || c.workspaceId !== args.workspaceId) {
          throw new Error("Contact not found in this workspace");
        }
      }
      patch.contactId = orderedContacts[0];
      let resolvedCompanyId =
        args.companyId === undefined
          ? row.companyId ?? (await ctx.db.get(orderedContacts[0]!))?.companyId
          : args.companyId === null
            ? undefined
            : args.companyId;
      if (args.companyId !== undefined && args.companyId !== null) {
        const co = await ctx.db.get(args.companyId);
        if (!co || co.workspaceId !== args.workspaceId) {
          throw new Error("Company not found in this workspace");
        }
        resolvedCompanyId = args.companyId;
      }
      patch.companyId = resolvedCompanyId ?? undefined;
    } else if (args.companyId !== undefined) {
      if (args.companyId === null) {
        patch.companyId = undefined;
      } else {
        const co = await ctx.db.get(args.companyId);
        if (!co || co.workspaceId !== args.workspaceId) {
          throw new Error("Company not found in this workspace");
        }
        patch.companyId = args.companyId;
      }
    }

    await ctx.db.patch(
      args.interactionId,
      patch as Partial<Doc<"interactions">>,
    );

    if (orderedContacts && orderedContacts.length > 0) {
      await replaceInteractionParticipants(
        ctx,
        args.workspaceId,
        args.interactionId,
        orderedContacts,
      );
    }

    if (args.tagIds !== undefined) {
      const seenT = new Set<string>();
      for (const tid of args.tagIds) {
        const key = String(tid);
        if (seenT.has(key)) continue;
        seenT.add(key);
        const tag = await ctx.db.get(tid);
        if (!tag || tag.workspaceId !== args.workspaceId) {
          throw new Error("Tag not found in this workspace");
        }
      }
      await replaceInteractionTags(
        ctx,
        args.workspaceId,
        args.interactionId,
        args.tagIds,
      );
    }

    await insertAuditLog(ctx, {
      workspaceId: args.workspaceId,
      actorUserId: userId,
      action: "interaction.updated",
      targetType: "interaction",
      targetId: args.interactionId,
    });

    return args.interactionId;
  },
});

export const deleteInteraction = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    interactionId: v.id("interactions"),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, args.workspaceId);

    const row = await ctx.db.get(args.interactionId);
    if (!row || row.workspaceId !== args.workspaceId) {
      throw new Error("Interaction not found");
    }

    const ic = await ctx.db
      .query("interactionContacts")
      .withIndex("by_interactionId", (q) =>
        q.eq("interactionId", args.interactionId),
      )
      .collect();
    for (const x of ic) {
      if (x.workspaceId === args.workspaceId) await ctx.db.delete(x._id);
    }

    const ti = await ctx.db
      .query("tagOnInteractions")
      .withIndex("by_interactionId", (q) =>
        q.eq("interactionId", args.interactionId),
      )
      .collect();
    for (const x of ti) {
      if (x.workspaceId === args.workspaceId) await ctx.db.delete(x._id);
    }

    const atts = await ctx.db
      .query("attachments")
      .withIndex("by_subject", (q) =>
        q.eq("subjectType", "interaction").eq("subjectId", String(args.interactionId)),
      )
      .collect();
    for (const a of atts) {
      if (a.workspaceId === args.workspaceId) await ctx.db.delete(a._id);
    }

    await ctx.db.delete(args.interactionId);

    await insertAuditLog(ctx, {
      workspaceId: args.workspaceId,
      actorUserId: userId,
      action: "interaction.deleted",
      targetType: "interaction",
      targetId: String(args.interactionId),
    });

    return { deleted: true as const };
  },
});
