import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HowWeJudgePage, { metadata } from "@/app/how-we-judge/page";
import { HOW_WE_JUDGE } from "@/lib/aisle-pages";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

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

  it("keeps the judge page in a padded prose container with a larger h1", () => {
    assert.match(css, /\.ap-judge-page\s*\{[^}]*box-sizing:\s*border-box;/);
    assert.match(css, /\.ap-judge-page\s*\{[^}]*width:\s*100%;/);
    assert.match(css, /\.ap-judge-page\s*\{[^}]*max-width:\s*760px;/);
    assert.match(css, /\.ap-judge-page\s*\{[^}]*margin-inline:\s*auto;/);
    assert.match(css, /\.ap-judge-page\s*\{[^}]*padding:\s*32px 20px 64px;/);
    assert.match(css, /@media \(min-width: 768px\)\s*\{\s*\.ap-judge-page\s*\{\s*padding:\s*48px 24px 80px;/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*font-family:\s*var\(--font-heading\);/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*font-size:\s*clamp\(28px, 4vw, 40px\);/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*line-height:\s*1\.15;/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*font-weight:\s*700;/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*color:\s*var\(--ap-ink\);/);
    assert.match(css, /\.ap-judge-page h1\s*\{[^}]*margin:\s*0;/);
  });
});
