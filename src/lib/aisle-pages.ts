import { ZAZZLE_GIFT_PICKS } from "@/config/affiliates";

export type Verdict = "Buy" | "Wait" | "Skip";

export type GuidePick = {
  id: string;
  name: string;
  verdict: Verdict;
  why: string;
  partner: "Amazon" | "Zazzle";
  href: string;
  soldBy: string;
  returns: string;
  recall: string;
  recallHref: string;
};

export const AISLE_PAGES_EYEBROW = "Aisle Pages";
export const AISLE_PAGES_HEADING = "Handpicked goods for everyday meals and holiday tables.";
export const AISLE_PAGES_INTRO =
  "Each pick links to the store where you buy it, with the details you need before you go.";
export const AISLE_PAGES_NOTICE =
  "This guide is an automated assistant, not a person. It answers only from our dated aisle notes and doesn't save your chat.";
export const HOW_WE_JUDGE_LABEL = "How we judge";
export const HOW_WE_JUDGE_PATH = "/how-we-judge";
export const GUIDE_QUESTIONS = ["What's it for?", "What do you already own?", "What's your budget band?"] as const;
export const GUIDE_BUDGET_HELP = "No exact prices here. Pick a rough range: low, mid or splurge.";
export const GUIDE_FALLBACK =
  "I only have notes for the picks in this aisle, so I don't know the answer to that. Email a real person at {SUPPORT_EMAIL} and we'll help.";
export const GUIDE_CHECKED = "Dec 1, 2026, 7:28 AM ET";
export const GUIDE_RECALL = "No recall found in that search on Dec 1, 2026.";
export const GUIDE_RETURNS_TAIL = "The selling store handles returns.";
export const AMAZON_RETURNS_LINE = "Amazon handles returns.";
export const GUIDE_UNKNOWN = "Unknown";
export const AMAZON_BUTTON = "View on Amazon (paid link)";
export const ZAZZLE_BUTTON = "View on Zazzle (paid link)";
export const PAID_DISCLOSURE =
  "We may earn a commission when you buy through this link. Commission never decides a verdict.";
export const AMAZON_PAGE_NOTICE = "As an Amazon Associate I earn from qualifying purchases.";
export const KITCHEN_PICKS_HEADING = "Kitchen picks we'd buy";
export const HOLIDAY_PICKS_HEADING = "Gifts worth giving";
export const EMPTY_AISLE = "Nothing here yet. We'd rather show you nothing than something we wouldn't buy.";
export const LINK_UNAVAILABLE = "This link isn't working right now. Try again in a little while.";
export const ADD_TO_CART_LABEL = "Add to cart";
export const OWN_PRICE_LINE = "We only show prices on items we sell ourselves.";

const AMAZON_RETURNS =
  `Amazon's holiday return window runs through Jan 31, 2027 (checked Dec 1, 2026). ${AMAZON_RETURNS_LINE}`;
const ZAZZLE_RETURNS =
  "Zazzle handles returns for print or shipping errors only; custom typos or change of mind aren't covered under standard returns (checked Dec 1, 2026).";

const AMAZON_TAG = "xvaisle-20";

function amazon(asin: string) {
  return `https://www.amazon.com/dp/${asin}?tag=${AMAZON_TAG}`;
}

function cpsc(query: string) {
  return `https://www.cpsc.gov/Recalls?search=${encodeURIComponent(query)}`;
}

function pick(input: Omit<GuidePick, "recall" | "recallHref"> & { query: string }): GuidePick {
  return { ...input, recall: GUIDE_RECALL, recallHref: cpsc(input.query) };
}

export const KITCHEN_GUIDE_PICKS: readonly GuidePick[] = [
  pick({
    id: "B00006JSUA",
    name: "10-inch cast iron skillet",
    verdict: "Buy",
    why: "A year-round kitchen staple that works on the stove or in the oven. Skip it if you already own a cast iron skillet you like.",
    partner: "Amazon",
    href: amazon("B00006JSUA"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Lodge cast iron skillet",
  }),
  pick({
    id: "B000N501BK",
    name: "6-quart enameled cast iron Dutch oven",
    verdict: "Buy",
    why: "Fits slow-cook meals, soups and family dinners all year. Skip it if you already have a heavy pot this size.",
    partner: "Amazon",
    href: amazon("B000N501BK"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Lodge Dutch oven",
  }),
];

const zazzleHref = (id: string) => ZAZZLE_GIFT_PICKS.find((item) => item.id === id)?.href ?? "";

/** Buy cards only, affiliate (Amazon) before partner (Zazzle). Notes for Wait and Skip stay in the data. */
export function visibleGuidePicks(picks: readonly GuidePick[]) {
  const buy = picks.filter((pick) => pick.verdict === "Buy");
  return [
    ...buy.filter((pick) => pick.partner === "Amazon"),
    ...buy.filter((pick) => pick.partner !== "Amazon"),
  ];
}

/** One returns line. Keep the stated returns text, and never append the other handler line. */
export function guideReturnsLine(pick: Pick<GuidePick, "soldBy" | "returns">) {
  const amazon = /sold and shipped by amazon\.com/i.test(pick.soldBy);
  const handler = amazon ? AMAZON_RETURNS_LINE : GUIDE_RETURNS_TAIL;
  const other = amazon ? GUIDE_RETURNS_TAIL : AMAZON_RETURNS_LINE;
  const stated = (pick.returns ?? "").replace(/\s+/g, " ").trim();
  if (!stated) return handler;
  if (stated.includes(handler) && stated.includes(other)) {
    return stated.replace(other, "").replace(/\s+/g, " ").trim();
  }
  return stated;
}

export const HOLIDAY_GUIDE_PICKS: readonly GuidePick[] = [
  pick({
    id: "B0119IOLQU",
    name: "38-piece white glass dinnerware set (service for 12)",
    verdict: "Buy",
    why: "Fits a host who needs a full table set for holiday gatherings now. Skip it if you already have enough plates for your guests.",
    partner: "Amazon",
    href: amazon("B0119IOLQU"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Corelle Winter Frost White",
  }),
  pick({
    id: "ornament",
    name: "Custom Photo Ornament",
    verdict: "Buy",
    why: "Add a favorite photo to a ceramic ornament for the tree this year.",
    partner: "Zazzle",
    href: zazzleHref("ornament"),
    soldBy: "Sold and shipped by Zazzle",
    returns: ZAZZLE_RETURNS,
    query: "ceramic photo ornament",
  }),
  pick({
    id: "mug",
    name: "Custom Coffee Mug",
    verdict: "Buy",
    why: "Put a name, photo or note on a mug, an easy gift for family.",
    partner: "Zazzle",
    href: zazzleHref("mug"),
    soldBy: "Sold and shipped by Zazzle",
    returns: ZAZZLE_RETURNS,
    query: "photo coffee mug",
  }),
  pick({
    id: "throw",
    name: "Custom Photo Fleece Throw",
    verdict: "Buy",
    why: "Turn a family photo into a cozy 30x40 fleece throw.",
    partner: "Zazzle",
    href: zazzleHref("throw"),
    soldBy: "Sold and shipped by Zazzle",
    returns: ZAZZLE_RETURNS,
    query: "photo fleece throw",
  }),
];

export const HOW_WE_JUDGE = {
  title: "How we judge | XV-AIsle",
  updated: "December 1, 2026",
  heading: "How Aisle Pages works",
  lead: "We'll tell you when not to buy, even from us. Every pick in our Kitchen and Holiday aisles gets a plain verdict and dated checks you can open yourself.",
  buy: "The pick fits the job, we found no recall in our search, and we see no reason to wait or skip it today.",
  wait: "It may fit later, not right now. That could mean the timing is early, or a key fact like a delivery date was missing when we checked. Each Wait card tells you what would change it.",
  skip: "You probably don't need it right now. Maybe you already own one, or another pick in the same aisle does the job better for your space. We say why plainly, even on a paid link.",
  aside: "We're planning cross-store checks for a later update. We don't show \"Cheaper elsewhere\" cards yet because we haven't run those checks.",
  steps: [
    {
      title: "Recall search",
      body: 'We search the official CPSC SaferProducts recall database by brand and product type and link the exact search with the date. If nothing comes up, we write "No recall found in that search on [date]." We never call an item "safe."',
    },
    {
      title: "Return rules",
      body: "We read the selling store's live return page and note who handles returns and any key limits, like custom-item rules.",
    },
    {
      title: "Who sells it",
      body: "We note whether Amazon, a third-party seller on Amazon, or Zazzle sells and ships the item.",
    },
    {
      title: "Whether you actually need it",
      body: "If most kitchens already have one, or two picks do the same job, we'll tell you to skip it.",
    },
  ],
  hidden: [
    {
      title: "No dollar prices",
      body: "Partner prices change all day, so check the current price on the partner's page before you buy.",
    },
    {
      title: "No star ratings or review counts",
      body: "We don't copy star scores or review totals onto our cards.",
    },
    {
      title: "No guessing",
      body: 'If a fact is missing when we check, we write "Unknown" instead of filling in the blank.',
    },
  ],
  money: [
    "Some links on xvaisle.com are paid partner links. We may earn a commission when you buy through them. As an Amazon Associate I earn from qualifying purchases.",
    "Commission never decides a verdict. A paid link can get a Wait or a Skip, and we mark every paid link right next to the button.",
  ],
  questions:
    "This guide is an automated assistant reading our dated notes, not a person. If you spot a broken link, a new recall or an outdated return rule, email us at {SUPPORT_EMAIL} and a real person will check it.",
} as const;
