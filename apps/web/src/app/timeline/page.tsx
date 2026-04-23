"use client";

import Header from "@/components/Header";
import { TimelineScreen } from "@/components/timeline/TimelineScreen";
import { api } from "@packages/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import Link from "next/link";

export default function TimelinePage() {
  const workspace = useQuery(api.onboarding.getDefaultWorkspace, {});

  if (workspace === undefined) {
    return (
      <main className="min-h-screen pb-16">
        <Header />
        <div className="container max-w-6xl py-16">
          <p className="font-montserrat text-sm text-ink/55">
            Loading workspace…
          </p>
        </div>
      </main>
    );
  }

  if (workspace === null) {
    return (
      <main className="min-h-screen pb-16">
        <Header />
        <div className="container max-w-6xl py-16">
          <p className="max-w-md font-inter text-sm text-ink/70">
            No default workspace is linked to your profile yet. Finish
            onboarding to use the timeline.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 font-montserrat text-sm font-medium text-white"
          >
            Continue onboarding
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-16">
      <Header />
      <div className="container max-w-6xl py-8 sm:py-12">
        <TimelineScreen workspaceId={workspace.workspaceId} />
      </div>
    </main>
  );
}
