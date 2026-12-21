/** Pre-compressed RGBA cutouts for the 8 visible Anderson SKUs. Catalog photos stay on the 400/800 files. */
export function andersonCutoutSrc(sku: string, size: 600 | 1000) {
  return `/anderson/cutouts/${sku}-cutout-${size}.webp`;
}
