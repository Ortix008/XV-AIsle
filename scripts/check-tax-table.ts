import { FLORIDA_SURTAX_YEAR, isFloridaRateTableStale } from "../src/lib/florida-tax";

const now = new Date();
if (isFloridaRateTableStale(now)) {
  console.warn(
    `WARNING: Florida sales-tax table in src/lib/florida-tax.ts is for ${FLORIDA_SURTAX_YEAR}, which is older than ${now.getUTCFullYear()}. Update it from Form DR-15DSS (https://floridarevenue.com/forms_library/current/dr15dss_26.pdf) and the DOR address files (https://pointmatch.floridarevenue.com/General/AddressFiles.aspx).`,
  );
}
