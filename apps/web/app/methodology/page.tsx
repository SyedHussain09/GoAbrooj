import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Evidence-Based Career Guidance Methodology",
  description:
    "Learn how GoAbrooj separates facts, estimates, assumptions, advice, source quality, jurisdiction, freshness, and uncertainty.",
  alternates: { canonical: "/methodology" },
};

export default function MethodologyPage() {
  return (
    <ContentPage
      eyebrow="Evidence methodology"
      title="How GoAbrooj separates facts, estimates, assumptions, and advice."
      intro="A fluent answer is not enough. Each meaningful factual recommendation must resolve to an approved source version in the applicable jurisdiction."
    >
      <h2>The evidence chain</h2>
      <p>
        Answer or roadmap statement → normalized claim → reviewed fact →
        immutable source version → source authority → official URL → effective
        and last-checked dates → jurisdiction.
      </p>
      <h2>Source hierarchy</h2>
      <p>
        Legislation, government departments, immigration and labour regulators,
        embassies, statutory authorities, and official statistics are Tier A.
        Official public services are Tier B. Lower tiers cannot override a
        relevant primary authority.
      </p>
      <h2>Publication control</h2>
      <p>
        Automated extraction creates drafts. High-risk content about
        immigration, work permissions, public fees, employment law, licensing,
        or official eligibility requires Tier A or appropriate Tier B evidence
        and human review before publication.
      </p>
      <h2>Recommendation scoring</h2>
      <p>
        The initial scorer is a transparent weighted baseline. It considers
        skills, transferable skills, interests, education, experience, language
        readiness, time, budget, evidence quality, freshness, gap size, and
        pathway risk. We do not call it trained machine learning.
      </p>
      <h2>Honest no-answer mode</h2>
      <p>
        When evidence is missing, stale, conflicting, or from an incompatible
        jurisdiction, the system does not fill the gap with general model
        knowledge. It shows what was checked and a safer next action.
      </p>
    </ContentPage>
  );
}
