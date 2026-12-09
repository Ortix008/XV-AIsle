import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  QA_CHECKOUT_PRODUCT_ID,
  QA_SUPPLIER_EMAIL,
  qaCheckoutBlockedOnShelf,
  qaCheckoutSeedAllowed,
} from "../src/lib/qa-checkout";

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "xvaisle-qa-")), "qa.sqlite");
process.env.REQUIRE_SUPPLIER_CONFIRMED = "0";
const previousStripe = process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.DEMO_SEED;
delete process.env.VERCEL_ENV;
delete process.env.CHECKOUT_OPEN;

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function mainGuard() {
  assert(qaCheckoutSeedAllowed({}) === false, "the fixture stays off without DEMO_SEED");
  assert(qaCheckoutSeedAllowed({ DEMO_SEED: "1" }) === true, "DEMO_SEED=1 allows the fixture outside production");
  assert(
    qaCheckoutSeedAllowed({ DEMO_SEED: "1", NODE_ENV: "production" }) === false,
    "production does not seed the fixture",
  );
  assert(
    qaCheckoutSeedAllowed({ DEMO_SEED: "1", VERCEL_ENV: "production" }) === false,
    "a production deploy does not seed the fixture",
  );
  assert(
    qaCheckoutSeedAllowed({ DEMO_SEED: "1", NODE_ENV: "production", VERCEL_ENV: "production" }) === false,
    "DEMO_SEED cannot publish the fixture on the live shelf",
  );
  assert(
    qaCheckoutSeedAllowed({ DEMO_SEED: "1", NODE_ENV: "production", VERCEL_ENV: "preview" }) === true,
    "preview may seed the fixture",
  );
  const listing = { productId: QA_CHECKOUT_PRODUCT_ID };
  assert(qaCheckoutBlockedOnShelf(listing, { DEMO_SEED: "1", NODE_ENV: "production" }), "live shelf blocks the fixture");
  assert(!qaCheckoutBlockedOnShelf(listing, { DEMO_SEED: "1", VERCEL_ENV: "preview" }), "preview does not block the fixture");
  assert(!qaCheckoutBlockedOnShelf({ productId: "sheet-pan" }, { NODE_ENV: "production" }), "the guard is only the QA listing");
}

async function main() {
  mainGuard();
  const { closeDb, getDb } = await import("../src/lib/server/db");
  const { createPendingOrder, getListing, publicShopListing, publishListing } = await import("../src/lib/server/store");
  const { ensureStarterShelf, listedOnGrid, visibleOnShop } = await import("../src/lib/server/starter-shelf");
  const { setStripeFetch } = await import("../src/lib/server/stripe");
  const { POST } = await import("../src/app/api/store/checkout/route");
  const closedCheckout = await POST(
    new Request("http://127.0.0.1/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: QA_CHECKOUT_PRODUCT_ID, qty: 1 }),
    }),
  );
  const closedBody = (await closedCheckout.json()) as { error?: string };
  assert(closedCheckout.status === 503 && closedBody.error === "Card checkout isn't open yet.", "shoppers hear that card checkout is not open yet");
  assert(!JSON.stringify(closedBody).includes("STRIPE_"), "the checkout error does not name an environment variable");

  const env = process.env as Record<string, string | undefined>;
  getDb()
    .prepare(
      `INSERT INTO accounts (
         id, name, email, password_hash, password_salt, created_at, role, email_verified
       ) VALUES ('qa-operator-test', 'QA Operator', 'operator@xvaisle.test', '00', '00', ?, 'buyer', 1)`,
    )
    .run(Date.now());
  env.STORE_OPERATOR_EMAIL = "operator@xvaisle.test";

  const ship = {
    productId: QA_CHECKOUT_PRODUCT_ID,
    qty: 1,
    name: "Test Buyer",
    email: "buyer@example.com",
    line1: "100 Example Street",
    city: "Sample City",
    region: "ST",
    postal: "00000",
    country: "US",
  };

  env.DEMO_SEED = "1";
  delete env.VERCEL_ENV;
  env.NODE_ENV = "development";
  ensureStarterShelf();
  const seeded = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(seeded?.published, "preview seed publishes the QA listing");
  assert(seeded?.aisle === "kitchen", "the QA fixture breadcrumb uses the kitchen aisle");
  assert(Boolean(seeded?.supplierAccountId), "the QA listing has a test supplier account");
  const supplier = getDb().prepare("SELECT id, role, email FROM accounts WHERE email = ?").get(QA_SUPPLIER_EMAIL) as
    | { id: string; role: string; email: string }
    | undefined;
  assert(supplier?.role === "supplier" && supplier.id === seeded?.supplierAccountId, "the supplier account is the test supplier");
  const fixtureCard = {
    productId: QA_CHECKOUT_PRODUCT_ID,
    supplierName: "QA Test Supplier",
    published: true,
  };
  assert(visibleOnShop(fixtureCard), "the fixture stays reachable by its product URL while the demo shelf is on");
  assert(listedOnGrid(fixtureCard) === false, "the fixture is excluded from shop and aisle grids");
  const { GET: listingsGet } = await import("../src/app/api/store/listings/route");
  const { GET: catalogGet } = await import("../src/app/api/store/catalog/route");
  const { GET: productGet } = await import("../src/app/api/store/listings/[productId]/route");
  const shopGrid = (await (await listingsGet(new Request("http://127.0.0.1/api/store/listings"))).json()) as {
    listings: { productId: string }[];
  };
  const aisleGrid = (await (
    await listingsGet(new Request("http://127.0.0.1/api/store/listings?aisle=kitchen"))
  ).json()) as { listings: { productId: string }[] };
  const catalog = (await (await catalogGet()).json()) as { products: { id: string }[] };
  assert(
    !shopGrid.listings.some((item) => item.productId === QA_CHECKOUT_PRODUCT_ID),
    "the shop grid leaves the fixture out",
  );
  assert(
    !aisleGrid.listings.some((item) => item.productId === QA_CHECKOUT_PRODUCT_ID),
    "an aisle grid leaves the fixture out",
  );
  assert(!catalog.products.some((item) => item.id === QA_CHECKOUT_PRODUCT_ID), "the public catalog leaves the fixture out");
  const direct = await productGet(new Request("http://127.0.0.1/api/store/listings/qa-checkout"), {
    params: Promise.resolve({ productId: QA_CHECKOUT_PRODUCT_ID }),
  });
  assert(direct.ok, "the fixture stays reachable by its direct product URL");
  const pending = createPendingOrder({ productId: ship.productId, qty: ship.qty, ship });
  if ("error" in pending) throw new Error(pending.error);
  assert(pending.order.supplierAccountId === supplier?.id, "checkout keeps the test supplier");

  const { isHeldSample } = await import("../src/lib/shelf-holds");
  const { QA_TEST_BANNER, SAMPLE_UNAVAILABLE } = await import("../src/lib/shelf-copy");
  assert(QA_TEST_BANNER === "Test mode. No real money moves on this page.", "the test banner is the approved line");
  assert(
    SAMPLE_UNAVAILABLE.replaceAll("\u00A0", " ") === "Not available yet. Check back soon.",
    "the sample note is the approved line",
  );
  assert(SAMPLE_UNAVAILABLE.endsWith("\u00A0soon."), "soon stays with the word before it");
  const sheet = getListing("sheet-pan");
  const scraper = getListing("bench-scraper");
  if (!sheet || !scraper || !isHeldSample(sheet) || !isHeldSample(scraper)) {
    throw new Error("the seeded samples stay held");
  }
  assert(sheet.supplierAccountId == null && scraper.supplierAccountId == null, "seeded samples are not linked to a supplier account");
  assert(sheet.supplierName === "Northwharf Goods", "the database still knows the seeded supplier");
  const shownSheet = publicShopListing(sheet, true);
  assert(shownSheet.supplierName === "", "the shopper listing drops the seeded supplier");
  assert(
    !("supplierOrigin" in shownSheet) && !("shipsFrom" in shownSheet) && !("origin" in shownSheet),
    "the shopper listing has no origin",
  );
  const heldOrder = createPendingOrder({ productId: "sheet-pan", qty: 1, ship });
  assert("error" in heldOrder, "checkout refuses a sample with no real supplier");
  assert(getListing("sheet-pan")?.published === true, "refusing the sample does not delete it");
  assert(
    isHeldSample({ productId: "sheet-pan", supplierName: "Northwharf Goods", supplierAccountId: "linked-account" }),
    "the sample marker holds a sheet pan even when an account is linked",
  );
  assert(
    isHeldSample({ productId: "bench-scraper", supplierName: "Northwharf Goods", supplierAccountId: "linked-account" }),
    "the sample marker holds the bench scraper even when an account is linked",
  );
  assert(
    isHeldSample({
      productId: QA_CHECKOUT_PRODUCT_ID,
      supplierName: "QA Test Supplier",
      supplierAccountId: supplier?.id,
    }) === false,
    "qa-checkout stays buyable",
  );
  getDb()
    .prepare("UPDATE listings SET supplier_account_id = ? WHERE product_id IN ('sheet-pan', 'bench-scraper')")
    .run(supplier?.id);
  const linkedSheet = getListing("sheet-pan");
  const linkedScraper = getListing("bench-scraper");
  if (!linkedSheet || !linkedScraper || !isHeldSample(linkedSheet) || !isHeldSample(linkedScraper)) {
    throw new Error("a sample stays held when an account is linked");
  }
  assert(publicShopListing(linkedSheet, true).supplierName === "", "a linked sample still hides the supplier");
  const linkedOrder = createPendingOrder({ productId: "sheet-pan", qty: 1, ship });
  const linkedScraperOrder = createPendingOrder({ productId: "bench-scraper", qty: 1, ship });
  assert("error" in linkedOrder && "error" in linkedScraperOrder, "checkout refuses a sample that has a supplier account");
  assert(getListing("sheet-pan")?.published === true, "refusing a linked sample does not unpublish it");
  ensureStarterShelf();
  assert(getListing("sheet-pan")?.supplierAccountId == null, "the shelf clears a linked sheet pan account");
  assert(getListing("bench-scraper")?.supplierAccountId == null, "the shelf clears a linked bench scraper account");
  const qaKept = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(qaKept?.published === true && qaKept.supplierAccountId === supplier?.id, "qa-checkout keeps its test supplier");
  const qaStill = createPendingOrder({ productId: QA_CHECKOUT_PRODUCT_ID, qty: 1, ship });
  if ("error" in qaStill) throw new Error(qaStill.error);

  const wood = publishListing("qa-operator-test", {
    productId: "serving-board",
    sku: "QA-TRY-1",
    title: "Wood Tray",
    description: "A tray.",
    priceCents: 2695,
    image: "/art/mock-sheet-pan-1.png",
    supplierName: "QA Test Supplier",
    supplierOrigin: "Sample City, ST",
    shipDaysMin: 2,
    shipDaysMax: 4,
    supplierAccountId: supplier?.id,
    supplierCostCents: 500,
  });
  if ("error" in wood) throw new Error(wood.error);
  ensureStarterShelf();
  const tray = getListing("serving-board");
  if (!tray || tray.published !== false) throw new Error("Wood Tray is unpublished on boot");
  assert(tray.title === "Wood Tray", "Wood Tray is kept, not deleted");
  getDb().prepare("UPDATE listings SET published = 1 WHERE product_id = ?").run("serving-board");
  assert(
    visibleOnShop({ productId: "serving-board", title: "Wood Tray", supplierName: "QA Test Supplier", published: true }) === false,
    "Wood Tray stays off the shelf even if the row is marked published",
  );
  const trayOrder = createPendingOrder({ productId: "serving-board", qty: 1, ship });
  assert("error" in trayOrder, "checkout refuses Wood Tray");
  assert(getListing("serving-board"), "the Wood Tray row is still in the database");

  const candle = publishListing("qa-operator-test", {
    productId: "scented-candle-16-oz",
    sku: "QA-CND-1",
    title: "Scented Candle 16 oz",
    description: "A candle.",
    priceCents: 2695,
    image: "/art/products/scented-candle-16-oz.jpg",
    supplierName: "QA Test Supplier",
    supplierOrigin: "Sample City, ST",
    shipDaysMin: 2,
    shipDaysMax: 4,
    supplierAccountId: supplier?.id,
    supplierCostCents: 500,
  });
  if ("error" in candle) throw new Error(candle.error);
  ensureStarterShelf();
  const hiddenCandle = getListing("scented-candle-16-oz");
  if (!hiddenCandle || hiddenCandle.published !== false) throw new Error("Scented Candle 16 oz is unpublished on boot");
  assert(hiddenCandle.title === "Scented Candle 16 oz", "Scented Candle 16 oz is kept, not deleted");
  getDb().prepare("UPDATE listings SET published = 1 WHERE product_id = ?").run("scented-candle-16-oz");
  assert(
    visibleOnShop({
      productId: "scented-candle-16-oz",
      title: "Scented Candle 16 oz",
      supplierName: "QA Test Supplier",
      published: true,
    }) === false,
    "Scented Candle 16 oz stays off the shelf even if the row is marked published",
  );
  const candleOrder = createPendingOrder({ productId: "scented-candle-16-oz", qty: 1, ship });
  assert("error" in candleOrder, "checkout refuses Scented Candle 16 oz");
  assert(getListing("scented-candle-16-oz"), "the Scented Candle row is still in the database");

  env.SHOW_PRICES = "1";
  env.STRIPE_SECRET_KEY = "sk_test_qa_shelf";
  setStripeFetch(async () =>
    Response.json({
      id: "cs_test_qa_checkout",
      url: "https://checkout.stripe.com/c/pay/cs_test_qa_checkout",
    }),
  );
  const response = await POST(
    new Request("http://127.0.0.1/api/store/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ship),
    }),
  );
  const body = (await response.json()) as { url?: string; error?: string };
  assert(
    response.status === 503 && body.error === "Card checkout isn't open yet." && !body.url,
    "checkout stays refused while CHECKOUT_OPEN is unset",
  );
  assert(!("url" in body), "checkout does not return a session url");
  setStripeFetch(null);
  delete env.SHOW_PRICES;

  delete env.DEMO_SEED;
  ensureStarterShelf();
  const hidden = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(hidden?.published === false, "turning DEMO_SEED off unpublishes the fixture");
  getDb().prepare("UPDATE listings SET published = 1 WHERE product_id = ?").run(QA_CHECKOUT_PRODUCT_ID);
  assert(
    visibleOnShop({
      productId: QA_CHECKOUT_PRODUCT_ID,
      supplierName: "QA Test Supplier",
      published: true,
    }) === false,
    "a published fixture row stays off the shelf when the seed is off",
  );
  const leaked = createPendingOrder({ productId: ship.productId, qty: ship.qty, ship });
  assert("error" in leaked, "checkout refuses the fixture when the seed is off");

  env.DEMO_SEED = "1";
  env.NODE_ENV = "production";
  delete env.VERCEL_ENV;
  ensureStarterShelf();
  const live = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(live?.published === false, "production unpublishes the fixture even when DEMO_SEED=1");
  assert(
    qaCheckoutBlockedOnShelf({ productId: QA_CHECKOUT_PRODUCT_ID }, env),
    "the live-shelf guard stays closed in production",
  );
  getDb().prepare("UPDATE listings SET published = 1 WHERE product_id = ?").run(QA_CHECKOUT_PRODUCT_ID);
  assert(
    visibleOnShop({
      productId: QA_CHECKOUT_PRODUCT_ID,
      supplierName: "QA Test Supplier",
      published: true,
    }) === false,
    "production keeps qa-checkout off the shop even when the row is published",
  );
  const { default: ProductPage } = await import("../src/app/shop/[productId]/page");
  let digest = "";
  try {
    await ProductPage({ params: Promise.resolve({ productId: QA_CHECKOUT_PRODUCT_ID }) });
  } catch (error) {
    digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
  }
  assert(digest.includes("404"), "production /shop/qa-checkout returns 404");
  const liveOrder = createPendingOrder({ productId: ship.productId, qty: ship.qty, ship });
  assert("error" in liveOrder, "production checkout refuses the fixture");

  env.VERCEL_ENV = "preview";
  ensureStarterShelf();
  const preview = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(preview?.published === true && Boolean(preview.supplierAccountId), "preview publishes the sellable fixture");

  env.VERCEL_ENV = "production";
  ensureStarterShelf();
  const closed = getListing(QA_CHECKOUT_PRODUCT_ID);
  assert(closed?.published === false, "a production deploy unpublishes the fixture");

  if (previousStripe === undefined) delete env.STRIPE_SECRET_KEY;
  else env.STRIPE_SECRET_KEY = previousStripe;
  closeDb();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "QA shelf check failed";
  console.error(message);
  process.exit(1);
});
