import { OnboardingGuard } from "@/components/onboarding/OnboardingGuard";

export default function TodayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <OnboardingGuard>{children}</OnboardingGuard>;
}
