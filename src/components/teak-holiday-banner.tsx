import { teakHolidayBannerCopy } from "@/lib/teak-copy";

/** Toggleable Anderson Teak holiday dispatch note. Hidden unless the env flag is on. */
export function TeakHolidayBanner({
  now,
  env,
}: {
  now?: Date;
  env?: string;
}) {
  const copy = teakHolidayBannerCopy(now, env);
  if (!copy) return null;
  return (
    <p className="teak-holiday-banner" role="note" aria-label="Anderson Teak holiday dispatch">
      {copy}
    </p>
  );
}
