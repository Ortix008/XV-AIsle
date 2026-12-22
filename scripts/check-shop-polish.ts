import { createElement } from "react";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-polish-")), "shop.sqlite");
delete process.env.SHOW_PRICES;
delete process.env.CHECKOUT_OPEN;
delete process.env.REQUIRE_SUPPLIER_CONFIRMED;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const { showShopPrices, productShopperJsonLd, shopperPriceView, SHOP_CARD_STATUS } = await import("../src/lib/shop-prices");
  const { stallsWithProducts, stallProductCount } = await import("../src/lib/shop-stalls");
  const { planAisleUpdates } = await import("../src/lib/shop-aisle-plan");
  const { ShopCardCopy } = await import("../src/components/shop-grid");
  const { ProductBuy } = await import("../src/components/product-buy");
  const { sitemapListsProduct } = await import("../src/app/sitemap");
  const { GET } = await import("../src/app/api/store/listings/route");
  const { getDb } = await import("../src/lib/server/db");

  assert(showShopPrices(undefined) === false, "prices stay hidden when the flag is unset");
  assert(showShopPrices("") === false, "a blank flag stays hidden");
  assert(showShopPrices("0") === false, "SHOW_PRICES=0 stays hidden");
  assert(showShopPrices("off") === false, "SHOW_PRICES=off stays hidden");
  assert(showShopPrices("1") === true, "SHOW_PRICES=1 shows prices");
  assert(showShopPrices("true") === true, "SHOW_PRICES=true shows prices");

  const hiddenLd = productShopperJsonLd({ name: "Pan", url: "https://xvaisle.com/shop/pan", priceCents: 2599 }, false);
  assert(!("offers" in hiddenLd) && !JSON.stringify(hiddenLd).includes("price"), "hidden prices stay out of structured data");
  const shownLd = productShopperJsonLd({ name: "Pan", url: "https://xvaisle.com/shop/pan", priceCents: 2599 }, true);
  assert(JSON.stringify(shownLd).includes('"price":"25.99"'), "turning prices on restores the offer");

  const listings = [
    { productId: "wheel", aisle: "everyday-finds", image: "/art/products/6-inch-yoga-wheel.jpg" },
    { productId: "old", aisle: "build-your-rig", image: "/art/products/yoga-pilates-ring.jpg" },
    { productId: "lanyard", aisle: "tech-and-desk", image: "/art/products/cell-phone-lanyard.jpg" },
    { productId: "towel", aisle: "home-and-gifts", image: "/art/products/beagle-luau-kitchen-towel.jpg" },
    { productId: "blank", aisle: "home-and-gifts", image: "" },
    { productId: "set", kind: "bundle" as const, aisle: "bundles", image: "/art/mock-sheet-pan-1.png" },
  ];
  const photos = listings.filter((item) => item.image.startsWith("/art/"));
  assert(stallProductCount(photos, "everyday-finds") === 2, "Everyday Finds counts the new slug and the old rig slug");
  assert(stallProductCount(photos, "bundles") === 1, "a bundle counts toward Bundles");
  assert(!stallsWithProducts(photos).some((tab) => tab.slug === "bundles"), "Bundles stays off the aisle tabs even when a bundle card exists");
  const tabs = stallsWithProducts(photos.filter((item) => item.kind !== "bundle" && item.productId !== "set"));
  assert(!tabs.some((tab) => tab.slug === "bundles"), "an empty Bundles aisle stays hidden");
  assert(tabs.map((tab) => tab.slug).join() === "everyday-finds,tech-and-desk,home-and-gifts", "tabs follow the cards that have photos");

  const card = { productId: "wheel", title: "6-Inch Yoga Wheel", priceCents: 2599, image: "/art/products/6-inch-yoga-wheel.jpg" };
  const quiet = renderToStaticMarkup(createElement(ShopCardCopy, { listing: card, showPrices: false }));
  assert(quiet.includes(SHOP_CARD_STATUS), "a card says Coming soon");
  assert(!quiet.includes("$") && !quiet.includes("·"), "a hidden price does not leave a dollar or a middle dot");
  const priced = renderToStaticMarkup(createElement(ShopCardCopy, { listing: card, showPrices: true }));
  assert(priced.includes("$25.99") && !priced.includes(SHOP_CARD_STATUS) && !priced.includes("·"), "prices on show the price alone");

  const listing = {
    productId: "wheel",
    sku: "YW-1",
    title: "6-Inch Yoga Wheel",
    description: "6-Inch Yoga Wheel",
    priceCents: 2599,
    image: "/art/products/6-inch-yoga-wheel.jpg",
    supplierName: "Example",
    shelf: "national",
  };
  const page = renderToStaticMarkup(
    createElement(ProductBuy, {
      listing,
      returnNote: "We'll email the return address when you start a return.",
      shareHref: "http://127.0.0.1/shop/wheel",
      showPrices: false,
    }),
  );
  assert(page.includes("Coming soon") && page.includes("Not available yet"), "the product page keeps its existing unavailable state");
  assert(!page.includes("$25.99") && !page.includes("Continue to checkout"), "the product page hides the price and the buy button");
  const open = renderToStaticMarkup(
    createElement(ProductBuy, {
      listing,
      returnNote: "We'll email the return address when you start a return.",
      shareHref: "http://127.0.0.1/shop/wheel",
      showPrices: true,
      unconfirmed: false,
    }),
  );
  assert(open.includes("$25.99") && !open.includes("Continue to checkout") && !open.includes("Pay "), "turning the flag on restores the product price and still hides checkout");

  const base = {
    supplierName: "Example Seller",
    published: true,
    title: "Pan",
    supplierUsConfirmed: true,
    shipsFrom: "Austin, TX",
  };
  assert(sitemapListsProduct({ ...base, productId: "photo", image: "/art/mock-sheet-pan-1.png" }) === true, "a real photo stays in the sitemap");
  assert(sitemapListsProduct({ ...base, productId: "blank", image: "" }) === false, "a blank image stays out of the sitemap");
  assert(sitemapListsProduct({ ...base, productId: "mark", image: "/xv-aisle-mark.svg" }) === false, "the mark stays out of the sitemap");
  assert(
    sitemapListsProduct({ ...base, productId: "glow", image: "/brand/hero-aisle-pedestals.webp" }) === false,
    "the aisle plate stays out of the sitemap",
  );
  assert(
    sitemapListsProduct({ ...base, productId: "set", kind: "bundle", image: "/art/mock-sheet-pan-1.png" }) === false,
    "a bundle stays out of the sitemap",
  );

  const db = getDb();
  db.prepare(
    `INSERT INTO listings (
      product_id, account_id, sku, title, description, price_cents, image,
      supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
      made_in_usa, shelf, supplier_cost_cents, supplier_shipping_cents, route, kind,
      hidden_from_shop, supplier_us_confirmed
    ) VALUES (?, 'acct', ?, ?, ?, ?, ?, 'Example', 'US', 2, 4, 1, 0, 'national', 0, 0, 'manual', 'single', 0, 1)`,
  ).run("photo-pan", "P-1", "Photo pan", "Photo pan", 2000, "/art/mock-sheet-pan-1.png");
  const insert = db.prepare(
    `INSERT INTO listings (
      product_id, account_id, sku, title, description, price_cents, image,
      supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
      made_in_usa, shelf, supplier_cost_cents, supplier_shipping_cents, route, kind,
      hidden_from_shop, supplier_us_confirmed
    ) VALUES (?, 'acct', ?, ?, ?, 2000, ?, 'Example', 'US', 2, 4, 1, 0, 'national', 0, 0, 'manual', 'single', 0, 1)`,
  );
  insert.run("blank-pan", "P-2", "Blank pan", "Blank pan", "");
  insert.run("mark-pan", "P-3", "Mark pan", "Mark pan", "/xv-aisle-mark.svg");
  insert.run("glow-pan", "P-4", "Glow pan", "Glow pan", "/brand/hero-aisle-pedestals.webp");
  db.prepare("UPDATE listings SET ships_from = 'Austin, TX' WHERE product_id = 'photo-pan'").run();
  db.prepare(
    `INSERT INTO listings (
      product_id, account_id, sku, title, description, price_cents, image,
      supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
      made_in_usa, shelf, supplier_cost_cents, supplier_shipping_cents, route, kind,
      hidden_from_shop, supplier_us_confirmed
    ) VALUES ('quiet-pan', 'acct', 'P-5', 'Quiet pan', 'Quiet pan', 2000, '/art/mock-sheet-pan-1.png', 'Example', 'US', 2, 4, 1, 0, 'national', 0, 0, 'manual', 'single', 0, 0)`,
  ).run();
  db.prepare(
    `INSERT INTO listings (
      product_id, account_id, sku, title, description, price_cents, image,
      supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
      made_in_usa, shelf, supplier_cost_cents, supplier_shipping_cents, route, kind,
      hidden_from_shop, supplier_us_confirmed, ships_from
    ) VALUES ('bundle-set', 'acct', 'P-6', 'Bundle set', 'Bundle set', 2000, '/art/mock-sheet-pan-1.png', 'Example', 'US', 2, 4, 1, 0, 'national', 0, 0, 'manual', 'bundle', 0, 1, 'Austin, TX')`,
  ).run();
  const response = await GET(new Request("http://127.0.0.1/api/store/listings"));
  const body = (await response.json()) as { listings: { productId: string }[] };
  const ids = body.listings.map((item) => item.productId);
  assert(ids.includes("photo-pan"), "the listings API keeps a real photo");
  assert(!ids.includes("blank-pan"), "the listings API hides a missing photo");
  assert(!ids.includes("mark-pan"), "the listings API hides the mark");
  assert(!ids.includes("glow-pan"), "the listings API hides the aisle plate");
  assert(!ids.includes("quiet-pan"), "the listings API hides a Coming soon item");
  assert(!ids.includes("bundle-set"), "the listings API hides a bundle");
  const { pricedTeakCents } = await import("../src/lib/sku-price");
  const { pricedOwnStoreCents } = await import("../src/lib/priced-own-store");
  const hiddenListings = body.listings.filter((item) => pricedOwnStoreCents(item.productId) == null);
  const pricedListings = body.listings.filter((item) => pricedTeakCents(item.productId) != null);
  assert(pricedListings.length === 8, "the eight priced teak SKUs stay in the listings API");
  const hiddenJson = JSON.stringify(hiddenListings);
  assert(!hiddenJson.includes("priceCents") && !hiddenJson.includes("\"price\""), "hidden prices stay out of the listings API");
  assert(!hiddenJson.includes("$"), "the listings API does not format a price while hidden");
  const { publicGridListings } = await import("../src/lib/server/shop-catalog");
  const hiddenGridList = publicGridListings();
  const hiddenGrid = JSON.stringify(hiddenGridList.filter((item) => pricedOwnStoreCents(item.productId) == null));
  assert(!hiddenGrid.includes("priceCents"), "hidden prices stay out of the shop payload");
  const gridIds = hiddenGridList.map((item) => item.productId);
  assert(gridIds.includes("photo-pan"), "the home payload keeps a real photo");
  assert(!gridIds.includes("blank-pan") && !gridIds.includes("mark-pan") && !gridIds.includes("glow-pan"), "the home payload hides a missing photo, the mark, and the aisle plate");
  const { GET: catalogGet } = await import("../src/app/api/store/catalog/route");
  const catalog = (await (await catalogGet()).json()) as { products: { id: string; availability?: string }[] };
  const catalogIds = catalog.products.map((item) => item.id);
  assert(catalogIds.includes("photo-pan"), "the catalog keeps a real photo");
  assert(!catalogIds.includes("blank-pan") && !catalogIds.includes("mark-pan") && !catalogIds.includes("glow-pan"), "the catalog hides a missing photo, the mark, and the aisle plate");
  assert(!catalogIds.includes("quiet-pan") && !catalogIds.includes("bundle-set"), "the catalog hides Coming soon items and bundles");
  assert(catalog.products.every((item) => item.availability !== "in stock"), "the catalog does not report in stock");
  process.env.SHOW_PRICES = "1";
  const pricedResponse = await GET(new Request("http://127.0.0.1/api/store/listings"));
  const pricedBody = (await pricedResponse.json()) as { listings: { productId: string; priceCents?: number }[] };
  assert(pricedBody.listings.some((item) => item.productId === "photo-pan" && item.priceCents === 2000), "the listings API returns cents when prices are on");
  const pricedGrid = JSON.stringify(publicGridListings());
  assert(pricedGrid.includes("priceCents"), "the shop payload returns cents when prices are on");
  const restored = shopperPriceView({ productId: "photo-pan", priceCents: 2000 }, true);
  assert("priceCents" in restored, "the shopper view keeps cents when asked");
  delete process.env.SHOW_PRICES;
  const hiddenAgain = shopperPriceView({ productId: "photo-pan", priceCents: 2000, price: "20.00" }, false);
  assert(!("priceCents" in hiddenAgain) && !("price" in hiddenAgain), "the shopper view drops both price fields");

  const plan = planAisleUpdates([
    { product_id: "6-inch-yoga-wheel", aisle: null },
    { product_id: "cell-phone-lanyard", aisle: "tech-and-desk" },
  ]);
  assert(plan.find((item) => item.productId === "6-inch-yoga-wheel")?.action === "update", "a missing aisle is tagged");
  assert(plan.find((item) => item.productId === "cell-phone-lanyard")?.action === "unchanged", "the same aisle is left alone");
  assert(plan.find((item) => item.productId === "pet-seat-belt-tether")?.action === "missing", "a row that is not in the database is reported");

  const { productIsPackshot, SHOP_PACKSHOTS } = await import("../src/lib/shop-packshot");
  for (const [slug, packshot] of Object.entries(SHOP_PACKSHOTS)) {
    assert(productIsPackshot(slug) === packshot, `${slug} keeps its packshot flag`);
  }
  assert(productIsPackshot("unknown-pan") === false, "an unknown product is not a packshot");
  assert(productIsPackshot("6-inch-yoga-wheel", { packshot: true }) === true, "a listing field can turn a packshot on");
  assert(productIsPackshot("cell-phone-lanyard", { packshot: false }) === false, "a listing field can turn a packshot off");

  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  assert(!/\.stall-tab:focus-visible[\s\S]{0,220}outline:\s*none/.test(css), "stall tabs do not remove the focus outline");
  assert(!/transition:[^;{}]*box-shadow/.test(css), "cards and tabs do not transition box-shadow");
  const shopFrame = readFileSync(join(process.cwd(), "src/components/shop-frame.tsx"), "utf8");
  const shopPage = readFileSync(join(process.cwd(), "src/app/shop/page.tsx"), "utf8");
  assert(!shopFrame.includes("page-enter") && !shopPage.includes("page-enter"), ".page-enter is absent on /shop");

  const safety = readFileSync(join(process.cwd(), "src/app/shop/safety/page.tsx"), "utf8");
  assert(
    safety.includes("Once buying opens, you'll pick a product, pay on this site, and the supplier will ship it to you."),
    "How buying works uses the approved next line",
  );
  assert(!safety.includes("You pick a product, pay on this site, and the supplier ships it to you."), "the old buying line is gone");
  const shopGrid = readFileSync(join(process.cwd(), "src/components/shop-grid.tsx"), "utf8");
  assert(shopGrid.includes("world ? world.story : lede"), "an aisle hero shows only its approved line");
  assert(!shopGrid.includes("${world.title}."), "an aisle hero does not repeat the aisle name");
  const motif = readFileSync(join(process.cwd(), "src/components/night-motif.tsx"), "utf8");
  assert(motif.includes('d="M9 8.5V7a3 3 0 0 1 6 0v1.5"'), "Everyday Finds uses a basket");
  assert(!motif.includes('d="M5 19V7"'), "the old rig bars are gone");
  const home = readFileSync(join(process.cwd(), "src/components/home-screen.tsx"), "utf8");
  assert(
    home.includes(
      "lede=\"Prices, shipping and returns are set by the store you buy from.\"",
    ),
    "In the store uses the store-sets-the-terms line",
  );
  assert(!home.includes("Pay safely with Stripe, and your order ships straight to your door."), "the old In the store subhead is gone");
  const art = readFileSync(join(process.cwd(), "src/lib/art.ts"), "utf8");
  assert(art.includes('line: "Small, handy things for home, workouts and the road."'), "Everyday Finds uses the approved tile line");
  assert(!art.includes("Everything for your setup in one place, or grab it all as a set."), "the old Everyday Finds tile line is gone");
  assert(!art.includes("aisle-card-build-your-rig.webp"), "Everyday Finds art no longer points at the rig still");
  assert(art.includes("/art/aisle-card-everyday-finds.webp"), "Everyday Finds art uses the new still");
  assert(art.includes('title: "Tech & Desk"'), "the home strip names Tech & Desk");
  assert(art.includes('line: "Small gear for the desk and the day."'), "the Tech & Desk tile keeps its line");
  assert(art.includes('href: "/shop?aisle=tech-and-desk"'), "the Tech & Desk tile opens that aisle");
  assert(art.includes('src: "/art/home-tile-tech-and-desk.webp"'), "the home Tech & Desk tile uses its own still");
  assert(art.includes('"tech-and-desk": "/art/aisle-card-tech-and-desk.webp"'), "shop tabs keep the night Tech & Desk still");
  assert(!art.includes('title: "Electronics"'), "the Electronics tile is renamed");
  const departments = readFileSync(join(process.cwd(), "src/components/department-grid.tsx"), "utf8");
  assert(!departments.includes("1.4fr"), "department cards share one column width");
  assert(!departments.includes("h-full"), "a short department card does not stretch into an empty shell");
  assert(departments.includes("items-start"), "department cards stay as tall as their own art");

  const { signUp } = await import("../src/lib/server/accounts");
  const { publishListing } = await import("../src/lib/server/store");
  const { setStripeFetch } = await import("../src/lib/server/stripe");
  const { POST } = await import("../src/app/api/store/checkout/route");
  const joined = signUp({ name: "Checkout Seller", email: "gate-seller@example.com", password: "nitpick-test" });
  if ("error" in joined) throw new Error(joined.error);
  const pageInput = {
    sku: "GATE",
    title: "Gate pan",
    description: "One pan.",
    priceCents: 2695,
    image: "/art/mock-sheet-pan-1.png",
    supplierName: "Example Seller",
    supplierOrigin: "Elizabeth, NJ",
    shipDaysMin: 2,
    shipDaysMax: 4,
    supplierAccountId: joined.account.id,
    supplierCostCents: 500,
  };
  const soonListing = publishListing(joined.account.id, { ...pageInput, productId: "soon-pan" });
  if ("error" in soonListing) throw new Error(soonListing.error);
  const readyListing = publishListing(joined.account.id, {
    ...pageInput,
    productId: "ready-pan",
    sku: "GATE-2",
    supplierUsConfirmed: true,
    shipsFrom: "Austin, TX",
  });
  if ("error" in readyListing) throw new Error(readyListing.error);
  const ship = {
    qty: 1,
    name: "Example Buyer",
    email: "buyer@example.com",
    line1: "100 Example Street",
    city: "Sample City",
    region: "ST",
    postal: "00000",
    country: "US",
  };
  let stripeCalls = 0;
  setStripeFetch(async () => {
    stripeCalls += 1;
    return Response.json({
      id: "cs_test_gate",
      url: "https://checkout.stripe.com/c/pay/cs_test_gate",
    });
  });
  const previousStripe = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = `${["sk", "test"].join("_")}_checkout_gate`;
  delete process.env.SHOW_PRICES;
  const closed = await POST(
    new Request("http://127.0.0.1/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ship, productId: "ready-pan" }),
    }),
  );
  const closedBody = (await closed.json()) as { error?: string; url?: string };
  assert(closed.status === 503 && closedBody.error === "Card checkout isn't open yet.", "a closed checkout answers before a Coming soon card");
  assert(!closedBody.url && Number(stripeCalls) === 0, "a Coming soon card does not call Stripe");
  process.env.SHOW_PRICES = "1";
  const unconfirmed = await POST(
    new Request("http://127.0.0.1/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ship, productId: "soon-pan" }),
    }),
  );
  const unconfirmedBody = (await unconfirmed.json()) as { error?: string; url?: string };
  assert(
    unconfirmed.status === 503 && unconfirmedBody.error === "Card checkout isn't open yet.",
    "a closed checkout answers before a Coming soon listing",
  );
  assert(!unconfirmedBody.url && Number(stripeCalls) === 0, "a Coming soon listing does not call Stripe");
  const { GET: detailGet } = await import("../src/app/api/store/listings/[productId]/route");
  for (const productId of ["quiet-pan", "bundle-set"]) {
    const hiddenDetail = await detailGet(new Request(`http://127.0.0.1/api/store/listings/${productId}`), {
      params: Promise.resolve({ productId }),
    });
    const hiddenDetailBody = (await hiddenDetail.json()) as { error?: string };
    assert(
      hiddenDetail.status === 404 && hiddenDetailBody.error === "That page is not on the store.",
      `${productId} stays out of the listings API`,
    );
  }
  const { default: ProductPage } = await import("../src/app/shop/[productId]/page");
  let soonHidden = false;
  try {
    await ProductPage({ params: Promise.resolve({ productId: "soon-pan" }) });
  } catch (error) {
    soonHidden = true;
    const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
    assert(digest.includes("404"), "a Coming soon product page is not found");
  }
  assert(soonHidden, "a Coming soon product page does not render");
  try {
    await ProductPage({ params: Promise.resolve({ productId: "ready-pan" }) });
  } catch (error) {
    const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
    assert(!digest.includes("404"), "a confirmed product page is not a 404");
  }
  const hiddenPhotos = [
    ["empty-photo", ""],
    ["mark-photo", "/xv-aisle-mark.svg"],
    ["plate-photo", "/brand/hero-aisle-pedestals.webp"],
  ] as const;
  for (const [productId, image] of hiddenPhotos) {
    const saved = publishListing(joined.account.id, {
      ...pageInput,
      productId,
      sku: productId,
      supplierUsConfirmed: true,
      shipsFrom: "Austin, TX",
    });
    if ("error" in saved) throw new Error(saved.error);
    db.prepare("UPDATE listings SET image = ? WHERE product_id = ?").run(image, productId);
    const hiddenCheckout = await POST(
      new Request("http://127.0.0.1/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...ship, productId }),
      }),
    );
    const hiddenBody = (await hiddenCheckout.json()) as { error?: string; url?: string };
    assert(
      hiddenCheckout.status === 503 && hiddenBody.error === "Card checkout isn't open yet.",
      `${image || "(empty)"} checkout stays closed`,
    );
    assert(!hiddenBody.url && Number(stripeCalls) === 0, `${image || "(empty)"} checkout does not call Stripe`);
    const detail = await detailGet(new Request(`http://127.0.0.1/api/store/listings/${productId}`), {
      params: Promise.resolve({ productId }),
    });
    const detailBody = (await detail.json()) as { error?: string; listing?: { priceCents?: number } };
    assert(detail.status === 404 && detailBody.error === "That page is not on the store.", `${image || "(empty)"} detail is not on the store`);
    assert(!detailBody.listing, `${image || "(empty)"} detail does not include a price`);
    let missing = false;
    try {
      await ProductPage({ params: Promise.resolve({ productId }) });
    } catch (error) {
      missing = true;
      const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
      assert(digest.includes("404"), `${image || "(empty)"} product page is the existing not-found page`);
    }
    assert(missing, `${image || "(empty)"} product page does not render`);
  }
  const opened = await POST(
    new Request("http://127.0.0.1/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ship, productId: "ready-pan" }),
    }),
  );
  const openedBody = (await opened.json()) as { error?: string; url?: string };
  assert(
    opened.status === 503 && openedBody.error === "Card checkout isn't open yet." && !openedBody.url,
    "checkout stays refused while CHECKOUT_OPEN is unset",
  );
  assert(Number(stripeCalls) === 0, "checkout does not call Stripe");
  setStripeFetch(null);
  delete process.env.SHOW_PRICES;
  if (previousStripe === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = previousStripe;

  console.log("shop polish checks ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
