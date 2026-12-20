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
        <h2>What the verdicts mean</h2>
        <div className="ap-defs">
          <article className="ap-def">
            <p className="ap-badge ap-badge-buy">Buy</p>
            <p>{copy.buy}</p>
          </article>
          <article className="ap-def">
            <p className="ap-badge ap-badge-wait">Wait</p>
            <p>{copy.wait}</p>
          </article>
          <article className="ap-def">
            <p className="ap-badge ap-badge-skip">Skip</p>
            <p>{copy.skip}</p>
          </article>
        </div>
        <p>
          <em>{copy.aside}</em>
        </p>
        <h2>What we check on every pick</h2>
        <div className="ap-steps">
          {copy.steps.map((step, index) => (
            <article key={step.title} className="ap-step">
              <p className="ap-chip-num">{index + 1}</p>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
        <h2>What we don&apos;t show</h2>
        {copy.hidden.map((item) => (
          <div key={item.title} className="ap-dont">
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </div>
        ))}
        <p>{OWN_PRICE_LINE}</p>
        <h2>How we make money</h2>
        <div className="ap-money">
          <p>{copy.money[0]}</p>
          <p>
            <strong>Commission never decides a verdict.</strong> A paid link can get a Wait or a Skip, and we mark every paid link right next to the button.
          </p>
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
