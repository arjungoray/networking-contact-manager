import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

export async function writeAuditLog(
  ctx: MutationCtx,
  entry: {
    workspaceId: Id<"workspaces">;
    actorUserId?: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, string>;
  },
) {
  await ctx.db.insert("auditLogs", {
    workspaceId: entry.workspaceId,
    at: Date.now(),
    actorUserId: entry.actorUserId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    metadata: entry.metadata,
  });
}

export async function defaultWorkspaceIdForUser(
  ctx: MutationCtx,
  userId: string,
): Promise<Id<"workspaces"> | null> {
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  return profile?.defaultWorkspaceId ?? null;
}
