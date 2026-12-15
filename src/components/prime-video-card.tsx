import { AffiliateLink } from "@/components/affiliate-link";
import { AMAZON_ASSOCIATE_DISCLOSURE, PRIME_VIDEO_BOUNTY_URL, PRIME_VIDEO_COPY } from "@/lib/amazon-aisles";

/** One Prime Video partner card. The Associates sentence sits on the card, next to the button. */
export function PrimeVideoCard() {
  return (
    <li>
      <AffiliateLink
        href={PRIME_VIDEO_BOUNTY_URL}
        label={PRIME_VIDEO_COPY.button}
        network="amazon"
        disclosure={AMAZON_ASSOCIATE_DISCLOSURE}
        heading={PRIME_VIDEO_COPY.heading}
        blurb={PRIME_VIDEO_COPY.line}
      />
    </li>
  );
}
