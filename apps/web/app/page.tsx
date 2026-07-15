import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  FileSearch,
  Globe2,
  GraduationCap,
  LibraryBig,
  LockKeyhole,
  MessageSquareText,
  Route,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import styles from "./luxury-home.module.css";

const focusAreas = [
  {
    number: "01",
    title: "Career direction",
    copy: "Choose your next role",
    href: "/auth/sign-up",
  },
  {
    number: "02",
    title: "Study abroad",
    copy: "Compare study options",
    href: "/guides#study-abroad",
  },
  {
    number: "03",
    title: "Work abroad",
    copy: "Prepare for one country",
    href: "/guides#work-abroad",
  },
  {
    number: "04",
    title: "Opportunity check",
    copy: "Slow down risky offers",
    href: "/guides#verify-opportunity",
  },
] as const;

const productTools = [
  {
    icon: MessageSquareText,
    number: "01",
    label: "Career Desk",
    title: "Talk through a difficult career decision",
    copy: "Use your real context to explore skills, portfolio ideas, interview preparation and practical next steps.",
    status: "Available after sign in",
    href: "/app/assistant",
  },
  {
    icon: SlidersHorizontal,
    number: "02",
    label: "Role comparison",
    title: "Compare paths with the reasoning visible",
    copy: "Review fit, gaps and constraints without hiding the factors that shaped the result.",
    status: "Available after onboarding",
    href: "/app/recommendations",
  },
  {
    icon: Route,
    number: "03",
    label: "Career Roadmap",
    title: "Turn one goal into a plan you can maintain",
    copy: "Work through ordered steps, realistic time windows, dependencies, private notes and progress.",
    status: "Available after onboarding",
    href: "/app/roadmap",
  },
  {
    icon: LibraryBig,
    number: "04",
    label: "Free learning",
    title: "Open current courses on official portals",
    copy: "Use live SWAYAM and Skill India catalogs with clear checks for fees, certificates, providers and dates.",
    status: "Open now",
    href: "/learning",
  },
  {
    icon: LibraryBig,
    number: "05",
    label: "Official sources",
    title: "See where important information comes from",
    copy: "Inspect the authority, country, review state and limits behind published guidance.",
    status: "Open now",
    href: "/official-sources",
  },
] as const;

const siteIdentityData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://goabrooj.in/#organization",
      name: "GoAbrooj",
      alternateName: "Go Abrooj",
      url: "https://goabrooj.in/",
      description:
        "Private career, study abroad and international work planning with traceable official sources.",
      email: "goabrooj@gmail.com",
      logo: {
        "@type": "ImageObject",
        url: "https://goabrooj.in/brand/goabrooj-logo-512.png",
        contentUrl: "https://goabrooj.in/brand/goabrooj-logo-512.png",
        width: 512,
        height: 512,
        caption: "GoAbrooj",
      },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "goabrooj@gmail.com",
        availableLanguage: "English",
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://goabrooj.in/#website",
      url: "https://goabrooj.in/",
      name: "GoAbrooj",
      alternateName: ["Go Abrooj", "goabrooj.in"],
      publisher: { "@id": "https://goabrooj.in/#organization" },
      inLanguage: "en",
    },
  ],
};

export default function HomePage() {
  return (
    <main className={styles.home}>
      <SiteHeader />

      <section className={styles.hero}>
        <div className={styles.heroOrbit} aria-hidden="true" />
        <div className={styles.heroLine} aria-hidden="true" />
        <div className={`page-container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>Private career intelligence</span>
            <h1>
              Build a career
              <span>that travels well.</span>
            </h1>
            <p>
              Plan your next role, degree or move abroad with private tools,
              clear steps and sources you can check.
            </p>
            <div className={styles.heroActions}>
              <Link className={styles.primaryAction} href="/auth/sign-up">
                Start planning <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link className={styles.secondaryAction} href="#product">
                Explore GoAbrooj
              </Link>
            </div>
          </div>

          <nav className={styles.focusMenu} aria-label="Choose your focus">
            <p>Choose your focus</p>
            {focusAreas.map((item) => (
              <Link href={item.href} key={item.number}>
                <span>{item.number}</span>
                <div>
                  <small>{item.title}</small>
                  <strong>{item.copy}</strong>
                </div>
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </div>

        <div className={`page-container ${styles.heroTrust}`}>
          <span>
            <LockKeyhole size={15} aria-hidden="true" /> Private profile
          </span>
          <span>
            <ShieldCheck size={15} aria-hidden="true" /> Sources you can inspect
          </span>
          <span>
            <BadgeCheck size={15} aria-hidden="true" /> Clear limits
          </span>
        </div>
      </section>

      <section className={styles.productSection} id="product">
        <div className="page-container">
          <div className={styles.sectionHeading}>
            <span>Your private workspace</span>
            <div>
              <h2>Do the work, not just the reading.</h2>
              <p>
                Sign in once and keep your profile, comparisons, Career Desk and
                roadmap together. Each tool below opens a real part of the
                product.
              </p>
            </div>
          </div>

          <div className={styles.toolGrid}>
            {productTools.map(({ icon: Icon, ...tool }) => (
              <Link
                className={styles.toolCard}
                href={tool.href}
                key={tool.number}
              >
                <div className={styles.toolTopline}>
                  <span>{tool.number}</span>
                  <Icon size={22} aria-hidden="true" />
                </div>
                <small>{tool.label}</small>
                <h3>{tool.title}</h3>
                <p>{tool.copy}</p>
                <div className={styles.toolStatus}>
                  <span>{tool.status}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.proofSection}>
        <div className={`page-container ${styles.proofLayout}`}>
          <div className={styles.proofCopy}>
            <span>Built to be checked</span>
            <h2>Good guidance should show its proof.</h2>
            <p>
              Important facts stay tied to the responsible authority and the
              correct country. If the evidence is not ready, GoAbrooj says so.
            </p>
            <Link href="/methodology">
              Read our method <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.proofList}>
            <article>
              <span>01</span>
              <FileSearch size={21} aria-hidden="true" />
              <div>
                <strong>Official sources</strong>
                <p>Published guidance points back to the source used.</p>
              </div>
            </article>
            <article>
              <span>02</span>
              <Globe2 size={21} aria-hidden="true" />
              <div>
                <strong>Separate country rules</strong>
                <p>India, the UAE and future countries stay distinct.</p>
              </div>
            </article>
            <article>
              <span>03</span>
              <ShieldCheck size={21} aria-hidden="true" />
              <div>
                <strong>No invented certainty</strong>
                <p>Missing or conflicting evidence is shown clearly.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className={styles.countrySection}>
        <div className={`page-container ${styles.countryLayout}`}>
          <div className={styles.countryCopy}>
            <span>Country coverage</span>
            <h2>One country at a time.</h2>
            <p>
              Country support opens only after its sources, rights, dates and
              review checks are complete.
            </p>
            <Link href="/official-sources">
              View source status <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.countryList}>
            <Link href="/official-sources">
              <span>India</span>
              <small>Validation program</small>
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/official-sources">
              <span>United Arab Emirates</span>
              <small>Validation program</small>
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <div>
              <BriefcaseBusiness size={17} aria-hidden="true" />
              Future countries open separately after review.
            </div>
          </div>
        </div>
      </section>

      <section className={styles.finalSection}>
        <div className={`page-container ${styles.finalInner}`}>
          <div>
            <span>Ready when you are</span>
            <h2>Make your next move with a plan.</h2>
          </div>
          <div className={styles.finalActions}>
            <Link className={styles.finalPrimary} href="/auth/sign-up">
              Create my account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/guides">
              Browse free guides <GraduationCap size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(siteIdentityData).replace(/</g, "\\u003c"),
        }}
      />
    </main>
  );
}
