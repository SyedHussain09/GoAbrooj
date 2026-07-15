import type { Metadata } from "next";

import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Compass,
  GraduationCap,
  SearchCheck,
} from "lucide-react";
import Link from "next/link";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Career, Study Abroad & Work Abroad Guidance",
  description:
    "Practical, evidence-first guidance for career planning, study abroad, international work, opportunity checks, and personalized roadmaps.",
  alternates: { canonical: "/guides" },
  openGraph: {
    title: "Career, Study Abroad & Work Abroad Guidance | GoAbrooj",
    description:
      "Plan careers, study abroad, and international work with a clear evidence-first process and traceable official sources.",
    url: "/guides",
    images: ["/og.png"],
  },
};

const guidancePaths = [
  {
    id: "career-guidance",
    icon: Compass,
    eyebrow: "Career guidance",
    title: "Turn your starting point into a practical career plan",
    intro:
      "A useful career plan begins with your evidence: the work you have done, skills you can demonstrate, constraints you cannot ignore, and outcomes you actually want.",
    checks: [
      "List demonstrated and transferable skills separately from interests.",
      "Compare possible roles using fit, gaps, time, cost, and uncertainty.",
      "Convert the strongest option into small steps with proof of completion.",
      "Recheck the plan when your skills, market, budget, or priorities change.",
    ],
    caution:
      "A recommendation is a decision aid, not a promise of employment, salary, or career success.",
  },
  {
    id: "study-abroad",
    icon: GraduationCap,
    eyebrow: "Study abroad guidance",
    title: "Compare the course, institution, cost, and official route",
    intro:
      "Do not choose a destination from marketing alone. Check whether the program serves your goal and verify each high-risk requirement with the authority responsible for it.",
    checks: [
      "Define the learning or career outcome before comparing destinations.",
      "Verify institution and program recognition with the relevant official body.",
      "Model tuition, living costs, insurance, travel, and a realistic buffer.",
      "Confirm admissions and immigration steps on current official pages.",
    ],
    caution:
      "Only the institution and relevant authorities can decide admission, recognition, or immigration outcomes.",
  },
  {
    id: "work-abroad",
    icon: BriefcaseBusiness,
    eyebrow: "Work abroad guidance",
    title: "Check the exact country, occupation, employer, and route",
    intro:
      "International work rules belong to individual jurisdictions. A process used in one country may be irrelevant or unsafe in another, even within the same region.",
    checks: [
      "Name the exact destination and occupation before checking eligibility.",
      "Verify licensing, employment, and immigration requirements separately.",
      "Inspect the employer, offer, fees, contract terms, and reporting channels.",
      "Keep a dated record of the official pages used for each decision.",
    ],
    caution:
      "GoAbrooj does not guarantee a job, work permit, visa, salary, or fraud-free outcome.",
  },
  {
    id: "verify-opportunity",
    icon: SearchCheck,
    eyebrow: "Opportunity checks",
    title: "Slow down before you pay, share documents, or commit",
    intro:
      "Verification is a sequence, not a badge. Identify who made the claim, who has authority over it, which jurisdiction applies, and whether the evidence is current.",
    checks: [
      "Find the responsible authority independently, not through a message link.",
      "Check license or registration details in the official registry when available.",
      "Compare names, domains, dates, amounts, and contract terms for mismatches.",
      "Stop when evidence conflicts or someone demands secrecy or urgency.",
    ],
    caution:
      "A missing warning is not proof of safety. Report suspected fraud through the relevant official channel.",
  },
] as const;

const nextSteps = [
  {
    href: "/how-it-works",
    title: "See how a roadmap is built",
    copy: "Understand the profile, evidence, scoring, and dependency-aware planning flow.",
  },
  {
    href: "/methodology",
    title: "Inspect the evidence standard",
    copy: "See how facts, estimates, assumptions, source tiers, and uncertainty stay separate.",
  },
  {
    href: "/official-sources",
    title: "Review the source registry preview",
    copy: "Learn why an official page is not automatically reusable data and how sources are gated.",
  },
] as const;

export default function GuidanceHubPage() {
  return (
    <ContentPage
      eyebrow="Practical planning hub"
      title="Career and abroad guidance that starts with evidence."
      intro="Use these frameworks to ask better questions, compare options, and recognize uncertainty before you commit time, money, or personal information. Personalized features add your goals and constraints; official authorities remain the final source for high-risk requirements."
      reviewed="15 July 2026"
    >
      <nav className="guidance-jump-list" aria-label="Guidance topics">
        {guidancePaths.map((path) => (
          <a href={`#${path.id}`} key={path.id}>
            {path.eyebrow}
          </a>
        ))}
      </nav>

      <div className="guidance-path-grid">
        {guidancePaths.map(
          ({ id, icon: Icon, eyebrow, title, intro, checks, caution }) => (
            <section className="guidance-path-card" id={id} key={id}>
              <div className="guidance-path-heading">
                <span className="guidance-path-icon">
                  <Icon size={21} aria-hidden="true" />
                </span>
                <div>
                  <span>{eyebrow}</span>
                  <h2>{title}</h2>
                </div>
              </div>
              <p>{intro}</p>
              <ul>
                {checks.map((check) => (
                  <li key={check}>
                    <Check size={15} aria-hidden="true" />
                    <span>{check}</span>
                  </li>
                ))}
              </ul>
              <p className="guidance-caution">{caution}</p>
            </section>
          ),
        )}
      </div>

      <section className="guidance-next" aria-labelledby="guidance-next-title">
        <span className="section-number">Continue with proof</span>
        <h2 id="guidance-next-title">
          Understand the system before relying on it.
        </h2>
        <div className="guidance-link-grid">
          {nextSteps.map((step) => (
            <Link href={step.href} key={step.href}>
              <strong>{step.title}</strong>
              <span>{step.copy}</span>
              <small>
                Open guide <ArrowRight size={14} aria-hidden="true" />
              </small>
            </Link>
          ))}
        </div>
      </section>

      <div className="guidance-cta">
        <div>
          <span>Ready for a plan shaped around your goals?</span>
          <strong>Build a personalized, inspectable roadmap.</strong>
        </div>
        <Link className="button button-primary" href="/auth/sign-up">
          Start my roadmap <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </ContentPage>
  );
}
