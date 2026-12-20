import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "node:test";
import type { Metadata } from "next";
import { AndersonShelf } from "../components/aisle-guide";
import { liveAisles } from "./amazon-aisles";
import { visibleAndersonSkus } from "./anderson-teak";
import { shareCard } from "./share-card";

function shareImages(meta: Metadata) {
  const images = meta.openGraph && "images" in meta.openGraph ? meta.openGraph.images : undefined;
  const list = Array.isArray(images) ? images : images ? [images] : [];
  const urls = list.map((image) => (typeof image === "string" ? image : image && typeof image === "object" && "url" in image ? String(image.url) : ""));
  const twitter = meta.twitter && "images" in meta.twitter ? meta.twitter.images : undefined;
  const twitterList = Array.isArray(twitter) ? twitter : twitter ? [twitter] : [];
  const twitterUrls = twitterList.map((image) => (typeof image === "string" ? image : image && typeof image === "object" && "url" in image ? String(image.url) : ""));
  return { urls, twitterUrls, card: meta.twitter && "card" in meta.twitter ? meta.twitter.card : "" };
}

function assertShareCard(label: string, meta: Metadata) {
  const card = shareCard();
  const found = shareImages(meta);
  assert.ok(found.urls.includes(card.url), `${label} og:image`);
  assert.ok(found.twitterUrls.includes(card.url), `${label} twitter:image`);
  assert.equal(found.card, "summary_large_image", `${label} twitter:card`);
}

describe("share card on every SEO route", () => {
  it("keeps og:image, twitter:image and the large card", async () => {
    const home = await import("../app/(home)/page");
    const aisles = await import("../app/aisles/page");
    const aisle = await import("../app/aisles/[slug]/page");
    const shelf = await import("../app/aisles/anderson-teak/page");
    const returns = await import("../app/aisles/anderson-teak/returns/page");
    const skuPage = await import("../app/aisles/anderson-teak/[sku]/page");
    const shop = await import("../app/shop/page");
    const shopReturns = await import("../app/shop/returns/page");
    const judge = await import("../app/how-we-judge/page");
    const agents = await import("../app/agents/page");

    const rows: [string, Metadata][] = [
      ["/", home.generateMetadata()],
      ["/aisles", aisles.metadata],
      ["/aisles/anderson-teak", shelf.metadata],
      ["/aisles/anderson-teak/returns", returns.metadata],
      ["/shop", shop.metadata],
      ["/shop/returns", shopReturns.metadata],
      ["/how-we-judge", judge.metadata],
    ];
    for (const listed of liveAisles()) {
      rows.push([`/aisles/${listed.slug}`, await aisle.generateMetadata({ params: Promise.resolve({ slug: listed.slug }) })]);
    }
    for (const sku of visibleAndersonSkus()) {
      rows.push([
        `/aisles/anderson-teak/${sku.sku}`,
        await skuPage.generateMetadata({ params: Promise.resolve({ sku: sku.sku }) }),
      ]);
    }
    for (const [label, meta] of rows) assertShareCard(label, meta);

    assert.equal(shop.metadata.description, "Every item is reviewed before it's listed. Shipping details are added to each product once its supplier confirms them.");
    assert.equal(shopReturns.metadata.description, "You can return an item within 14 days of delivery.");
    assert.equal(judge.metadata.description?.includes("We'll tell you when not to buy, even from us."), true);
    assert.equal(returns.metadata.description, "Returns go back to Anderson Teak's US warehouse. We'll email you the return address when you start a return.");
    assert.equal(shopReturns.metadata.alternates && "canonical" in shopReturns.metadata.alternates ? shopReturns.metadata.alternates.canonical : "", "https://xvaisle.com/shop/returns");
    assert.equal(agents.metadata.alternates && "canonical" in agents.metadata.alternates ? agents.metadata.alternates.canonical : "", "https://xvaisle.com/agents");
    const skuMeta = await skuPage.generateMetadata({ params: Promise.resolve({ sku: "KC-033" }) });
    assert.equal(skuMeta.openGraph && "url" in skuMeta.openGraph ? skuMeta.openGraph.url : "", "https://xvaisle.com/aisles/anderson-teak/KC-033");
    assert.equal(returns.metadata.openGraph && "url" in returns.metadata.openGraph ? returns.metadata.openGraph.url : "", "https://xvaisle.com/aisles/anderson-teak/returns");
  });

  it("renders exactly one h1 on the teak shelf", () => {
    const html = renderToStaticMarkup(createElement(AndersonShelf));
    const headings = html.match(/<h1\b/g) ?? [];
    assert.equal(headings.length, 1);
    assert.match(html, /<h1 id="anderson-shelf">Sold by XV-AIsle<\/h1>/);
  });
});
