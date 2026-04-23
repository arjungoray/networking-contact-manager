import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { requireWorkspaceMember } from "./lib/workspaceAccess";
import { writeAuditLog } from "./lib/audit";
import {
  enumerateCandidatePairs,
  jaro,
  scoreContactPair,
} from "./lib/dedupeScoring";

async function getUserIdFromAuth(
  ctx: { auth: { getUserIdentity: () => Promise<{ subject?: string } | null> } },
) {
  return (await ctx.auth.getUserIdentity())?.subject ?? null;
}

async function requireUserId(
  ctx: { auth: { getUserIdentity: () => Promise<{ subject?: string } | null> } },
) {
  const userId = await getUserIdFromAuth(ctx);
  if (userId) return userId;
  throw new Error("Authenticated user was required");
}

function orderContactPair(
  a: Id<"contacts">,
  b: Id<"contacts">,
): [Id<"contacts">, Id<"contacts">] {
  return a < b ? [a, b] : [b, a];
}

function str(v: string | null | undefined): string | undefined {
  if (v == null) return undefined;
  const t = v.trim();
  return t || undefined;
}

/**
 * List likely duplicate pairs with confidence in [0,1], sorted by score.
 */
export const listLikelyDuplicatePairs = query({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, limit }) => {
    const userId = await getUserIdFromAuth(ctx);
    if (!userId) return null;

    await requireWorkspaceMember(ctx, userId, workspaceId);

    const max = Math.min(80, Math.max(1, limit ?? 50));

    const all = await ctx.db
      .query("contacts")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();

    const active = all.filter(
      (c) => c.status == null || c.status === "active" || c.status === "needs_follow_up",
    );
    if (active.length < 2) {
      return { candidates: [] as const };
    }

    const rowMap = new Map(active.map((c) => [c._id, c]));
    const pairs = enumerateCandidatePairs(active);

    const seen = new Set<string>();
    const out: Array<{
      aId: Id<"contacts">;
      bId: Id<"contacts">;
      score: number;
      reasons: string[];
      aName: string;
      bName: string;
    }> = [];

    for (const [x, y] of pairs) {
      const a = rowMap.get(x);
      const b = rowMap.get(y);
      if (!a || !b) continue;
      const { total, reasons } = scoreContactPair(a, b);
      if (total < 0.4) continue;
      const key = x < y ? `${x}::${y}` : `${y}::${x}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        aId: a._id,
        bId: b._id,
        score: total,
        reasons,
        aName: a.displayName,
        bName: b.displayName,
      });
    }

    out.sort((a, b) => b.score - a.score);
    return { candidates: out.slice(0, max) };
  },
});

/**
 * One pair with full field payloads for the merge review UI, plus a suggested survivor (higher Jaro to combined key).
 */
export const getDuplicatePairDetail = query({
  args: {
    workspaceId: v.id("workspaces"),
    contactAId: v.id("contacts"),
    contactBId: v.id("contacts"),
  },
  handler: async (ctx, { workspaceId, contactAId, contactBId }) => {
    const userId = await getUserIdFromAuth(ctx);
    if (!userId) return null;
    await requireWorkspaceMember(ctx, userId, workspaceId);

    const a = await ctx.db.get(contactAId);
    const b = await ctx.db.get(contactBId);
    if (!a || !b) return null;
    if (a.workspaceId !== workspaceId || b.workspaceId !== workspaceId) {
      return null;
    }

    const { total, parts, reasons } = scoreContactPair(a, b);

    const aKey = `${a.primaryEmail ?? ""}|${a.displayName}`;
    const bKey = `${b.primaryEmail ?? ""}|${b.displayName}`;
    const aRich = aKey.length;
    const bRich = bKey.length;
    let suggestedSurvivor: Id<"contacts">;
    if (aRich !== bRich) {
      suggestedSurvivor = aRich >= bRich ? a._id : b._id;
    } else {
      suggestedSurvivor = a.updatedAt >= b.updatedAt ? a._id : b._id;
    }

    return {
      score: total,
      parts,
      reasons,
      suggestedSurvivor,
      contacts: { a, b },
    };
  },
});

function mergeProvenance(
  s: Doc<"contacts">,
  d: Doc<"contacts">,
  at: number,
  survivorId: Id<"contacts">,
  dropId: Id<"contacts">,
): NonNullable<Doc<"contacts">["source"]> {
  const prevS = s.source;
  const prevD = d.source;
  const bits: string[] = [
    `Merged: kept ${survivorId}, absorbed ${dropId} at ${new Date(at).toISOString()}`,
  ];
  if (prevS?.ref) bits.push(`Kept ref (survivor): ${prevS.ref}`);
  if (prevD?.ref) bits.push(`Prior ref (merged away): ${prevD.ref}`);

  return {
    type: "merge",
    ref: str(prevS?.ref ?? prevD?.ref) ?? (prevD?.ref?.trim() || undefined),
    detail: bits.join(" | "),
    capturedAt: at,
  };
}

function coalesceString(
  primary: string | undefined,
  secondary: string | undefined,
): string | undefined {
  const p = str(primary);
  if (p) return p;
  return str(secondary);
}

/**
 * Re-point every dependent row from `fromId` to `toId` and remove the dropped contact.
 */
export const mergeContacts = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    /** Profile row that will remain */
    survivorId: v.id("contacts"),
    /** Contact that will be absorbed and deleted */
    dropId: v.id("contacts"),
  },
  handler: async (ctx, { workspaceId, survivorId, dropId }) => {
    const userId = await requireUserId(ctx);
    await requireWorkspaceMember(ctx, userId, workspaceId);

    if (survivorId === dropId) {
      throw new Error("Cannot merge a contact with itself");
    }

    const survivor = await ctx.db.get(survivorId);
    const drop = await ctx.db.get(dropId);
    if (!survivor || !drop) {
      throw new Error("One or both contacts not found");
    }
    if (survivor.workspaceId !== workspaceId || drop.workspaceId !== workspaceId) {
      throw new Error("Contact does not belong to this workspace");
    }
    if (drop.status === "archived" || survivor.status === "archived") {
      throw new Error("Merge requires both contacts to be active or needs_follow_up");
    }

    const sName = str(survivor.displayName) ?? survivor.displayName;
    const dName = str(drop.displayName) ?? drop.displayName;
    if (!sName) throw new Error("Survivor display name is invalid");

    const { total: matchScore } = scoreContactPair(survivor, drop);
    const nameSim = jaro(sName.toLowerCase(), dName.toLowerCase());
    const hasStrongId =
      Boolean(
        survivor.primaryEmail &&
          drop.primaryEmail &&
          survivor.primaryEmail.toLowerCase().trim() ===
            drop.primaryEmail.toLowerCase().trim(),
      ) ||
      Boolean(
        survivor.linkedinUrl &&
          drop.linkedinUrl &&
          survivor.linkedinUrl.trim() === drop.linkedinUrl.trim(),
      );
    if (matchScore < 0.38 && !hasStrongId && nameSim < 0.86) {
      throw new Error(
        "These contacts are not similar enough to merge. Adjust fields or match email/phone/LinkedIn first.",
      );
    }

    const at = Date.now();

    const newDisplay = coalesceString(survivor.displayName, drop.displayName) ?? sName;
    const patch: Partial<Doc<"contacts">> = {
      displayName: newDisplay,
      firstName: coalesceString(survivor.firstName, drop.firstName),
      lastName: coalesceString(survivor.lastName, drop.lastName),
      middleName: coalesceString(survivor.middleName, drop.middleName),
      suffix: coalesceString(survivor.suffix, drop.suffix),
      primaryEmail: coalesceString(survivor.primaryEmail, drop.primaryEmail),
      primaryPhone: coalesceString(survivor.primaryPhone, drop.primaryPhone),
      jobTitle: coalesceString(survivor.jobTitle, drop.jobTitle),
      linkedinUrl: coalesceString(survivor.linkedinUrl, drop.linkedinUrl),
      twitterHandle: coalesceString(survivor.twitterHandle, drop.twitterHandle),
      companyId: survivor.companyId ?? drop.companyId,
      source: mergeProvenance(survivor, drop, at, survivorId, dropId),
      updatedAt: at,
      updatedByUserId: userId,
    };
    await ctx.db.patch(survivorId, patch);

    await reassignListTags(ctx, workspaceId, dropId, survivorId);
    await reassignSimpleContactRefs(ctx, workspaceId, dropId, survivorId);
    await reassignConnectionEdges(ctx, workspaceId, dropId, survivorId);
    await reassignIntroductions(ctx, workspaceId, dropId, survivorId);
    await reassignAttachments(ctx, workspaceId, dropId, survivorId);

    await ctx.db.delete(dropId);

    await writeAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "contact.merged",
      targetType: "contact",
      targetId: String(survivorId),
      metadata: {
        dropId: String(dropId),
        matchScore: String(Math.round(matchScore * 100) / 100),
      },
    });

    return { mergedInto: survivorId, removed: dropId };
  },
});

async function reassignListTags(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  fromId: Id<"contacts">,
  toId: Id<"contacts">,
) {
  if (fromId === toId) return;

  const forContact = await ctx.db
    .query("listContacts")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of forContact) {
    if (row.workspaceId !== workspaceId) continue;
    const clash = await ctx.db
      .query("listContacts")
      .withIndex("by_listId", (q) => q.eq("listId", row.listId))
      .filter((q) => q.eq(q.field("contactId"), toId))
      .first();
    if (clash && clash._id) {
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, { contactId: toId });
    }
  }

  const tagRows = await ctx.db
    .query("tagOnContacts")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of tagRows) {
    if (row.workspaceId !== workspaceId) continue;
    const key = await ctx.db
      .query("tagOnContacts")
      .withIndex("by_tagId", (q) => q.eq("tagId", row.tagId))
      .filter((q) => q.eq(q.field("contactId"), toId))
      .first();
    if (key) {
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, { contactId: toId });
    }
  }
}

async function reassignSimpleContactRefs(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  fromId: Id<"contacts">,
  toId: Id<"contacts">,
) {
  if (fromId === toId) return;

  const em = await ctx.db
    .query("employments")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of em) {
    if (row.workspaceId !== workspaceId) continue;
    await ctx.db.patch(row._id, { contactId: toId, updatedAt: Date.now() });
  }

  const it = await ctx.db
    .query("interactions")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of it) {
    if (row.workspaceId !== workspaceId) continue;
    await ctx.db.patch(row._id, {
      contactId: toId,
      updatedAt: Date.now(),
    });
  }

  const icLinks = await ctx.db
    .query("interactionContacts")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of icLinks) {
    if (row.workspaceId !== workspaceId) continue;
    const peers = await ctx.db
      .query("interactionContacts")
      .withIndex("by_interactionId", (q) =>
        q.eq("interactionId", row.interactionId),
      )
      .collect();
    const alreadyHasTarget = peers.some(
      (p) => p.workspaceId === workspaceId && p.contactId === toId,
    );
    if (alreadyHasTarget) {
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, { contactId: toId });
    }
  }

  const nts = await ctx.db
    .query("notes")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of nts) {
    if (row.workspaceId != null && row.workspaceId !== workspaceId) continue;
    if (row.workspaceId == null) {
      await ctx.db.patch(row._id, {
        contactId: toId,
        workspaceId,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.patch(row._id, {
        contactId: toId,
        updatedAt: Date.now(),
      });
    }
  }

  const rems = await ctx.db
    .query("reminders")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of rems) {
    if (row.workspaceId !== workspaceId) continue;
    await ctx.db.patch(row._id, { contactId: toId, updatedAt: Date.now() });
  }

  const tasks = await ctx.db
    .query("tasks")
    .withIndex("by_contactId", (q) => q.eq("contactId", fromId))
    .collect();
  for (const row of tasks) {
    if (row.workspaceId !== workspaceId) continue;
    await ctx.db.patch(row._id, { contactId: toId, updatedAt: Date.now() });
  }
}

async function findEdgeBetween(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  a: Id<"contacts">,
  b: Id<"contacts">,
) {
  const [c1, c2] = orderContactPair(a, b);
  return await ctx.db
    .query("contactConnectionEdges")
    .withIndex("by_contactA", (q) => q.eq("contactAId", c1))
    .filter((q) => q.eq(q.field("contactBId"), c2))
    .filter((q) => q.eq(q.field("workspaceId"), workspaceId))
    .first();
}

async function reassignConnectionEdges(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  fromId: Id<"contacts">,
  toId: Id<"contacts">,
) {
  if (fromId === toId) return;

  const aEdges = await ctx.db
    .query("contactConnectionEdges")
    .withIndex("by_contactA", (q) => q.eq("contactAId", fromId))
    .collect();
  const bEdges = await ctx.db
    .query("contactConnectionEdges")
    .withIndex("by_contactB", (q) => q.eq("contactBId", fromId))
    .collect();
  const edges = [...aEdges, ...bEdges].filter(
    (e) => e.workspaceId === workspaceId,
  );
  const seen = new Set<Id<"contactConnectionEdges">>();
  for (const e of edges) {
    if (seen.has(e._id)) continue;
    seen.add(e._id);
    const other: Id<"contacts"> =
      e.contactAId === fromId ? e.contactBId : e.contactAId;

    if (other === toId) {
      await ctx.db.delete(e._id);
      continue;
    }

    const c1 = orderContactPair(toId, other);
    const existing = await findEdgeBetween(ctx, workspaceId, c1[0]!, c1[1]!);
    if (existing && existing._id !== e._id) {
      const mergedLabel =
        (e.label && existing.label
          ? `${e.label} · ${existing.label}`
          : (e.label ?? existing.label)) ?? undefined;
      const mergedCtx =
        (e.context && existing.context
          ? `${e.context}\n\n${existing.context}`
          : (e.context ?? existing.context)) ?? undefined;
      const edgePatch: { label?: string; context?: string } = {};
      if (mergedLabel) edgePatch.label = mergedLabel;
      if (mergedCtx) edgePatch.context = mergedCtx;
      if (Object.keys(edgePatch).length) {
        await ctx.db.patch(existing._id, edgePatch);
      }
      await ctx.db.delete(e._id);
      continue;
    }

    await ctx.db.patch(e._id, {
      contactAId: c1[0],
      contactBId: c1[1],
      updatedAt: Date.now(),
    });
  }
}

async function reassignIntroductions(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  fromId: Id<"contacts">,
  toId: Id<"contacts">,
) {
  const all = await ctx.db
    .query("introductions")
    .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
    .collect();
  for (const row of all) {
    if (row.fromContactId !== fromId && row.toContactId !== fromId) {
      continue;
    }
    let f = row.fromContactId;
    let t = row.toContactId;
    if (f === fromId) f = toId;
    if (t === fromId) t = toId;
    if (f === t) {
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, {
        fromContactId: f,
        toContactId: t,
        updatedAt: Date.now(),
      });
    }
  }
}

async function reassignAttachments(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  fromId: Id<"contacts">,
  toId: Id<"contacts">,
) {
  if (fromId === toId) return;
  const fromStr = fromId as string;
  const toStr = toId as string;

  const batch = await ctx.db
    .query("attachments")
    .withIndex("by_subject", (q) =>
      q.eq("subjectType", "contact").eq("subjectId", fromStr),
    )
    .collect();
  for (const row of batch) {
    if (row.workspaceId !== workspaceId) continue;
    const clash = await ctx.db
      .query("attachments")
      .withIndex("by_subject", (q) =>
        q.eq("subjectType", "contact").eq("subjectId", toStr),
      )
      .filter((q) => q.eq(q.field("storageId"), row.storageId))
      .first();
    if (clash) {
      await ctx.db.delete(row._id);
    } else {
      await ctx.db.patch(row._id, { subjectId: toStr });
    }
  }
}