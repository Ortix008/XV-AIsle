import { notFound } from "next/navigation";
import { ShopFrame } from "@/components/shop-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { money } from "@/lib/money";
import {
  TEST_SKU_ID,
  TEST_SKU_PRICE_CENTS,
  TEST_SKU_TITLE,
  decodeTestSkuToken,
  testSkuPageMetadata,
  testSkuTokenMatches,
} from "@/lib/test-sku";

type Props = { params: Promise<{ token: string }> };

function presentedToken(raw: string) {
  const token = decodeTestSkuToken(raw);
  if (!token || !testSkuTokenMatches(token)) return null;
  return token;
}

export async function generateMetadata({ params }: Props) {
  const { token } = await params;
  if (!presentedToken(token)) return { title: "Not found", robots: { index: false, follow: false } };
  return testSkuPageMetadata();
}

export default async function TestSkuPage({ params }: Props) {
  const { token } = await params;
  const presented = presentedToken(token);
  if (!presented) notFound();
  return (
    <ShopFrame>
      <article className="product-page">
        <div className="product-copy">
          <h1 className="product-title">{TEST_SKU_TITLE}</h1>
          <p className="product-price">{money(TEST_SKU_PRICE_CENTS / 100)}</p>
          <form className="product-checkout" method="post" action="/api/store/checkout">
            <input type="hidden" name="productId" value={TEST_SKU_ID} />
            <input type="hidden" name="token" value={presented} />
            <input type="hidden" name="qty" value="1" />
            <div className="product-details">
              <div className="product-fields">
                <label className="product-field">
                  Name
                  <Input className="h-12" name="name" autoComplete="name" required />
                </label>
                <label className="product-field">
                  Email
                  <Input className="h-12" name="email" type="email" autoComplete="email" required />
                </label>
                <label className="product-field">
                  Street
                  <Input className="h-12" name="line1" autoComplete="address-line1" required />
                </label>
                <label className="product-field">
                  City
                  <Input className="h-12" name="city" autoComplete="address-level2" required />
                </label>
                <label className="product-field">
                  State
                  <Input className="h-12" name="region" autoComplete="address-level1" required />
                </label>
                <label className="product-field">
                  Postal code
                  <Input className="h-12" name="postal" autoComplete="postal-code" required />
                </label>
                <label className="product-field">
                  County
                  <Input className="h-12" name="county" autoComplete="off" required />
                </label>
              </div>
              <Button type="submit" className="product-pay">
                Buy
              </Button>
            </div>
          </form>
        </div>
      </article>
    </ShopFrame>
  );
}
