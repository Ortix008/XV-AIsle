/**
 * Data-driven US direct-brand registry.
 * DIRECT_BRANDS stays empty until a brand confirms price, shipping, returns, and photos.
 * Unverified rows never publish.
 */

import { AMAZON_AISLES } from "./amazon-aisles";
import { ANDERSON_SKUS } from "./anderson-teak";
import { hasRealProductPhoto } from "./shop-photo";

export type DirectBrandSku = {
  sku: string;
  name: string;
  hook: string;
  priceCents: number;
  shippingCents: number;
  aisles: readonly string[];
  image: { src: string; alt: string };
  visible: boolean;
  checkoutEligible: boolean;
  prop65Note?: string | null;
};

export type DirectBrandConfig = {
  slug: string;
  displayName: string;
  sellerLine: string;
  shipsFrom: string;
  leadTime: string;
  returnPolicySummary: string;
  prop65Note?: string | null;
  skus: readonly DirectBrandSku[];
};

export type DirectBrandIssue = {
  path: string;
  message: string;
};

/** Live registry. Keep empty until a US direct brand is verified. */
export const DIRECT_BRANDS: readonly DirectBrandConfig[] = [];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const PLACEHOLDER_PHOTO = /placeholder|coming-soon|todo|sample-photo|mock-sheet/i;
const EM_DASH = "\u2014";
const BANNED_WHOLE_WORDS = [["fr", "ee"].join(""), "best", "fastest"] as const;

const RESERVED_AISLE_SLUGS = new Set([
  "anderson-teak",
  "home-and-gifts",
  "returns",
  ...AMAZON_AISLES.map((aisle) => aisle.slug),
]);

const ASSIGNABLE_AISLES = new Set([
  "kitchen",
  "home-and-gifts",
  "holiday",
  "home-and-cozy",
  "on-the-go",
  "electronics",
  "beauty-and-self-care",
  "fitness-and-outdoors",
  "pets",
  "tools-and-diy",
  "car",
  "office-and-desk",
  "games-and-hobbies",
]);

function wholeWordHit(text: string, word: string) {
  const pattern = new RegExp(`(?:^|[^A-Za-z0-9])${word}(?:$|[^A-Za-z0-9])`, "i");
  return pattern.test(text);
}

function publicCopyBlob(brand: DirectBrandConfig, sku?: DirectBrandSku) {
  return [
    brand.displayName,
    brand.sellerLine,
    brand.shipsFrom,
    brand.leadTime,
    brand.returnPolicySummary,
    brand.prop65Note ?? "",
    sku?.name ?? "",
    sku?.hook ?? "",
    sku?.image.alt ?? "",
    sku?.prop65Note ?? "",
  ].join("\n");
}

function pushCopyIssues(issues: DirectBrandIssue[], path: string, text: string) {
  if (text.includes(EM_DASH)) {
    issues.push({ path, message: "Public copy cannot include an em dash." });
  }
  for (const word of BANNED_WHOLE_WORDS) {
    if (wholeWordHit(text, word)) {
      issues.push({ path, message: `Public copy cannot include the whole word "${word}".` });
    }
  }
}

function photoIssue(src: string | null | undefined, alt: string | null | undefined) {
  const photo = src?.trim() ?? "";
  const label = alt?.trim() ?? "";
  if (!photo || !label) return "Each SKU needs a real photo path and alt text.";
  if (!photo.startsWith("/")) return "Photo paths must be local files that start with /.";
  if (!hasRealProductPhoto(photo) || PLACEHOLDER_PHOTO.test(photo) || PLACEHOLDER_PHOTO.test(label)) {
    return "Placeholder or missing photos cannot publish.";
  }
  return null;
}

/** Validate one brand config. Fixture tests pass rows that never enter DIRECT_BRANDS. */
export function validateDirectBrandConfig(brand: DirectBrandConfig): DirectBrandIssue[] {
  const issues: DirectBrandIssue[] = [];
  const slug = brand.slug?.trim() ?? "";
  if (!SLUG_PATTERN.test(slug)) {
    issues.push({ path: "slug", message: "Brand slug must be lowercase kebab-case." });
  }
  if (RESERVED_AISLE_SLUGS.has(slug)) {
    issues.push({ path: "slug", message: "Brand slug cannot reuse an existing aisle path." });
  }
  for (const field of ["displayName", "sellerLine", "shipsFrom", "leadTime", "returnPolicySummary"] as const) {
    if (!brand[field]?.trim()) {
      issues.push({ path: field, message: `${field} is required.` });
    }
  }
  pushCopyIssues(issues, "brand", publicCopyBlob(brand));
  if (!Array.isArray(brand.skus) || brand.skus.length === 0) {
    issues.push({ path: "skus", message: "A brand needs at least one SKU." });
    return issues;
  }
  const seen = new Set<string>();
  for (const [index, sku] of brand.skus.entries()) {
    const path = `skus[${index}]`;
    const id = sku.sku?.trim() ?? "";
    if (!SKU_PATTERN.test(id)) {
      issues.push({ path: `${path}.sku`, message: "SKU must be a short product id." });
    }
    if (seen.has(id)) {
      issues.push({ path: `${path}.sku`, message: `Duplicate SKU ${id} in this brand.` });
    }
    seen.add(id);
    if (!sku.name?.trim()) issues.push({ path: `${path}.name`, message: "SKU name is required." });
    if (!sku.hook?.trim()) issues.push({ path: `${path}.hook`, message: "SKU hook is required." });
    if (!Number.isInteger(sku.priceCents) || sku.priceCents <= 0) {
      issues.push({ path: `${path}.priceCents`, message: "SKU price cents must be a positive integer." });
    }
    if (!Number.isInteger(sku.shippingCents) || sku.shippingCents < 0) {
      issues.push({ path: `${path}.shippingCents`, message: "Shipping cents must be a non-negative integer." });
    }
    if (!sku.aisles?.length) {
      issues.push({ path: `${path}.aisles`, message: "Each SKU needs at least one aisle assignment." });
    } else {
      for (const aisle of sku.aisles) {
        if (!ASSIGNABLE_AISLES.has(aisle)) {
          issues.push({ path: `${path}.aisles`, message: `Unknown aisle assignment: ${aisle}.` });
        }
      }
    }
    const photo = photoIssue(sku.image?.src, sku.image?.alt);
    if (photo) issues.push({ path: `${path}.image`, message: photo });
    pushCopyIssues(issues, path, publicCopyBlob(brand, sku));
  }
  return issues;
}

export function validateDirectBrandRegistry(brands: readonly DirectBrandConfig[] = DIRECT_BRANDS): DirectBrandIssue[] {
  const issues: DirectBrandIssue[] = [];
  const slugs = new Set<string>();
  const skus = new Map<string, string>();
  const anderson = new Set(ANDERSON_SKUS.map((sku) => sku.sku));
  for (const brand of brands) {
    issues.push(...validateDirectBrandConfig(brand).map((issue) => ({ ...issue, path: `${brand.slug}.${issue.path}` })));
    if (slugs.has(brand.slug)) {
      issues.push({ path: brand.slug, message: `Duplicate brand slug ${brand.slug}.` });
    }
    slugs.add(brand.slug);
    for (const sku of brand.skus) {
      if (anderson.has(sku.sku)) {
        issues.push({ path: `${brand.slug}.${sku.sku}`, message: `SKU ${sku.sku} is already an Anderson Teak id.` });
      }
      const owner = skus.get(sku.sku);
      if (owner) {
        issues.push({ path: `${brand.slug}.${sku.sku}`, message: `Duplicate SKU ${sku.sku} across brands ${owner} and ${brand.slug}.` });
      } else {
        skus.set(sku.sku, brand.slug);
      }
    }
  }
  return issues;
}

export function publishedDirectBrands(brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  if (validateDirectBrandRegistry(brands).length > 0) return [];
  return brands.filter((brand) => brand.skus.some((sku) => sku.visible));
}

export function visibleDirectBrandSkus(brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  return publishedDirectBrands(brands).flatMap((brand) =>
    brand.skus.filter((sku) => sku.visible).map((sku) => ({ brand, sku })),
  );
}

export function visibleDirectBrandSkusByAisle(aisle: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  return visibleDirectBrandSkus(brands).filter((row) => row.sku.aisles.includes(aisle));
}

export function directBrandBySlug(slug: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  return publishedDirectBrands(brands).find((brand) => brand.slug === slug);
}

export function directBrandSku(brandSlug: string, sku: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  const brand = directBrandBySlug(brandSlug, brands);
  const item = brand?.skus.find((row) => row.sku === sku && row.visible);
  return brand && item ? { brand, sku: item } : undefined;
}

export function directBrandBySku(sku: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  return visibleDirectBrandSkus(brands).find((row) => row.sku.sku === sku);
}

export function isDirectBrandSku(productId: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  return Boolean(directBrandBySku(productId, brands));
}

export function directBrandShelfPath(slug: string) {
  return `/aisles/${slug}`;
}

export function directBrandProductPath(brandSlug: string, sku: string) {
  return `/aisles/${brandSlug}/${sku}`;
}

export function directBrandCanonicalPath(productId: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  const row = directBrandBySku(productId, brands);
  return row ? directBrandProductPath(row.brand.slug, row.sku.sku) : null;
}

export function directBrandSitemapPaths(brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  const paths: string[] = [];
  for (const brand of publishedDirectBrands(brands)) {
    paths.push(directBrandShelfPath(brand.slug));
    for (const sku of brand.skus.filter((item) => item.visible)) {
      paths.push(directBrandProductPath(brand.slug, sku.sku));
    }
  }
  return paths;
}

export function directBrandCheckoutEligible(productId: string, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  const row = directBrandBySku(productId, brands);
  if (!row) return false;
  return row.sku.checkoutEligible && row.sku.priceCents > 0 && row.sku.shippingCents >= 0;
}

export function directBrandProductJsonLd(
  brand: DirectBrandConfig,
  sku: DirectBrandSku,
  origin: string,
  pricesOn = false,
  buyable = false,
) {
  const url = `${origin}${directBrandProductPath(brand.slug, sku.sku)}`;
  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: sku.name,
    sku: sku.sku,
    image: `${origin}${sku.image.src}`,
    description: sku.hook,
    brand: { "@type": "Brand", name: brand.displayName },
    url,
  };
  if (!pricesOn) return product;
  product.offers = {
    "@type": "Offer",
    url,
    priceCurrency: "USD",
    price: (sku.priceCents / 100).toFixed(2),
    availability: buyable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: "XV-AIsle" },
  };
  return product;
}

export function shopCanonicalPath(productId: string, andersonPath: string | null, brands: readonly DirectBrandConfig[] = DIRECT_BRANDS) {
  if (andersonPath) return andersonPath;
  return directBrandCanonicalPath(productId, brands) ?? `/shop/${productId}`;
}
