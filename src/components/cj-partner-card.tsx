import { AffiliateLink } from "@/components/affiliate-link";
import { AFFILIATE_DISCLOSURE_SHORT, CJ_AISLE_CARDS } from "@/config/affiliates";

type CjAisle = keyof typeof CJ_AISLE_CARDS;

/** One Commission Junction partner card. The commission line is the short partner sentence, not the Amazon Associates sentence. */
export function CjPartnerCard({ aisle }: { aisle: CjAisle }) {
  const card = CJ_AISLE_CARDS[aisle];
  return (
    <li>
      <AffiliateLink
        href={card.href}
        label={card.button}
        network="cj"
        name={card.partner}
        disclosure={AFFILIATE_DISCLOSURE_SHORT}
        heading={card.heading}
        blurb={card.line}
      />
    </li>
  );
}
