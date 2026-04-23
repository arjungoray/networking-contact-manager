/**
 * Product analytics: typed event names and a small client sink.
 * Wire `initOrbitAnalytics({ sink })` to PostHog, Segment, etc. when ready.
 */

/** Creation & capture */
export const ORBIT_ANALYTICS_EVENTS = {
  CREATION_NOTE: "orbit.creation.note",
  CREATION_CONTACT: "orbit.creation.contact",
  CREATION_COMPANY: "orbit.creation.company",
  CREATION_INTERACTION: "orbit.creation.interaction",
  CREATION_REMINDER: "orbit.creation.reminder",
  CREATION_TASK: "orbit.creation.task",
  INTERACTION_LOGGED: "orbit.interaction.logged",
  REMINDER_VIEWED: "orbit.reminder.viewed",
  REMINDER_CREATED: "orbit.reminder.created",
  REMINDER_COMPLETED: "orbit.reminder.completed",
  REMINDER_DISMISSED: "orbit.reminder.dismissed",
  SEARCH_COMMAND_PALETTE: "orbit.search.command_palette",
  SEARCH_NOTES_FILTER: "orbit.search.notes_filter",
  SEARCH_GLOBAL: "orbit.search.global",
  AI_NOTE_SUMMARY_REQUESTED: "orbit.ai.note_summary_requested",
  AI_NOTE_SUMMARY_COMPLETED: "orbit.ai.note_summary_completed",
  AI_NOTE_SUMMARY_FAILED: "orbit.ai.note_summary_failed",
  AI_ACTION_OTHER: "orbit.ai.action",
  INTEGRATION_CONNECTED: "orbit.integration.connected",
  INTEGRATION_DISCONNECTED: "orbit.integration.disconnected",
  INTEGRATION_SYNC_STARTED: "orbit.integration.sync_started",
  INTEGRATION_SYNC_FAILED: "orbit.integration.sync_failed",
  QUICK_ACTION_INVOKED: "orbit.quick_action.invoked",
  NAV_COMMAND: "orbit.nav.command_palette",
} as const;

/** Buckets for search analytics — never emit raw query text. */
export function searchQueryLengthBucket(
  length: number,
): "0" | "1-10" | "11-40" | "41+" {
  if (length <= 0) return "0";
  if (length <= 10) return "1-10";
  if (length <= 40) return "11-40";
  return "41+";
}

export type OrbitAnalyticsEventName =
  (typeof ORBIT_ANALYTICS_EVENTS)[keyof typeof ORBIT_ANALYTICS_EVENTS];

export type OrbitAnalyticsProps = Record<
  string,
  string | number | boolean | null | undefined
>;

export type OrbitAnalyticsSink = (
  name: OrbitAnalyticsEventName,
  props: Record<string, string | number | boolean> | undefined,
) => void;

let sink: OrbitAnalyticsSink | undefined;
let debugToConsole = false;

export function initOrbitAnalytics(options?: {
  sink?: OrbitAnalyticsSink;
  /** When true, also logs each event with `console.debug`. */
  debug?: boolean;
}) {
  sink = options?.sink;
  debugToConsole = options?.debug ?? false;
}

function normalizeProps(
  properties?: OrbitAnalyticsProps,
): Record<string, string | number | boolean> | undefined {
  if (!properties) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(properties)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "boolean" || typeof v === "number") out[k] = v;
    else out[k] = String(v);
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Emit a product analytics event. Never throws.
 */
export function trackOrbitEvent(
  name: OrbitAnalyticsEventName,
  properties?: OrbitAnalyticsProps,
) {
  const props = normalizeProps(properties);
  if (sink) {
    try {
      sink(name, props);
    } catch {
      /* analytics must not break the app */
    }
  }
  if (debugToConsole) {
    const c = (globalThis as { console?: { debug?: (...a: unknown[]) => void } })
      .console;
    c?.debug?.("[orbit:analytics]", name, props ?? {});
  }
}

/** @deprecated Prefer `ORBIT_ANALYTICS_EVENTS` + `trackOrbitEvent`. */
export function orbitEventName(name: string): `orbit.${string}` {
  return `orbit.${name}` as const;
}
