import type { Metadata } from "next";
import Link from "next/link";
import { PolicyArticle } from "@/components/policy-article";
import { viewerIsOperator } from "@/lib/server/require-operator";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { DAMAGE_PHOTO_LINE } from "@/lib/returns-policy";

export const TERMS_LAST_UPDATED = "Last updated: December 21, 2026";

export const metadata: Metadata = describedMetadata(
  "Some aisles include handpicked partner links that take you to another store's site. These terms cover purchases on xvaisle.com.",
  "Terms · XV-AIsle",
  canonicalUrl("/shop/terms"),
);

export default async function TermsPage() {
  const operator = await viewerIsOperator();
  return (
    <PolicyArticle kicker="Store" title="Terms of sale" operator={operator} updated={TERMS_LAST_UPDATED}>
      <h2 className="font-heading text-2xl">Buying through a partner link</h2>
      <p>Some aisles include handpicked partner links that take you to another store&apos;s site.</p>
      <p>{"When you buy through a partner link, you're buying from that store, on its site."}</p>
      <p>That store sets the price, takes your payment, ships your order and handles returns, under its own terms.</p>
      <p>For help with that order, reach out to the store you bought from.</p>
      <h2 className="font-heading text-2xl">Buying on xvaisle.com</h2>
      <p>Items marked Sold by XV-AIsle can be purchased directly on xvaisle.com. These terms cover every order placed here.</p>
      <p>The price shown on the product page is the price you pay. Shipping is included in the price unless a product page states otherwise.</p>
      <p>Stripe processes your card payment when you place your order, so we never see or store your card number.</p>
      <p>Orders ship to US addresses only. Once your payment goes through, our supplier ships your order and we email your tracking number when it leaves the warehouse.</p>
      <p>
        You can start a return within 14 days of delivery, unless a product page states a different return window. Our{" "}
        <Link href="/shop/returns" className="underline underline-offset-4">
          returns page
        </Link>{" "}
        explains how returns work, and our{" "}
        <Link href="/shop/shipping" className="underline underline-offset-4">
          shipping page
        </Link>{" "}
        covers delivery estimates.
      </p>
      <p>{DAMAGE_PHOTO_LINE}</p>
      {operator ? (
        <p>
          <Link href="/shop/reseller" className="underline underline-offset-4">
            Reseller program coming soon.
          </Link>
        </p>
      ) : null}
      <p>
        How we use your name, email, and shipping address is explained on our{" "}
        <Link href="/shop/privacy" className="underline underline-offset-4">
          privacy page
        </Link>
        .
      </p>
    </PolicyArticle>
  );
}
