import { publicGridListings } from "@/lib/server/shop-catalog";
import { listPublicSmallShops } from "@/lib/server/small-shops";

/** The small-business shelf is closed until a shop or a listing is ready to show. */
export function smallShelfIsOpen() {
  if (listPublicSmallShops().length > 0) return true;
  return publicGridListings().some((listing) => listing.shelf === "small");
}
