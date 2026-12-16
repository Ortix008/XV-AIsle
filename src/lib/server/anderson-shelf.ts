import type { DatabaseSync } from "node:sqlite";
import { ANDERSON_SKUS } from "../anderson-teak";
import { PRICED_TEAK_CENTS } from "../sku-price";

/** On-hand cap for each Anderson listing. Uses the stock columns, not a new table. */
const ANDERSON_STOCK_CAP = 999;

export const OWN_STORE_ACCOUNT = "xvaisle-own-store";

/**
 * Register Anderson SKUs as listings. Idempotent and independent of DEMO_SEED.
 * A SKU is published only when its visible flag is true. Price is the MAP.
 */
export function ensureAndersonListings(database: DatabaseSync) {
  const accountId = ownStoreAccountId(database);
  const upsert = database.prepare(
    `INSERT INTO listings (
       product_id, account_id, sku, title, description, price_cents, image,
       supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
       supplier_account_id, supplier_cost_cents, supplier_shipping_cents,
       supplier_us_confirmed, ships_from, hidden_from_shop, stock_cap, stock_on_hand, kind
     ) VALUES (
       ?, ?, ?, ?, ?, ?, ?,
       'Anderson Teak', 'United States', ?, ?, ?,
       ?, 0, 0,
       1, 'United States', ?, ?, ?, 'single'
     )
     ON CONFLICT(product_id) DO UPDATE SET
       account_id = excluded.account_id,
       sku = excluded.sku,
       title = excluded.title,
       description = excluded.description,
       price_cents = excluded.price_cents,
       image = excluded.image,
       supplier_name = excluded.supplier_name,
       supplier_origin = excluded.supplier_origin,
       ship_days_min = excluded.ship_days_min,
       ship_days_max = excluded.ship_days_max,
       published = excluded.published,
       supplier_account_id = excluded.supplier_account_id,
       supplier_cost_cents = excluded.supplier_cost_cents,
       supplier_shipping_cents = excluded.supplier_shipping_cents,
       supplier_us_confirmed = excluded.supplier_us_confirmed,
       ships_from = excluded.ships_from,
       hidden_from_shop = excluded.hidden_from_shop,
       stock_cap = COALESCE(listings.stock_cap, excluded.stock_cap),
       stock_on_hand = COALESCE(listings.stock_on_hand, excluded.stock_on_hand)`,
  );
  for (const sku of ANDERSON_SKUS) {
    const published = sku.visible ? 1 : 0;
    const leadDays = shelfLeadDays(sku.leadBusinessDays);
    upsert.run(
      sku.sku,
      accountId,
      sku.sku,
      sku.name,
      sku.hook,
      sku.mapCents,
      sku.image.src,
      leadDays,
      leadDays,
      published,
      accountId,
      published === 1 ? 0 : 1,
      ANDERSON_STOCK_CAP,
      ANDERSON_STOCK_CAP,
    );
  }
  const priced = Object.keys(PRICED_TEAK_CENTS);
  const placeholders = priced.map(() => "?").join(", ");
  database
    .prepare(
      `UPDATE listings SET price_live = CASE WHEN product_id IN (${placeholders}) THEN 1 ELSE 0 END
       WHERE product_id IN (${ANDERSON_SKUS.map(() => "?").join(", ")})`,
    )
    .run(...priced, ...ANDERSON_SKUS.map((sku) => sku.sku));
}

/** Listings require a number. A missing lead stays off the Delivery block, which reads the SKU, not this column. */
export function shelfLeadDays(lead: number | null) {
  return typeof lead === "number" ? lead : 0;
}

function ownStoreAccountId(database: DatabaseSync) {
  const preferred = process.env.STORE_OPERATOR_EMAIL?.trim().toLowerCase() ?? "";
  if (preferred) {
    const row = database.prepare("SELECT id FROM accounts WHERE email = ?").get(preferred) as { id: string } | undefined;
    if (row) return row.id;
  }
  const existing = database.prepare("SELECT id FROM accounts WHERE id = ?").get(OWN_STORE_ACCOUNT) as
    | { id: string }
    | undefined;
  if (existing) return existing.id;
  database
    .prepare(
      `INSERT INTO accounts (
         id, name, email, password_hash, password_salt, created_at, role, email_verified
       ) VALUES (?, 'XV-AIsle', 'own-store@example.test', '00', '00', ?, 'admin', 1)`,
    )
    .run(OWN_STORE_ACCOUNT, Date.now());
  return OWN_STORE_ACCOUNT;
}
