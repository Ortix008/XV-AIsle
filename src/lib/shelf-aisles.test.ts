import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AndersonProduct } from "../components/anderson-product";
import { AndersonShelf } from "../components/aisle-guide";
import { AisleDetail } from "../components/amazon-aisles";
import AislePage from "../app/aisles/[slug]/page";
import { ShopScreen } from "../app/shop/page";
import AislesPage from "../app/aisles/page";
import { AMAZON_AISLES, AMAZON_SITE_ORIGIN, liveAisleBySlug, liveAisles } from "./amazon-aisles";
import { AMAZON_RETURNS_LINE, GUIDE_RETURNS_TAIL, HOLIDAY_GUIDE_PICKS, KITCHEN_GUIDE_PICKS, guideReturnsLine } from "./aisle-pages";
import { andersonSitemapPaths, giftsAndersonSkus, kitchenAndersonSkus, visibleAndersonSkus } from "./anderson-teak";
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
    assert.deepEqual(empty, []);
    const slugs = shelfAisleCards().map((card) => card.href);
    assert.deepEqual(
      slugs,
      orderShelfSlugs().map((slug) => `/aisles/${slug}`),
    );
    assert.deepEqual([...SHELF_AISLE_ORDER], ["home-and-gifts", "pets", "tech-desk", "auto-tools-gear", "events-party-crafts"]);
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

  it("leads with Home & Gifts and keeps every aisle tile on emerald editorial art", () => {
    const cards = shelfAisleCards();
    assert.equal(SHELF_AISLE_ORDER.includes("anderson-teak" as (typeof SHELF_AISLE_ORDER)[number]), false);
    assert.equal(cards.some((card) => card.href === "/aisles/anderson-teak"), false);
    assert.equal(cards.some((card) => card.name === "Sold by XV-AIsle"), false);
    assert.equal(cards[0]?.href, "/aisles/home-and-gifts");
    assert.equal(cards[0]?.name, "Home & Gifts");
    assert.equal(cards[1]?.href, "/aisles/pets");
    assert.equal(cards[2]?.href, "/aisles/tech-desk");
    assert.equal(cards[3]?.href, "/aisles/auto-tools-gear");
    assert.equal(cards[4]?.href, "/aisles/events-party-crafts");
    for (const card of cards) {
      assert.ok(card.art?.src, card.href);
      assert.equal(card.art?.src.includes("/art/aisle-card-anderson-teak"), false, card.href);
      assert.match(card.art?.src ?? "", /^\/art\/aisle-card-[a-z0-9-]+\.webp/);
    }
    const html = renderToStaticMarkup(createElement(AislesPage));
    const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [] }));
    for (const page of [html, shop]) {
      assert.equal(page.includes("/art/aisle-card-anderson-teak"), false);
      assert.equal(page.includes('href="/aisles/anderson-teak"'), false);
      assert.equal(page.includes("Sold by XV-AIsle"), false);
      assert.equal(page.toLowerCase().includes("christmas"), false);
      assert.equal(page.toLowerCase().includes("ornament"), false);
      assert.equal(/\bbanquet\b/i.test(page), false);
    }
    const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    const giftsImg = imgs.find((tag) => tag.includes("aisle-card-home-and-gifts"));
    const petsImg = imgs.find((tag) => tag.includes("aisle-card-pets"));
    assert.ok(giftsImg);
    assert.match(giftsImg, /loading="eager"/);
    assert.match(giftsImg, /fetchpriority="high"/i);
    assert.ok(petsImg);
    assert.match(petsImg, /loading="lazy"/);
    assert.doesNotMatch(petsImg, /fetchpriority/i);
    assert.ok(html.includes("aisle-card-events-party-crafts"));
    const css = readFileSync("src/app/globals.css", "utf8");
    assert.equal(css.includes("li:last-child:nth-child(odd)"), false);
    assert.equal(css.includes("[data-aisle-reveal]:not(.is-in)"), false);
    assert.equal(/html\.motion[\s\S]{0,80}\[data-reveal\]:not\(\.is-in\)[\s\S]{0,80}opacity:\s*0/.test(css), false);
    assert.match(css, /\[data-aisle-reveal\] \{\s*opacity:\s*1;/);
    assert.equal(html.includes("data-aisle-reveal"), false);
    assert.equal(shop.includes("data-aisle-reveal"), false);
    const tiles = [...html.matchAll(/<a class="affiliate-tile"[\s\S]*?<\/a>/g)].map((match) => match[0]);
    assert.equal(tiles.length, 5);
    for (const tile of tiles) {
      assert.equal(tile.includes("affiliate-tile-art"), true);
      assert.equal(tile.includes("affiliate-card-name"), true);
      assert.equal(tile.includes("affiliate-tile-intro"), true);
    }
    const events = tiles.find((tile) => tile.includes("/aisles/events-party-crafts"));
    const gifts = tiles.find((tile) => tile.includes("/aisles/home-and-gifts"));
    assert.ok(events && gifts);
    assert.equal(events.includes("affiliate-tile-badge"), gifts.includes("affiliate-tile-badge"));
    assert.equal(events.includes("affiliate-tile-cue"), gifts.includes("affiliate-tile-cue"));
  });

  it("points every card at a page that is not a 404", () => {
    for (const card of shelfAisleCards()) {
      const slug = card.href.replace("/aisles/", "");
      assert.equal(existsSync("src/app/aisles/[slug]/page.tsx"), true);
      assert.ok(liveAisleBySlug(slug), slug);
    }
  });
});

describe("buy cards and returns lines", () => {
  it("hides Skip and Wait, leads with our own items, and never prints both returns lines", async () => {
    assert.equal(shelfHiddenCount("home-and-gifts"), 0);
    assert.equal(shelfHiddenCount("events-party-crafts"), 0);
    assert.equal(shelfItemCount("home-and-gifts") >= 8, true);
    assert.equal(shelfItemCount("events-party-crafts") >= 1, true);
    assert.equal(shelfItemCount("pets") >= 6, true);
    assert.equal(shelfItemCount("anderson-teak"), 8);
    const gifts = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "home-and-gifts" }) }));
    const events = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "events-party-crafts" }) }));
    assert.equal(gifts.includes("Small wooden spoon"), false);
    assert.equal(gifts.includes("Fine zester and grater"), false);
    assert.equal(events.includes("Under-bed gift wrap storage bin"), false);
    assert.equal(events.includes("64-slot ornament storage box"), false);
    assert.equal(events.includes("Custom photo ceramic ornament"), false);
    assert.equal(events.includes("Custom Photo Ornament"), false);
    assert.equal(gifts.includes("We'll tell you when not to buy, even from us."), false);
    assert.equal(events.includes("Every pick in this aisle gets a plain verdict"), false);
    assert.equal(gifts.includes("ap-verdict"), false);
    assert.equal(events.includes("ap-verdict"), false);
    assert.equal(gifts.includes("Dec 1, 2026"), false);
    assert.equal(events.includes("Dec 1, 2026"), false);
    assert.ok(gifts.indexOf("gifts-teak") < gifts.indexOf("Lodge Pre-Seasoned Cast Iron Skillet"));
    for (const sku of visibleAndersonSkus()) {
      assert.equal(gifts.includes(`/anderson/cutouts/${sku.sku}-cutout-600.webp`), true, sku.sku);
      assert.equal(gifts.includes(`/anderson/${sku.sku}-800.webp`), false, sku.sku);
    }
    assert.equal(gifts.includes("product-plate"), false);
    assert.equal(gifts.includes("product-frame"), false);
    assert.ok(events.indexOf("Corelle Vitrelle 38-Piece") < events.indexOf("Custom Coffee Mug"));
    assert.ok(events.indexOf("Custom Photo Fleece Throw") < events.indexOf("Your next movie night starts here"));
    assert.equal(events.includes("https://www.zazzle.com/?rf=238672294015858667"), false);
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
      ...liveAisles().map((aisle) => renderToStaticMarkup(createElement(AisleDetail, { aisle }))),
    ];
    assert.ok(pages.length > 2);
    for (const html of pages) {
      assert.equal(html.includes("ap-verdict-skip"), false);
      assert.equal(html.includes("ap-verdict-wait"), false);
    }
  });
});

describe("Anderson Teak placement", () => {
  it("keeps the teak routes live and features each visible SKU once", async () => {
    assert.equal(existsSync("src/app/aisles/anderson-teak/page.tsx"), true);
    assert.equal(existsSync("src/app/aisles/anderson-teak/[sku]/page.tsx"), true);
    assert.equal(existsSync("src/app/aisles/anderson-teak/returns/page.tsx"), true);
    assert.deepEqual(andersonSitemapPaths().slice(0, 2), ["/aisles/anderson-teak", "/aisles/anderson-teak/returns"]);
    for (const sku of visibleAndersonSkus()) {
      assert.equal(andersonSitemapPaths().includes(`/aisles/anderson-teak/${sku.sku}`), true, sku.sku);
    }
    const kitchenSkus = kitchenAndersonSkus().map((sku) => sku.sku);
    const giftsSkus = giftsAndersonSkus().map((sku) => sku.sku);
    assert.deepEqual(kitchenSkus, ["KC-033", "LS-024"]);
    assert.deepEqual(giftsSkus, ["CT-4320", "TVL-059", "TB-020MS", "DS-3026", "TBF-5080R", "PL-001"]);
    assert.deepEqual(
      [...kitchenSkus, ...giftsSkus].sort(),
      visibleAndersonSkus().map((sku) => sku.sku).sort(),
    );
    assert.equal(new Set([...kitchenSkus, ...giftsSkus]).size, 8);

    const gifts = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "home-and-gifts" }) }));
    for (const sku of visibleAndersonSkus()) {
      assert.equal(gifts.includes(`/aisles/anderson-teak/${sku.sku}`), true, sku.sku);
    }
    assert.ok(gifts.indexOf("gifts-teak") >= 0);
    assert.ok(gifts.indexOf("gifts-teak") < gifts.indexOf("See price on Amazon"));
  });

  it("keeps the shop index to aisle tiles and leaves the teak SKUs on their pages", async () => {
    const listing = {
      productId: "TVL-059",
      title: 'Altus 59" TV Stand',
      image: "/anderson/TVL-059-800.webp",
    };
    const shop = renderToStaticMarkup(createElement(ShopScreen, { slug: "", listings: [listing] }));
    assert.equal(hrefs(shop).length, 5);
    assert.deepEqual(hrefs(shop), shelfAisleCards().map((card) => card.href));
    assert.equal(shop.includes("product-card"), false);
    assert.equal(shop.includes("shop-fill"), false);
    assert.equal(shop.includes('Altus 59" TV Stand'), false);
    assert.equal(shop.includes("Nothing's on the shelves yet"), false);
    assert.equal(shop.includes("This aisle is quiet for now"), false);
    assert.equal(shop.includes("Our current picks live in the aisles."), false);

    const gifts = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "home-and-gifts" }) }));
    const shelf = renderToStaticMarkup(createElement(AndersonShelf));
    for (const sku of visibleAndersonSkus()) {
      assert.equal(shelf.includes(`/aisles/anderson-teak/${sku.sku}`) || shelf.includes(sku.name), true, sku.sku);
      const product = renderToStaticMarkup(
        createElement(AndersonProduct, { sku, origin: "https://xvaisle.com", showPrices: false }),
      );
      assert.equal(product.includes(sku.sku), true, sku.sku);
      assert.equal(gifts.includes(`/aisles/anderson-teak/${sku.sku}`), true, sku.sku);
    }
    assert.equal(existsSync("src/app/shop/[productId]/page.tsx"), true);
  });
});

describe("aisle section order", () => {
  it("opens every live aisle with the hero, then own products when present, then affiliates", async () => {
    for (const aisle of liveAisles()) {
      const html = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: aisle.slug }) }));
      const headingAt = html.indexOf(aisle.heading);
      const heroAt = html.indexOf("affiliate-hero");
      const gridAt = html.indexOf("affiliate-grid");
      assert.ok(headingAt >= 0, aisle.slug);
      assert.ok(heroAt >= 0, aisle.slug);
      assert.ok(heroAt < headingAt, aisle.slug);
      if (gridAt >= 0) assert.ok(headingAt < gridAt, aisle.slug);
      if (aisle.art?.src) {
        const bannerAt = html.indexOf(aisle.art.src);
        assert.ok(bannerAt >= 0, aisle.slug);
        assert.ok(headingAt < bannerAt, aisle.slug);
        if (gridAt >= 0) assert.ok(bannerAt < gridAt, aisle.slug);
      }
    }

    const gifts = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "home-and-gifts" }) }));
    const giftsHero = gifts.indexOf("affiliate-hero");
    const giftsOwn = gifts.indexOf("gifts-teak");
    const giftsGrid = gifts.indexOf("affiliate-grid");
    assert.ok(giftsHero < giftsOwn);
    assert.ok(giftsOwn < giftsGrid);

    const pets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
    const petsHero = pets.indexOf("affiliate-hero");
    const petsOwn = pets.indexOf("american-dog-heading");
    const petsGrid = pets.indexOf("affiliate-grid");
    const petsPartner = pets.indexOf("https://www.kqzyfj.com/click-101925111-15734938");
    assert.ok(petsHero < petsOwn);
    assert.ok(petsOwn < petsGrid);
    assert.ok(petsGrid < petsPartner);
  });
});

describe("aisle guide partner links", () => {
  it("sets nofollow on Amazon and Zazzle links", async () => {
    const html = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "events-party-crafts" }) }));
    const amazonStart = html.lastIndexOf("<a ", html.indexOf("amazon.com/dp/B0119IOLQU"));
    const amazonTag = html.slice(amazonStart, html.indexOf(">", amazonStart));
    assert.match(amazonTag, /target="_blank"/);
    assert.match(amazonTag, /rel="sponsored noopener noreferrer"/);
    const zazzleAt = html.indexOf("168710004482190645");
    assert.ok(zazzleAt > 0);
    const zazzleStart = html.lastIndexOf("<a ", zazzleAt);
    const zazzleTag = html.slice(zazzleStart, html.indexOf(">", zazzleStart));
    assert.match(zazzleTag, /target="_blank"/);
    assert.match(zazzleTag, /rel="[^"]*nofollow[^"]*"/);
    assert.match(zazzleTag, /rel="[^"]*sponsored[^"]*"/);
  });
});
