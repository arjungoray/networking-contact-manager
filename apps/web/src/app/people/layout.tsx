import { OnboardingGuard } from "@/components/onboarding/OnboardingGuard";

export default function PeopleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <OnboardingGuard>{children}</OnboardingGuard>;
}
