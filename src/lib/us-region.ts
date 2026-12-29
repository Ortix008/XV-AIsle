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

function collapse(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

/** The whole field is a state name, "Fla.", "Washington DC", or a 2-letter code. A longer string does not match. */
export function usStateCode(value: string) {
  const tokens = tokensOf(value);
  if (tokens.length === 0) return null;
  const named = US_STATE_NAMES[tokens.join(" ")];
  if (named) return named;
  if (tokens.length === 1) {
    const code = tokens[0].toUpperCase();
    if (code.length === 2 && US_STATE_CODES.has(code)) return code;
  }
  return null;
}

/** "W.V.", "N.Y.", "F.L." — initials with dots, not a name inside a city. */
function dottedStateCode(value: string) {
  const compact = value.trim().toUpperCase().replace(/\s+/g, "");
  const match = /^([A-Z])\.([A-Z])\.?$/.exec(compact);
  if (!match) return null;
  const code = `${match[1]}${match[2]}`;
  return US_STATE_CODES.has(code) ? code : null;
}

/** A trailing 2-letter USPS code only. "Orlando, FL" and "Port Washington NY" qualify. "Port Washington" does not. */
function splitTrailingCode(value: string) {
  const trimmed = collapse(value);
  const match = /^(.*\S)[,\s]+([A-Za-z]{2})\.?$/.exec(trimmed);
  if (!match) return null;
  const code = match[2].toUpperCase();
  if (!US_STATE_CODES.has(code)) return null;
  const city = match[1].replace(/[,\s]+$/g, "");
  if (!city) return null;
  return { city, code };
}

/**
 * USPS 3-digit prefixes that belong to one state. Gaps and military ranges are unknown,
 * so they never override what the shopper typed.
 */
export function zipRegionCode(postal: string) {
  return stateFromZip(postal);
}

function stateFromZip(postal: string) {
  const digits = postal.trim().replace(/[\s-]/g, "");
  if (!/^\d{5}(?:\d{4})?$/.test(digits)) return null;
  const prefix = Number(digits.slice(0, 3));
  const ranges: Array<[number, number, string]> = [
    [100, 149, "NY"],
    [200, 205, "DC"],
    [206, 219, "MD"],
    [220, 246, "VA"],
    [247, 268, "WV"],
    [270, 289, "NC"],
    [290, 299, "SC"],
    [300, 319, "GA"],
    [320, 349, "FL"],
    [350, 369, "AL"],
    [370, 385, "TN"],
    [386, 397, "MS"],
    [400, 427, "KY"],
    [430, 459, "OH"],
    [460, 479, "IN"],
    [480, 499, "MI"],
    [500, 528, "IA"],
    [530, 549, "WI"],
    [550, 567, "MN"],
    [570, 577, "SD"],
    [580, 588, "ND"],
    [590, 599, "MT"],
    [600, 629, "IL"],
    [630, 658, "MO"],
    [660, 679, "KS"],
    [680, 693, "NE"],
    [700, 714, "LA"],
    [716, 729, "AR"],
    [730, 749, "OK"],
    [750, 799, "TX"],
    [800, 816, "CO"],
    [820, 831, "WY"],
    [832, 838, "ID"],
    [840, 847, "UT"],
    [850, 865, "AZ"],
    [870, 884, "NM"],
    [889, 898, "NV"],
    [900, 961, "CA"],
    [967, 968, "HI"],
    [970, 979, "OR"],
    [980, 994, "WA"],
    [995, 999, "AK"],
  ];
  for (const [start, end, code] of ranges) {
    if (prefix >= start && prefix <= end) return code;
  }
  return null;
}

/**
 * Save a 2-letter region when the whole region field is a state, or when a 2-letter
 * code trails the city or the region ("Orlando FL", "Orlando, FL"). A trailing state
 * name is not split off. When the ZIP belongs to a different state, the typed city
 * and region are kept: the Florida tax check already refuses that mismatch instead of
 * substituting the ZIP's state.
 */
export function normalizeUsShipPlace(city: string, region: string, postal = "") {
  const cityTrimmed = collapse(city);
  const regionTrimmed = collapse(region);
  const zipState = stateFromZip(postal);
  const unchanged = { city: cityTrimmed, region: regionTrimmed };

  const dotted = dottedStateCode(regionTrimmed);
  if (dotted) {
    if (zipState !== dotted) return unchanged;
    const cityCode = splitTrailingCode(cityTrimmed);
    if (cityCode && cityCode.code === dotted) return { city: cityCode.city, region: dotted };
    return { city: cityTrimmed, region: dotted };
  }

  const regionWhole = usStateCode(regionTrimmed);
  const regionTrail = regionWhole ? null : splitTrailingCode(regionTrimmed);
  const regionCode = regionWhole ?? regionTrail?.code ?? null;
  const cityTrail = splitTrailingCode(cityTrimmed);
  let next = unchanged;
  if (cityTrail && (regionCode == null || regionCode === cityTrail.code)) {
    next = { city: cityTrail.city, region: cityTrail.code };
  } else if (regionCode) {
    next = { city: cityTrimmed, region: regionCode };
  }
  if (zipState && US_STATE_CODES.has(next.region) && zipState !== next.region) return unchanged;
  return next;
}
