/**
 * Structured logs for Convex dashboard / log drains. Pair with external APM (e.g. Sentry cron for actions) when needed.
 */
export function convexStructuredLog(
  level: "error" | "warn" | "info",
  scope: string,
  message: string,
  fields: Record<string, string | number | boolean | null | undefined> = {},
): void {
  const line = JSON.stringify({
    orbitTelemetry: true,
    source: "orbit.convex",
    level,
    scope,
    message,
    ...fields,
    t: Date.now(),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export function convexLogFailure(
  scope: string,
  err: unknown,
  fields: Record<string, string | number | boolean | null | undefined> = {},
): void {
  const message = err instanceof Error ? err.message : String(err);
  convexStructuredLog("error", scope, message, {
    ...fields,
    stack: err instanceof Error ? err.stack : undefined,
  });
}
