import type { Metadata } from "next";
import Link from "next/link";
import { PolicyArticle } from "@/components/policy-article";
import { POLICY_LAST_UPDATED } from "@/lib/policy-dates";
import { LATE_OR_CANCELLED_REFUND_LINE } from "@/lib/returns-policy";
import { viewerIsOperator } from "@/lib/server/require-operator";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "US shipping windows, tracking, and what to do if an order runs late.",
  "Shipping · XV-AIsle",
  canonicalUrl("/shop/shipping"),
);

export default async function ShippingPage() {
  return (
    <PolicyArticle band kicker="Store" title="Shipping, plain and simple" operator={await viewerIsOperator()} updated={POLICY_LAST_UPDATED}>
      <p>Bought through a partner link? That store ships your order, so its shipping times and policy apply.</p>
      <p>The rest of this page covers orders placed on xvaisle.com.</p>
      <p>For now we ship only within the United States, so checkout only accepts US addresses.</p>
      <p>Once your payment goes through, the supplier ships it straight to your door.</p>
      <p>Every product page shows that item&apos;s own shipping window.</p>
      <p>That window is an estimate. Your tracking email shows the latest.</p>
      <p>{"Once your order is on its way, we'll email you tracking."}</p>
      <p>
        {
          "If something's running late, we'll let you know before the date we gave you. You can wait a little longer or cancel for a full refund."
        }
      </p>
      <p>{LATE_OR_CANCELLED_REFUND_LINE}</p>
      <p>Questions? Just reach out and a real person will help.</p>
      <p>
        <Link href="/shop/contact" className="underline underline-offset-4">
          Contact
        </Link>
        {" · "}
        <Link href="/shop/returns" className="underline underline-offset-4">
          Returns
        </Link>
      </p>
    </PolicyArticle>
  );
}
