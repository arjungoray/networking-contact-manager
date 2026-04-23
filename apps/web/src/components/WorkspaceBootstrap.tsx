"use client";

import { useAuth } from "@clerk/nextjs";
import { api } from "@packages/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { useEffect, useRef } from "react";

/** Ensures Convex has a personal workspace row after Clerk session is ready (web + shared backend). */
export default function WorkspaceBootstrap() {
  const { isLoaded, isSignedIn } = useAuth();
  const ensure = useMutation(api.workspaces.ensurePersonalWorkspace);
  const attempted = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (attempted.current) return;
    attempted.current = true;
    void ensure().catch(() => {
      attempted.current = false;
    });
  }, [isLoaded, isSignedIn, ensure]);

  return null;
}
