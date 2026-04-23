import { type ReactNode, useCallback, useMemo, useRef } from "react";
import { ClerkProvider, useAuth } from "@clerk/clerk-expo";
import { tokenCache } from "@clerk/clerk-expo/token-cache";
import { ConvexProviderWithAuth, ConvexReactClient } from "convex/react";

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!convexUrl)
  throw new Error(
    "Missing EXPO_PUBLIC_CONVEX_URL for the native Convex client",
  );

if (!clerkPublishableKey)
  throw new Error(
    "Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY for the native Clerk client",
  );

const convex = new ConvexReactClient(convexUrl);

function useConvexClerkAuth() {
  const { getToken, isLoaded, isSignedIn, orgId, orgRole } = useAuth();
  const getTokenRef = useRef(getToken);

  getTokenRef.current = getToken;

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
      const skipCache = forceRefreshToken;

      try {
        const integrationToken = await getTokenRef.current({ skipCache });
        if (integrationToken) return integrationToken;

        return await getTokenRef.current({
          template: "convex",
          skipCache,
        });
      } catch (error) {
        console.warn("Failed to fetch Clerk token for Convex", error);
        return null;
      }
    },
    [orgId, orgRole],
  );

  return useMemo(
    () => ({
      isLoading: !isLoaded,
      isAuthenticated: isSignedIn ?? false,
      fetchAccessToken,
    }),
    [fetchAccessToken, isLoaded, isSignedIn],
  );
}

export default function ConvexClientProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ClerkProvider publishableKey={clerkPublishableKey} tokenCache={tokenCache}>
      <ConvexProviderWithAuth client={convex} useAuth={useConvexClerkAuth}>
        {children}
      </ConvexProviderWithAuth>
    </ClerkProvider>
  );
}
