import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AndersonShelf } from "../components/aisle-guide";
import { AisleDetail } from "../components/amazon-aisles";
import AislePage from "../app/aisles/[slug]/page";
import { ShopScreen } from "../app/shop/page";
import AislesPage from "../app/aisles/page";
import { ticketsAisleListed } from "../config/affiliates";
import { AMAZON_AISLES, AMAZON_SITE_ORIGIN, liveAisleBySlug, liveAisles } from "./amazon-aisles";
import { AMAZON_RETURNS_LINE, GUIDE_RETURNS_TAIL, HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS, guideReturnsLine } from "./aisle-pages";
import { SHELF_AISLE_ORDER, orderShelfSlugs, shelfAisleCards, shelfHiddenCount, shelfItemCount } from "./shelf-aisles";

function hrefs(html: string) {
  return [...html.matchAll(/class="affiliate-tile" href="([^"]+)"/g)].map((match) => match[1]);
}

describe("shelf aisles", () => {
  it("moves zero-item aisles to the end and keeps their relative order", () => {
    const order = ["teak", "gifts", "kitchen", "empty-a", "pets", "empty-b", "beauty"];
    const counts: Record<string, number> = { teak: 2, gifts: 1, kitchen: 4, pets: 3, beauty: 1, "empty-a": 0, "empty-b": 0 };
    assert.deepEqual(
      orderShelfSlugs(order, (slug) => counts[slug] ?? 0),
      ["teak", "gifts", "kitchen", "pets", "beauty", "empty-a", "empty-b"],
    );
  });

  it("counts committed picks and puts only empty aisles last", () => {
    const empty = SHELF_AISLE_ORDER.filter((slug) => shelfItemCount(slug) === 0);
    assert.deepEqual(empty, ["tickets-and-events"]);
    const slugs = shelfAisleCards().map((card) => card.href);
    assert.equal(slugs.at(-1), "/aisles/tickets-and-events");
    assert.deepEqual(
      slugs,
      orderShelfSlugs().map((slug) => (slug === "home-and-gifts" ? "/shop?aisle=home-and-gifts" : `/aisles/${slug}`)),
    );
    const names = Object.fromEntries(AMAZON_AISLES.map((aisle) => [aisle.slug, aisle.name]));
    const rest = SHELF_AISLE_ORDER.slice(7).map((slug) => names[slug] ?? "");
    assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b)));
    for (const aisle of AMAZON_AISLES) {
      assert.ok(SHELF_AISLE_ORDER.includes(aisle.slug as (typeof SHELF_AISLE_ORDER)[number]), aisle.slug);
    }
  });

  it("renders the same card hrefs on /shop and /aisles, and the shop button opens /aisles", () => {
    const expected = shelfAisleCards().map((card) => card.href);
    const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
    const aisles = renderToStaticMarkup(createElement(AislesPage));
    assert.deepEqual(hrefs(shop), expected);
    assert.deepEqual(hrefs(aisles), expected);
    assert.match(shop, /class="pill pill-primary mt-5" href="\/aisles"/);
    assert.match(shop, />Browse the aisles</);
    assert.match(shop, /Handpicked home pieces and everyday goods\. Shipping is included in the price\./);
    assert.doesNotMatch(shop, /Every item is reviewed before it's listed\. Shipping details are added/);
    const cards = shelfAisleCards();
    const ld = JSON.parse(aisles.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "null");
    assert.equal(ld["@type"], "ItemList");
    assert.equal(ld.itemListElement.length, cards.length);
    assert.deepEqual(
      ld.itemListElement.map((entry: { item: { url: string } }) => entry.item.url),
      cards.map((card) => `${AMAZON_SITE_ORIGIN}${card.href}`),
    );
  });

  it("loads the approved teak card art first and leaves Home & Gifts lazy", () => {
    const [teak, gifts] = shelfAisleCards();
    assert.equal(teak?.href, "/aisles/anderson-teak");
    assert.equal(teak?.art?.alt, "Anderson Teak Amalfi side table in warm natural teak");
    assert.equal(teak?.art?.src, "/art/aisle-card-anderson-teak.webp");
    assert.equal(teak?.art?.srcSet, "/art/aisle-card-anderson-teak-390.webp 390w, /art/aisle-card-anderson-teak.webp 800w");
    assert.equal(teak?.art?.avifSrcSet, "/art/aisle-card-anderson-teak-390.avif 390w");
    for (const file of [
      "public/art/aisle-card-anderson-teak.webp",
      "public/art/aisle-card-anderson-teak-390.webp",
      "public/art/aisle-card-anderson-teak-390.avif",
    ]) {
      assert.equal(existsSync(file), true, file);
    }
    const html = renderToStaticMarkup(createElement(AislesPage));
    const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    const teakImg = imgs.find((tag) => tag.includes("/art/aisle-card-anderson-teak.webp"));
    const giftsImg = imgs.find((tag) => tag.includes("aisle-card-home-and-gifts"));
    assert.ok(teakImg);
    assert.match(teakImg, /loading="eager"/);
    assert.match(teakImg, /fetchpriority="high"/i);
    assert.equal(gifts?.href, "/shop?aisle=home-and-gifts");
    assert.ok(giftsImg);
    assert.match(giftsImg, /loading="lazy"/);
    assert.doesNotMatch(giftsImg, /fetchpriority/i);
  });

  it("points every card at a page that is not a 404", () => {
    for (const card of shelfAisleCards()) {
      if (card.href === "/shop?aisle=home-and-gifts") {
        assert.equal(existsSync("src/app/shop/page.tsx"), true);
        continue;
      }
      if (card.href === "/aisles/anderson-teak") {
        assert.equal(existsSync("src/app/aisles/anderson-teak/page.tsx"), true);
        assert.ok(shelfItemCount("anderson-teak") > 0);
        continue;
      }
      const slug = card.href.replace("/aisles/", "");
      assert.equal(existsSync("src/app/aisles/[slug]/page.tsx"), true);
      if (slug === "tickets-and-events") {
        assert.equal(ticketsAisleListed(shelfItemCount(slug)), true);
        continue;
      }
      assert.ok(liveAisleBySlug(slug), slug);
    }
  });
});

describe("buy cards and returns lines", () => {
  it("hides Skip and Wait, leads with our own items, and never prints both returns lines", async () => {
    assert.equal(shelfHiddenCount("kitchen"), 0);
    assert.equal(shelfItemCount("kitchen"), 4);
    assert.equal(shelfHiddenCount("holiday"), 0);
    assert.equal(shelfItemCount("holiday"), 4);
    const kitchen = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "kitchen" }) }));
    const holiday = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) }));
    assert.equal(kitchen.includes("Small wooden spoon"), false);
    assert.equal(kitchen.includes("Fine zester and grater"), false);
    assert.equal(holiday.includes("Under-bed gift wrap storage bin"), false);
    assert.equal(holiday.includes("64-slot ornament storage box"), false);
    assert.equal(holiday.includes("Custom photo ceramic ornament"), false);
    assert.equal(kitchen.includes("We'll tell you when not to buy, even from us."), false);
    assert.equal(holiday.includes("Every pick in this aisle gets a plain verdict"), false);
    assert.equal(kitchen.includes("ap-verdict"), false);
    assert.equal(holiday.includes("ap-verdict"), false);
    assert.equal(kitchen.includes("Dec 1, 2026"), false);
    assert.equal(holiday.includes("Dec 1, 2026"), false);
    assert.ok(kitchen.indexOf("kitchen-teak") < kitchen.indexOf("Lodge Pre-Seasoned Cast Iron Skillet"));
    assert.ok(holiday.indexOf("Corelle Vitrelle 38-Piece") < holiday.indexOf("Custom Coffee Mug"));
    assert.ok(holiday.indexOf("Custom Photo Fleece Throw") < holiday.indexOf("Your next movie night starts here"));
    assert.equal(holiday.includes("https://www.zazzle.com/?rf=238672294015858667"), false);
    const amazonPick = KITCHEN_GUIDE_PICKS.find((pick) => /sold and shipped by amazon\.com/i.test(pick.soldBy));
    const storePick = [...KITCHEN_GUIDE_PICKS, ...HOLIDAY_GUIDE_PICKS].find(
      (pick) => !/sold and shipped by amazon\.com/i.test(pick.soldBy),
    );
    assert.ok(amazonPick);
    assert.ok(storePick);
    assert.equal(guideReturnsLine(amazonPick), amazonPick.returns);
    assert.equal(guideReturnsLine(amazonPick).includes(AMAZON_RETURNS_LINE), true);
    assert.equal(guideReturnsLine(amazonPick).includes(GUIDE_RETURNS_TAIL), false);
    assert.equal(guideReturnsLine(storePick).includes(AMAZON_RETURNS_LINE) && guideReturnsLine(storePick).includes(GUIDE_RETURNS_TAIL), false);
    assert.equal(
      guideReturnsLine({
        soldBy: "Sold and shipped by Amazon.com",
        returns: `${amazonPick.returns} ${GUIDE_RETURNS_TAIL}`,
      }).includes(GUIDE_RETURNS_TAIL),
      false,
    );
  });

  it("renders no Skip or Wait product card on any aisle page", async () => {
    const pages = [
      renderToStaticMarkup(createElement(AndersonShelf)),
      renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "kitchen" }) })),
      renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) })),
      ...liveAisles()
        .filter((aisle) => aisle.slug !== "kitchen" && aisle.slug !== "holiday")
        .map((aisle) => renderToStaticMarkup(createElement(AisleDetail, { aisle }))),
    ];
    const tickets = AMAZON_AISLES.find((aisle) => aisle.slug === "tickets-and-events");
    if (tickets && ticketsAisleListed(tickets.items.length)) {
      pages.push(renderToStaticMarkup(createElement(AisleDetail, { aisle: { ...tickets, art: undefined } })));
    }
    assert.ok(pages.length > 2);
    for (const html of pages) {
      assert.equal(html.includes("ap-verdict-skip"), false);
      assert.equal(html.includes("ap-verdict-wait"), false);
    }
  });
});

describe("aisle guide partner links", () => {
  it("sets nofollow on Amazon and Zazzle links", async () => {
    const html = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) }));
    const amazon = HOLIDAY_GUIDE_PICKS.find((row) => row.partner === "Amazon" && row.verdict === "Buy");
    const zazzle = HOLIDAY_GUIDE_PICKS.find((row) => row.partner === "Zazzle" && row.verdict === "Buy");
    assert.ok(amazon && zazzle);
    const amazonStart = html.lastIndexOf("<a ", html.indexOf("amazon.com/dp/B0119IOLQU"));
    const amazonTag = html.slice(amazonStart, html.indexOf(">", amazonStart));
    assert.match(amazonTag, /target="_blank"/);
    assert.match(amazonTag, /rel="sponsored noopener noreferrer"/);
    const zazzleAt = html.indexOf("175607631410889940");
    assert.ok(zazzleAt > 0);
    const zazzleStart = html.lastIndexOf("<a ", zazzleAt);
    const zazzleTag = html.slice(zazzleStart, html.indexOf(">", zazzleStart));
    assert.match(zazzleTag, /target="_blank"/);
    assert.match(zazzleTag, /rel="[^"]*nofollow[^"]*"/);
    assert.match(zazzleTag, /rel="[^"]*sponsored[^"]*"/);
  });
});
