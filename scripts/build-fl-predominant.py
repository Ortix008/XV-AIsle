#!/usr/bin/env python3
"""Build src/lib/florida-zip-predominant.ts from the Florida DOR statewide address file.

Source page: https://pointmatch.floridarevenue.com/General/AddressFiles.aspx
File: StateWide_2026-07-01.zip (Download the Entire State, effective date 2026-07-01).
The raw zip is not committed. Pass its path:

  python3 scripts/build-fl-predominant.py /path/to/StateWide_2026-07-01.zip

For each ZIP, addresses are counted per COUNTY. A ZIP in more than one county
gets the county with the most addresses. A tie takes the alphabetical county name.
ZIPs outside the USPS Florida range 320–349 are left out, matching florida-zips.ts.
"""

import csv
import io
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "lib" / "florida-zip-predominant.ts"


def predominant(counts: dict[str, int]) -> str:
    winner = ""
    best = -1
    for county in sorted(counts):
        total = counts[county]
        if total > best:
            best = total
            winner = county
    return winner


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 scripts/build-fl-predominant.py StateWide_2026-07-01.zip")
    source = Path(sys.argv[1])
    if not source.is_file():
        raise SystemExit(f"address file not found: {source}")
    counts: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    with zipfile.ZipFile(source) as archive:
        for name in archive.namelist():
            if not name.lower().endswith(".csv"):
                continue
            with archive.open(name) as raw:
                text = io.TextIOWrapper(raw, encoding="utf-8", newline="")
                for row in csv.DictReader(text):
                    zip_code = (row.get("ZIP") or "").strip()
                    county = (row.get("COUNTY") or "").strip().upper()
                    if len(zip_code) == 5 and zip_code.isdigit() and county:
                        counts[zip_code][county] += 1
    chosen: dict[str, str] = {}
    for zip_code in sorted(counts):
        prefix = int(zip_code[:3])
        if prefix < 320 or prefix > 349:
            continue
        if len(counts[zip_code]) < 2:
            continue
        chosen[zip_code] = predominant(counts[zip_code])
    lines = [
        "/** Predominant county for each ZIP that the Florida DOR address file lists in more than one county.",
        " * Built by scripts/build-fl-predominant.py from StateWide_2026-07-01.zip.",
        " * Source page: https://pointmatch.floridarevenue.com/General/AddressFiles.aspx",
        " * Effective date 2026-07-01. Each value is the COUNTY with the most address rows.",
        " * Ties use the alphabetical county name. The raw address file is not in the repo.",
        " */",
        "",
        "export const FLORIDA_ZIP_PREDOMINANT: Record<string, string> = {",
    ]
    for zip_code, county in chosen.items():
        lines.append(f'  "{zip_code}": "{county}",')
    lines.append("};")
    lines.append("")
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {len(chosen)} zips to {OUT}")


if __name__ == "__main__":
    main()
