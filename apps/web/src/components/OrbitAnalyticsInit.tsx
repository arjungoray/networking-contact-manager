"use client";

import { useEffect } from "react";
import { initOrbitAnalytics } from "@packages/analytics";

/**
 * Installs the default analytics sink (debug console in development).
 * Replace with `sink` pointing at PostHog / Segment when keys are available.
 * When `NEXT_PUBLIC_SENTRY_DSN` is set, initializes browser error reporting.
 */
export function OrbitAnalyticsInit() {
  useEffect(() => {
    initOrbitAnalytics({
      debug: process.env.NODE_ENV === "development",
    });

    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (!dsn) return;

    let cancelled = false;
    void import("@sentry/browser").then((Sentry) => {
      if (cancelled) return;
      Sentry.init({
        dsn,
        environment: process.env.NODE_ENV,
        tracesSampleRate: 0.05,
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
