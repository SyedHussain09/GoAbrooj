import type { Metadata } from "next";

import {
  ArrowUpRight,
  Bug,
  KeyRound,
  Lightbulb,
  LockKeyhole,
  Mail,
  MessageSquareText,
  ShieldAlert,
} from "lucide-react";

import { ContactEmailActions } from "@/components/contact-email-actions";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Contact and feedback",
  description:
    "Contact GoAbrooj for product help, email or account access, feedback, bug reports, or security concerns.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact and feedback | GoAbrooj",
    description:
      "Get product help, report an issue, or help shape a clearer GoAbrooj experience.",
    url: "/contact",
    images: ["/og.png"],
  },
};

const email = "goabrooj@gmail.com";

const contactOptions = [
  {
    icon: MessageSquareText,
    label: "Product help",
    title: "Help with a feature or roadmap",
    copy: "Tell us the page, what you expected, and what happened instead.",
    href: `mailto:${email}?subject=GoAbrooj%20product%20help`,
    action: "Ask for help",
  },
  {
    icon: KeyRound,
    label: "Account & email",
    title: "Sign-in or verification support",
    copy: "Use this for account access, confirmation email, magic-link, or password-reset problems.",
    href: `mailto:${email}?subject=GoAbrooj%20account%20or%20email%20support`,
    action: "Get account help",
  },
  {
    icon: Bug,
    label: "Issue report",
    title: "Something is not working",
    copy: "Include the page, device, browser, and safe steps that reproduce the problem.",
    href: `mailto:${email}?subject=GoAbrooj%20issue%20report&body=Page%20or%20feature%3A%0ADevice%20and%20browser%3A%0ASteps%20to%20reproduce%3A%0AExpected%20result%3A%0AActual%20result%3A`,
    action: "Report an issue",
  },
  {
    icon: Lightbulb,
    label: "Feedback",
    title: "Help us make it better",
    copy: "Share what would make the guidance, evidence, roadmap, or pricing more useful.",
    href: `mailto:${email}?subject=GoAbrooj%20product%20feedback`,
    action: "Share feedback",
  },
] as const;

const contactPageData = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact GoAbrooj",
  url: "https://goabrooj.in/contact",
  description:
    "Product support, account help, feedback, issue reporting, and security contact for GoAbrooj.",
  mainEntity: { "@id": "https://goabrooj.in/#organization" },
};

export default function ContactPage() {
  return (
    <main className="contact-v2-page">
      <SiteHeader />
      <section className="contact-v2-hero">
        <div className="page-container contact-v2-hero-grid">
          <div>
            <span className="contact-v2-eyebrow">
              <Mail size={15} aria-hidden="true" /> Direct human support
            </span>
            <h1>Support that reaches a real inbox.</h1>
            <p>
              Need help, found a problem, or have a strong idea? Contact the
              GoAbrooj team directly. Choose a category below or email us now.
            </p>
            <ContactEmailActions />
            <a className="contact-v2-address" href={`mailto:${email}`}>
              {email}
            </a>
          </div>
          <aside className="contact-v2-response-card">
            <span>
              <MessageSquareText size={18} /> A useful message includes
            </span>
            <ol>
              <li>
                <span>01</span>
                <strong>The page or feature</strong>
              </li>
              <li>
                <span>02</span>
                <strong>What you expected</strong>
              </li>
              <li>
                <span>03</span>
                <strong>What happened instead</strong>
              </li>
            </ol>
            <p>
              No password, OTP, API key, payment detail, or identity document is
              ever required.
            </p>
          </aside>
        </div>
      </section>

      <section className="contact-v2-options">
        <div className="page-container">
          <div className="contact-v2-heading">
            <div>
              <span>Choose the right route</span>
              <h2>Get to the point quickly.</h2>
            </div>
            <p>
              Each option opens an email with a useful subject so your request
              is easier to understand and answer.
            </p>
          </div>
          <div className="contact-v2-grid">
            {contactOptions.map(
              ({ icon: Icon, label, title, copy, href, action }) => (
                <article key={label}>
                  <span className="contact-v2-card-icon">
                    <Icon size={20} />
                  </span>
                  <small>{label}</small>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                  <a href={href}>
                    {action} <ArrowUpRight size={15} />
                  </a>
                </article>
              ),
            )}
          </div>
        </div>
      </section>

      <section className="contact-v2-safety">
        <div className="page-container contact-v2-safety-grid">
          <div>
            <span className="contact-v2-safety-icon">
              <LockKeyhole size={22} />
            </span>
            <span>Protect your information</span>
            <h2>Send context. Never send credentials.</h2>
            <p>
              We can investigate product and account issues without your
              password, one-time code, API key, passport number, government ID,
              full payment information, or private documents.
            </p>
          </div>
          <aside>
            <ShieldAlert size={22} />
            <div>
              <strong>Security concern?</strong>
              <p>
                Describe the affected page and safe reproduction steps. Do not
                access another person’s account or data.
              </p>
              <a href={`mailto:${email}?subject=GoAbrooj%20security%20report`}>
                Send security report <ArrowUpRight size={14} />
              </a>
            </div>
          </aside>
        </div>
      </section>

      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(contactPageData).replace(/</g, "\\u003c"),
        }}
      />
    </main>
  );
}
