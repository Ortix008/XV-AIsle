import type { Metadata } from "next";
import { ShopFrame } from "@/components/shop-frame";
import { HOW_WE_JUDGE, HOW_WE_JUDGE_PATH, OWN_PRICE_LINE } from "@/lib/aisle-pages";
import { canonicalUrl, describedMetadata } from "@/lib/page-seo";
import { supportAddress } from "@/lib/signup-copy";

export const metadata: Metadata = describedMetadata(
  HOW_WE_JUDGE.lead,
  HOW_WE_JUDGE.title,
  canonicalUrl(HOW_WE_JUDGE_PATH),
);

export default function HowWeJudgePage() {
  const copy = HOW_WE_JUDGE;
  return (
    <ShopFrame showStorePayLine={false} showBrandBlock={false} showAmazonDisclosure>
      <article className="ap-judge-page">
        <p className="ap-eyebrow">Aisle Pages</p>
        <h1>{copy.heading}</h1>
        <p className="ap-lead">{copy.lead}</p>
        <p>Last updated {copy.updated}</p>
        {copy.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
        <p>{OWN_PRICE_LINE}</p>
        <h2>How we make money</h2>
        <div className="ap-money">
          <p>{copy.money[0]}</p>
          <p>{copy.money[1]}</p>
        </div>
        <h2>Questions or a mistake?</h2>
        <p>
          {copy.questions.split("{SUPPORT_EMAIL}")[0]}
          <a className="ap-judge" href={`mailto:${supportAddress()}`}>
            {supportAddress()}
          </a>
          {copy.questions.split("{SUPPORT_EMAIL}")[1]}
        </p>
      </article>
    </ShopFrame>
  );
}
