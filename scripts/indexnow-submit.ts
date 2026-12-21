/**
 * Submit sitemap URLs to IndexNow.
 * Dry run unless --send is passed. Not wired to deploy.
 *
 *   tsx scripts/indexnow-submit.ts
 *   tsx scripts/indexnow-submit.ts --send
 */
import { liveAislePaths } from "../src/lib/amazon-aisles";
import { andersonSitemapPaths } from "../src/lib/anderson-teak";
import { directBrandSitemapPaths } from "../src/lib/direct-brands";
import { HOW_WE_JUDGE_PATH } from "../src/lib/aisle-pages";
import { publicSiteUrl } from "../src/lib/config/env";
import { indexNowKey, indexNowPayload } from "../src/lib/indexnow";
import { sitemapPagePaths } from "../src/lib/sitemap-paths";

const ENDPOINT = "https://api.indexnow.org/indexnow";

function pageUrls() {
  const origin = publicSiteUrl();
  const paths = [
    ...sitemapPagePaths([{ length: 1 }]),
    ...liveAislePaths(),
    HOW_WE_JUDGE_PATH,
    ...andersonSitemapPaths(),
    ...directBrandSitemapPaths(),
  ];
  return [...new Set(paths)].map((path) => (path === "/" ? `${origin}/` : `${origin}${path}`));
}

async function productUrls() {
  const origin = publicSiteUrl();
  try {
    const { listPublished } = await import("../src/lib/server/store");
    const { sitemapListsProduct } = await import("../src/app/sitemap");
    return listPublished()
      .filter(sitemapListsProduct)
      .map((listing) => `${origin}/shop/${listing.productId}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "catalog unavailable";
    console.error(`Product URLs skipped: ${message}`);
    return [];
  }
}

async function main() {
  const send = process.argv.includes("--send");
  const urls = [...pageUrls(), ...(await productUrls())];
  const host = new URL(publicSiteUrl()).host;
  const key = indexNowKey();
  console.log(`${send ? "send" : "dry-run"} ${urls.length} urls host=${host} key=${key ? "set" : "unset"}`);
  for (const url of urls) console.log(url);
  if (!send) {
    console.log("Dry run. Pass --send to POST these URLs.");
    return;
  }
  if (!key) {
    console.error("INDEXNOW_KEY is unset. Nothing was sent.");
    process.exitCode = 1;
    return;
  }
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(indexNowPayload(host, key, urls)),
  });
  console.log(`IndexNow ${response.status}`);
  if (!response.ok) process.exitCode = 1;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "IndexNow submit failed";
  console.error(message);
  process.exitCode = 1;
});
