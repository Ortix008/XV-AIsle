import { Button } from "@/components/ui/button";
import {
  AMAZON_PAID_LINK_LABEL,
  AMAZON_PICK_BUTTON_LABEL,
  amazonPickUrl,
  pickLinkLabel,
} from "@/lib/amazon-aisles";

/** Already filtered. Amazon cards carry an ASIN. A supplier card is only present when that gate is on. */
export type ShopperShelfCard = {
  key: string;
  title: string;
  asin?: string;
  href?: string;
};

function ShelfCard({ card }: { card: ShopperShelfCard }) {
  if (card.asin) {
    return (
      <article className="affiliate-card">
        <h2 className="affiliate-card-name">{card.title}</h2>
        <div className="affiliate-buy-row">
          <Button asChild className="affiliate-buy">
            <a
              href={amazonPickUrl(card.asin)}
              target="_blank"
              rel="sponsored noopener noreferrer"
              aria-label={pickLinkLabel(card.title)}
            >
              {AMAZON_PICK_BUTTON_LABEL}
            </a>
          </Button>
          <span className="affiliate-paid">{AMAZON_PAID_LINK_LABEL}</span>
        </div>
      </article>
    );
  }
  if (!card.href) return null;
  return (
    <article className="affiliate-card">
      <h2 className="affiliate-card-name">
        <a href={card.href} target="_blank" rel="noopener noreferrer">
          {card.title}
        </a>
      </h2>
      <p className="affiliate-fine">Price coming soon</p>
    </article>
  );
}

export function ShelfCards({ cards }: { cards: readonly ShopperShelfCard[] }) {
  if (cards.length === 0) return null;
  return (
    <ul className="shelf-buy-grid">
      {cards.map((card) => (
        <li key={card.key}>
          <ShelfCard card={card} />
        </li>
      ))}
    </ul>
  );
}
