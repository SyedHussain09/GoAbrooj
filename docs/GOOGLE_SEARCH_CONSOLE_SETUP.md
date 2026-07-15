# Google Search Console setup for goabrooj.in

Last reviewed: 2026-07-15

This is the owner handoff for verifying the production domain, submitting the sitemap, and monitoring Google Search. Complete it only after the production deployment responds at `https://goabrooj.in/` and all intended redirects are stable.

## 1. Verify the entire domain

1. Open [Google Search Console](https://search.google.com/search-console/).
2. Choose **Add property** and select **Domain**.
3. Enter `goabrooj.in` without `https://`, a path, or `www`.
4. Copy the TXT record Google provides.
5. In GoDaddy, open the DNS records for `goabrooj.in`, add a TXT record at the root host (`@`), and paste the exact Google value.
6. Return to Search Console and select **Verify**. DNS propagation can delay verification.
7. Keep the TXT record after verification so ownership remains valid.

Google recommends DNS verification for a Domain property because it includes all protocols and subdomains. Follow [Search Console property guidance](https://support.google.com/webmasters/answer/34592) and [Google's ownership verification instructions](https://support.google.com/webmasters/answer/9008080).

The optional `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` environment variable can render Google's HTML verification meta tag for a URL-prefix property. It is not required when the recommended Domain property is verified by DNS.

## 2. Confirm the production identity

Before requesting indexing, check these public URLs:

- `https://goabrooj.in/` returns `200` and is the canonical home URL.
- `http://goabrooj.in/`, `http://www.goabrooj.in/`, and `https://www.goabrooj.in/` permanently redirect to the chosen HTTPS apex URL.
- `https://goabrooj.in/robots.txt` allows reviewed public pages and references the sitemap.
- `https://goabrooj.in/sitemap.xml` lists only reviewed public pages.
- `https://goabrooj.in/brand/goabrooj-mark-48.png` and `https://goabrooj.in/brand/goabrooj-logo-512.png` return crawlable PNG images.
- The home page contains the `WebSite` and `Organization` structured data with the stable name `GoAbrooj` and the same canonical URL.

Test the home page in Google's [Rich Results Test](https://search.google.com/test/rich-results) and inspect the rendered source. Organization and site-name markup helps Google understand identity, but it does not force a particular search result appearance.

## 3. Submit and inspect

1. Open **Sitemaps** in the verified property.
2. Submit `https://goabrooj.in/sitemap.xml` once. Do not submit duplicate HTTP or `www` versions.
3. Use **URL inspection** for:
   - `https://goabrooj.in/`
   - `https://goabrooj.in/guides`
   - `https://goabrooj.in/how-it-works`
   - `https://goabrooj.in/methodology`
   - `https://goabrooj.in/official-sources`
   - `https://goabrooj.in/contact`
4. Run **Test live URL**, resolve any crawl or canonical error, and then request indexing for the small set of important launch pages.

Use [Google's URL Inspection guidance](https://support.google.com/webmasters/answer/10351509) and [sitemap report guidance](https://support.google.com/webmasters/answer/7451001). A successful submission is a discovery signal, not an indexing guarantee.

## 4. Monitor the launch

Check these reports weekly during the first month, then at least monthly:

- **Page indexing:** excluded URLs, soft 404s, duplicates, and canonical mismatches.
- **HTTPS:** certificate or redirect failures.
- **Core Web Vitals:** mobile and desktop field data once enough traffic exists.
- **Manual actions** and **Security issues:** act immediately if anything appears.
- **Performance:** queries, pages, countries, devices, impressions, clicks, click-through rate, and average position.

Record meaningful title or content changes and wait long enough to measure them. Google says some changes can appear in hours while others can take several months; there is no guaranteed first position.

## 5. Sustainable search growth

- Publish one reviewed page for one real user question. Do not generate thin city, country, occupation, or keyword combinations.
- Add a country or route page only after its country pack and high-risk facts pass human review. Show the exact jurisdiction, reviewer, last-reviewed date, and current official citations.
- Keep titles and headings descriptive, concise, and aligned with the page content. Write terms people use naturally; do not repeat keywords unnaturally.
- Build useful internal links from the guidance hub to methodology, source, country, and product pages.
- Earn references through useful research, transparent methodology, partnerships, and original tools. Never buy links or automate link schemes.
- Refresh, suspend, or remove stale high-risk pages. Search traffic never overrides evidence quality or safety.

Google's [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) prioritizes helpful, reliable, people-first content and explicitly warns that no method guarantees first place. Follow [Google's spam policies](https://developers.google.com/search/docs/essentials/spam-policies) when publishing or promoting new content.
