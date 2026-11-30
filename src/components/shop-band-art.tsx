import { PreloadImage } from "@/components/preload-image";

export const SHOP_BAND_WIDTH = 1280;
export const SHOP_BAND_HEIGHT = 720;
/** Native source is 1280w; there is no 2560w derivative. */
export const SHOP_BAND_AVIF =
  "/brand/hero-aisle-pedestals-400.avif 400w, /brand/hero-aisle-pedestals-800.avif 800w, /brand/hero-aisle-pedestals-1280.avif 1280w";
export const SHOP_BAND_WEBP =
  "/brand/hero-aisle-pedestals-400.webp 400w, /brand/hero-aisle-pedestals-800.webp 800w, /brand/hero-aisle-pedestals-1280.webp 1280w";
export const SHOP_BAND_FALLBACK = "/brand/hero-aisle-pedestals-1280.webp";
export const SHOP_BAND_SIZES =
  "(max-width: 639px) calc(100vw - 2.5rem), (max-width: 1263px) calc(100vw - 5rem), 1216px";

export function ShopBandPreload() {
  return (
    <PreloadImage
      href="/brand/hero-aisle-pedestals-800.avif"
      imageSrcSet={SHOP_BAND_AVIF}
      imageSizes={SHOP_BAND_SIZES}
      type="image/avif"
    />
  );
}

export function ShopBandArt() {
  return (
    <div className="shop-band-art" aria-hidden>
      <picture>
        <source type="image/avif" srcSet={SHOP_BAND_AVIF} sizes={SHOP_BAND_SIZES} />
        <source type="image/webp" srcSet={SHOP_BAND_WEBP} sizes={SHOP_BAND_SIZES} />
        <img
          src={SHOP_BAND_FALLBACK}
          alt=""
          width={SHOP_BAND_WIDTH}
          height={SHOP_BAND_HEIGHT}
          fetchPriority="high"
          decoding="async"
          className="shop-band-photo"
        />
      </picture>
    </div>
  );
}
