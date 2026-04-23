import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { UserIdentity } from "convex/server";
import { ownerKeys } from "./lib/auth";

const PERSONAL_NAME = "Personal";

async function firstWorkspaceIdForMember(
  ctx: MutationCtx,
  tokenIdentifier: string,
): Promise<Id<"workspaces"> | null> {
  const membership = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .first();
  return membership?.workspaceId ?? null;
}

async function attachLegacyNotesToWorkspace(
  ctx: MutationCtx,
  identity: UserIdentity,
  workspaceId: Id<"workspaces">,
) {
  for (const userId of ownerKeys(identity)) {
    const legacyNotes = await ctx.db
      .query("notes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
    for (const note of legacyNotes) {
      if (note.workspaceId === undefined) {
        await ctx.db.patch(note._id, { workspaceId });
      }
    }
  }
}

/**
 * Used by other mutations (e.g. notes) so every write runs through the same
 * workspace bootstrap and legacy attachment path.
 */
export async function getOrCreatePersonalWorkspaceId(
  ctx: MutationCtx,
): Promise<Id<"workspaces">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity?.tokenIdentifier) {
    throw new Error("Not authenticated");
  }
  const token = identity.tokenIdentifier;
  let workspaceId = await firstWorkspaceIdForMember(ctx, token);
  if (!workspaceId) {
    workspaceId = await ctx.db.insert("workspaces", {
      name: PERSONAL_NAME,
      isPersonal: true,
    });
    await ctx.db.insert("workspaceMembers", {
      workspaceId,
      tokenIdentifier: token,
      role: "owner",
    });
  }
  await attachLegacyNotesToWorkspace(ctx, identity, workspaceId);
  return workspaceId;
}

export async function workspaceIdsForIdentity(
  ctx: QueryCtx,
  tokenIdentifier: string,
): Promise<Id<"workspaces">[]> {
  const memberships = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .collect();
  return memberships.map((m) => m.workspaceId);
}

/** Idempotent: creates personal workspace + membership and attaches legacy notes. */
export const ensurePersonalWorkspace = mutation({
  args: {},
  handler: async (ctx) => {
    const workspaceId = await getOrCreatePersonalWorkspaceId(ctx);
    const workspace = await ctx.db.get(workspaceId);
    return {
      workspaceId,
      name: workspace?.name ?? PERSONAL_NAME,
    };
  },
});

export const getMyWorkspaces = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity?.tokenIdentifier) return [];

    const memberships = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .collect();

    const out: { workspaceId: Id<"workspaces">; name: string; role: string }[] = [];
    for (const m of memberships) {
      const ws = await ctx.db.get(m.workspaceId);
      if (ws) {
        out.push({
          workspaceId: m.workspaceId,
          name: ws.name,
          role: m.role,
        });
      }
    }
    return out;
  },
});
