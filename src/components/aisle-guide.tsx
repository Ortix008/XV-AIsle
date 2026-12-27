/* Local SVG and self-hosted webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { FlagshipAssayCard } from "@/components/flagship-assay-card";
import { GuideReply } from "@/components/guide-reply";
import { supportAddress } from "@/lib/signup-copy";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { ShelfCards } from "@/components/shelf-fill-cards";
import { shopperShelfCards } from "@/lib/shelf-fill";
import { shopperMaySeePrice } from "@/lib/server/price-visibility";
import { showShopPrices } from "@/lib/shop-prices";
import { andersonCutoutSrc } from "@/lib/anderson-cutout";
import {
  AMAZON_BUTTON,
  AMAZON_PAGE_NOTICE,
  EMPTY_AISLE,
  GUIDE_BUDGET_HELP,
  GUIDE_CHECKED,
  GUIDE_FALLBACK,
  GUIDE_QUESTIONS,
  guideReturnsLine,
  GUIDE_UNKNOWN,
  HOLIDAY_GUIDE_PICKS,
  HOLIDAY_PICKS_HEADING,
  HOW_WE_JUDGE_LABEL,
  HOW_WE_JUDGE_PATH,
  AISLE_PAGES_EYEBROW,
  AISLE_PAGES_HEADING,
  AISLE_PAGES_INTRO,
  AISLE_PAGES_NOTICE,
  KITCHEN_GUIDE_PICKS,
  KITCHEN_PICKS_HEADING,
  visibleGuidePicks,
  LINK_UNAVAILABLE,
  PAID_DISCLOSURE,
  ZAZZLE_BUTTON,
  type GuidePick,
  type Verdict,
} from "@/lib/aisle-pages";
import {
  ANDERSON_BAND_HEADING,
  ANDERSON_BAND_INTRO,
  andersonProductPath,
  formatMapPrice,
  kitchenAndersonSkus,
  visibleAndersonSkus,
  type AndersonSku,
} from "@/lib/anderson-teak";
import { collectionPageJsonLd, HOLIDAY_H1, KITCHEN_H1 } from "@/lib/page-seo";

function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const src = verdict === "Buy" ? "badge-buy" : verdict === "Wait" ? "badge-wait" : "badge-skip";
  return (
    <p className={`ap-badge ap-badge-${verdict.toLowerCase()}`}>
      <img src={`/aisle-pages/${src}.svg`} alt="" width={20} height={20} />
      <span>{verdict}</span>
    </p>
  );
}

function UnknownValue() {
  return (
    <span className="ap-unknown">
      <img src="/aisle-pages/icon-unknown.svg" alt="" width={16} height={16} />
      {GUIDE_UNKNOWN}
    </span>
  );
}

export function VerdictCard({ pick }: { pick: GuidePick }) {
  const label = pick.partner === "Amazon" ? AMAZON_BUTTON : ZAZZLE_BUTTON;
  const down = !pick.href;
  return (
    <article className={`ap-verdict ap-verdict-${pick.verdict.toLowerCase()}`} aria-labelledby={`pick-${pick.id}`}>
      <VerdictBadge verdict={pick.verdict} />
      <h3 id={`pick-${pick.id}`} className="ap-name">
        {pick.name}
      </h3>
      <p className="ap-why">{pick.why}</p>
      {down ? (
        <p className="ap-alert" role="alert">
          {LINK_UNAVAILABLE}
        </p>
      ) : (
        <a className="ap-partner" href={pick.href} target="_blank" rel="sponsored nofollow noopener noreferrer">
          {label}
          <img src="/aisle-pages/icon-external.svg" alt="" width={16} height={16} />
        </a>
      )}
      <p className="ap-disclosure">{PAID_DISCLOSURE}</p>
      <dl className="ap-receipt">
        <div>
          <dt>Checked</dt>
          <dd>{GUIDE_CHECKED}</dd>
        </div>
        <div>
          <dt>Sold by</dt>
          <dd>{pick.soldBy || <UnknownValue />}</dd>
        </div>
        <div>
          <dt>Recall check</dt>
          <dd>
            {pick.recall || <UnknownValue />}
            {pick.recallHref ? (
              <a className="ap-cpsc" href={pick.recallHref} target="_blank" rel="noopener noreferrer">
                View CPSC search
              </a>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>Returns</dt>
          <dd>{guideReturnsLine(pick)}</dd>
        </div>
      </dl>
    </article>
  );
}

export function TeakCard({ sku, showPrices = showShopPrices() }: { sku: AndersonSku; showPrices?: boolean }) {
  const pricesOn = shopperMaySeePrice(sku.sku, showPrices);
  const locked = showPrices && !pricesOn;
  return (
    <FlagshipAssayCard
      sku={sku.sku}
      href={andersonProductPath(sku.sku)}
      titleId={`teak-${sku.sku}`}
      cta="View piece"
      well={
        <span className="dark-well flagship-well" style={{ viewTransitionName: `sku-stage-${sku.sku}` }}>
          <img
            src={andersonCutoutSrc(sku.sku, 600)}
            alt={sku.image.alt}
            width={600}
            height={600}
            loading="lazy"
            decoding="async"
          />
        </span>
      }
    >
      <span className="flagship-pill">Shipping included</span>
      <span id={`teak-${sku.sku}`} className="flagship-title">
        {sku.name}
      </span>
      {pricesOn ? (
        <span className="flagship-price">{formatMapPrice(sku.mapCents)}</span>
      ) : locked ? (
        <span className="shop-card-price" aria-hidden="true">
          {PRICE_NOT_AVAILABLE}
        </span>
      ) : null}
    </FlagshipAssayCard>
  );
}

export function TeakBand({ skus, headingId }: { skus: readonly AndersonSku[]; headingId: string }) {
  if (skus.length === 0) return null;
  return (
    <section className="flagship-shelf" aria-labelledby={headingId}>
      <p className="flagship-eyebrow">
        <span className="flagship-dot" aria-hidden="true" />
        SOLD BY XV-AISLE
      </p>
      <h2 id={headingId}>{ANDERSON_BAND_HEADING}</h2>
      <p className="flagship-sub">{ANDERSON_BAND_INTRO}</p>
      <ul className="flagship-grid">
        {skus.map((sku) => (
          <li key={sku.sku}>
            <TeakCard sku={sku} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AisleGuide({ slug }: { slug: "kitchen" | "holiday" }) {
  const source = slug === "kitchen" ? KITCHEN_GUIDE_PICKS : HOLIDAY_GUIDE_PICKS;
  const picks = visibleGuidePicks(source);
  const heading = slug === "kitchen" ? KITCHEN_PICKS_HEADING : HOLIDAY_PICKS_HEADING;
  const ownTeak = slug === "kitchen" ? <TeakBand skus={kitchenAndersonSkus()} headingId="kitchen-teak" /> : null;
  const pageTitle = slug === "kitchen" ? KITCHEN_H1 : HOLIDAY_H1;
  const jsonLd = JSON.stringify(collectionPageJsonLd(slug)).replace(/</g, "\\u003c");
  return (
    <article className="ap-page ap-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <section className="ap-intro">
        <div className="ap-intro-copy">
          <p className="ap-eyebrow">
            <span className="ap-dot" aria-hidden="true" />
            {AISLE_PAGES_EYEBROW}
          </p>
          <h1>{pageTitle}</h1>
          <p className="ap-lead">{AISLE_PAGES_HEADING}</p>
          <p className="ap-lead">{AISLE_PAGES_INTRO}</p>
          <p className="ap-notice" role="note">
            <img src="/aisle-pages/icon-assistant.svg" alt="" width={20} height={20} />
            <span>{AISLE_PAGES_NOTICE}</span>
          </p>
          <Link className="ap-judge" href={HOW_WE_JUDGE_PATH}>
            {HOW_WE_JUDGE_LABEL}
            <img src="/aisle-pages/icon-arrow.svg" alt="" width={16} height={16} />
          </Link>
          <ol className="ap-chips">
            {GUIDE_QUESTIONS.map((question, index) => (
              <li key={question}>
                <span className="ap-chip-num">{index + 1}</span>
                {question}
              </li>
            ))}
          </ol>
          <p className="ap-help">{GUIDE_BUDGET_HELP}</p>
          {slug === "kitchen" ? <GuideReply fallback={GUIDE_FALLBACK.replaceAll("{SUPPORT_EMAIL}", supportAddress())} /> : null}
        </div>
        <div className="ap-flow" aria-hidden="true">
          <img src="/aisle-pages/aisle-flow.svg" alt="" width={560} height={320} />
        </div>
      </section>
      <ShelfCards cards={shopperShelfCards(slug)} />
      <div className="ap-section-head">
        <h2>{heading}</h2>
        <p>{AMAZON_PAGE_NOTICE}</p>
      </div>
      {ownTeak}
      {picks.length === 0 ? (
        <p className="ap-empty">
          {EMPTY_AISLE} <Link href={HOW_WE_JUDGE_PATH}>{HOW_WE_JUDGE_LABEL}</Link>
        </p>
      ) : (
        <ul className="ap-grid">
          {picks.map((pick) => (
            <li key={pick.id}>
              <VerdictCard pick={pick} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function AndersonShelf() {
  const groups = ["Kitchen", "Home & Gifts", "Office", "Patio"] as const;
  const skus = visibleAndersonSkus();
  return (
    <article className="ap-page ap-shell">
      <section className="ap-band" aria-labelledby="anderson-shelf">
        <h1 id="anderson-shelf">{ANDERSON_BAND_HEADING}</h1>
        <p className="ap-band-intro">{ANDERSON_BAND_INTRO}</p>
        {groups.map((aisle) => {
          const rows = skus.filter((sku) => sku.aisle === aisle);
          if (rows.length === 0) return null;
          return (
            <div key={aisle} className="ap-group">
              <h3>{aisle}</h3>
              <ul className="flagship-grid">
                {rows.map((sku) => (
                  <li key={sku.sku}>
                    <TeakCard sku={sku} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </article>
  );
}
