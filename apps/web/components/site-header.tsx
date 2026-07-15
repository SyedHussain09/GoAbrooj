import { Menu } from "lucide-react";
import Link from "next/link";

import { BrandMark } from "./brand-mark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="page-container header-inner">
        <Link href="/" className="brand-link">
          <BrandMark />
        </Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <Link href="/how-it-works">How it works</Link>
          <Link href="/guides">Guides</Link>
          <Link href="/learning">Free learning</Link>
          <Link href="/methodology">Methodology</Link>
          <Link href="/official-sources">Official sources</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <div className="header-actions">
          <Link href="/auth/sign-in" className="sign-in-link">
            Sign in
          </Link>
          <Link
            href="/auth/sign-up"
            className="button button-small button-primary"
          >
            Start planning
          </Link>
        </div>
        <details className="mobile-menu">
          <summary aria-label="Open navigation">
            <Menu aria-hidden="true" />
          </summary>
          <nav aria-label="Mobile navigation">
            <Link href="/how-it-works">How it works</Link>
            <Link href="/guides">Guides</Link>
            <Link href="/learning">Free learning</Link>
            <Link href="/methodology">Methodology</Link>
            <Link href="/official-sources">Official sources</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/auth/sign-in">Sign in</Link>
            <Link href="/auth/sign-up">Start planning</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
