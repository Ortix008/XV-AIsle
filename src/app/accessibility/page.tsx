import type { Metadata } from "next";
import { ShopFrame } from "@/components/shop-frame";
import { COMPANY_EMAIL } from "@/lib/company";
import { POLICY_LAST_UPDATED } from "@/lib/policy-dates";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "We want everyone to be able to shop XV-AIsle, including people who use a screen reader, a keyboard or zoom.",
  "Accessibility · XV-AIsle",
  canonicalUrl("/accessibility"),
);

export default function AccessibilityPage() {
  return (
    <ShopFrame>
      <article className="page-read">
        <h1 className="page-title">Accessibility</h1>
        <p className="policy-updated">{POLICY_LAST_UPDATED}</p>
        <div className="mt-8 space-y-4 text-base leading-relaxed text-foreground">
          <p>
            We want everyone to be able to shop <span className="brand-keep">XV-AIsle</span>, including people who use a
            screen reader, a keyboard or zoom.
          </p>
          <p>
            {"We're working to make every page easier "}
            <span className="whitespace-nowrap">to use.</span>
          </p>
          <p>If something on the site is hard to use, email us at {COMPANY_EMAIL}. Tell us the page and what happened.</p>
          <p>A real person will reply within 2 business days and help you find what you need.</p>
        </div>
      </article>
    </ShopFrame>
  );
}
