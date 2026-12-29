import type { DatabaseSync } from "node:sqlite";
import { ALPCOUR_HANDLING_DAYS, ALPCOUR_SKUS } from "../alpcour";
import { OWN_STORE_ACCOUNT } from "./anderson-shelf";

const ALPCOUR_STOCK_CAP = 999;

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

/** Register Alpcour SKUs as Auto, Tools & Gear listings. Price comes from the catalog. */
export function ensureAlpcourListings(database: DatabaseSync) {
  const accountId = ownStoreAccountId(database);
  const handling = ALPCOUR_HANDLING_DAYS[0];
  const upsert = database.prepare(
    `INSERT INTO listings (
       product_id, account_id, sku, title, description, price_cents, image,
       supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
       supplier_account_id, supplier_cost_cents, supplier_shipping_cents,
       supplier_us_confirmed, ships_from, hidden_from_shop, stock_cap, stock_on_hand, kind, aisle
     ) VALUES (
       ?, ?, ?, ?, ?, ?, ?,
       'Alpcour', 'United States', ?, ?, ?,
       ?, 0, 0,
       1, 'Bridgeport, CT', ?, ?, ?, 'single', 'auto-tools-gear'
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
       aisle = excluded.aisle,
       kind = excluded.kind,
       stock_cap = COALESCE(listings.stock_cap, excluded.stock_cap),
       stock_on_hand = COALESCE(listings.stock_on_hand, excluded.stock_on_hand)`,
  );
  for (const sku of ALPCOUR_SKUS) {
    const published = sku.visible ? 1 : 0;
    upsert.run(
      sku.sku,
      accountId,
      sku.sku,
      sku.name,
      sku.blurb,
      sku.priceCents,
      sku.image.src,
      handling,
      handling,
      published,
      accountId,
      published === 1 ? 0 : 1,
      ALPCOUR_STOCK_CAP,
      ALPCOUR_STOCK_CAP,
    );
  }
  const liveIds = ALPCOUR_SKUS.filter((sku) => sku.visible).map((sku) => sku.sku);
  if (liveIds.length === 0) return;
  database
    .prepare(`UPDATE listings SET price_live = 1 WHERE product_id IN (${liveIds.map(() => "?").join(", ")})`)
    .run(...liveIds);
}
