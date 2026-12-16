import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const NEEDLES = ["printify", "printful", "faire"];

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...filesUnder(path));
    else found.push(path);
  }
  return found;
}

const roots = [join(process.cwd(), ".next", "static"), join(process.cwd(), ".next", "server", "app", "aisles")];
if (!existsSync(roots[0])) {
  console.error("supplier bundle check needs .next/static from next build");
  process.exit(1);
}

let hits = 0;
for (const root of roots) {
  for (const file of filesUnder(root)) {
    const text = readFileSync(file, "utf8").toLowerCase();
    for (const needle of NEEDLES) {
      if (text.includes(needle)) {
        hits += 1;
        console.error(`${file} contains ${needle}`);
      }
    }
  }
}

if (hits > 0) {
  console.error(`supplier names in the shopper build: ${hits}`);
  process.exit(1);
}

console.log("supplier bundle check ok");
