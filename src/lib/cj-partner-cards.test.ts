import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CjPartnerCard } from "@/components/cj-partner-card";
import { CJ_AISLE_CARDS, CJ_PARTNER_STRIP_NOTE } from "@/config/affiliates";
import { AMAZON_ASSOCIATE_DISCLOSURE } from "@/lib/amazon-aisles";
import AislePage from "@/app/aisles/[slug]/page";

const REL = 'rel="sponsored nofollow noopener"';

function cardHtml(aisle: keyof typeof CJ_AISLE_CARDS) {
  return renderToStaticMarkup(createElement(CjPartnerCard, { aisle }));
}

describe("CJ partner cards", () => {
  it("renders Mavis on the car aisle only, below the products", async () => {
    const card = CJ_AISLE_CARDS.car;
    const html = cardHtml("car");
    assert.equal(html.includes(card.tag), true);
    assert.equal(html.includes(card.heading), true);
    assert.equal(html.includes(card.line), true);
    assert.equal(html.includes(card.button), true);
    assert.equal(html.includes(card.disclosure), true);
    assert.equal(html.includes(`href="${card.href}"`), true);
    assert.equal(html.includes(REL), true);
    assert.equal(html.includes('target="_blank"'), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), false);
    assert.equal(html.includes("Visit Mavis Tire"), false);
    assert.equal(html.includes("Mavis Tire"), false);

    const car = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "car" }) }));
    const pets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
    const holiday = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) }));
    assert.equal(car.includes(card.href), true);
    assert.equal(car.includes(CJ_PARTNER_STRIP_NOTE), true);
    assert.equal(car.includes(card.button), true);
    assert.ok(car.indexOf("affiliate-grid") < car.indexOf(card.href));
    assert.equal(pets.includes(card.href), false);
    assert.equal(holiday.includes(card.href), false);
  });

  it("renders Best Vet Care on the pets aisle only, below the products", async () => {
    const card = CJ_AISLE_CARDS.pets;
    const html = cardHtml("pets");
    assert.equal(html.includes(card.tag), true);
    assert.equal(html.includes(card.heading), true);
    assert.equal(html.includes(card.line), true);
    assert.equal(html.includes(card.button), true);
    assert.equal(html.includes(card.disclosure), true);
    assert.equal(html.includes(`href="${card.href}"`), true);
    assert.equal(html.includes(REL), true);
    assert.equal(html.includes('target="_blank"'), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), false);
    assert.equal(html.includes("Best Vet Care"), true);
    assert.equal(html.includes("Visit Best Vet Care"), false);

    const pets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "pets" }) }));
    const car = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "car" }) }));
    assert.equal(pets.includes(card.href), true);
    assert.equal(pets.includes(CJ_PARTNER_STRIP_NOTE), true);
    assert.equal(pets.includes(card.disclosure), true);
    assert.ok(pets.indexOf("affiliate-grid") < pets.indexOf(card.href));
    assert.equal(car.includes(card.href), false);
  });
});
