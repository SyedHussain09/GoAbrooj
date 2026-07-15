"use client";

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";

const email = "goabrooj@gmail.com";

export function ContactEmailActions() {
  const [copied, setCopied] = useState(false);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="contact-v2-actions">
      <a href={`mailto:${email}?subject=Hello%20GoAbrooj`}>
        <Mail size={17} aria-hidden="true" /> Email support
      </a>
      <button type="button" onClick={copyEmail} aria-live="polite">
        {copied ? (
          <>
            <Check size={17} aria-hidden="true" /> Email copied
          </>
        ) : (
          <>
            <Copy size={17} aria-hidden="true" /> Copy address
          </>
        )}
      </button>
    </div>
  );
}
