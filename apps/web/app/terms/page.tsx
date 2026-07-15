import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Terms readiness",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <ContentPage
      eyebrow="Terms readiness"
      title="Independent information, not an outcome promise."
      intro="This is a pre-launch technical placeholder. Subscription, refund, cancellation, privacy, acceptable-use, copyright, and jurisdiction terms require counsel and business-owner approval before public launch."
    >
      <h2>Information scope</h2>
      <p>
        GoAbrooj provides career-information and planning tools. It does not act
        as a government authority, immigration adviser, lawyer, university,
        employer, or recruitment agency.
      </p>
      <h2>User responsibility</h2>
      <p>
        Requirements may change. Users must verify linked official portals
        before acting and provide truthful profile, application, education, and
        experience information.
      </p>
      <h2>Prohibited use</h2>
      <p>
        Users may not seek fabricated credentials, unlawful evasion,
        unauthorized account access, payment abuse, source scraping, malware
        delivery, or misuse of another person&apos;s documents.
      </p>
      <h2>Commercial terms</h2>
      <p>
        Plan price, period, trial, authorization, fair-use limits, cancellation,
        and renewal behavior must be shown before purchase and recorded with the
        accepted version.
      </p>
    </ContentPage>
  );
}
