<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->

## Linear Task Execution

When working through backlog items or Linear-style issues one at a time, explicitly use the `$linear-task-implementer` skill.

Prefer task sources in this order:

1. A pasted Linear issue title and description
2. A local export or copied issue markdown
3. The repo backlog artifacts in [`../../tooling/linear/orbit-linear-summary.md`](../../tooling/linear/orbit-linear-summary.md), [`../../tooling/linear/orbit-linear-tasks.mjs`](../../tooling/linear/orbit-linear-tasks.mjs), and [`../../tooling/linear/orbit-linear-import.csv`](../../tooling/linear/orbit-linear-import.csv)

Use the skill to take a single issue through codebase discovery, implementation, verification, and a concise progress update before moving to the next task.
