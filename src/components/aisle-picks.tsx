import Link from "next/link";
import { ShopperPhoto } from "@/components/shopper-photo";
import { PRICE_NOT_AVAILABLE } from "@/lib/anderson-copy";
import { money } from "@/lib/money";
import { SOLD_OUT_LABEL } from "@/lib/sold-out-label";

export type AislePick = {
  productId: string;
  title: string;
  priceCents?: number;
  priceUnavailable?: boolean;
  image: string;
  aisle?: string | null;
  kind?: "bundle";
  soldOut?: boolean;
};

export function AislePicks({
  aisle,
  picks,
  showPrices = false,
}: {
  aisle: string | null;
  picks: AislePick[];
  showPrices?: boolean;
}) {
  if (!aisle) return null;
  if (picks.length === 0) {
    return (
      <p className="mx-auto max-w-[1280px] px-5 pb-10 sm:px-10">
        <Link href={aisle === "pets" ? "/aisles/pets" : `/shop?aisle=${encodeURIComponent(aisle)}`} className="text-sm text-primary underline underline-offset-4">
          Browse the aisle
        </Link>
      </p>
    );
  }
  return (
    <section className="mx-auto max-w-[1280px] px-5 pt-2 pb-14 sm:px-10">
      <h2 className="text-2xl">More from this aisle</h2>
      <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {picks.map((pick) => {
          return (
            <li key={pick.productId}>
              <Link
                href={`/shop/${pick.productId}`}
                className="product-card block h-full rounded-2xl border border-border bg-card p-2"
              >
                <ShopperPhoto productId={pick.productId} src={pick.image} alt={pick.title} loading="lazy" />
                <div className="shop-card-text">
                  <p className="shop-card-eyebrow" aria-hidden />
                  <h3 className="shop-card-title">{pick.title}</h3>
                  {pick.priceUnavailable ? (
                    <p className="shop-card-price" aria-hidden="true">{PRICE_NOT_AVAILABLE}</p>
                  ) : showPrices && pick.priceCents != null ? (
                    <p className="shop-card-price">{money(pick.priceCents / 100)}</p>
                  ) : null}
                  {pick.priceUnavailable ? (
                    <button type="button" className="product-pay" disabled aria-disabled="true">
                      {PRICE_NOT_AVAILABLE}
                    </button>
                  ) : null}
                  {pick.soldOut ? <p className="shop-card-price">{SOLD_OUT_LABEL}</p> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
