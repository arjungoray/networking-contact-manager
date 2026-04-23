import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type AnyCtx = QueryCtx | MutationCtx;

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

/**
 * Throws if the user is not the workspace owner and not an active member row.
 */
export async function requireWorkspaceMember(
  ctx: AnyCtx,
  userId: string,
  workspaceId: Id<"workspaces">,
): Promise<void> {
  const ws = await ctx.db.get(workspaceId);
  if (!ws) throw new Error("Workspace not found");

  if (ws.ownerUserId === userId) return;

  const members = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
    .collect();

  const allowed = members.some((m) => {
    if (m.status === "removed") return false;
    if (m.status === "invited") return false;
    if (!workspaceMemberMatchesUserId(m, userId)) return false;
    return m.status === "active" || m.status == null;
  });

  if (!allowed) {
    throw new Error("You do not have access to this workspace");
  }
}
