import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GoAbrooj Career and Study Abroad Guidance",
    short_name: "GoAbrooj",
    description:
      "Evidence-backed career, study-abroad, and work-abroad roadmaps using traceable official sources.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#087a62",
    icons: [
      {
        src: "/brand/goabrooj-mark-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/goabrooj-mark-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
