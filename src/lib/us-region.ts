/** USPS abbreviations, including DC and territories the store already recognizes. */
const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM",
  "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
  "WV", "WI", "WY", "PR", "VI", "GU", "AS", "MP",
]);

/** Lowercase name or common abbreviation to a 2-letter code. Longer names are matched first. */
const US_STATE_NAMES: Record<string, string> = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  "district of columbia": "DC",
  "washington dc": "DC",
  "washington d c": "DC",
  florida: "FL",
  fla: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
  "puerto rico": "PR",
  guam: "GU",
  "american samoa": "AS",
  "us virgin islands": "VI",
  "u s virgin islands": "VI",
  "virgin islands": "VI",
};

const NAME_PHRASES = Object.keys(US_STATE_NAMES).sort((left, right) => right.length - left.length);

function tokensOf(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function codeForTokens(tokens: string[]) {
  if (tokens.length === 0) return null;
  const phrase = tokens.join(" ");
  const named = US_STATE_NAMES[phrase];
  if (named) return named;
  const last = tokens[tokens.length - 1] ?? "";
  if (last.length === 2 && US_STATE_CODES.has(last.toUpperCase())) return last.toUpperCase();
  return null;
}

/** A state code when the whole value is a name, abbreviation, or code. Trailing code counts too. */
export function usStateCode(value: string) {
  const tokens = tokensOf(value);
  const whole = codeForTokens(tokens);
  if (whole && (tokens.length === 1 || US_STATE_NAMES[tokens.join(" ")])) return whole;
  if (tokens.length === 0) return null;
  for (let start = 0; start < tokens.length; start += 1) {
    const slice = tokens.slice(start);
    const named = US_STATE_NAMES[slice.join(" ")];
    if (named && start > 0) return named;
  }
  const last = tokens[tokens.length - 1] ?? "";
  if (last.length === 2 && US_STATE_CODES.has(last.toUpperCase())) return last.toUpperCase();
  return null;
}

/**
 * Drop a trailing state from the city. Two-letter codes always qualify.
 * A full name is removed only when another word remains, so "Washington" alone stays a city.
 * "Port Washington" is left alone: Washington is a city ending, not a pasted state code.
 */
function cityWithoutTrailingState(city: string, code: string) {
  const original = city.trim().replace(/\s+/g, " ");
  const tokens = tokensOf(original);
  if (tokens.length < 2) return original;
  const last = tokens[tokens.length - 1] ?? "";
  if (last.length === 2 && last.toUpperCase() === code) {
    const kept = original.split(/\s+/).slice(0, -1).join(" ");
    return kept || original;
  }
  if (code === "WA") return original;
  for (const phrase of NAME_PHRASES) {
    if (US_STATE_NAMES[phrase] !== code) continue;
    const parts = phrase.split(" ");
    if (parts.length >= tokens.length) continue;
    const tail = tokens.slice(-parts.length).join(" ");
    if (tail !== phrase) continue;
    const kept = original.split(/\s+/).slice(0, -parts.length).join(" ");
    return kept || original;
  }
  return original;
}

/**
 * Save a 2-letter region. A state typed into the city ("Orlando FL") is lifted out
 * and the city keeps the place name. A state pasted into the region ("Orlando FL")
 * does not replace the city.
 */
export function normalizeUsShipPlace(city: string, region: string) {
  const cityTrimmed = city.trim().replace(/\s+/g, " ");
  const regionCode = usStateCode(region);
  const cityTokens = tokensOf(cityTrimmed);
  const cityCode = cityTokens.length >= 2 ? usStateCode(cityTokens.slice(1).join(" ")) ?? usStateCode(cityTrimmed) : null;
  const cityIsPlacePlusState = cityCode != null && usStateCode(cityTokens[0] ?? "") == null;
  if (cityIsPlacePlusState && cityCode && (regionCode == null || regionCode === cityCode)) {
    return { city: cityWithoutTrailingState(cityTrimmed, cityCode), region: cityCode };
  }
  if (regionCode) return { city: cityTrimmed, region: regionCode };
  return { city: cityTrimmed, region: region.trim() };
}
