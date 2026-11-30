import type { Metadata } from "next";
import { PolicyArticle } from "@/components/policy-article";
import { POLICY_LAST_UPDATED } from "@/lib/policy-dates";
import { RETURNS_POLICY_HEADING, returnsPolicyLines } from "@/lib/returns-policy";
import { viewerIsOperator } from "@/lib/server/require-operator";

export const metadata: Metadata = { title: "Returns · XV-AIsle" };

export function ReturnsCopy({ operator = false }: { operator?: boolean }) {
  return (
    <PolicyArticle band kicker="Store" title={RETURNS_POLICY_HEADING} operator={operator} updated={POLICY_LAST_UPDATED}>
      {returnsPolicyLines()
        .filter((line) => line !== POLICY_LAST_UPDATED)
        .map((line) => (
          <p key={line}>{line}</p>
        ))}
    </PolicyArticle>
  );
}

export default async function ReturnsPage() {
  return <ReturnsCopy operator={await viewerIsOperator()} />;
}
