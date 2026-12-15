// Real-browser overflow check (APP-15). jsdom has no layout, so a page that grows wider than the
// screen is invisible to the unit tests. This script drives the built app in Chrome and fails when
// the page scrolls sideways (scrollWidth > clientWidth) at 1280 and 390 px, on the board, with the
// detail drawer open and with the reset confirm dialog open, in the light theme (Khaki) and the
// dark theme (Graphite).
//
// Runs in CI as the `e2e` job in .github/workflows/deploy.yml (the runner's Chrome), and locally with:
//   npm run build && npm run e2e
// It starts `vite preview` on the existing build itself and stops it at the end, also on failure.
// Needs a Chrome binary (CHROME, default /usr/bin/google-chrome). APP_URL skips starting the server.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const PORT = 4173;
const URL_ = process.env.APP_URL ?? `http://127.0.0.1:${PORT}/`;
const WIDTHS = [1280, 390];
// Khaki is the light theme, Graphite a dark one.
const THEMES = ["khaki", "graphite"];
const THEME_KEY = "applicant-pipeline.v1.theme";

let server;
function stopServer() {
  if (server && server.exitCode === null) {
    // npx may hand the signal on late, so stop the whole process group.
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}
process.on("exit", stopServer);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));

async function ensureServer() {
  if (process.env.APP_URL) return;
  server = spawn(
    "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { detached: true, stdio: "ignore" },
  );
  let up = false;
  for (let i = 0; i < 50 && !up; i += 1) {
    try {
      up = (await fetch(URL_)).ok;
    } catch {
      up = false;
    }
    if (!up) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!up) {
    console.error(`vite preview did not start on ${URL_}. Run npm run build first.`);
    process.exit(1);
  }
}

await ensureServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const problems = [];
let checks = 0;

async function check(page, label) {
  checks += 1;
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (scrollWidth > clientWidth) {
    problems.push(`${label}: scrollWidth ${scrollWidth} > clientWidth ${clientWidth}`);
  }
}

async function run(theme, width) {
  const where = `${theme}-${width}`;
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [THEME_KEY, JSON.stringify(theme)],
  );
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`${where}: pageerror ${error.message}`));
  await page.goto(URL_, { waitUntil: "networkidle" });
  if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== theme) {
    problems.push(`${where}: theme not applied`);
  }

  await check(page, `${where} board`);

  await page
    .getByRole("button", { name: /^View / })
    .first()
    .click();
  await page.getByRole("dialog").first().waitFor();
  await check(page, `${where} detail drawer`);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").first().waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("dialog").first().waitFor();
  await check(page, `${where} confirm dialog`);
  await context.close();
}

try {
  for (const width of WIDTHS) for (const theme of THEMES) await run(theme, width);
} finally {
  await browser.close();
}
console.log(`${checks} overflow checks (${WIDTHS.join(", ")} px, ${THEMES.join("/")})`);
console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "e2e: no overflow");
process.exit(problems.length ? 1 : 0);
