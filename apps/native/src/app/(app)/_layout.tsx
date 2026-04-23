import { useAuth } from "@clerk/clerk-expo";
import { Redirect, Stack } from "expo-router";
import { Fragment } from "react";
import WorkspaceBootstrap from "../../components/WorkspaceBootstrap";

export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return null;

  if (!isSignedIn) return <Redirect href="/sign-in" />;

  return (
    <Fragment>
      <WorkspaceBootstrap />
      <Stack screenOptions={{ headerShown: false }} />
    </Fragment>
  );
}
