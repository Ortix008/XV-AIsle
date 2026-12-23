import type { ReactNode } from "react";
import Link from "next/link";
import { NightMotif } from "@/components/night-motif";
import { ShelfCards } from "@/components/shelf-fill-cards";
import { shopperShelfCards } from "@/lib/shelf-fill";
import { Button } from "@/components/ui/button";
import { runWithTraffic, type Traffic } from "@/lib/agent-traffic";
import { AFFILIATE_DISCLOSURE_SHORT } from "@/config/affiliates";
import {
  AI_SHOPPERS_NOTE,
  AISLE_INDEX_COPY,
  AMAZON_ASSOCIATE_DISCLOSURE,
  AMAZON_PAID_LINK_LABEL,
  AMAZON_PICK_BUTTON_LABEL,
  AISLE_TILE_SIZES,
  aisleCardArt,
  aisleCardIndexJsonLd,
  aisleIndexJsonLd,
  aisleProductJsonLd,
  amazonPickUrl,
  liveAisles,
  pickLinkLabel,
  resolvePickImage,
  type AisleArt,
  type AmazonAisle,
  type AmazonPick,
} from "@/lib/amazon-aisles";
import { nightWorldSlugs, type NightWorldSlug } from "@/lib/night-worlds";

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const TILE_SIZES = AISLE_TILE_SIZES;

function Still({
  art,
  loading,
  fetchPriority,
}: {
  art: AisleArt;
  loading: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  if (!art.src.trim() || !art.alt.trim()) return null;
  const priority = fetchPriority === "high" && Boolean(art.srcSet);
  return (
    <picture>
      {priority && art.avifSrcSet ? <source type="image/avif" srcSet={art.avifSrcSet} sizes={TILE_SIZES} /> : null}
      <img
        src={art.src}
        alt={art.alt}
        width={800}
        height={800}
        loading={loading}
        decoding="async"
        {...(priority
          ? { fetchPriority: "high" as const, sizes: TILE_SIZES, srcSet: art.srcSet }
          : {})}
      />
    </picture>
  );
}

function PickArt({ item, aisle }: { item: AmazonPick; aisle?: AmazonAisle }) {
  const image = resolvePickImage(item, aisle);
  if (!image) return null;
  return (
    <div className="affiliate-art">
      {/* Hotlink only. next/image would proxy and cache a remote file on this server. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.src} alt={image.alt} width={800} height={800} loading="lazy" decoding="async" />
    </div>
  );
}

function AmazonPickCard({ item, aisle }: { item: AmazonPick; aisle?: AmazonAisle }) {
  return (
    <article className="affiliate-card">
      <PickArt item={item} aisle={aisle} />
      <h2 className="affiliate-card-name">{item.name}</h2>
      {item.blurb ? <p className="affiliate-blurb">{item.blurb}</p> : null}
      {item.note ? <p className="affiliate-fine">{item.note}</p> : null}
      <div className="affiliate-buy-row">
        <Button asChild className="affiliate-buy">
          <a
            href={amazonPickUrl(item.asin)}
            target="_blank"
            rel="sponsored noopener noreferrer"
            aria-label={pickLinkLabel(item.name)}
          >
            {AMAZON_PICK_BUTTON_LABEL}
          </a>
        </Button>
        <span className="affiliate-paid">{AMAZON_PAID_LINK_LABEL}</span>
      </div>
    </article>
  );
}

/** The same Amazon pick grid used on aisle pages. Renders nothing when the list is empty. */
export function AmazonPickGrid({
  items,
  aisle,
}: {
  items: readonly AmazonPick[];
  aisle?: AmazonAisle;
}) {
  if (items.length === 0) return null;
  return (
    <section className="partner-spot">
      <p className="affiliate-disclosure">{AMAZON_ASSOCIATE_DISCLOSURE}</p>
      <p className="affiliate-disclosure">{AFFILIATE_DISCLOSURE_SHORT}</p>
      <ul className="affiliate-grid">
        {items.map((item) => (
          <li key={item.asin}>
            <AmazonPickCard item={item} aisle={aisle} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AiShoppersNote() {
  if (!AI_SHOPPERS_NOTE) return null;
  return <p className="affiliate-note">{AI_SHOPPERS_NOTE}</p>;
}

export type AisleCard = {
  href: string;
  name: string;
  intro: string;
  art?: AisleArt;
};

function aisleMotif(href: string): NightWorldSlug | null {
  const slug = href.includes("aisle=") ? href.slice(href.indexOf("aisle=") + 6) : href.replace("/aisles/", "");
  return (nightWorldSlugs as readonly string[]).includes(slug) ? (slug as NightWorldSlug) : null;
}

/** The aisle tiles shared by /aisles and the shop shelves. */
export function AisleCardGrid({ cards }: { cards: readonly AisleCard[] }) {
  const firstArt = cards.findIndex((card) => card.art);
  return (
    <ul className="affiliate-index">
      {cards.map((card, index) => {
        const eager = index === firstArt;
        const motif = aisleMotif(card.href);
        return (
          <li key={card.href} className="aisle-card" data-aisle-reveal={index >= 2 ? "" : undefined}>
            <Link href={card.href} className="affiliate-tile">
              {card.art ? (
                <span className="affiliate-tile-art">
                  <Still art={card.art} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />
                  <span className="affiliate-tile-badge" aria-hidden="true">
                    {motif ? (
                      <NightMotif slug={motif} />
                    ) : (
                      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                        <path d="M5 8.5h14v9.2a1.3 1.3 0 0 1-1.3 1.3H6.3A1.3 1.3 0 0 1 5 17.7V8.5z" />
                        <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
                      </svg>
                    )}
                  </span>
                </span>
              ) : null}
              <span className="affiliate-tile-copy">
                <h2 className="affiliate-card-name">{card.name}</h2>
                {card.intro ? <p className="affiliate-blurb affiliate-tile-intro">{card.intro}</p> : null}
                <span className="affiliate-tile-cue">Browse aisle →</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AisleIndex({
  aisles,
  includeTickets = false,
  extras = [],
  cards,
}: {
  aisles?: readonly AmazonAisle[];
  includeTickets?: boolean;
  extras?: readonly AisleCard[];
  /** When set, this is the whole index. /shop and /aisles pass the same list. */
  cards?: readonly AisleCard[];
}) {
  const listed = aisles ?? [];
  const live = [
    ...liveAisles(listed),
    ...(includeTickets ? listed.filter((aisle) => aisle.slug === "tickets-and-events" && aisle.items.length === 0) : []),
  ];
  const tiles: AisleCard[] = cards
    ? [...cards]
    : [
        ...extras,
        ...live.map((aisle) => ({
          href: `/aisles/${aisle.slug}`,
          name: aisle.name,
          intro: aisle.intro,
          art: aisle.art ?? aisleCardArt(aisle.slug),
        })),
      ];
  return (
    <article className="affiliate-shell">
      <h1 className="page-title">{AISLE_INDEX_COPY.heading}</h1>
      {AISLE_INDEX_COPY.intro ? <p className="affiliate-intro">{AISLE_INDEX_COPY.intro}</p> : null}
      <AiShoppersNote />
      <AisleCardGrid cards={tiles} />
      <JsonLd data={cards ? aisleCardIndexJsonLd(cards) : aisleIndexJsonLd(listed)} />
    </article>
  );
}

export function AisleDetail({
  aisle,
  lead = null,
  belowHero = null,
  afterListings = null,
  traffic = null,
}: {
  aisle: AmazonAisle;
  /** Own-store cards rendered at the top of the aisle, above the hero. */
  lead?: ReactNode;
  belowHero?: ReactNode;
  /** Partner cards. Rendered after the aisle's own product list. */
  afterListings?: ReactNode;
  traffic?: Traffic | null;
}) {
  return runWithTraffic(traffic, () => (
    <article className="affiliate-shell">
      {lead}
      <header className="affiliate-hero">
        <div className="affiliate-hero-copy">
          <h1 className="page-title">{aisle.heading}</h1>
          {aisle.intro ? <p className="affiliate-intro">{aisle.intro}</p> : null}
          <AiShoppersNote />
        </div>
        {aisle.art ? (
          <div className="affiliate-hero-frame">
            <Still art={aisle.art} loading="eager" />
          </div>
        ) : null}
      </header>
      {belowHero}
      <ShelfCards cards={shopperShelfCards(aisle.slug).filter((card) => !card.asin)} />
      {aisle.items.length > 0 ? (
        <>
          <p className="affiliate-disclosure">{AMAZON_ASSOCIATE_DISCLOSURE}</p>
          <p className="affiliate-disclosure">{AFFILIATE_DISCLOSURE_SHORT}</p>
        </>
      ) : null}
      <ul className="affiliate-grid">
        {aisle.items.map((item) => (
          <li key={item.asin}>
            <AmazonPickCard item={item} aisle={aisle} />
          </li>
        ))}
      </ul>
      {afterListings}
      <JsonLd data={aisleProductJsonLd(aisle)} />
    </article>
  ));
}
