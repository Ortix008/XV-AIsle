import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const MAP_CENTS = [35400, 30000, 15000, 18000, 20000, 30700, 37500, 34500, 17500, 25000, 32000];
const NEEDLES = [
  "mapCents",
  "KC-053",
  "BCA-055",
  "Hidden SKU",
  "days after you pay",
  ...MAP_CENTS.map(String),
  ...MAP_CENTS.map((cents) => (cents / 100).toFixed(2)),
];

function files(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...files(path));
    else if (name.endsWith(".js")) found.push(path);
  }
  return found;
}

const root = join(process.cwd(), ".next", "static");
const js = files(root);
let failed = false;
for (const file of js) {
  const text = readFileSync(file, "utf8");
  for (const needle of NEEDLES) {
    const pattern = new RegExp(`(?<![\\d.])${needle.replace(".", "\\.")}(?!\\d)`);
    if (pattern.test(text)) {
      console.error(`${file} contains ${needle}`);
      failed = true;
    }
  }
}
if (failed) process.exit(1);
console.log(`client bundle price check ok (${js.length} files)`);
