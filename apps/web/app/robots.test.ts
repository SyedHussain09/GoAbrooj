import { afterEach, describe, expect, it } from "vitest";

import robots from "./robots";

const originalAppEnvironment = process.env.APP_ENV;
const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  if (originalAppEnvironment === undefined) delete process.env.APP_ENV;
  else process.env.APP_ENV = originalAppEnvironment;
  if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
});

describe("robots policy", () => {
  it("blocks all crawling on a Netlify preview", () => {
    process.env.APP_ENV = "preview";
    process.env.NEXT_PUBLIC_APP_URL = "https://preview--goabrooj.netlify.app";

    expect(robots()).toEqual({
      rules: [{ userAgent: "*", disallow: "/" }],
    });
  });

  it("publishes the production sitemap and keeps private routes blocked", () => {
    process.env.APP_ENV = "production";
    process.env.NEXT_PUBLIC_APP_URL = "https://goabrooj.in";

    expect(robots()).toEqual({
      rules: [
        {
          userAgent: "*",
          allow: "/",
          disallow: ["/app", "/admin", "/api"],
        },
      ],
      sitemap: "https://goabrooj.in/sitemap.xml",
      host: "https://goabrooj.in",
    });
  });
});
