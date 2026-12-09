/** Official OEHHA symbol. Served as the file under public/, with no recolor. */
export const PROP65_SYMBOL_PATH = "/art/prop65-warning-symbol.svg";

export const PROP65_SYMBOL_ALT = "Warning";

export const PROP65_WARNING_HREF = "https://www.P65Warnings.ca.gov/wood";

export const PROP65_URL_LABEL = "www.P65Warnings.ca.gov/wood";

/**
 * Wordy v1.14. Exact box-label text. No comma after "information".
 * This sentence is the only shopper copy that may say "State of California" or use the P65 URL.
 */
export const PROP65_WARNING_BEFORE_URL =
  "WARNING: Drilling, sawing, sanding or machining wood products can expose you to wood dust, a substance known to the State of California to cause cancer. Avoid inhaling wood dust or use a dust mask or other safeguards for personal protection. For more information go to ";

export const PROP65_WARNING_TEXT = `${PROP65_WARNING_BEFORE_URL}${PROP65_URL_LABEL}.`;

/** Drops one exact warning, including its link target. Any other California line or P65 URL remains. */
export function withoutProp65Exception(text: string) {
  const hrefCount = text.split(PROP65_WARNING_HREF).length - 1;
  if (hrefCount > 1) return text;
  const withoutHref = text.split(PROP65_WARNING_HREF).join("").replace("<strong>WARNING:</strong>", "WARNING:");
  const lead = withoutHref.indexOf(PROP65_WARNING_BEFORE_URL);
  if (lead < 0) return text.split(PROP65_WARNING_TEXT).join("");
  const after = lead + PROP65_WARNING_BEFORE_URL.length;
  const rest = withoutHref.slice(after).replace(/<wbr\s*\/?>/g, "");
  const label = rest.indexOf(PROP65_URL_LABEL);
  if (label < 0 || label > 40) return text;
  return withoutHref.slice(0, lead) + rest.slice(0, label) + rest.slice(label + PROP65_URL_LABEL.length);
}
