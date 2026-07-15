import type { ReactNode } from "react";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function ContentPage({
  eyebrow,
  title,
  intro,
  children,
  reviewed = "14 July 2026",
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  reviewed?: string;
}) {
  return (
    <main>
      <SiteHeader />
      <header className="content-hero">
        <div className="page-container content-hero-inner">
          <span className="section-number">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{intro}</p>
          <small>Last reviewed {reviewed}</small>
        </div>
      </header>
      <div className="page-container content-layout">
        <aside aria-label="Page context">
          <strong>GoAbrooj standard</strong>
          <p>
            Traceable sources, country-specific scope, clear uncertainty, and no
            outcome guarantees.
          </p>
          <a href="/trust">Open trust center →</a>
        </aside>
        <article className="prose-content">{children}</article>
      </div>
      <SiteFooter />
    </main>
  );
}
