import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CjPartnerCard } from "@/components/cj-partner-card";
import { AFFILIATE_DISCLOSURE_SHORT, CJ_AISLE_CARDS } from "@/config/affiliates";
import { AMAZON_ASSOCIATE_DISCLOSURE } from "@/lib/amazon-aisles";
import AislePage from "@/app/aisles/[slug]/page";

const REL = 'rel="sponsored nofollow noopener"';

function cardHtml(aisle: keyof typeof CJ_AISLE_CARDS) {
  return renderToStaticMarkup(createElement(CjPartnerCard, { aisle }));
}

describe("CJ partner cards", () => {
  it("renders Mavis Tire on the car aisle only", async () => {
    const card = CJ_AISLE_CARDS.car;
    const html = cardHtml("car");
    assert.equal(html.includes(card.heading), true);
    assert.equal(html.includes(card.line), true);
    assert.equal(html.includes(card.button), true);
    assert.equal(html.includes(`href="${card.href}"`), true);
    assert.equal(html.includes(REL), true);
    assert.equal(html.includes('target="_blank"'), true);
    assert.equal(html.includes(AFFILIATE_DISCLOSURE_SHORT), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), false);

    const car = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "car" }) }));
    const pets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
    const holiday = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) }));
    assert.equal(car.includes(card.href), true);
    assert.equal(pets.includes(card.href), false);
    assert.equal(holiday.includes(card.href), false);
  });

  it("renders Best Vet Care on the pets aisle only", async () => {
    const card = CJ_AISLE_CARDS.pets;
    const html = cardHtml("pets");
    assert.equal(html.includes(card.heading), true);
    assert.equal(html.includes(card.line), true);
    assert.equal(html.includes(card.button), true);
    assert.equal(html.includes(`href="${card.href}"`), true);
    assert.equal(html.includes(REL), true);
    assert.equal(html.includes('target="_blank"'), true);
    assert.equal(html.includes(AFFILIATE_DISCLOSURE_SHORT), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), false);
    assert.equal(html.includes("Best Vet Care"), true);

    const pets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
    const car = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "car" }) }));
    assert.equal(pets.includes(card.href), true);
    assert.equal(pets.includes(AFFILIATE_DISCLOSURE_SHORT), true);
    assert.equal(car.includes(card.href), false);
  });
});
