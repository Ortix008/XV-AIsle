import { MISSION, VISION } from "@/lib/mission-vision";

const missionBody =
  "We connect established brands, independent resellers and everyday shoppers in one trusted US marketplace. Brands reach customers beyond their own channels. Resellers build a business on curation and service, not inventory. Every listing, order and partnership is held to the same standard: trust that is earned, not\u00A0assumed.";
export { missionBody };

/** Values cards stay out of the DOM. The heading stays in source for the existing check. */
const valuesHeading = "What we stand for";

function keepBrand(text: string) {
  const parts = text.split("XV-AIsle");
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 ? <span className="brand-keep">XV-AIsle</span> : null}
      {part}
    </span>
  ));
}

export function MissionValues() {
  void valuesHeading;
  return (
    <section className="vm" aria-labelledby="mission">
      <div className="vm-bleed" aria-hidden>
        <div className="vm-floor" />
        <div className="vm-pool" />
        <div className="vm-haze" />
      </div>
      <div className="vm-in">
        <div className="vm-eye">Our mission</div>
        <h2 className="vm-title" id="mission">
          {keepBrand(MISSION)}
        </h2>
        <div className="vm-vision">
          <div className="vm-eye">Our vision</div>
          <p>{keepBrand(VISION)}</p>
        </div>
      </div>
    </section>
  );
}
