import { notFound } from "next/navigation";
import { ShopFrame } from "@/components/shop-frame";
import { TestSkuBuy } from "@/components/test-sku-buy";
import { money } from "@/lib/money";
import {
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

async function tokenFrom(params: Props["params"]) {
  try {
    return (await params).token;
  } catch {
    return "";
  }
}

export async function generateMetadata({ params }: Props) {
  const token = await tokenFrom(params);
  if (!presentedToken(token)) return { title: "Not found", robots: { index: false, follow: false } };
  return testSkuPageMetadata();
}

export default async function TestSkuPage({ params }: Props) {
  const token = await tokenFrom(params);
  const presented = presentedToken(token);
  if (!presented) notFound();
  return (
    <ShopFrame>
      <article className="product-page">
        <div className="product-copy">
          <h1 className="product-title">{TEST_SKU_TITLE}</h1>
          <p className="product-price">{money(TEST_SKU_PRICE_CENTS / 100)}</p>
          <TestSkuBuy token={presented} />
        </div>
      </article>
    </ShopFrame>
  );
}
