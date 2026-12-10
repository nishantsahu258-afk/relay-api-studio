/**
 * Relay end-to-end smoke test.
 *
 * Drives the real UI in headless Chrome and asserts the full product loop:
 *   signup → nested folders → proxied request → analytics charts →
 *   SSE webhook capture → multi-rule mock probe → workspace switch →
 *   reload persistence.
 *
 * Prerequisites: backend on :5000 and `next dev` on :3000 must already be
 * running. Usage:
 *
 *   cd frontend
 *   npm run test:e2e
 *
 * Screenshots land in ../e2e-screenshots. Set CHROME_PATH to override browser
 * detection, or APP_URL / API_URL to point at other hosts.
 */

const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const APP_URL = process.env.APP_URL || "http://localhost:3000";
const API_URL = process.env.API_URL || "http://localhost:5000";
const SHOT_DIR = process.env.SHOT_DIR
  ? path.resolve(process.env.SHOT_DIR)
  : path.resolve(__dirname, "..", "..", "e2e-screenshots");

const CHROME =
  (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)
    ? process.env.CHROME_PATH
    : null) ||
  [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((candidate) => fs.existsSync(candidate));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(url, timeoutMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await sleep(1000);
  }
  throw new Error(`Server not ready: ${url}`);
}

async function clickText(page, text) {
  const clicked = await page.evaluate((needle) => {
    const elements = [...document.querySelectorAll("button, a")];
    const target = elements.find((element) =>
      (element.textContent || "").trim().toLowerCase().includes(needle.toLowerCase())
    );
    if (target) {
      target.click();
      return true;
    }
    return false;
  }, text);
  if (!clicked) throw new Error(`Could not find clickable text: ${text}`);
  await sleep(250);
}

/** React-controlled inputs need a native setter + input event, not page.type. */
async function typeInto(page, selector, value) {
  await page.waitForSelector(selector, { timeout: 10000 });
  await page.evaluate(
    (sel, val) => {
      const input = document.querySelector(sel);
      const prototype =
        input instanceof HTMLTextAreaElement
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, "value").set;
      setter.call(input, val);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    selector,
    value
  );
}

const shot = (page, name) =>
  page.screenshot({ path: path.join(SHOT_DIR, name) });

async function main() {
  if (!CHROME) {
    throw new Error(
      "No Chrome/Edge binary found. Set CHROME_PATH to your browser executable."
    );
  }
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  await waitForServer(`${API_URL}/api/health`);
  await waitForServer(APP_URL);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--window-size=1440,900"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  const steps = [];
  const mark = (name) => {
    steps.push(name);
    console.log(`✓ ${name}`);
  };

  await page.goto(APP_URL, { waitUntil: "networkidle2" });
  await page.waitForSelector('input[type="email"]', { timeout: 30000 });
  mark("login screen rendered");

  await clickText(page, "New here? Create an account");
  await page.waitForSelector('input[autocomplete="name"]');
  await typeInto(page, 'input[autocomplete="name"]', "E2E Operator");
  await typeInto(page, 'input[autocomplete="email"]', `e2e-${Date.now()}@relay.dev`);
  await typeInto(page, 'input[autocomplete="new-password"]', "relay-pass-2026");
  mark("signup form filled");

  await page.evaluate(() => document.querySelector("form").requestSubmit());
  await page.waitForFunction(
    () => document.body.innerText.toLowerCase().includes("my app"),
    { timeout: 30000 }
  );
  mark("signup created remote session and workspace");
  await shot(page, "e2e-01-workbench.png");

  // Nested folder tree in the seeded Auth collection.
  await clickText(page, "Auth & Users");
  await sleep(300);
  const folderVisible = await page.evaluate(() =>
    document.body.innerText.includes("Sessions")
  );
  if (!folderVisible) throw new Error("Seeded folder did not render");
  mark("nested folders render in explorer");

  // Execute a proxied request twice so the analytics panels have data.
  await clickText(page, "List Customers");
  await sleep(500);
  for (let i = 0; i < 2; i += 1) {
    await clickText(page, "Send");
    await sleep(2500);
  }
  const sentOk = await page.evaluate(() => document.body.innerText.includes("200"));
  if (!sentOk) throw new Error("Request did not return a 200 response");
  mark("proxied request executed (200)");

  await page.click('button[aria-label="Execution Ledger"]');
  await sleep(800);
  const charts = await page.evaluate(
    () => document.querySelectorAll("svg.recharts-surface").length
  );
  if (charts < 2) throw new Error(`Expected 2 Recharts surfaces, saw ${charts}`);
  mark("history ledger renders latency + status charts");
  await shot(page, "e2e-02-history.png");

  // Webhook studio: simulate an event into the demo endpoint.
  await page.click('button[aria-label="Webhook Ingress"]');
  await sleep(800);
  await clickText(page, "Simulate event");
  await page.waitForFunction(
    () => document.body.innerText.includes("relay-studio"),
    { timeout: 15000 }
  );
  mark("SSE captured a simulated webhook");

  // Create a persistent endpoint with a multi-rule set.
  await page.click('button[aria-label="New mock endpoint"]');
  await page.waitForSelector('input[placeholder="e.g. Checkout ingress"]');
  await page.type('input[placeholder="e.g. Checkout ingress"]', "E2E ingress");
  await clickText(page, "Generate endpoint");
  await page.waitForFunction(
    () => document.body.innerText.toLowerCase().includes("e2e ingress"),
    { timeout: 20000 }
  );
  mark("created a persistent mock endpoint");

  // Add a second rule, make it the failure rule, arm and probe it.
  await clickText(page, "rule");
  await sleep(300);
  await typeInto(page, 'input[placeholder="rate-limit"]', "fail");
  await typeInto(page, 'input[type="number"][min="100"]', "503");
  await clickText(page, "Arm rules");
  await sleep(1200);
  await clickText(page, "Probe");
  await sleep(5000);
  const probeText = await page.evaluate(() => document.body.innerText);
  if (!/probe\s+503/i.test(probeText)) {
    throw new Error("Probe did not return 503");
  }
  mark("multi-rule endpoint armed and probed (503)");
  await shot(page, "e2e-03-webhooks.png");

  // Workspace management through the operator menu.
  await page.click('button[aria-label="Operator menu"]');
  await sleep(300);
  await clickText(page, "New workspace");
  await page.waitForSelector('input[placeholder="e.g. Payments platform"]');
  await page.type('input[placeholder="e.g. Payments platform"]', "Second workspace");
  await clickText(page, "Create workspace");
  await page.waitForFunction(
    () => document.body.innerText.toLowerCase().includes("second workspace"),
    { timeout: 20000 }
  );
  mark("created and switched to a second workspace");

  await page.click('button[aria-label="Settings"]');
  await sleep(800);
  const workspaceSection = await page.evaluate(() =>
    document.body.innerText.includes("Workspaces")
  );
  if (!workspaceSection) throw new Error("Settings workspace section missing");
  await shot(page, "e2e-04-settings.png");
  mark("settings shows workspace management");

  // Reload: session, workspace and collections restore from the backend.
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForFunction(
    () => document.body.innerText.toLowerCase().includes("second workspace"),
    { timeout: 30000 }
  );
  mark("reload restored the remote workspace");

  const meaningfulErrors = errors.filter(
    (error) =>
      !error.includes("favicon") &&
      !error.includes("Download the React DevTools") &&
      !error.includes("Failed to load resource: the server responded with a status of 404")
  );

  console.log(JSON.stringify({ steps, errors: meaningfulErrors }, null, 2));
  await browser.close();
  if (meaningfulErrors.length > 0) process.exit(2);
}

main().catch((error) => {
  console.error("E2E FAILED:", error.message);
  process.exit(1);
});
