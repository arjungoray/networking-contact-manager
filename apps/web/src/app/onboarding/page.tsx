import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import Header from "@/components/Header";

export default function OnboardingPage() {
  return (
    <main className="min-h-screen">
      <Header />
      <OnboardingWizard />
    </main>
  );
}
