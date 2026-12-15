"use client";

import { floridaCountyLabel, floridaDifferingCounties } from "@/lib/florida-tax";

export function CountyField({
  postal,
  county,
  onCounty,
}: {
  postal: string;
  county: string;
  onCounty: (value: string) => void;
}) {
  const choices = floridaDifferingCounties(postal);
  if (choices.length < 2) return null;
  return (
    <label className="product-field">
      County
      <select
        className="h-12 w-full border bg-background px-3 text-base outline-none focus-visible:border-transparent focus-visible:shadow-[var(--glow)]"
        value={county}
        onChange={(event) => onCounty(event.target.value)}
        required
      >
        <option value="">County</option>
        {choices.map((item) => (
          <option key={item} value={item}>
            {floridaCountyLabel(item)}
          </option>
        ))}
      </select>
    </label>
  );
}
