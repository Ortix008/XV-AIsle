"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NightMotif } from "@/components/night-motif";
import { Reveal } from "@/components/reveal";
import { ShopperPhoto } from "@/components/shopper-photo";
import { ShopBandArt } from "@/components/shop-band-art";
import { aisleCardArt } from "@/lib/art";
import { money } from "@/lib/money";
import { SOLD_OUT_LABEL } from "@/lib/sold-out-label";
import { nightWorlds, nightWorldVars, type NightWorld } from "@/lib/night-worlds";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { isAmericanDogSku } from "@/lib/american-dog-ids";
import { isElaverixSku } from "@/lib/elaverix-ids";
import { alpcourCardTitle, isAlpcourSku } from "@/lib/alpcour-ids";
import { homeFeaturedListings } from "@/lib/home-featured";
import { isPricedTeakSku } from "@/lib/priced-teak-ids";
import { SHOP_CARD_STATUS, shopCardShowsPrice, showShopPrices } from "@/lib/shop-prices";
import { hasRealProductPhoto } from "@/lib/shop-photo";
import { AssayWellView } from "@/components/assay-well-view";
import type { AssayCardView } from "@/lib/assay-card";

export type ShopCard = {
  productId: string;
  title: string;
  priceCents?: number;
  priceUnavailable?: boolean;
  image: string;
  supplierName?: string;
  supplierOrigin?: string;
  shipsFrom?: string | null;
  supplierUsConfirmed?: boolean;
  shipDaysMin?: number;
  shipDaysMax?: number;
  madeInUsa?: boolean;
  shelf?: string;
  sample?: boolean;
  brand?: string;
  kind?: "bundle";
  aisle?: string | null;
  soldOut?: boolean;
  packshot?: boolean | null;
  assay?: AssayCardView | null;
};

function eyebrow(listing: ShopCard) {
  if (listing.kind === "bundle") return "Bundle";
  if (listing.brand) return listing.brand;
  if (listing.sample) return "Sample";
  if (listing.shelf === "small") return "Small business";
  return "";
}

export function ShopCardCopy({ listing, showPrices = false }: { listing: ShopCard; showPrices?: boolean }) {
  const label = eyebrow(listing);
  const pricesOn =
    showPrices ||
    isPricedTeakSku(listing.productId) ||
    isAmericanDogSku(listing.productId) ||
    isElaverixSku(listing.productId) ||
    isAlpcourSku(listing.productId);
  return (
    <div className="shop-card-text">
      {label ? <p className="shop-card-eyebrow">{label}</p> : null}
      <h3 className="shop-card-title">{alpcourCardTitle(listing.productId, listing.title)}</h3>
      <p className="shop-card-price" aria-hidden={listing.priceUnavailable ? true : undefined}>
        {listing.priceUnavailable
          ? PRICE_NOT_AVAILABLE
          : shopCardShowsPrice(listing.priceCents, pricesOn)
            ? money((listing.priceCents ?? 0) / 100)
            : SHOP_CARD_STATUS}
      </p>
      {listing.soldOut ? <p className="shop-card-price">{SOLD_OUT_LABEL}</p> : null}
    </div>
  );
}

export function ShopGrid({
  kicker,
  title,
  lede,
  query,
  empty,
  limit,
  seeAllHref,
  level = "page",
  world = null,
  catalog = false,
  hideWhenEmpty = false,
  band = false,
  initialListings,
  stalls,
  shelves = null,
  browseHref,
  showPrices,
  photosOnly = false,
  afterHero = null,
  hideProductCards = false,
  homeFeatured = false,
}: {
  kicker: string;
  title: string;
  lede: string;
  query: string;
  empty: string;
  limit?: number;
  seeAllHref?: string;
  level?: "page" | "section";
  world?: NightWorld | null;
  catalog?: boolean;
  hideWhenEmpty?: boolean;
  band?: boolean;
  /** Server-rendered cards. When set, the grid does not swap out of a loading panel. */
  initialListings?: ShopCard[];
  stalls?: readonly NightWorld[];
  /** Replaces the stall tabs. The shop index passes the same cards as /aisles. */
  shelves?: ReactNode;
  browseHref?: string;
  showPrices?: boolean;
  /** Home and other shopper grids use the same photo rule as the shop. */
  photosOnly?: boolean;
  afterHero?: ReactNode;
  /** The shop index shows aisle tiles only. Aisle views still render product cards. */
  hideProductCards?: boolean;
  /** Homepage "In the store" uses the featured mix. /shop keeps listing order. */
  homeFeatured?: boolean;
}) {
  const pricesOn = showPrices ?? showShopPrices();
  const hidePlainPhotos = catalog || photosOnly;
  const bandRef = useRef<HTMLElement>(null);
  const [fetched, setFetched] = useState<ShopCard[] | null>(null);
  const listings = initialListings ?? fetched;

  useEffect(() => {
    if (hideProductCards || initialListings) return;
    let ignore = false;
    fetch(`/api/store/listings${query}`)
      .then((response) => response.json())
      .then((data: { listings: ShopCard[] }) => {
        if (!ignore) setFetched(data.listings ?? []);
      })
      .catch(() => {
        if (!ignore) setFetched([]);
      });
    return () => {
      ignore = true;
    };
  }, [query, initialListings, hideProductCards]);

  useEffect(() => {
    const band = bandRef.current;
    if (!band) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let watcher: IntersectionObserver | null = null;
    let cancelled = false;
    const start = () => {
      if (cancelled || watcher) return;
      watcher = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) band.classList.toggle("is-drifting", entry.isIntersecting);
        },
        { threshold: 0 },
      );
      watcher.observe(band);
    };
    const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(start));
    const photo = band.querySelector(".shop-band-photo") as HTMLImageElement | null;
    if (photo?.complete && photo.naturalWidth) afterPaint();
    else if (photo) {
      photo.addEventListener("load", afterPaint, { once: true });
      photo.addEventListener("error", afterPaint, { once: true });
      if (photo.decode) photo.decode().then(afterPaint, afterPaint);
    } else afterPaint();
    return () => {
      cancelled = true;
      photo?.removeEventListener("load", afterPaint);
      photo?.removeEventListener("error", afterPaint);
      watcher?.disconnect();
      band.classList.remove("is-drifting");
    };
  }, [catalog]);

  const withPhotos =
    listings === null ? null : hidePlainPhotos ? listings.filter((item) => hasRealProductPhoto(item.image)) : listings;
  const ordered = withPhotos === null ? null : homeFeatured ? homeFeaturedListings(withPhotos, limit ?? 4) : withPhotos;
  const visible = ordered === null ? null : limit === undefined ? ordered : ordered.slice(0, limit);
  const Heading = level === "page" ? "h1" : "h2";
  const otherStalls = (stalls ?? nightWorlds).filter((stall) => stall.slug !== world?.slug);
  if (hideWhenEmpty && (visible === null || visible.length === 0)) return null;

  const grid = (
    <div className={catalog ? "shop-catalog" : "mx-auto max-w-[1280px] px-5 py-16 sm:px-10 sm:py-[72px] lg:py-[110px]"}>
      {catalog ? (
        <>
          <header ref={bandRef} className="shop-band">
            <ShopBandArt />
            <div className="shop-band-wash" aria-hidden />
            <div className="shop-band-copy">
              <p className="eyebrow">Store</p>
              <Heading className="page-title">{title}</Heading>
              <p className="shop-band-lede mt-3 max-w-xl text-pretty text-base text-muted-foreground">
                {world ? world.story : lede}
              </p>
              {browseHref ? (
                <Link href={browseHref} className="pill pill-primary mt-5">
                  Browse the aisles
                </Link>
              ) : null}
            </div>
          </header>
          {afterHero}
          {shelves}
          {(shelves || otherStalls.length === 0) ? null : (
          <ul className="stall-tabs">
            {otherStalls.map((stall, index) => {
              return (
                <Reveal key={stall.slug} as="li" index={index} pace="shop">
                  <Link
                    href={`/shop?aisle=${stall.slug}`}
                    className="stall-tab"
                    style={nightWorldVars(stall) as CSSProperties}
                  >
                    <span className="stall-tab-art">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={aisleCardArt[stall.slug]}
                        alt=""
                        width={1280}
                        height={720}
                        loading="lazy"
                        decoding="async"
                        sizes="(max-width: 639px) 100vw, 320px"
                        className={stall.slug === "everyday-finds" ? "object-everyday" : undefined}
                      />
                      <span className="stall-tab-chip" aria-hidden="true">
                        <NightMotif slug={stall.slug} />
                      </span>
                    </span>
                    <span className="stall-tab-title">{stall.title}</span>
                    <span className="stall-tab-story">{stall.story}</span>
                  </Link>
                </Reveal>
              );
            })}
          </ul>
          )}
        </>
      ) : null}
      {catalog ? null : world ? (
        <Reveal>
          <div className="stall-mast" style={nightWorldVars(world) as CSSProperties}>
            <NightMotif slug={world.slug} />
            <div>
              <p className="eyebrow" style={{ color: world.accent }}>
                {kicker}
              </p>
              <Heading className="mt-3 text-4xl sm:text-5xl lg:text-[52px]">{title}</Heading>
              <p className="mt-4 max-w-xl text-pretty text-base text-muted-foreground">{lede}</p>
            </div>
          </div>
        </Reveal>
      ) : (
        <Reveal className="mb-10 flex items-end justify-between gap-5">
          <div>
            <p className="eyebrow">{kicker}</p>
            <Heading className="mt-3 text-4xl sm:text-5xl lg:text-[52px]">{title}</Heading>
            <p className="mt-4 max-w-xl text-pretty text-base text-muted-foreground">{lede}</p>
          </div>
          {seeAllHref ? (
            <Link href={seeAllHref} className="link-slide shrink-0 text-sm text-muted-foreground hover:text-primary">
              Shop all →
            </Link>
          ) : null}
        </Reveal>
      )}
      {!hideProductCards && visible === null ? (
        <div className="empty-panel">
          <p className="eyebrow">Store</p>
          <p className="mt-3 text-2xl">Opening the store…</p>
        </div>
      ) : null}
      {!hideProductCards && visible?.length === 0 && !catalog ? (
        <div className="empty-panel">
          <p className="eyebrow">Empty</p>
          <p className="mt-3 text-2xl">{empty}</p>
        </div>
      ) : null}
      {false ? (
          <div className="shop-empty">
            <div className="shop-empty-art" aria-hidden />
            <div className="shop-empty-copy">
              <p className="text-base leading-relaxed text-foreground">Our current picks live in the aisles.</p>
              <p className="mt-3 text-2xl sm:text-3xl">New finds landing soon</p>
              <p className="mt-3 max-w-md text-base text-muted-foreground">{empty}</p>
              <Link href="/aisles" className="pill pill-primary mt-5">
                Browse the aisles
              </Link>
            </div>
          </div>
      ) : null}
      {!hideProductCards && visible && visible.length > 0 ? (
      <ul className={catalog ? "shop-fill" : "grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"}>
        {visible.map((listing, index) => {
          return (
            <Reveal key={listing.productId} as="li" index={index} pace={catalog ? "shop" : "page"}>
              {listing.assay ? (
                <article className="product-card h-full border border-border bg-card p-2 sm:p-3">
                  <AssayWellView view={listing.assay} shopCard>
                    <Link href={`/shop/${listing.productId}`} className="shop-assay-photo">
                      <ShopperPhoto
                        productId={listing.productId}
                        src={listing.image}
                        alt={alpcourCardTitle(listing.productId, listing.title)}
                        priority={index === 0}
                        loading={index === 0 ? undefined : catalog && index < 3 ? "eager" : "lazy"}
                      />
                    </Link>
                  </AssayWellView>
                  <Link href={`/shop/${listing.productId}`}>
                    <ShopCardCopy listing={listing} showPrices={pricesOn} />
                  </Link>
                  {listing.assay.paused ? (
                    <span className="flagship-cta flagship-cta-paused">{listing.assay.ctaPaused}</span>
                  ) : listing.priceUnavailable ? (
                    <button type="button" className="product-pay" disabled aria-disabled="true">
                      {PRICE_NOT_AVAILABLE}
                    </button>
                  ) : (
                    <Link href={`/shop/${listing.productId}`} className="flagship-cta">
                      View piece
                    </Link>
                  )}
                </article>
              ) : (
              <Link href={`/shop/${listing.productId}`} className="product-card h-full border border-border bg-card p-2 sm:p-3">
                <ShopperPhoto
                  productId={listing.productId}
                  src={listing.image}
                  alt={alpcourCardTitle(listing.productId, listing.title)}
                  priority={index === 0}
                  loading={index === 0 ? undefined : catalog && index < 3 ? "eager" : "lazy"}
                />
                <ShopCardCopy listing={listing} showPrices={pricesOn} />
                {listing.priceUnavailable ? (
                  <button type="button" className="product-pay" disabled aria-disabled="true">
                    {PRICE_NOT_AVAILABLE}
                  </button>
                ) : null}
              </Link>
              )}
            </Reveal>
          );
        })}
      </ul>
      ) : null}
    </div>
  );
  if (!band) return grid;
  return <section className="border-y border-border bg-secondary">{grid}</section>;
}
