import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { ShopBandArt, ShopBandPreload } from "@/components/shop-band-art";
import { ShopFrame } from "@/components/shop-frame";
import { RESELLER_DAMAGE_NOTE } from "@/lib/reseller-copy";
import { supportEmailForDisplay } from "@/lib/server/settings";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";

export const metadata: Metadata = describedMetadata(
  "Have a question about an order, a return or anything else? Reach out and a real person will get back to you.",
  "Contact · XV-AIsle",
  canonicalUrl("/shop/contact"),
);

export default function ContactPage() {
  const supportEmail = supportEmailForDisplay();
  return (
    <ShopFrame>
      <div className="policy-shell">
        <ShopBandPreload />
        <header className="policy-band">
          <ShopBandArt />
          <div className="shop-band-wash" aria-hidden />
          <div className="policy-band-copy">
            <p className="eyebrow">Store</p>
          </div>
        </header>
        <article className="policy-card">
          <h1 className="page-title contact-title">{"We're here to help"}</h1>
          <div className="policy-copy">
            <p>Have a question about an order, a return or anything else? Reach out and a real person will get back to you.</p>
            <p>Bought through a partner link? That store handles the order, so reach out to them first.</p>
            <p className="policy-email">
              Email:{" "}
              <a className="tap-link underline underline-offset-4" href={`mailto:${supportEmail}`}>
                {supportEmail}
              </a>
            </p>
            <p>Mailing address:</p>
            <p>
              XV-AIsle
              <br />
              7901 4th St N, STE 300
              <br />
              St. Petersburg, FL 33702
            </p>
            <p>{"Please don't mail returns here. We'll email you the return address for your order."}</p>
            <p>{RESELLER_DAMAGE_NOTE}</p>
            <p>Please include your order number so we can help faster.</p>
            <p>We reply within 2 business days.</p>
          </div>
          <ContactForm />
          <p className="policy-more">
            <Link href="/shop/returns" className="tap-link underline underline-offset-4">
              Returns
            </Link>
            {" · "}
            <Link href="/shop/shipping" className="tap-link underline underline-offset-4">
              Shipping
            </Link>
            {" · "}
            <Link href="/shop/terms" className="tap-link underline underline-offset-4">
              Terms
            </Link>
            {" · "}
            <Link href="/shop/privacy" className="tap-link underline underline-offset-4">
              Privacy
            </Link>
          </p>
        </article>
      </div>
    </ShopFrame>
  );
}
