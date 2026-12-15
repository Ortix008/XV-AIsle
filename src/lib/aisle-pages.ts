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
export const AISLE_PAGES_HEADING = "We'll tell you when not to buy, even from us.";
export const AISLE_PAGES_INTRO =
  "Every pick in this aisle gets a plain verdict: Buy, Wait or Skip, with dated checks you can verify.";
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
  pick({
    id: "B00004S7V8",
    name: "Fine zester and grater",
    verdict: "Buy",
    why: "A small, handy tool for citrus zest, hard cheese and garlic that takes up almost no drawer space.",
    partner: "Amazon",
    href: amazon("B00004S7V8"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Microplane zester",
  }),
  pick({
    id: "B0764HS4SL",
    name: "4-in-1 vegetable chopper and spiralizer",
    verdict: "Buy",
    why: "Handy if you prep a lot of vegetables each week. Skip it if a good knife and cutting board already do the job.",
    partner: "Amazon",
    href: amazon("B0764HS4SL"),
    soldBy: "Ships from Amazon, sold by Fullstar Houseware",
    returns: AMAZON_RETURNS,
    query: "Fullstar vegetable chopper",
  }),
  pick({
    id: "B00PG6M5BK",
    name: "4-piece ceramic canister set with wooden spoons",
    verdict: "Buy",
    why: "A neat countertop set if you're setting up or organizing a kitchen. Skip it if your dry goods already have jars.",
    partner: "Amazon",
    href: amazon("B00PG6M5BK"),
    soldBy: "Ships from Amazon, sold by Houseware Outlet",
    returns: AMAZON_RETURNS,
    query: "Home Basics canister set",
  }),
  pick({
    id: "B0CBS8WNY5",
    name: "Novelty spoon rest",
    verdict: "Buy",
    why: "A playful little gift for someone who likes fun kitchen tools. Skip it if they already have a spoon rest.",
    partner: "Amazon",
    href: amazon("B0CBS8WNY5"),
    soldBy: "Ships from Amazon, sold by Ototo",
    returns: AMAZON_RETURNS,
    query: "OTOTO spoon holder",
  }),
  pick({
    id: "B00004OCIU",
    name: "Y-shaped vegetable peeler",
    verdict: "Buy",
    why: "A simple everyday peeler if yours is dull or missing. Skip it if the one in your drawer still works well.",
    partner: "Amazon",
    href: amazon("B00004OCIU"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "OXO Y-peeler",
  }),
  pick({
    id: "B008H2JLTE",
    name: "Small wooden spoon",
    verdict: "Skip",
    why: "Most kitchens already have a stirring spoon that works fine. Use what you have, and buy one only if you don't own any.",
    partner: "Amazon",
    href: amazon("B008H2JLTE"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "OXO wooden spoon",
  }),
  pick({
    id: "B088GX8V21",
    name: "15-piece silicone and steel utensil set",
    verdict: "Buy",
    why: "A full starter kit for a new kitchen. Skip it if your utensil drawer is already stocked.",
    partner: "Amazon",
    href: amazon("B088GX8V21"),
    soldBy: "Ships from Amazon, sold by umiten us",
    returns: AMAZON_RETURNS,
    query: "Umite Chef utensil set",
  }),
  pick({
    id: "B0157G34AY",
    name: "9-piece glass food storage set",
    verdict: "Buy",
    why: "Useful for everyday leftovers and meal prep. Skip it if you already have enough glass containers with matching lids.",
    partner: "Amazon",
    href: amazon("B0157G34AY"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Pyrex glass food storage",
  }),
  pick({
    id: "B08R6KMBQT",
    name: "Compact 4-quart air fryer",
    verdict: "Buy",
    why: "Fits small counters and quick weeknight meals. Skip it if you already have an air fryer or countertop oven.",
    partner: "Amazon",
    href: `https://www.amazon.com/dp/B08R6KMBQT/?tag=${AMAZON_TAG}`,
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Instant Pot Vortex air fryer",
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

/** One returns line. Amazon.com as the seller uses the Amazon line. Every other seller uses the store line. */
export function guideReturnsLine(pick: Pick<GuidePick, "soldBy">) {
  return /sold and shipped by amazon\.com/i.test(pick.soldBy) ? AMAZON_RETURNS_LINE : GUIDE_RETURNS_TAIL;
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
    id: "B07QSXHZPF",
    name: "Under-bed gift wrap storage bin",
    verdict: "Skip",
    why: "It does the same job as the hanging gift wrap organizer in this aisle and takes up space under the bed. Pick one organizer, not both.",
    partner: "Amazon",
    href: amazon("B07QSXHZPF"),
    soldBy: "Ships from Amazon, sold by YH-Goods",
    returns: AMAZON_RETURNS,
    query: "ZOBER gift wrap organizer",
  }),
  pick({
    id: "B07HJTKJBF",
    name: "Hanging gift wrap organizer bag",
    verdict: "Buy",
    why: "Keeps wrapping paper rolls off the closet shelf and tidy all year. Skip it if you already have a wrap bin that works.",
    partner: "Amazon",
    href: amazon("B07HJTKJBF"),
    soldBy: "Ships from Amazon, sold by Freegrace",
    returns: AMAZON_RETURNS,
    query: "Freegrace gift wrap organizer",
  }),
  pick({
    id: "B00O3GZHZ0",
    name: "64-slot ornament storage box",
    verdict: "Wait",
    why: "You need this when the tree comes down, not before. Check back in early January; Amazon's holiday return window runs through Jan 31, 2027 either way.",
    partner: "Amazon",
    href: amazon("B00O3GZHZ0"),
    soldBy: "Sold and shipped by Amazon.com",
    returns: AMAZON_RETURNS,
    query: "Elf Stor ornament storage",
  }),
  pick({
    id: "ornament",
    name: "Custom photo ceramic ornament",
    verdict: "Wait",
    why: "Zazzle's page didn't show a delivery date when we checked on Dec 1, 2026, and standard returns don't cover change of mind on custom items. Wait until delivery timing is clear.",
    partner: "Zazzle",
    href: zazzleHref("ornament"),
    soldBy: "Sold and shipped by Zazzle",
    returns: ZAZZLE_RETURNS,
    query: "ceramic photo ornament",
  }),
  pick({
    id: "mug",
    name: "Custom photo coffee mug",
    verdict: "Buy",
    why: "A personal gift with standard delivery shown before mid-December when we checked on Dec 1, 2026. Proofread your photo and text carefully before ordering.",
    partner: "Zazzle",
    href: zazzleHref("mug"),
    soldBy: "Sold and shipped by Zazzle",
    returns: ZAZZLE_RETURNS,
    query: "photo coffee mug",
  }),
  pick({
    id: "throw",
    name: 'Custom photo fleece throw (30" x 40")',
    verdict: "Buy",
    why: 'A custom throw with standard delivery shown before mid-December when we checked on Dec 1, 2026. Note that the link opens on the small 30" x 40" size, and larger sizes cost more.',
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
