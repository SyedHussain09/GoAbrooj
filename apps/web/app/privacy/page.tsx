import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Privacy readiness",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <ContentPage
      eyebrow="Privacy readiness"
      title="Collect less. Explain why. Give control back."
      intro="This technical privacy notice is a pre-launch placeholder and must be replaced or approved by qualified counsel before production launch."
    >
      <h2>Launch data minimization</h2>
      <p>
        GoAbrooj does not request a birth date, passport number, government ID
        number, full financial-account details, or sensitive identity document
        during onboarding.
      </p>
      <h2>User controls</h2>
      <p>
        The architecture supports access, correction, export, deletion, consent
        history, memory controls, chat deletion, document deletion, and signed
        private access.
      </p>
      <h2>Model-assisted processing</h2>
      <p>
        Model-assisted guidance is optional and requires separate consent.
        Sensitive-document processing remains disabled until scanning, provider
        terms, retention, and cross-border privacy controls are verified.
      </p>
      <h2>Review required</h2>
      <p>
        Final notices must document purposes, retention, vendors/processors,
        international transfers, grievances, legal bases, cookies, marketing
        choice, and jurisdiction-specific rights.
      </p>
    </ContentPage>
  );
}
