# Direct brand onboarding

Use this checklist when a US direct brand has confirmed price, shipping, returns, and product photos. The live registry in `src/lib/direct-brands.ts` stays empty until that confirmation is on file. Do not add sample or unverified brands to `DIRECT_BRANDS`.

## What you need before editing code

1. Written confirmation of each SKU price in cents.
2. Written confirmation of shipping cents for each SKU. Use `0` only when shipping is included in the price.
3. Return policy summary that matches the 14 day window already used on the store.
4. Ships-from line that names the brand warehouse. Do not claim a made-in origin.
5. Real product photos committed under `public/` with alt text. Placeholder marks and empty paths fail validation.
6. Aisle assignment for each SKU, using an existing aisle slug such as `kitchen` or `home-and-gifts`.
7. Lead time line and seller line. Public copy cannot use an em dash or a banned whole word from `docs/banned-words.md`.

## Copy-paste config template

Add one object to `DIRECT_BRANDS` in `src/lib/direct-brands.ts`. Replace every placeholder with confirmed facts.

```ts
{
  slug: "brand-slug",
  displayName: "Brand Name",
  sellerLine: "Sold by XV-AIsle. Ships from Brand Name.",
  shipsFrom: "Ships from the Brand Name US warehouse.",
  leadTime: "Leaves the warehouse in 3 business days.",
  returnPolicySummary: "You have 14 days to start a return.",
  prop65Note: null,
  skus: [
    {
      sku: "SKU-100",
      name: "Product name",
      hook: "One sentence that says what the item is for.",
      priceCents: 4800,
      shippingCents: 0,
      aisles: ["kitchen"],
      image: { src: "/brands/brand-slug/SKU-100.webp", alt: "Product name on a plain background" },
      visible: true,
      checkoutEligible: true,
    },
  ],
}
```

## What the registry wires up

- `validateDirectBrandRegistry()` rejects missing prices, placeholder photos, duplicate SKUs, reserved aisle slugs, em dashes, and banned whole words.
- Visible SKUs list on the assigned aisle through `DirectBrandBand`.
- Canonical product URLs are `/aisles/<brand-slug>/<SKU>`. `/shop/<SKU>` stays available for checkout and points its canonical at the aisle URL.
- `/sitemap.xml` lists the brand shelf and each visible SKU once.
- Boot calls `ensureDirectBrandListings()` so each visible SKU becomes a store listing.
- Checkout uses the existing Stripe store route. A SKU checks out only when `checkoutEligible` is true, `CHECKOUT_OPEN=1`, and prices are visible.

## After you add a brand

1. Run `npm test` and confirm `direct-brands.test.ts` still passes.
2. Run `npm run check`, `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
3. Open `/aisles/<brand-slug>`, `/aisles/<brand-slug>/<SKU>`, and `/shop/<SKU>` on a preview host.
4. Confirm `/sitemap.xml` lists each new SKU once, on the aisle URL.
5. Leave the brand out of `DIRECT_BRANDS` if any required fact is still missing.
