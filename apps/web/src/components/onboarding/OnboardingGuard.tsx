"use client";

import { useUser } from "@clerk/nextjs";
import { api } from "@packages/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * When the user is signed in but has not completed first-run setup, keep them
 * out of the main workspace until they finish onboarding. Marketing (`/`) stays
 * reachable; setup and onboarding routes are always reachable.
 */
export function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const didRedirect = useRef(false);

  const status = useQuery(
    api.onboarding.getOnboardingStatus,
    isLoaded && isSignedIn ? {} : "skip",
  );

  const exempt =
    pathname === "/" ||
    (pathname != null && pathname.startsWith("/onboarding")) ||
    (pathname != null && pathname.startsWith("/settings"));

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (exempt) return;
    if (status === undefined) return;
    if (status.kind !== "needs_onboarding") return;
    if (didRedirect.current) return;
    didRedirect.current = true;
    router.replace("/onboarding");
  }, [isLoaded, isSignedIn, status, router, exempt]);

  if (!isLoaded) {
    return <>{children}</>;
  }
  if (!isSignedIn || exempt) {
    return <>{children}</>;
  }
  if (status === undefined) {
    return <>{children}</>;
  }
  if (status.kind === "needs_onboarding") {
    return (
      <div className="container flex min-h-[40vh] items-center justify-center font-montserrat text-sm text-ink/55">
        Opening setup…
      </div>
    );
  }
  return <>{children}</>;
}
