/**
 * Set a Linear issue state by identifier (e.g. ENG-5) and state name (e.g. "In Progress").
 * Loads LINEAR_* from .env / .env.local like linear-next-issue.mjs.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "../..");

function loadLinearEnvFromFiles() {
  for (const rel of [".env", ".env.local", "tooling/.env.local"]) {
    const p = join(repoRoot, rel);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq === -1) continue;
      const k = t.slice(0, eq).trim().replace(/^export\s+/, "");
      if (!k.startsWith("LINEAR_")) continue;
      let v = t.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
      if (v.length > 0 && process.env[k] == null) process.env[k] = v;
    }
  }
}

loadLinearEnvFromFiles();

const apiKey = process.env.LINEAR_API_KEY;
if (!apiKey) {
  console.error("Set LINEAR_API_KEY");
  process.exit(1);
}

const identifier = process.argv[2];
const stateName = process.argv[3] || "In Progress";
if (!identifier) {
  console.error("Usage: node linear-set-issue-state.mjs ENG-5 [\"In Progress\"]");
  process.exit(1);
}

const parsed = parseIssueRef(identifier);
if (!parsed) {
  console.error('Identifier must look like "TEAM-123" (e.g. ENG-5).');
  process.exit(1);
}

const endpoint = "https://api.linear.app/graphql";

async function gql(query, variables = {}) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: apiKey,
    },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

/** Parse "ENG-5" → { teamKey: "ENG", number: 5 } */
function parseIssueRef(ref) {
  const m = String(ref).trim().match(/^([A-Za-z0-9]+)-(\d+)$/);
  if (!m) return null;
  return { teamKey: m[1], number: parseInt(m[2], 10) };
}

const issueQuery = `
  query IssueForState($teamKey: String!, $number: Float!) {
    issues(
      filter: { team: { key: { eq: $teamKey } }, number: { eq: $number } }
      first: 1
    ) {
      nodes {
        id
        identifier
        team {
          id
          states {
            nodes {
              id
              name
              type
            }
          }
        }
      }
    }
  }
`;

const updateMutation = `
  mutation UpdateIssueState($id: String!, $stateId: String!) {
    issueUpdate(id: $id, input: { stateId: $stateId }) {
      success
      issue {
        identifier
        state {
          name
          type
        }
      }
    }
  }
`;

const body = await gql(issueQuery, {
  teamKey: parsed.teamKey,
  number: parsed.number,
});
if (body.errors?.length) {
  console.error(JSON.stringify(body.errors, null, 2));
  process.exit(1);
}
const issue = body.data?.issues?.nodes?.[0];
if (!issue) {
  console.error(`No issue found for identifier ${identifier}`);
  process.exit(1);
}

const states = issue.team?.states?.nodes || [];
const target = states.find(
  (s) => s.name.toLowerCase() === stateName.toLowerCase(),
);
if (!target) {
  console.error(
    `No state named "${stateName}". Available: ${states.map((s) => s.name).join(", ")}`,
  );
  process.exit(1);
}

const upd = await gql(updateMutation, { id: issue.id, stateId: target.id });
if (upd.errors?.length) {
  console.error(JSON.stringify(upd.errors, null, 2));
  process.exit(1);
}
if (!upd.data?.issueUpdate?.success) {
  console.error(JSON.stringify(upd, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      identifier: upd.data.issueUpdate.issue.identifier,
      state: upd.data.issueUpdate.issue.state,
    },
    null,
    2,
  ),
);
