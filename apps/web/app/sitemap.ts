import type { MetadataRoute } from "next";

const paths = [
  "",
  "/how-it-works",
  "/guides",
  "/learning",
  "/methodology",
  "/trust",
  "/official-sources",
  "/pricing",
  "/contact",
  "/security",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://goabrooj.in",
  ).origin;
  return paths.map((path) => ({
    url: new URL(path || "/", `${origin}/`).toString(),
    lastModified: new Date("2026-07-15T00:00:00.000Z"),
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
    ...(path === ""
      ? { images: [`${origin}/brand/goabrooj-logo-512.png`] }
      : {}),
  }));
}
