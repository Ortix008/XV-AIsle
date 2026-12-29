/* Local staged webp. next/image would rewrite sizes we already set. */
/* eslint-disable @next/next/no-img-element */
import { isAmericanDogSku } from "@/lib/american-dog-ids";
import { isElaverixSku } from "@/lib/elaverix-ids";
import { isAlpcourSku } from "@/lib/alpcour-ids";
import { isPricedTeakSku } from "@/lib/priced-teak-ids";
import { shopperCardImage, shopperHeroImage } from "@/lib/shopper-card-image";

function shopperPhotoSize(productId: string, hero: boolean) {
  if (isPricedTeakSku(productId)) return hero ? 1000 : 600;
  if (isAmericanDogSku(productId) || isElaverixSku(productId) || isAlpcourSku(productId)) return 1000;
  return hero ? 1000 : 800;
}

export function ShopperPhoto({
  productId,
  src,
  alt,
  hero = false,
  priority = false,
  loading,
}: {
  productId: string;
  src: string;
  alt: string;
  hero?: boolean;
  priority?: boolean;
  loading?: "eager" | "lazy";
}) {
  const size = shopperPhotoSize(productId, hero);
  const photo = hero ? shopperHeroImage(productId, src) : shopperCardImage(productId, src);
  return (
    <span className={hero ? "dark-well sku-hero-well" : "dark-well flagship-well"}>
      <img
        src={photo}
        alt={alt}
        width={size}
        height={size}
        loading={priority ? undefined : loading}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    </span>
  );
}
