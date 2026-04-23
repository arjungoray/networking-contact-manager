import { internalMutation } from "../_generated/server";
import { v } from "convex/values";
import { insertAuditLog } from "../lib/audit";
import { bootstrapUserWorkspaceCore } from "../workspaceBootstrap";

const DEV_SAMPLE_COMPANY = "Orbit sample company";

/**
 * Dev / dashboard utility: create a default personal workspace and user profile
 * for a Clerk `sub` if missing. Not exposed publicly.
 */
export const bootstrapUserWorkspace = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    return await bootstrapUserWorkspaceCore(ctx, userId, "My workspace");
  },
});

/**
 * Idempotent dev seed: one company, one contact, one tag, and list membership
 * after workspace bootstrap. Safe to run multiple times.
 */
export const seedOrbitDevSample = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const { workspaceId } = await bootstrapUserWorkspaceCore(
      ctx,
      userId,
      "My workspace",
    );
    const now = Date.now();

    const companyWithName = await ctx.db
      .query("companies")
      .withIndex("by_workspaceId_name", (q) =>
        q.eq("workspaceId", workspaceId).eq("name", DEV_SAMPLE_COMPANY),
      )
      .first();
    if (companyWithName) {
      return { workspaceId, seeded: false as const, reason: "already_seeded" };
    }

    const companyId = await ctx.db.insert("companies", {
      workspaceId,
      name: DEV_SAMPLE_COMPANY,
      website: "https://example.com",
      updatedAt: now,
      updatedByUserId: userId,
    });

    const contactId = await ctx.db.insert("contacts", {
      workspaceId,
      displayName: "Alex Orbit",
      firstName: "Alex",
      lastName: "Orbit",
      primaryEmail: "alex.orbit@example.com",
      jobTitle: "Product",
      companyId,
      status: "active",
      updatedAt: now,
      updatedByUserId: userId,
    });

    const tagId = await ctx.db.insert("tags", {
      workspaceId,
      name: "inner-circle",
      color: "#4EA7FC",
      updatedAt: now,
    });

    await ctx.db.insert("tagOnContacts", {
      workspaceId,
      tagId,
      contactId,
    });

    const listId = await ctx.db.insert("lists", {
      workspaceId,
      name: "Sample list",
      kind: "manual",
      updatedAt: now,
    });

    await ctx.db.insert("listContacts", { workspaceId, listId, contactId });

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: userId,
      action: "dev.sample_data_seeded",
      targetType: "workspace",
      targetId: workspaceId,
      metadata: { source: "seedOrbitDevSample" },
    });

    await ctx.db.insert("interactions", {
      workspaceId,
      type: "meeting",
      title: "Kickoff (sample)",
      body: "Dev seed interaction for timeline testing.",
      occurredAt: now,
      contactId,
      companyId,
      updatedAt: now,
      updatedByUserId: userId,
    });

    return {
      workspaceId,
      seeded: true as const,
      companyId,
      contactId,
      tagId,
      listId,
    };
  },
});
