import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AboutPage from "@/app/about/page";
import { MissionValues } from "@/components/mission-values";
import { MISSION, VISION } from "./mission-vision";

function renderedCopy(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

const STALE = [
  ["Great businesses", "shouldn't depend"].join(" "),
  ["XV-AIsle is building toward a", "trusted marketplace"].join(" "),
  ["We believe in the American dream:", "where you come from"].join(" "),
  ["We believe in the American dream,", "and we're building"].join(" "),
  ["Make buying practical US goods", "simple and honest."].join(" "),
] as const;

const SCAN_ROOTS = ["src", "public", "scripts"] as const;
const SCAN_FILES = ["MISSION.md", "README.md"] as const;
const SKIP_DIRS = new Set(["node_modules", ".next", "test-results"]);

function walkFiles(dir: string, files: string[]) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walkFiles(path, files);
      continue;
    }
    files.push(path);
  }
}

function repoTextFiles() {
  const files: string[] = [];
  for (const root of SCAN_ROOTS) {
    walkFiles(join(process.cwd(), root), files);
  }
  for (const name of SCAN_FILES) {
    files.push(join(process.cwd(), name));
  }
  return files;
}

describe("shared Mission and Vision", () => {
  it("renders OUR MISSION on the homepage and both statements on /about", () => {
    const home = renderToStaticMarkup(createElement(MissionValues));
    const about = renderToStaticMarkup(createElement(AboutPage));
    assert.equal(MISSION.startsWith("We believe in the American dream."), true);
    assert.equal(VISION.startsWith("Where you come from shouldn't decide how far you go."), true);
    assert.equal(home.includes("Our mission"), true);
    assert.equal(home.includes(renderedCopy(MISSION)), true);
    assert.equal(home.includes("Our vision"), false);
    assert.equal(home.includes("OUR VISION"), false);
    assert.equal(home.includes(renderedCopy(VISION)), false);
    assert.equal(home.includes(VISION), false);
    assert.equal(home.includes('href="/about"'), false);
    assert.equal(home.includes("href='/about'"), false);
    assert.equal(about.includes(renderedCopy(MISSION)), true);
    assert.equal(about.includes(renderedCopy(VISION)), true);
    for (const stale of STALE) {
      assert.equal(home.includes(stale), false, stale);
      assert.equal(about.includes(stale), false, stale);
      assert.equal(home.includes(renderedCopy(stale)), false, stale);
      assert.equal(about.includes(renderedCopy(stale)), false, stale);
    }
  });

  it("keeps homepage Mission and About Mission and Vision sourced from the shared constant", () => {
    const homeSource = readFileSync(join(process.cwd(), "src/components/mission-values.tsx"), "utf8");
    const aboutSource = readFileSync(join(process.cwd(), "src/app/about/page.tsx"), "utf8");
    const shared = readFileSync(join(process.cwd(), "src/lib/mission-vision.ts"), "utf8");
    assert.equal(shared.includes(MISSION), true);
    assert.equal(shared.includes(VISION), true);
    assert.equal(homeSource.includes('from "@/lib/mission-vision"'), true);
    assert.equal(aboutSource.includes('from "@/lib/mission-vision"'), true);
    assert.equal(homeSource.includes("MISSION"), true);
    assert.equal(homeSource.includes("VISION"), false);
    assert.equal(homeSource.includes("Our vision"), false);
    assert.equal(homeSource.includes("/about"), false);
    assert.equal(aboutSource.includes("MISSION"), true);
    assert.equal(aboutSource.includes("VISION"), true);
    assert.equal(homeSource.includes(MISSION), false);
    assert.equal(aboutSource.includes(MISSION), false);
    assert.equal(aboutSource.includes(VISION), false);
  });

  it("leaves no stale Mission or Vision copy in the repo", () => {
    for (const file of repoTextFiles()) {
      let text = "";
      try {
        text = readFileSync(file, "utf8");
      } catch {
        continue;
      }
      for (const stale of STALE) {
        assert.equal(text.includes(stale), false, `${file} still has ${stale}`);
      }
    }
  });
});
