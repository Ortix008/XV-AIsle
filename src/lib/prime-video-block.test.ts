import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrimeVideoCard } from "@/components/prime-video-card";
import { AMAZON_ASSOCIATE_DISCLOSURE, PRIME_VIDEO_BOUNTY_URL, PRIME_VIDEO_COPY, llmsTxt } from "@/lib/amazon-aisles";

describe("Prime Video block", () => {
  it("renders the approved copy and the Prime Video bounty URL", () => {
    assert.equal(PRIME_VIDEO_BOUNTY_URL, "https://www.amazon.com/gp/video/primesignup?tag=xvaisle-20");
    assert.equal(PRIME_VIDEO_BOUNTY_URL.includes("PRIME_VIDEO_BOUNTY_URL"), false);
    const html = renderToStaticMarkup(createElement(PrimeVideoCard));
    assert.equal(html.includes(PRIME_VIDEO_COPY.heading), true);
    assert.equal(html.includes(PRIME_VIDEO_COPY.line), true);
    assert.equal(html.includes(PRIME_VIDEO_COPY.button), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), true);
    assert.match(html, new RegExp(`href="${PRIME_VIDEO_BOUNTY_URL.replaceAll("?", "\\?")}"`));
    assert.equal(html.includes('href="PRIME_VIDEO_BOUNTY_URL"'), false);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="sponsored nofollow noopener"/);
    assert.equal(llmsTxt().includes(PRIME_VIDEO_BOUNTY_URL), false);
  });
});
