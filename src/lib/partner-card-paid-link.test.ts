import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CjPartnerCard } from "@/components/cj-partner-card";
import { PrimeVideoCard } from "@/components/prime-video-card";
import { AffiliateSpot } from "@/components/affiliate-spot";
import { AMAZON_PAID_LINK_LABEL } from "@/lib/amazon-aisles";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function columnRule(selector: string, columns: string) {
  return new RegExp(`${selector}\\s*\\{[^}]*grid-template-columns:\\s*${columns};`).test(css);
}

describe("partner cards", () => {
  it("marks every partner card as a paid link", () => {
    const cards = [
      renderToStaticMarkup(createElement(PrimeVideoCard)),
      renderToStaticMarkup(createElement(CjPartnerCard, { aisle: "car" })),
      renderToStaticMarkup(createElement(CjPartnerCard, { aisle: "pets" })),
      renderToStaticMarkup(createElement(AffiliateSpot, { spot: "books" })),
      renderToStaticMarkup(createElement(AffiliateSpot, { spot: "gifts" })),
      renderToStaticMarkup(createElement(AffiliateSpot, { spot: "experiences" })),
    ];
    for (const html of cards) {
      assert.equal(html.includes(AMAZON_PAID_LINK_LABEL), true);
      assert.equal(html.includes("(paid link)"), true);
      assert.match(html, /rel="sponsored nofollow noopener"/);
      assert.match(html, /target="_blank"/);
    }
  });

  it("keeps a partner tile no wider than a product tile", () => {
    for (const columns of ["minmax\\(0, 1fr\\)", "repeat\\(2, minmax\\(0, 1fr\\)\\)", "repeat\\(3, minmax\\(0, 1fr\\)\\)"]) {
      assert.equal(columnRule("\\.affiliate-grid", columns), true, columns);
      assert.equal(columnRule("\\.partner-spot-list", columns), true, columns);
    }
    assert.equal(css.includes("max-width: 720px"), false);
    assert.equal(css.includes("calc(var(--spacing) * 112)"), false);
  });
});
