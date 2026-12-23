import { andersonCutoutSrc } from "./anderson-cutout";
import { isPricedTeakSku } from "./priced-teak-ids";

/** Shopper cards and heroes use dark-well cutouts for Anderson Teak and staged American Dog photos. */
export function shopperCardImage(productId: string, fallback: string) {
  if (isPricedTeakSku(productId)) return andersonCutoutSrc(productId, 600);
  return fallback;
}

export function shopperHeroImage(productId: string, fallback: string) {
  if (isPricedTeakSku(productId)) return andersonCutoutSrc(productId, 1000);
  return fallback;
}
