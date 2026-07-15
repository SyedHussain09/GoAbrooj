import type { Metadata } from "next";

import {
  ArrowUpRight,
  BadgeCheck,
  CircleAlert,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { OFFICIAL_LEARNING_SOURCES } from "@/lib/official-learning-sources";

export const metadata: Metadata = {
  title: "Free Official Online Courses and Skill Learning",
  description:
    "Open current free-learning catalogs from SWAYAM and Skill India Digital Hub with clear provider, certificate, and fee checks.",
  alternates: { canonical: "/learning" },
};

export default function LearningPage() {
  return (
    <main className="learning-page">
      <SiteHeader />
      <section className="learning-hero">
        <div className="page-container learning-hero-grid">
          <div>
            <span className="learning-eyebrow">
              Official learning directory
            </span>
            <h1>Free learning, without questionable course lists.</h1>
            <p>
              GoAbrooj sends you to current government learning catalogs. It
              does not copy stale course rows or treat a certificate as a job
              guarantee.
            </p>
          </div>
          <aside>
            <ShieldCheck size={22} aria-hidden="true" />
            <div>
              <strong>Link-only by design</strong>
              <p>
                Course availability, fees, start dates, assessments, and
                certificates must be confirmed on the official listing.
              </p>
            </div>
          </aside>
        </div>
      </section>

      <section className="learning-directory">
        <div className="page-container">
          <div className="learning-heading">
            <div>
              <span>India · current official portals</span>
              <h2>Choose the catalog that fits your purpose.</h2>
            </div>
            <p>
              These links were checked on 15 July 2026. GoAbrooj does not
              republish the catalogs because official ownership does not
              automatically grant commercial reuse rights.
            </p>
          </div>
          <div className="learning-grid">
            {OFFICIAL_LEARNING_SOURCES.map((source) => (
              <article key={source.id}>
                <div className="learning-card-topline">
                  <span>
                    <GraduationCap size={18} aria-hidden="true" />{" "}
                    {source.country}
                  </span>
                  <span>
                    <BadgeCheck size={14} aria-hidden="true" /> Official portal
                  </span>
                </div>
                <h3>{source.name}</h3>
                <p className="learning-owner">{source.owner}</p>
                <dl>
                  <div>
                    <dt>Best for</dt>
                    <dd>{source.bestFor}</dd>
                  </div>
                  <div>
                    <dt>Before enrolling</dt>
                    <dd>{source.accessNote}</dd>
                  </div>
                </dl>
                <a href={source.catalogUrl} target="_blank" rel="noreferrer">
                  Open live official catalog <ArrowUpRight size={16} />
                </a>
              </article>
            ))}
          </div>
          <div className="learning-boundary">
            <CircleAlert size={18} aria-hidden="true" />
            <p>
              <strong>No personalized course ranking is published yet.</strong>{" "}
              It will remain unavailable until licensed course metadata and a
              measured evaluation set are approved. The links above are usable
              now and always open the current source.
            </p>
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
