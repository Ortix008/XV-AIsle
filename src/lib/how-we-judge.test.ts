import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HowWeJudgePage, { metadata } from "@/app/how-we-judge/page";
import { HOW_WE_JUDGE } from "@/lib/aisle-pages";

const RETIRED = [
  "Buy / Wait / Skip",
  "Buy, Wait or Skip",
  "Wait card",
  "Cheaper elsewhere",
  "We'll tell you when not to buy, even from us.",
  "plain verdict",
  "December 1, 2026",
  "What the verdicts mean",
];

describe("how we judge", () => {
  it("describes today's aisles and keeps the public metadata", () => {
    const html = renderToStaticMarkup(createElement(HowWeJudgePage));
    assert.equal(html.includes(HOW_WE_JUDGE.heading), true);
    assert.equal(html.includes("handpicked everyday goods"), true);
    assert.equal(html.includes("(paid link)"), true);
    assert.equal(html.includes("#ad"), true);
    assert.equal(html.includes("sold by XV-AIsle"), true);
    for (const phrase of RETIRED) {
      assert.equal(html.includes(phrase), false, phrase);
    }
    assert.equal(/\bfree\b/i.test(html), false);
    assert.equal(html.includes("—"), false);
    assert.equal(metadata.description, HOW_WE_JUDGE.lead);
    assert.equal(metadata.openGraph && "description" in metadata.openGraph ? metadata.openGraph.description : "", HOW_WE_JUDGE.lead);
    assert.equal(metadata.openGraph && "url" in metadata.openGraph ? metadata.openGraph.url : "", "https://xvaisle.com/how-we-judge");
    assert.equal(metadata.alternates && "canonical" in metadata.alternates ? metadata.alternates.canonical : "", "https://xvaisle.com/how-we-judge");
  });
});
