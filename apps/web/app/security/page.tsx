import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "Security and Privacy Controls",
  description:
    "Review how GoAbrooj protects identity, private plans, storage, evidence workflows, model boundaries, payments, and operational logs.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return (
    <ContentPage
      eyebrow="Security"
      title="Defense in depth for personal plans and evidence."
      intro="Security is designed into identity, database access, storage, source fetching, model routing, payments, logging, and administrative review."
    >
      <h2>Data access</h2>
      <p>
        Every exposed table is deny-by-default with reviewed row-level policies.
        User-owned rows and private object paths derive ownership from the
        verified session, never a browser-supplied user ID.
      </p>
      <h2>Integration security</h2>
      <p>
        Server secrets are excluded from client modules and browser bundles.
        Payment callbacks and raw-body webhooks are verified using timing-safe
        signatures and idempotent event records.
      </p>
      <h2>Model and evidence safety</h2>
      <p>
        Retrieved content is untrusted data, not an instruction. Models receive
        no secrets or arbitrary tools. Outputs are validated for schema,
        citations, source registry, freshness, and jurisdiction.
      </p>
      <h2>Reporting</h2>
      <p>
        A private vulnerability-reporting address and response SLA must be
        staffed before production launch. Do not include personal data or
        working credentials in a report.
      </p>
    </ContentPage>
  );
}
