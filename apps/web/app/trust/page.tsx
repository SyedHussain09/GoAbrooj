import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Trust, Evidence and Product Limitations",
  description:
    "Understand what GoAbrooj verifies, what it cannot promise, its independent status, security posture, and country-coverage limits.",
  alternates: { canonical: "/trust" },
};

export default function TrustPage() {
  return (
    <ContentPage
      eyebrow="Trust center"
      title="Independent guidance with visible limits."
      intro="GoAbrooj is not a government, immigration authority, university, employer, recruiter, or law firm. Citing an authority never implies affiliation."
    >
      <h2>What we verify</h2>
      <p>
        We can verify source ownership, exact URLs, publication state, dates,
        jurisdiction, license metadata, and whether a factual statement is
        supported by retrieved reviewed evidence.
      </p>
      <h2>What we cannot promise</h2>
      <p>
        We never promise a visa, admission, employment, salary, government
        approval, fraud-free outcome, or guaranteed career success.
      </p>
      <h2>Security posture</h2>
      <p>
        Private data is protected by server-side authorization, deny-by-default
        row security, owner-scoped private storage, redacted logs, secret
        scanning, webhook verification, and strict client/server code
        boundaries.
      </p>
      <h2>Launch limitations</h2>
      <p>
        India and UAE are the initial validation slice. Additional destinations
        stay gated until their source, license, employment, study, complaint,
        freshness, change-detection, and human-review requirements pass.
      </p>
      <div className="notice notice-warning">
        <strong>Legal review remains a launch gate.</strong>
        <p>
          Technical controls prepare the product for review; they do not by
          themselves establish legal, privacy, tax, immigration, or regulatory
          compliance.
        </p>
      </div>
    </ContentPage>
  );
}
