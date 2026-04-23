/**
 * Fetches the next open work item from the Linear GraphQL API (not `tooling/linear/*.csv`).
 * Requires: LINEAR_API_KEY (https://linear.app/settings/api)
 *
 * Scoping (set at least one, or use LINEAR_ALLOW_WIDE=1 for any open issue in the workspace):
 *   LINEAR_PROJECT, LINEAR_TEAM (key), LINEAR_TEAM_NAME, LINEAR_DEBUG=1
 *
 * Ordering (how “next work” is chosen — see `compareIssues` below):
 *   LINEAR_NEXT_STATE_ORDER=backlog_first | wip_first
 *     backlog_first (default) — unstarted / backlog / triage before in-progress
 *     wip_first — in-progress and triage before not-started (finish active work)
 *   LINEAR_PHASE_ORDER — comma list for milestone labels, e.g. "M1,M2,M3" (low index = do sooner).
 *     Issues whose labels include e.g. "M1" or "[M1] …" sort before "M2". Default includes MVP, M1–M6, P2–P3.
 *   Then: Linear priority (1 urgent → 4 low, 0/none last), due date, Linear sortOrder, createdAt.
 *
 * The script loads every matching issue (paginated) so ordering is not limited to the first 100 rows.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "../..");

const PAGE_SIZE = 100;
const MAX_NODES = 2000;

function parseEnvLine(line) {
  const t = line.trim();
  if (!t || t.startsWith("#")) return null;
  const eq = t.indexOf("=");
  if (eq === -1) return null;
  const k = t.slice(0, eq).trim().replace(/^export\s+/, "");
  if (!k.startsWith("LINEAR_")) return null;
  let v = t.slice(eq + 1).trim();
  v = v.replace(/^['"]|['"]$/g, "");
  return { k, v };
}

function loadLinearEnvFromFiles() {
  const fromFiles = {};
  for (const rel of [".env", ".env.local", "tooling/.env.local"]) {
    const p = join(repoRoot, rel);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const parsed = parseEnvLine(line);
      if (!parsed) continue;
      if (parsed.v.length > 0) fromFiles[parsed.k] = parsed.v;
    }
  }
  for (const [k, v] of Object.entries(fromFiles)) {
    if (process.env[k] == null) process.env[k] = v;
  }
}

loadLinearEnvFromFiles();

const endpoint = "https://api.linear.app/graphql";

const apiKey = process.env.LINEAR_API_KEY;
if (!apiKey) {
  console.error(
    "Set LINEAR_API_KEY (Linear → Settings → API) in the environment or in .env at the repo root.",
  );
  process.exit(1);
}

const projectName = (process.env.LINEAR_PROJECT || "").trim();
const teamKey = (process.env.LINEAR_TEAM || "").trim() || null;
const teamName = (process.env.LINEAR_TEAM_NAME || "").trim() || null;
const allowWide = process.env.LINEAR_ALLOW_WIDE === "1" || process.env.LINEAR_ALLOW_WIDE === "true";
const isDebug = process.env.LINEAR_DEBUG === "1" || process.env.LINEAR_DEBUG === "true";

/** @type {'backlog_first' | 'wip_first'} */
const stateOrderMode =
  process.env.LINEAR_NEXT_STATE_ORDER === "wip_first" ? "wip_first" : "backlog_first";

const phaseOrderList = (process.env.LINEAR_PHASE_ORDER || "MVP,M1,M2,M3,M4,M5,M6,P2,P3")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

const issuesPageQueryFull = `
  query LinearIssuesPage($filter: IssueFilter, $first: Int!, $after: String) {
    issues(first: $first, after: $after, filter: $filter) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        identifier
        title
        description
        url
        priority
        sortOrder
        createdAt
        dueDate
        state {
          name
          type
        }
        project {
          name
        }
        team {
          name
          key
        }
        labels {
          nodes {
            name
          }
        }
      }
    }
  }
`;

const issuesPageQueryNoSortOrder = `
  query LinearIssuesPage($filter: IssueFilter, $first: Int!, $after: String) {
    issues(first: $first, after: $after, filter: $filter) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        identifier
        title
        description
        url
        priority
        createdAt
        dueDate
        state {
          name
          type
        }
        project {
          name
        }
        team {
          name
          key
        }
        labels {
          nodes {
            name
          }
        }
      }
    }
  }
`;

const queryWorkspaceScope = `
  query LinearWorkspaceScope {
    teams(first: 50) {
      nodes {
        name
        key
      }
    }
    projects(first: 100) {
      nodes {
        name
      }
    }
  }
`;

function buildFilter() {
  const stateFilter = { type: { nin: ["completed", "canceled"] } };
  const and = [{ state: stateFilter }];

  if (projectName) and.push({ project: { name: { eq: projectName } } });
  if (teamKey) and.push({ team: { key: { eq: teamKey } } });
  else if (teamName) and.push({ team: { name: { eq: teamName } } });

  if (and.length === 1 && !allowWide) {
    return null;
  }

  return { and };
}

/** Linear: 1=urgent … 4=low, 0 or missing = no priority (we rank last). */
function effectivePriority(p) {
  if (p == null || p === 0) return 5;
  return p;
}

/** @param {string | null | undefined} t */
function stateTypeRank(t) {
  if (!t) return 3;
  if (stateOrderMode === "wip_first") {
    if (t === "started" || t === "triage") return 0;
    return 1;
  }
  if (t === "started") return 1;
  if (t === "triage" || t === "unstarted" || t === "backlog") return 0;
  return 0;
}

function labelTextMatchesPhase(text, ph) {
  if (!ph) return false;
  const t = text.toLowerCase();
  const p = ph.toLowerCase();
  if (t.includes(`[${p}]`) || t.includes(`[${p.toUpperCase()}]`)) return true;
  if (/^m\d+$/i.test(p)) {
    return new RegExp(
      `\\[${p.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\]|\\b${p.replace(
        /[.*+?^${}()|[\\]\\]/g,
        "\\$&",
      )}(?!\\d)`,
      "i",
    ).test(t);
  }
  return new RegExp(
    `\\[${p.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\]|\\b${p.replace(
      /[.*+?^${}()|[\\]\\]/g,
      "\\$&",
    )}\\b`,
    "i",
  ).test(t);
}

function phaseRankFromLabels(issue) {
  const labelNames = (issue.labels?.nodes || []).map((l) => l.name || "");
  const text = labelNames.join(" \n ");
  let best = 99;
  for (let i = 0; i < phaseOrderList.length; i++) {
    const ph = phaseOrderList[i];
    if (labelTextMatchesPhase(text, ph) && i < best) best = i;
  }
  return best;
}

const MAX_TS = 8_640_000_000_000_000; // + far future for null due dates
function dueTs(iso) {
  if (iso == null) return MAX_TS;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? MAX_TS : t;
}

function sortKeyForIssue(issue) {
  return {
    stateR: stateTypeRank(issue.state?.type),
    phaseR: phaseRankFromLabels(issue),
    pr: effectivePriority(issue.priority),
    due: dueTs(issue.dueDate),
    so: Number(issue.sortOrder) || 0,
    created: dueTs(issue.createdAt) || 0,
  };
}

function compareIssues(a, b) {
  const A = sortKeyForIssue(a);
  const B = sortKeyForIssue(b);
  if (A.stateR !== B.stateR) return A.stateR - B.stateR;
  if (A.phaseR !== B.phaseR) return A.phaseR - B.phaseR;
  if (A.pr !== B.pr) return A.pr - B.pr;
  if (A.due !== B.due) return A.due - B.due;
  if (A.so !== B.so) return A.so - B.so;
  if (A.created !== B.created) return A.created - B.created;
  return (a.identifier || "").localeCompare(b.identifier || "");
}

async function postGraphQL(body) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: apiKey,
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function fetchAllIssuesWithQuery(filter, queryText) {
  const all = [];
  let after = null;
  let hasNext = true;

  while (hasNext && all.length < MAX_NODES) {
    const body = await postGraphQL({
      query: queryText,
      variables: { filter, first: PAGE_SIZE, after },
    });
    if (body.errors?.length) {
      throw new Error(
        `GraphQL: ${body.errors.map((e) => e.message).join("; ")}`,
      );
    }
    const nodes = body.data?.issues?.nodes || [];
    const pageInfo = body.data?.issues?.pageInfo;
    for (const n of nodes) {
      if (n?.state?.type) all.push(n);
    }
    hasNext = pageInfo?.hasNextPage && nodes.length > 0;
    after = pageInfo?.endCursor || null;
  }

  return all;
}

async function fetchAllIssues(filter) {
  try {
    return await fetchAllIssuesWithQuery(filter, issuesPageQueryFull);
  } catch (e) {
    const msg = String(e?.message || e);
    if (/sortOrder|Cannot query field/.test(msg)) {
      console.error(
        "Note: sortOrder is unavailable; falling back without it (order uses priority, due date, createdAt).",
      );
      return fetchAllIssuesWithQuery(filter, issuesPageQueryNoSortOrder);
    }
    throw e;
  }
}

function printSortDebug(issue) {
  return {
    stateOrder: stateOrderMode,
    stateTypeRank: stateTypeRank(issue.state?.type),
    phaseOrderIndex: phaseRankFromLabels(issue),
    effectivePriority: effectivePriority(issue.priority),
    dueDate: issue.dueDate,
    sortOrder: issue.sortOrder,
    createdAt: issue.createdAt,
  };
}

async function main() {
  if (isDebug) {
    const body = await postGraphQL({ query: queryWorkspaceScope });
    if (body.errors?.length) {
      console.error(JSON.stringify(body.errors, null, 2));
      process.exit(1);
    }
    const teams = body.data?.teams?.nodes || [];
    const projects = body.data?.projects?.nodes || [];
    console.log(
      JSON.stringify(
        {
          teams: teams.map((t) => ({ name: t.name, key: t.key })),
          projectNames: projects.map((p) => p.name),
        },
        null,
        2,
      ),
    );
    return;
  }

  const filter = buildFilter();
  if (!filter) {
    console.error(
      'Set a scope: LINEAR_PROJECT, LINEAR_TEAM (key), and/or LINEAR_TEAM_NAME. Example for a team named "Engineering" with no project filter:\n' +
        "  export LINEAR_TEAM_NAME=Engineering\n" +
        "Or run: LINEAR_DEBUG=1 pnpm linear:next\n" +
        "To search all open issues in the workspace, set LINEAR_ALLOW_WIDE=1 (capped at " +
        MAX_NODES +
        " issues)",
    );
    process.exit(1);
  }

  let open;
  try {
    open = await fetchAllIssues(filter);
  } catch (e) {
    console.error(e?.message || e);
    process.exit(1);
  }

  if (open.length === 0) {
    const hint =
      (projectName ? ` project="${projectName}"` : "") +
      (teamKey ? ` team key="${teamKey}"` : "") +
      (teamName ? ` team name="${teamName}"` : "");
    console.log(
      JSON.stringify(
        {
          message: `No open issues for${hint || " this filter"}. Use LINEAR_DEBUG=1 to list team keys/names and project names, or widen scope (e.g. unset LINEAR_PROJECT if issues are not in that project).`,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  open.sort(compareIssues);

  const next = open[0];
  const out = {
    identifier: next.identifier,
    title: next.title,
    url: next.url,
    state: next.state,
    description: next.description,
  };
  if (process.env.LINEAR_NEXT_EXPLAIN === "1" || process.env.LINEAR_NEXT_EXPLAIN === "true") {
    out.sorting = {
      mode: "See header comment: state order, phase labels, priority, due, sortOrder, createdAt",
      ...printSortDebug(next),
    };
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
