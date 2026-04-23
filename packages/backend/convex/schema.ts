import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  workspaces: defineTable({
    name: v.string(),
    isPersonal: v.boolean(),
  }),

  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    tokenIdentifier: v.string(),
    role: v.union(v.literal("owner"), v.literal("member")),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_workspaceId", ["workspaceId"]),

  notes: defineTable({
    userId: v.string(),
    workspaceId: v.optional(v.id("workspaces")),
    title: v.string(),
    content: v.string(),
    summary: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_workspaceId", ["workspaceId"]),
});
