"use client";

import { floridaCountyLabel, floridaZipCounties, isFloridaRegion } from "@/lib/florida-tax";

export function FloridaCountyField({
  region,
  postal,
  county,
  onCounty,
  className,
}: {
  region: string;
  postal: string;
  county: string;
  onCounty: (value: string) => void;
  className?: string;
}) {
  if (!isFloridaRegion(region)) return null;
  const choices = floridaZipCounties(postal);
  if (choices.length < 2) return null;
  return (
    <label>
      County
      <select className={className} value={county} onChange={(event) => onCounty(event.target.value)} required>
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
