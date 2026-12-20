import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrimeVideoCard } from "@/components/prime-video-card";
import { AMAZON_ASSOCIATE_DISCLOSURE, PRIME_VIDEO_BOUNTY_URL, PRIME_VIDEO_COPY, llmsTxt } from "@/lib/amazon-aisles";
import AislePage from "@/app/aisles/[slug]/page";

const BOUNTY_URL = "https://www.amazon.com/gp/video/primesignup?tag=xvaisle-20";

describe("Prime Video block", () => {
  it("renders the approved copy and the Prime Video bounty URL", async () => {
    assert.equal(PRIME_VIDEO_BOUNTY_URL, BOUNTY_URL);
    assert.equal(PRIME_VIDEO_BOUNTY_URL.includes("PRIME_VIDEO_BOUNTY_URL"), false);
    const html = renderToStaticMarkup(createElement(PrimeVideoCard));
    assert.equal(html.includes(PRIME_VIDEO_COPY.heading), true);
    assert.equal(html.includes(PRIME_VIDEO_COPY.line), true);
    assert.equal(html.includes(PRIME_VIDEO_COPY.button), true);
    assert.equal(html.includes(AMAZON_ASSOCIATE_DISCLOSURE), true);
    assert.equal(html.includes(`href="${BOUNTY_URL}"`), true);
    assert.equal(html.includes('href="PRIME_VIDEO_BOUNTY_URL"'), false);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="sponsored nofollow noopener"/);
    assert.equal(llmsTxt().includes(PRIME_VIDEO_BOUNTY_URL), false);

    const holiday = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "holiday" }) }));
    const tickets = renderToStaticMarkup(await AislePage({ params: Promise.resolve({ slug: "tickets-and-events" }) }));
    assert.equal(holiday.includes(BOUNTY_URL), true);
    assert.equal(tickets.includes(BOUNTY_URL), true);
    assert.ok(holiday.indexOf("affiliate-grid") < holiday.indexOf(BOUNTY_URL));
    assert.ok(tickets.indexOf("partner-spot-experiences") < tickets.indexOf(BOUNTY_URL));
  });
});
