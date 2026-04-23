import OpenAI from "openai";
import { internalAction, internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { defaultWorkspaceIdForUser, insertAuditLog } from "./lib/audit";
import { convexLogFailure } from "./lib/observability";
import { missingEnvVariableUrl } from "./utils";

export const openaiKeySet = query({
  args: {},
  handler: async () => {
    return Boolean(process.env.OPENAI_API_KEY);
  },
});

export const recordNoteAiOutcome = internalMutation({
  args: {
    noteId: v.id("notes"),
    outcome: v.union(v.literal("success"), v.literal("failure")),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, { noteId, outcome, detail }) => {
    const note = await ctx.db.get(noteId);
    if (!note) return;

    const workspaceId =
      note.workspaceId ?? (await defaultWorkspaceIdForUser(ctx, note.userId));
    if (!workspaceId) return;

    const metadata =
      detail !== undefined ? { detail: detail.slice(0, 500) } : undefined;

    await insertAuditLog(ctx, {
      workspaceId,
      actorUserId: note.userId,
      action:
        outcome === "success"
          ? "openai.note_summary.completed"
          : "openai.note_summary.failed",
      targetType: "note",
      targetId: noteId,
      metadata,
    });
  },
});

export const summary = internalAction({
  args: {
    id: v.id("notes"),
    title: v.string(),
    content: v.string(),
  },
  handler: async (ctx, { id, title, content }) => {
    const recordOutcome = (outcome: "success" | "failure", detail?: string) =>
      ctx.runMutation(internal.openai.recordNoteAiOutcome, {
        noteId: id,
        outcome,
        detail,
      });

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      const error = missingEnvVariableUrl(
        "OPENAI_API_KEY",
        "https://platform.openai.com/account/api-keys",
      );
      convexLogFailure("openai.summary", new Error(error), { noteId: id });
      await ctx.runMutation(internal.openai.saveSummary, {
        id: id,
        summary: error,
      });
      await recordOutcome("failure", error);
      return;
    }

    try {
      const openai = new OpenAI({ apiKey });
      const output = await openai.responses.create({
        model: "gpt-5.4-mini",
        instructions:
          "You summarize user notes in concise plain English. Respond with summary text only.",
        input: `Summarize the following note.\n\nTitle: ${title}\n\nContent:\n${content}`,
      });
      const summaryText = output.output_text.trim();

      if (!summaryText)
        throw new Error(`OpenAI returned an empty summary for note '${id}'`);

      await ctx.runMutation(internal.openai.saveSummary, {
        id,
        summary: summaryText,
      });
      await recordOutcome("success");
    } catch (err) {
      convexLogFailure("openai.summary", err, { noteId: id });
      await recordOutcome(
        "failure",
        err instanceof Error ? err.message : String(err),
      );
      throw err;
    }
  },
});

export const saveSummary = internalMutation({
  args: {
    id: v.id("notes"),
    summary: v.string(),
  },
  handler: async (ctx, { id, summary }) => {
    await ctx.db.patch(id, {
      summary,
    });
  },
});
