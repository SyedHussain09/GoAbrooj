import Link from "next/link";

import { BrandMark } from "./brand-mark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="page-container footer-grid">
        <div className="footer-brand">
          <Link href="/">
            <BrandMark />
          </Link>
          <p>
            Private career, study abroad and international work planning with
            sources you can inspect.
          </p>
        </div>
        <div>
          <strong>Product</strong>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/guides">Career &amp; abroad guides</Link>
          <Link href="/learning">Free official learning</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/app">Dashboard</Link>
          <Link href="/contact">Contact &amp; feedback</Link>
        </div>
        <div>
          <strong>Trust</strong>
          <Link href="/methodology">Methodology</Link>
          <Link href="/official-sources">Source policy</Link>
          <Link href="/trust">Trust center</Link>
        </div>
        <div>
          <strong>Legal</strong>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/security">Security</Link>
        </div>
      </div>
      <div className="page-container footer-bottom">
        <p>
          GoAbrooj is an independent career information platform. It is not a
          government, immigration authority, university, employer, or
          recruitment agency.
        </p>
        <span>© {new Date().getUTCFullYear()} GoAbrooj</span>
      </div>
    </footer>
  );
}
