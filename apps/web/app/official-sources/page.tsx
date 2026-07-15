import type { Metadata } from "next";

import {
  ArrowRight,
  BadgeCheck,
  Check,
  ExternalLink,
  FileCheck2,
  Globe2,
  Layers3,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Official Career & Study Abroad Sources",
  description:
    "Explore how GoAbrooj reviews official career, study, employment, and international-mobility sources for authority, rights, freshness, and jurisdiction.",
  alternates: { canonical: "/official-sources" },
};

const sources = [
  {
    country: "India",
    authority: "National Career Service",
    owner: "Ministry of Labour & Employment",
    url: "https://www.ncs.gov.in/",
    mode: "Official link and reviewed metadata",
    tier: "Tier B",
  },
  {
    country: "India",
    authority: "Intending emigrant guidance",
    owner: "Ministry of External Affairs",
    url: "https://www.mea.gov.in/issues-of-intending-emigrants.htm",
    mode: "Official link and reviewed citation",
    tier: "Tier A",
  },
  {
    country: "India",
    authority: "SWAYAM",
    owner: "Government of India learning platform",
    url: "https://www.swayam.gov.in/about",
    mode: "Official link; catalog reuse gated",
    tier: "Tier B",
  },
  {
    country: "United Arab Emirates",
    authority: "Ministry of Human Resources and Emiratisation",
    owner: "UAE federal authority",
    url: "https://www.mohre.gov.ae/en/",
    mode: "Published open data or reviewed links only",
    tier: "Tier A",
  },
  {
    country: "United Arab Emirates",
    authority: "Labour and visa fraud guidance",
    owner: "UAE Government portal",
    url: "https://u.ae/en/information-and-services/visa-and-emirates-id/tips-to-avoid-labour-and-visa-fraud",
    mode: "Official link and reviewed citation",
    tier: "Tier A",
  },
  {
    country: "United Arab Emirates",
    authority: "Identity, Citizenship, Customs and Port Security",
    owner: "UAE federal authority",
    url: "https://icp.gov.ae/en/",
    mode: "Published open data or reviewed links only",
    tier: "Tier A",
  },
] as const;

const process = [
  {
    number: "01",
    title: "Identify the authority",
    copy: "Confirm who owns the decision, service, regulation, or official dataset.",
  },
  {
    number: "02",
    title: "Check rights and scope",
    copy: "Record jurisdiction, source tier, reuse permission, dates, and exact URL.",
  },
  {
    number: "03",
    title: "Human review",
    copy: "High-risk facts remain private drafts until a qualified reviewer approves them.",
  },
  {
    number: "04",
    title: "Publish with traceability",
    copy: "The user can inspect the authority, source version, date, and uncertainty.",
  },
] as const;

export default function OfficialSourcesPage() {
  return (
    <main className="sources-v2-page">
      <SiteHeader />
      <section className="sources-v2-hero">
        <div className="page-container sources-v2-hero-grid">
          <div>
            <span className="sources-v2-eyebrow">
              <SearchCheck size={15} aria-hidden="true" /> The evidence room
            </span>
            <h1>Know where every important claim comes from.</h1>
            <p>
              GoAbrooj connects guidance to the authority, jurisdiction, source
              version, review state, and date behind it. If that chain is not
              strong enough, the product should say so.
            </p>
          </div>
          <aside
            className="sources-v2-standard"
            aria-label="Publication standard"
          >
            <span>
              <ShieldCheck size={18} /> Publication standard
            </span>
            <strong>
              High-risk guidance needs primary or responsible official evidence.
            </strong>
            <ul>
              <li>
                <Check size={14} /> Exact jurisdiction
              </li>
              <li>
                <Check size={14} /> Human-reviewed fact
              </li>
              <li>
                <Check size={14} /> Current source version
              </li>
              <li>
                <Check size={14} /> Visible uncertainty
              </li>
            </ul>
          </aside>
        </div>
        <div className="page-container sources-v2-stats">
          <div>
            <strong>2</strong>
            <span>country packs in validation</span>
          </div>
          <div>
            <strong>6</strong>
            <span>launch registry sources shown</span>
          </div>
          <div>
            <strong>A / B</strong>
            <span>required source tiers for high-risk claims</span>
          </div>
        </div>
      </section>

      <section className="sources-v2-registry">
        <div className="page-container">
          <div className="sources-v2-heading">
            <div>
              <span>Launch registry</span>
              <h2>Official starting points, clearly scoped.</h2>
            </div>
            <p>
              These are reviewed registry candidates for the India-to-UAE
              validation program. A registry entry does not automatically make
              every page reusable or every claim publishable.
            </p>
          </div>

          <div className="sources-v2-grid">
            {sources.map((source) => (
              <a
                className="sources-v2-card"
                href={source.url}
                key={source.url}
                target="_blank"
                rel="noreferrer"
              >
                <div className="sources-v2-card-topline">
                  <span>{source.country}</span>
                  <span className="sources-v2-tier">{source.tier}</span>
                </div>
                <span className="sources-v2-source-icon">
                  <Globe2 size={19} aria-hidden="true" />
                </span>
                <h3>{source.authority}</h3>
                <p>{source.owner}</p>
                <div className="sources-v2-mode">
                  <FileCheck2 size={14} aria-hidden="true" /> {source.mode}
                </div>
                <span className="sources-v2-open">
                  Open official source{" "}
                  <ExternalLink size={14} aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="sources-v2-process">
        <div className="page-container">
          <div className="sources-v2-heading sources-v2-heading-light">
            <div>
              <span>From URL to usable evidence</span>
              <h2>A source is only the beginning.</h2>
            </div>
            <p>
              Every meaningful claim moves through a controlled lifecycle.
              Machines may assist collection; they cannot approve high-risk
              facts.
            </p>
          </div>
          <div className="sources-v2-process-grid">
            {process.map((step) => (
              <article key={step.number}>
                <span>{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="sources-v2-explain">
        <div className="page-container sources-v2-explain-grid">
          <div>
            <span className="sources-v2-explain-icon">
              <Layers3 size={23} />
            </span>
            <span className="sources-v2-mini-label">What users should see</span>
            <h2>Evidence beside the decision, not hidden in a policy page.</h2>
          </div>
          <div className="sources-v2-evidence-card">
            <div>
              <span>Authority</span>
              <strong>Named responsible operator</strong>
              <BadgeCheck size={17} />
            </div>
            <div>
              <span>Jurisdiction</span>
              <strong>Exact country and route</strong>
              <BadgeCheck size={17} />
            </div>
            <div>
              <span>Freshness</span>
              <strong>Effective and checked dates</strong>
              <BadgeCheck size={17} />
            </div>
            <div>
              <span>Uncertainty</span>
              <strong>Gaps and conflicts visible</strong>
              <BadgeCheck size={17} />
            </div>
          </div>
        </div>
      </section>

      <section className="sources-v2-cta">
        <div className="page-container">
          <div>
            <span>See how evidence becomes a recommendation</span>
            <h2>Inspect the methodology behind GoAbrooj.</h2>
          </div>
          <Link href="/methodology">
            Read the methodology <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
