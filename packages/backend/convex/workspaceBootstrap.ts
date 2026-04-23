import { type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { insertAuditLog } from "./lib/audit";

export type BootstrapResult = {
  profileId: Id<"userProfiles">;
  workspaceId: Id<"workspaces">;
  created: boolean;
};

export async function bootstrapUserWorkspaceCore(
  ctx: MutationCtx,
  userId: string,
  workspaceName: string = "My workspace",
): Promise<BootstrapResult> {
  const now = Date.now();
  const existingProfile = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();

  if (existingProfile?.defaultWorkspaceId) {
    await ensureWorkspaceLegacyFields(
      ctx,
      existingProfile.defaultWorkspaceId,
      userId,
      now,
    );
    await ensureOwnerMembership(
      ctx,
      existingProfile.defaultWorkspaceId,
      userId,
      now,
    );
    return {
      profileId: existingProfile._id,
      workspaceId: existingProfile.defaultWorkspaceId,
      created: false,
    };
  }

  const workspaceId = await ctx.db.insert("workspaces", {
    ownerUserId: userId,
    name: workspaceName,
    isPersonal: true,
    updatedAt: now,
  });

  await insertAuditLog(ctx, {
    workspaceId,
    actorUserId: userId,
    action: "workspace.created",
    targetType: "workspace",
    targetId: workspaceId,
    metadata: { source: "bootstrap" },
  });

  await ensureOwnerMembership(ctx, workspaceId, userId, now);

  if (existingProfile) {
    await ctx.db.patch(existingProfile._id, {
      defaultWorkspaceId: workspaceId,
      updatedAt: now,
    });
    return {
      profileId: existingProfile._id,
      workspaceId,
      created: true,
    };
  }

  const profileId = await ctx.db.insert("userProfiles", {
    userId,
    defaultWorkspaceId: workspaceId,
    updatedAt: now,
  });
  return { profileId, workspaceId, created: true };
}

async function ensureWorkspaceLegacyFields(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  userId: string,
  now: number,
) {
  const ws = await ctx.db.get(workspaceId);
  if (!ws) return;
  if (ws.ownerUserId != null && ws.updatedAt != null) return;
  await ctx.db.patch(workspaceId, {
    ownerUserId: ws.ownerUserId ?? userId,
    updatedAt: ws.updatedAt ?? now,
  });
}

function workspaceMemberMatchesUserId(
  row: { userId?: string; tokenIdentifier?: string },
  userId: string,
): boolean {
  if (row.userId === userId) return true;
  if (row.tokenIdentifier) {
    if (row.tokenIdentifier === userId) return true;
    const afterPipe = row.tokenIdentifier.split("|").pop();
    if (afterPipe === userId) return true;
  }
  return false;
}

async function ensureOwnerMembership(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  userId: string,
  now: number,
) {
  let existing = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspaceId_userId", (q) =>
      q.eq("workspaceId", workspaceId).eq("userId", userId),
    )
    .unique();

  if (!existing) {
    const inWorkspace = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
      .collect();
    existing =
      inWorkspace.find((m) => workspaceMemberMatchesUserId(m, userId)) ?? null;
  }

  if (existing) {
    const needsNormalize =
      !existing.userId ||
      !existing.status ||
      existing.createdAt == null ||
      existing.updatedAt == null ||
      existing.status !== "active" ||
      existing.role !== "owner" ||
      existing.tokenIdentifier;
    if (needsNormalize) {
      await ctx.db.patch(existing._id, {
        userId,
        role: "owner",
        status: "active",
        createdAt: existing.createdAt ?? now,
        updatedAt: now,
        tokenIdentifier: undefined,
      });
    }
    return;
  }
  await ctx.db.insert("workspaceMembers", {
    workspaceId,
    userId,
    role: "owner",
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
}
