"use client";

import Header from "@/components/Header";
import { api } from "@packages/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { ArrowRight, CalendarDays, Inbox, Users } from "lucide-react";
import Link from "next/link";

export default function SetupSettingsPage() {
  const status = useQuery(api.onboarding.getOnboardingStatus, {});

  const d =
    status && status.kind !== "signed_out" && "draft" in status
      ? status.draft
      : null;
  const isReady = status?.kind === "ready";

  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-2xl py-10 sm:py-14">
        <h1 className="font-montserrat text-3xl font-semibold text-ink sm:text-4xl">
          Setup checklist
        </h1>
        <p className="mt-4 font-inter text-ink/70">
          Steps from first-run setup. Re-open the wizard anytime to change
          choices; calendar and import integrations will ship in a later
          release.
        </p>

        {status === undefined ? (
          <p className="mt-8 font-montserrat text-sm text-ink/50">Loading…</p>
        ) : status.kind === "signed_out" ? (
          <p className="mt-8 font-inter text-ink/65">
            <Link href="/onboarding" className="text-teal hover:underline">
              Sign in
            </Link>{" "}
            to view your setup.
          </p>
        ) : (
          <ul className="mt-10 space-y-3">
            <li className="flex items-center justify-between gap-4 rounded-[24px] border border-line bg-white/75 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/8">
                  <Users className="h-5 w-5 text-ink" />
                </div>
                <div>
                  <p className="font-montserrat text-sm font-medium text-ink">
                    Workspace
                  </p>
                  <p className="font-inter text-sm text-ink/55">
                    {d?.workspaceName?.trim() || "—"}
                  </p>
                </div>
              </div>
            </li>
            <li className="flex items-center justify-between gap-4 rounded-[24px] border border-line bg-white/75 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/8">
                  <Inbox className="h-5 w-5 text-ink" />
                </div>
                <div>
                  <p className="font-montserrat text-sm font-medium text-ink">
                    Imports
                  </p>
                  <p className="font-inter text-sm text-ink/55">
                    {d?.importChoice
                      ? importLabel(d.importChoice)
                      : "—"}
                  </p>
                </div>
              </div>
            </li>
            <li className="flex items-center justify-between gap-4 rounded-[24px] border border-line bg-white/75 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/8">
                  <CalendarDays className="h-5 w-5 text-ink" />
                </div>
                <div>
                  <p className="font-montserrat text-sm font-medium text-ink">
                    Calendar
                  </p>
                  <p className="font-inter text-sm text-ink/55">
                    {d?.calendarChoice
                      ? calendarLabel(d.calendarChoice)
                      : "—"}
                  </p>
                </div>
              </div>
            </li>
            <li className="flex items-center justify-between gap-4 rounded-[24px] border border-line bg-white/75 px-5 py-4">
              <div>
                <p className="font-montserrat text-sm font-medium text-ink">
                  Reminder style
                </p>
                <p className="font-inter text-sm text-ink/55">
                  {d?.reminderStyle ?? "—"}
                </p>
              </div>
            </li>
            <li className="flex items-center justify-between gap-4 rounded-[24px] border border-line bg-white/75 px-5 py-4">
              <div>
                <p className="font-montserrat text-sm font-medium text-ink">
                  Priority contact
                </p>
                <p className="font-inter text-sm text-ink/55">
                  {d?.priorityContactName?.trim() || "—"}
                </p>
              </div>
            </li>
          </ul>
        )}

        {isReady ? (
          <p className="mt-6 font-inter text-sm text-ink/60">
            You are past first-run, but you can still run the guided flow again
            to update your answers.
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
          >
            Open setup wizard
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/today"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-3 font-montserrat text-sm font-medium text-ink"
          >
            Today
          </Link>
        </div>
      </div>
    </main>
  );
}

function importLabel(c: "skipped" | "csv_planned" | "ready") {
  if (c === "skipped") return "Skipped for now";
  if (c === "csv_planned") return "CSV import planned";
  return "Ready to import";
}

function calendarLabel(c: "skipped" | "later" | "connected") {
  if (c === "skipped") return "Skipped";
  if (c === "later") return "Connect later from Settings";
  return "Will connect in Settings";
}
