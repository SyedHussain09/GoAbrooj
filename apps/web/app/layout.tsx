import type { Metadata } from "next";
import "./globals.css";
import "./premium.css";

const isPreviewEnvironment = process.env.APP_ENV === "preview";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://goabrooj.in",
  ),
  title: {
    default: "Career, Study Abroad and Work Abroad Planning | GoAbrooj",
    template: "%s | GoAbrooj",
  },
  description:
    "Plan your next role, degree or move abroad with private tools, clear steps and official sources you can inspect.",
  applicationName: "GoAbrooj",
  authors: [{ name: "GoAbrooj", url: "https://goabrooj.in" }],
  creator: "GoAbrooj",
  publisher: "GoAbrooj",
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      {
        url: "/brand/goabrooj-mark-48.png",
        type: "image/png",
        sizes: "48x48",
      },
      {
        url: "/brand/goabrooj-mark-192.png",
        type: "image/png",
        sizes: "192x192",
      },
    ],
    apple: [
      {
        url: "/brand/apple-touch-icon.png",
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
  openGraph: {
    type: "website",
    url: "/",
    locale: "en_IN",
    siteName: "GoAbrooj",
    title: "Build a career that travels well.",
    description:
      "Private career, study abroad and international work planning with clear steps and sources you can inspect.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "GoAbrooj career, study abroad and work abroad planning",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Build a career that travels well. | GoAbrooj",
    description:
      "Plan your career, study abroad or work abroad move with private tools and sources you can inspect.",
    images: ["/og.png"],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
  robots: {
    index: !isPreviewEnvironment,
    follow: !isPreviewEnvironment,
    googleBot: {
      index: !isPreviewEnvironment,
      follow: !isPreviewEnvironment,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  referrer: "strict-origin-when-cross-origin",
  formatDetection: { telephone: false, address: false, email: false },
  category: "career guidance",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
