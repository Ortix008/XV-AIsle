import { ExternalLink } from "lucide-react";
import {
  PARTNER_CARD_NAME,
  affiliateDisclosure,
  affiliateLinkVisible,
  type AffiliateItem,
  type AffiliateNetwork,
} from "@/config/affiliates";
import { AMAZON_PAID_LINK_LABEL } from "@/lib/amazon-aisles";

function labelWithIcon(label: string) {
  const trimmed = label.trim();
  const paidTail = "(paid link)";
  if (trimmed.endsWith(paidTail)) {
    const lead = trimmed.slice(0, -paidTail.length).trim();
    return (
      <>
        {lead ? <>{lead} </> : null}
        <span className="partner-card-cta-keep">
          {paidTail}
          <ExternalLink className="partner-card-icon" aria-hidden />
        </span>
      </>
    );
  }
  const words = trimmed.split(/\s+/);
  const last = words.pop() ?? "";
  const lead = words.join(" ");
  return (
    <>
      {lead ? <>{lead} </> : null}
      <span className="partner-card-cta-keep">
        {last}
        <ExternalLink className="partner-card-icon" aria-hidden />
      </span>
    </>
  );
}

export function AffiliateLink({
  href,
  label,
  network,
  name,
  item,
  disclosure,
  heading,
  blurb,
}: {
  href: string;
  label: string;
  network: AffiliateNetwork;
  /** Overrides the network label. CJ cards use the partner name. */
  name?: string;
  item?: AffiliateItem | null;
  disclosure?: string | null;
  heading?: string;
  blurb?: string;
}) {
  if (!affiliateLinkVisible({ href, network, item })) return null;
  return (
    <article className="partner-card">
      <p className="partner-card-name">{name ?? PARTNER_CARD_NAME[network]}</p>
      {heading ? <h3 className="affiliate-card-name">{heading}</h3> : null}
      {blurb ? <p className="affiliate-blurb">{blurb}</p> : null}
      <div className="affiliate-buy-row">
        <a
          className="partner-card-cta"
          data-label={label}
          href={href}
          rel="sponsored nofollow noopener"
          target="_blank"
        >
          <span className="partner-card-cta-label">{labelWithIcon(label)}</span>
        </a>
        {label.includes(AMAZON_PAID_LINK_LABEL) ? null : (
          <span className="affiliate-paid">{AMAZON_PAID_LINK_LABEL}</span>
        )}
      </div>
      <p className="partner-card-disclosure">{affiliateDisclosure(disclosure)}</p>
    </article>
  );
}
