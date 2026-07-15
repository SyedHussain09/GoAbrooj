import { OnboardingForm } from "@/features/onboarding/onboarding-form";

export default function OnboardingPage() {
  return (
    <main className="onboarding-page">
      <header>
        <span className="section-number">Adaptive onboarding</span>
        <h1>Build the profile this decision needs.</h1>
        <p>
          No passport numbers, government IDs, exact birth date, or protected
          traits enter recommendation ranking.
        </p>
      </header>
      <OnboardingForm />
    </main>
  );
}
