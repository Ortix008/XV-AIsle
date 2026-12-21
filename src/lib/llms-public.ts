import {
  AISLE_INDEX_COPY,
  AMAZON_AISLES,
  AMAZON_SITE_ORIGIN,
  LLMS_AGENTS_LINE,
  LLMS_NOTE,
  LLMS_SUMMARY,
  aisleUrl,
  liveAisles,
  llmsTxt,
  type AmazonAisle,
} from "./amazon-aisles";
import { ticketsAisleListed } from "@/config/affiliates";
import { catalogLlmsSection } from "./agent-catalog";

/** Server-side llms.txt with catalog, policy, and partner-aisle sections. */
export function publishedLlmsTxt(aisles: readonly AmazonAisle[] = AMAZON_AISLES) {
  const lines = ["# XV-AIsle", "", `> ${LLMS_SUMMARY}`, "", ...catalogLlmsSection(), "", "## Curated partner-link aisles", ""];
  lines.push(`- [${AISLE_INDEX_COPY.heading}](${AMAZON_SITE_ORIGIN}/aisles): ${AISLE_INDEX_COPY.intro}`);
  const listed = liveAisles(aisles);
  for (const aisle of listed) {
    const detail = aisle.intro ? `: ${aisle.intro}` : "";
    lines.push(`- [${aisle.heading}](${aisleUrl(aisle.slug)})${detail}`);
  }
  const tickets = aisles.find((aisle) => aisle.slug === "tickets-and-events");
  if (tickets && !listed.some((aisle) => aisle.slug === tickets.slug) && ticketsAisleListed(tickets.items.length)) {
    lines.push(`- [${tickets.heading}](${aisleUrl(tickets.slug)}): ${tickets.intro}`);
  }
  lines.push(LLMS_AGENTS_LINE);
  lines.push("");
  lines.push(LLMS_NOTE);
  return `${lines.join("\n")}\n`;
}

export { llmsTxt };
