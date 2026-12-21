/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { ShopFrame } from "@/components/shop-frame";
import { catalogItemBySku, catalogPriceLabel } from "@/lib/agent-catalog";
import { COMPANY_ADDRESS, COMPANY_EMAIL, COMPANY_NAME } from "@/lib/company";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "Partner with XV-AIsle to feature durable US goods with single-order US direct fulfillment, honest pricing, and zero catalog filler.",
  "Sell with XV-AIsle · XV-AIsle",
  canonicalUrl("/sellers"),
);

const LANES = [
  {
    title: "Home & Gifts",
    body: "Everyday furniture, patio and kitchen pieces, pet gear, and practical gifts built to last.",
  },
  {
    title: "Tech & Desk",
    body: "Workspace organization, wood and leather desk goods, and everyday carry.",
  },
  {
    title: "Rig & Practical Gear",
    body: "Car care, home organization, and straightforward tools for daily use.",
  },
  {
    title: "Events, Party & Crafts",
    body: "Custom party decor, weddings, birthdays, event styling, and handmade personalized crafts.",
  },
] as const;

const STEPS = [
  {
    n: "01",
    title: "Single-order US direct fulfillment",
    body: "Orders ship straight from your US warehouse to US shoppers as each order comes in, with no minimum order required to start.",
  },
  {
    n: "02",
    title: "Shopify Collective welcome",
    body: "If your brand already uses Shopify Collective, we are glad to connect there.",
  },
  {
    n: "03",
    title: "Respect for your brand",
    body: "We use only your approved product photos and verified specs, and we share a preview before anything goes live.",
  },
] as const;

const LOOKING_FOR = [
  "Ships single orders from a US warehouse with reliable carrier tracking.",
  "Provides a physical US return address (no PO box) and a clear policy for damaged or wrong items.",
  "Shares verified product details: SKU, GTIN or UPC, exact dimensions, weight, materials, and any required safety notices (such as Prop 65 or CPSIA).",
  "Maintains a clean safety record with no open CPSC recalls.",
  "Leaves healthy margin room so we can keep shipping included in the customer-facing price.",
] as const;

export default function SellersPage() {
  const preview = catalogItemBySku("KC-033");
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <div className="sellers-page">
        <section className="sellers-hero">
          <div className="sellers-hero-copy">
            <p className="ap-eyebrow">
              <span className="ap-dot" aria-hidden="true" />
              SELL WITH XV-AISLE
            </p>
            <h1>Sell with XV-AIsle</h1>
            <p>
              We built XV-AIsle for US brands that make durable, practical goods people actually use. We do not fill pages
              with thousands of random listings, countdown timers, or fake markdowns. We focus on a small shelf of real
              products we can stand behind.
            </p>
            <div className="sellers-cta-row">
              <a className="sellers-cta sellers-cta-primary" href="#partner-apply">
                Start a conversation
              </a>
              <Link className="sellers-cta sellers-cta-secondary" href="/shop">
                Browse live aisles
              </Link>
            </div>
          </div>
          {preview ? (
            <aside className="sellers-preview" aria-label="Live aisle preview">
              <p className="sellers-preview-label">LIVE AISLE PREVIEW</p>
              <div className="sellers-preview-well">
                <img
                  src="/anderson/KC-033-800.webp"
                  srcSet="/anderson/KC-033-400.webp 400w, /anderson/KC-033-800.webp 800w"
                  sizes="(min-width: 1280px) 360px, 100vw"
                  alt="Aston kitchen cart, front view"
                  width={800}
                  height={667}
                />
              </div>
              <p className="sellers-origin-pill">US Brand · Ships Direct</p>
              <h2>{preview.name}</h2>
              <p className="sellers-preview-price">
                {catalogPriceLabel(preview)}
                <span> Shipping is included in the price.</span>
              </p>
              <Link className="sellers-preview-link" href="/aisles/anderson-teak/KC-033">
                View the live product page
              </Link>
            </aside>
          ) : null}
        </section>

        <section className="sellers-section" aria-labelledby="founding-partners">
          <h2 id="founding-partners">Founding Partner Showcase</h2>
          <div className="sellers-partner-grid">
            <article className="sellers-partner-card">
              <div className="sellers-monogram" aria-hidden="true">
                AT
              </div>
              <p className="sellers-origin-pill">Ships Direct from US</p>
              <h3>Anderson Teak</h3>
              <p>Anderson Teak tables, carts, and patio pieces sold by XV-AIsle from their US warehouse.</p>
              <Link className="sellers-text-link" href="/aisles/anderson-teak">
                View partner aisle
              </Link>
            </article>
            <article className="sellers-partner-card sellers-partner-join">
              <h3>Become a Founding Partner</h3>
              <p>If your US brand makes durable goods and ships single orders from a US warehouse, we would like to hear from you.</p>
              <a className="sellers-text-link" href="#partner-apply">
                Start a conversation
              </a>
            </article>
          </div>
        </section>

        <section className="sellers-section" aria-labelledby="focused-lanes">
          <h2 id="focused-lanes">Our Four Focused Lanes</h2>
          <div className="sellers-lane-grid sellers-focused-lanes">
            {LANES.map((lane) => (
              <article key={lane.title} className="sellers-tile">
                <h3>{lane.title}</h3>
                <p>{lane.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="sellers-section" aria-labelledby="how-we-work">
          <h2 id="how-we-work">How We Work With Brands</h2>
          <div className="sellers-lane-grid">
            {STEPS.map((step) => (
              <article key={step.n} className="sellers-tile">
                <p className="sellers-step">{step.n}</p>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="sellers-section" aria-labelledby="partner-fit">
          <h2 id="partner-fit">What We Look For in a Partner</h2>
          <ul className="sellers-look-grid">
            {LOOKING_FOR.map((line) => (
              <li key={line} className="sellers-tile">
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="sellers-apply" id="partner-apply">
          <h2>Start a conversation</h2>
          <p>
            Want to see if your lineup fits our shelves? Email Xavier at {COMPANY_EMAIL} with a link to your catalog and
            your wholesale or dropship terms.
          </p>
          <a className="sellers-cta sellers-cta-primary" href={`mailto:${COMPANY_EMAIL}`}>
            Email {COMPANY_EMAIL}
          </a>
          <address className="sellers-address">
            {COMPANY_NAME}
            <br />
            {COMPANY_ADDRESS}
          </address>
        </section>
      </div>
    </ShopFrame>
  );
}
