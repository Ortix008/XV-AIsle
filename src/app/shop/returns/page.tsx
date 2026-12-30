import type { Metadata } from "next";
import { PolicyArticle } from "@/components/policy-article";
import { RETURNS_POLICY_LAST_UPDATED } from "@/lib/policy-dates";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { RETURNS_POLICY_HEADING, returnsPolicyLines } from "@/lib/returns-policy";
import { viewerIsOperator } from "@/lib/server/require-operator";

export const metadata: Metadata = describedMetadata(
  "You can return an item within 14 days of delivery.",
  "Returns · XV-AIsle",
  canonicalUrl("/shop/returns"),
);

export function ReturnsCopy({ operator = false }: { operator?: boolean }) {
  return (
    <PolicyArticle band kicker="Store" title={RETURNS_POLICY_HEADING} operator={operator} updated={RETURNS_POLICY_LAST_UPDATED}>
      {returnsPolicyLines()
        .filter((line) => line !== RETURNS_POLICY_LAST_UPDATED)
        .map((line) => (
          <p key={line}>{line}</p>
        ))}
    </PolicyArticle>
  );
}

export default async function ReturnsPage() {
  return <ReturnsCopy operator={await viewerIsOperator()} />;
}
