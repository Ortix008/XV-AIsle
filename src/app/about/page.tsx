import type { Metadata } from "next";
import Link from "next/link";
import { ShopFrame } from "@/components/shop-frame";
import {
  COMPANY_ADDRESS,
  COMPANY_EMAIL,
  COMPANY_FOUNDER,
  COMPANY_NAME,
  COMPANY_STORE,
} from "@/lib/company";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "XV-AIsle LLC is a US online shop founded by Xavier Ortiz, curating durable home pieces and everyday goods with shipping included in the price.",
  "About Us · XV-AIsle",
  canonicalUrl("/about"),
);

const MISSION =
  "Make buying practical US goods simple and honest. We vet every supplier and product detail before it hits our shelves, state the full price with shipping included, and back every order with real human support.";

const VISION =
  "We are building a trusted marketplace of real, verified companies for the age of shopping agents, where people and their assistants can find dependable goods without wading through junk. Just as important, we want opportunity that does not depend on your background or on whether you can afford inventory, so anyone can sell great products without buying stock up front.";

const HOW_WE_RUN = [
  {
    title: "Every item is reviewed before it's listed, and tracking is emailed when it ships.",
  },
  {
    title: "Shipping is included in the price.",
    body: "No surprise fees tacked on at the last screen.",
  },
  {
    title: "Plain, verified facts.",
    body: "We list real materials, dimensions, delivery estimates, and return rules right on the product page.",
  },
  {
    title: "No gimmicks.",
    body: "No fake discounts, countdown timers, spin wheels, or made-up stock counts.",
  },
] as const;

export default function AboutPage() {
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false}>
      <article className="about-page">
        <p className="ap-eyebrow">
          <span className="ap-dot" aria-hidden="true" />
          ABOUT XV-AISLE
        </p>
        <h1>About XV-AIsle</h1>
        <p className="about-lead">Goods that earn their place.</p>
        <p>
          XV-AIsle is a curated US online store built around a simple standard: fewer items, clearer facts, and honest
          pricing. Instead of burying shoppers in endless pages of lookalike listings, we pick practical home pieces and
          everyday goods from US suppliers and makers we vet one by one.
        </p>

        <section className="about-statement" aria-labelledby="about-mission">
          <h2 id="about-mission">Mission</h2>
          <p>{MISSION}</p>
        </section>

        <section className="about-statement" aria-labelledby="about-vision">
          <h2 id="about-vision">Vision</h2>
          <p>{VISION}</p>
        </section>

        <section className="about-identity" aria-labelledby="us-business-identity">
          <div className="about-identity-head">
            <h2 id="us-business-identity">US Business Identity</h2>
            <p className="sellers-origin-pill">Florida LLC</p>
          </div>
          <dl className="about-identity-grid">
            <div>
              <dt>Business name</dt>
              <dd>{COMPANY_NAME}</dd>
            </div>
            <div>
              <dt>Founder</dt>
              <dd>{COMPANY_FOUNDER}</dd>
            </div>
            <div>
              <dt>Mailing address</dt>
              <dd>{COMPANY_ADDRESS}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a>
              </dd>
            </div>
            <div>
              <dt>Store</dt>
              <dd>
                <a href={COMPANY_STORE}>{COMPANY_STORE}</a>
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="how-we-run">
          <h2 id="how-we-run">How we run the shop</h2>
          <ul className="about-run-grid">
            {HOW_WE_RUN.map((item) => (
              <li key={item.title} className="about-run-card">
                <strong>{item.title}</strong>
                {"body" in item && item.body ? <span> {item.body}</span> : null}
              </li>
            ))}
          </ul>
        </section>

        <p>
          Questions about an order, a product, or partnering with us? Reach out at{" "}
          <a href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a> and a real person will get back to you.
        </p>
        <p className="about-links">
          <Link href="/how-we-judge">How we judge products</Link>
          <Link href="/sellers">Sell with XV-AIsle</Link>
        </p>
      </article>
    </ShopFrame>
  );
}
