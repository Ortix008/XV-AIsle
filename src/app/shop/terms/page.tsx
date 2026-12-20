import type { Metadata } from "next";
import Link from "next/link";
import { PolicyArticle } from "@/components/policy-article";
import { POLICY_LAST_UPDATED } from "@/lib/policy-dates";
import { RETURN_WINDOW_DAYS } from "@/lib/policies";
import { viewerIsOperator } from "@/lib/server/require-operator";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "Each pick links to the store where you buy it. These terms cover purchases on xvaisle.com.",
  "Terms · XV-AIsle",
  canonicalUrl("/shop/terms"),
);

export default async function TermsPage() {
  const operator = await viewerIsOperator();
  return (
    <PolicyArticle kicker="Store" title="Terms of sale" operator={operator} updated={POLICY_LAST_UPDATED}>
      <h2 className="font-heading text-2xl">Buying through a partner link</h2>
      <p>Each pick links to the store where you buy it.</p>
      <p>{"When you buy through a partner link, you're buying from that store, on its site."}</p>
      <p>That store sets the price, takes your payment, ships your order and handles returns, under its own terms.</p>
      <p>For help with that order, reach out to the store you bought from.</p>
      <h2 className="font-heading text-2xl">Buying on xvaisle.com</h2>
      <p>
        {"Checkout on xvaisle.com isn't open right now. When you do buy on this site, these terms cover that purchase."}
      </p>
      <p>The price is the price on the product page, and you pay it here.</p>
      <p>Stripe handles the card payment, so we never see your card number.</p>
      <p>Orders ship to US addresses only. Once your payment goes through, the supplier ships your order.</p>
      <p>
        You can start a return within {RETURN_WINDOW_DAYS} days of delivery, unless a product page says otherwise. The{" "}
        <Link href="/shop/returns" className="underline underline-offset-4">
          returns page
        </Link>{" "}
        explains how, and the{" "}
        <Link href="/shop/shipping" className="underline underline-offset-4">
          shipping page
        </Link>{" "}
        covers shipping times.
      </p>
      {operator ? (
        <p>
          <Link href="/shop/reseller" className="underline underline-offset-4">
            Reseller program coming soon.
          </Link>
        </p>
      ) : null}
      <p>
        How we use your name, email, and shipping address is on the{" "}
        <Link href="/shop/privacy" className="underline underline-offset-4">
          privacy page
        </Link>
        .
      </p>
    </PolicyArticle>
  );
}
