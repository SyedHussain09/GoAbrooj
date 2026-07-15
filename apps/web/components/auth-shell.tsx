import type { ReactNode } from "react";

import { Check, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { BrandMark } from "./brand-mark";

export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-page">
      <Link className="auth-brand" href="/">
        <BrandMark />
      </Link>
      <div className="auth-grid">
        <section className="auth-story">
          <span className="section-number">Your private planning space</span>
          <h1>
            Career decisions deserve a record of <em>why.</em>
          </h1>
          <p>
            Build a structured Skill Passport, inspect the evidence behind
            possible paths, and keep every roadmap version under your control.
          </p>
          <ul>
            <li>
              <Check /> No passport or government ID numbers
            </li>
            <li>
              <Check /> Private, owner-scoped records
            </li>
            <li>
              <Check /> No outcome guarantees or invented facts
            </li>
          </ul>
        </section>
        <section className="auth-card">
          <span className="auth-shield">
            <ShieldCheck size={18} /> Secure account
          </span>
          <h2>{title}</h2>
          <p>{intro}</p>
          {children}
        </section>
      </div>
    </main>
  );
}
