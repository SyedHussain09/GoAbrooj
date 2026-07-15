import type { Metadata } from "next";
import {
  BookOpenCheck,
  Compass,
  Gauge,
  GraduationCap,
  LogOut,
  MessageSquareText,
  Route,
  Settings,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/auth/actions";
import { BrandMark } from "@/components/brand-mark";
import { getAuthContext } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My workspace",
  robots: { index: false, follow: false },
};

const navigation = [
  { href: "/app", label: "Overview", icon: Gauge },
  { href: "/app/assistant", label: "Career Desk", icon: MessageSquareText },
  { href: "/app/onboarding", label: "Skill Passport", icon: Compass },
  { href: "/learning", label: "Free learning", icon: GraduationCap },
  {
    href: "/app/recommendations",
    label: "Possible paths",
    icon: BookOpenCheck,
  },
  { href: "/app/roadmap", label: "Roadmap", icon: Route },
  { href: "/app/privacy", label: "Privacy", icon: ShieldCheck },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthContext();
  if (auth.status === "anonymous") redirect("/auth/sign-in");
  if (auth.status === "unavailable") {
    redirect(
      `/auth/sign-in?error=${auth.reason === "configuration" ? "configuration" : "service"}`,
    );
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link href="/" className="app-brand">
          <BrandMark />
        </Link>
        <nav aria-label="Application navigation">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link href={href} key={href}>
              <Icon size={17} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="app-sidebar-bottom">
          <span>
            {auth.status === "authenticated"
              ? (auth.email ?? "Verified account")
              : "Setup mode"}
          </span>
          {auth.status === "authenticated" && (
            <form action={signOutAction}>
              <button type="submit">
                <LogOut size={15} /> Sign out
              </button>
            </form>
          )}
        </div>
      </aside>
      <div className="app-main">
        <header className="app-mobile-header">
          <BrandMark />
          <Link href="/app/onboarding">Edit profile</Link>
        </header>
        {children}
      </div>
    </div>
  );
}
