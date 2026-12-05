import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const chosen = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(chosen));
    });
  });
}

let port = 0;
let debugPort = 0;
const width = 390;
const dbPath = join(mkdtempSync(join(tmpdir(), "xv-overflow-")), "store.sqlite");
process.env.DATABASE_PATH = dbPath;
delete process.env.DEMO_SEED;

async function main() {
port = await freePort();
debugPort = await freePort();
const { getDb } = await import("../src/lib/server/db");
const database = getDb();
const account = database.prepare("SELECT id FROM accounts LIMIT 1").get() as { id: string } | undefined;
if (!account) throw new Error("the overflow check has no store account");
getDb()
  .prepare(
    `INSERT INTO listings (
       product_id, account_id, sku, title, description, price_cents, image,
       supplier_name, supplier_origin, ship_days_min, ship_days_max, published,
       hidden_from_shop, kind, ships_from, supplier_us_confirmed
     ) VALUES (
       'overflow-pan', ?, 'PAN', 'Overflow pan', 'A pan for the width check.', 2000, '/anderson/KC-033-800.webp',
       'Northwharf Goods', 'United States', 2, 4, 1,
       0, 'single', 'United States', 1
     )`,
  )
  .run(account.id);
database.close();

const children: ChildProcess[] = [];

function stop() {
  for (const child of children) {
    if (child.pid) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }
  }
}

let serverLog = "";
const server = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    DATABASE_PATH: dbPath,
    APP_URL: `http://127.0.0.1:${port}`,
    SUPPORT_EMAIL: "help@example.com",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
server.stdout?.on("data", (chunk: Buffer) => {
  serverLog = `${serverLog}${chunk.toString()}`.slice(-2000);
});
server.stderr?.on("data", (chunk: Buffer) => {
  serverLog = `${serverLog}${chunk.toString()}`.slice(-2000);
});
children.push(server);

function browserBin() {
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    try {
      execFileSync("which", [name], { stdio: "ignore" });
      return name;
    } catch {
      continue;
    }
  }
  execFileSync("curl", ["-fsSL", "-o", "/tmp/google-chrome.deb", "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"], {
    stdio: "inherit",
  });
  execFileSync("sudo", ["apt-get", "install", "-y", "/tmp/google-chrome.deb"], { stdio: "inherit" });
  return "google-chrome";
}

let chromeLog = "";
const chromeBin = browserBin();
const chromeArgs = [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--no-first-run",
  "--disable-extensions",
  "--remote-allow-origins=*",
  "--remote-debugging-address=127.0.0.1",
  `--remote-debugging-port=${debugPort}`,
  "--window-size=390,844",
  "about:blank",
];

function startChrome() {
  const child = spawn(chromeBin, chromeArgs, { stdio: ["ignore", "ignore", "pipe"], detached: true });
  child.stderr?.on("data", (chunk: Buffer) => {
    chromeLog = `${chromeLog}${chunk.toString()}`.slice(-2000);
  });
  child.on("exit", (code) => {
    chromeLog = `${chromeLog}\nchrome exited ${code ?? "unknown"}`.slice(-2000);
  });
  children.push(child);
  return child;
}

let chrome = startChrome();

async function ready(url: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok || response.status === 404) return;
    } catch {
      await delay(500);
    }
  }
  throw new Error(`nothing answered ${url}\n${serverLog}\n${chromeLog}`);
}

type Cdp = { send: (method: string, params?: object) => Promise<unknown>; close: () => void };

function connect(url: string): Promise<Cdp> {
  const ws = new WebSocket(url);
  let next = 0;
  const waiters = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  return new Promise((resolve, reject) => {
    ws.addEventListener("open", () => {
      resolve({
        send(method, params) {
          const id = ++next;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((done, fail) => waiters.set(id, { resolve: done, reject: fail }));
        },
        close() {
          ws.close();
        },
      });
    });
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: { message: string } };
      if (message.id == null) return;
      const waiter = waiters.get(message.id);
      if (!waiter) return;
      waiters.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message));
      else waiter.resolve(message.result);
    });
    ws.addEventListener("error", () => reject(new Error("chrome debugging socket failed")));
  });
}

async function measure(path: string) {
  const created = (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}${path}`)}`, {
    method: "PUT",
    signal: AbortSignal.timeout(5000),
  }).then((response) => response.json())) as { webSocketDebuggerUrl: string };
  const cdp = await connect(created.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}${path}` });
  await delay(800);
  const result = (await cdp.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const limit = ${width};
      const bad = [];
      for (const el of document.querySelectorAll("*")) {
        const box = el.getBoundingClientRect();
        if (box.width === 0 && box.height === 0) continue;
        if (box.right > limit + 0.5) bad.push((el.className && String(el.className)) || el.tagName);
      }
      return { scroll: document.documentElement.scrollWidth, bad: bad.slice(0, 6), count: bad.length, title: document.title };
    })()`,
  })) as { result: { value: { scroll: number; bad: string[]; count: number; title: string } } };
  cdp.close();
  return result.result.value;
}

try {
  await ready(`http://127.0.0.1:${port}/shop/KC-033`);
  try {
    await ready(`http://127.0.0.1:${debugPort}/json/version`);
  } catch {
    chrome.kill("SIGKILL");
    chrome = startChrome();
    await ready(`http://127.0.0.1:${debugPort}/json/version`);
  }
  for (const path of ["/shop/KC-033", "/shop/overflow-pan"]) {
    const page = await measure(path);
    if (page.title.includes("404") || page.scroll === 0) throw new Error(`${path} did not render`);
    if (page.scroll > width || page.count > 0) {
      throw new Error(`${path} overflows 390 (scroll ${page.scroll}, ${page.count} elements: ${page.bad.join(", ")})`);
    }
    console.log(`${path} fits in 390`);
  }
  console.log("shop overflow check ok");
} finally {
  stop();
}
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
