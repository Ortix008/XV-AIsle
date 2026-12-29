import { alpcourBySku, alpcourProductPath } from "./alpcour";
import { americanDogBySku, americanDogProductPath } from "./american-dog";
import { andersonBySku, andersonProductPath } from "./anderson-teak";
import { elaverixBySku, elaverixProductPath } from "./elaverix";

/** Mistaken /aisles/<brand>/<sku> URLs go to the canonical product page. */
export function canonicalAisleSkuPath(slug: string, sku: string) {
  if (andersonBySku(sku) && (slug === "anderson-teak" || slug === "anderson")) {
    return andersonProductPath(sku);
  }
  if (americanDogBySku(sku) && (slug === "american-dog" || slug === "pets")) {
    return americanDogProductPath(sku);
  }
  if (elaverixBySku(sku) && (slug === "elaverix" || slug === "events-party-crafts")) {
    return elaverixProductPath(sku);
  }
  if (alpcourBySku(sku) && (slug === "alpcour" || slug === "auto-tools-gear")) {
    return alpcourProductPath(sku);
  }
  if (andersonBySku(sku)) return andersonProductPath(sku);
  if (americanDogBySku(sku)) return americanDogProductPath(sku);
  if (elaverixBySku(sku)) return elaverixProductPath(sku);
  if (alpcourBySku(sku)) return alpcourProductPath(sku);
  return null;
}
