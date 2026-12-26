// Functional gate for Print Batch Check: drives every control a visitor uses on the
// deployed site, in Chromium and WebKit, at desktop and phone width, and prints one
// VERIFY_LIVE JSON line. Exit 0 only when every check passed.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
if (!BASE) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase() === "webkit" ? "webkit" : "chromium";
const ROUTES = ["/", "/pricing/", "/privacy/", "/terms/", "/contact/", "/cookies/", "/refund/"];
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "pbc-verify-"));

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const notes = [];

function record(name, ok, detail) {
  controls.push({ name, ok: !!ok, detail: String(detail ?? "").slice(0, 160) });
  if (!ok) notes.push(`FAIL ${name}: ${detail}`);
  return !!ok;
}

function ignoreConsole(text) {
  return /\[Report Only\]|delivered in report-only mode/i.test(text);
}

/** Build a tiny but valid single-page PDF with explicit TrimBox/BleedBox. */
function makePdf({ trim, bleed, width = 612, height = 792 }) {
  const box = (b) => `[${b.join(" ")}]`;
  const parts = [];
  const add = (s) => parts.push(s);
  add(`%PDF-1.4\n`);
  const offsets = [0];
  const objects = [];
  const content = `q 0.8 0.1 0.4 rg 0 0 ${width} ${height} re f Q\n`;
  objects.push(`<< /Type /Catalog /Pages 2 0 R >>`);
  objects.push(`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`);
  objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}]` +
      (trim ? ` /TrimBox ${box(trim)}` : "") +
      (bleed ? ` /BleedBox ${box(bleed)}` : "") +
      ` /Contents 4 0 R /Resources << >> >>`,
  );
  objects.push(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`);
  let out = "%PDF-1.4\n";
  const offs = [0];
  objects.forEach((body, i) => {
    offs.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offs[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const goodPdf = path.join(TMP, "good-letter.pdf");
fs.writeFileSync(goodPdf, makePdf({ trim: [9, 9, 603, 783], bleed: [0, 0, 612, 792] }));
const badPdf = path.join(TMP, "wrong-trim.pdf");
fs.writeFileSync(badPdf, makePdf({ trim: [0, 0, 612, 792], bleed: [0, 0, 612, 792] }));

async function newContext(browser, opts) {
  const ctx = await browser.newContext(opts);
  return ctx;
}

function wire(page, label) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (ignoreConsole(text)) return;
    consoleErrors.push(`${label}: ${text.slice(0, 200)}`);
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE)) return;
    failedRequests.push(`${label}: ${url} ${req.failure()?.errorText || ""}`.slice(0, 200));
  });
  page.on("response", (res) => {
    if (!res.url().startsWith(BASE)) return;
    if (res.status() >= 400) failedRequests.push(`${label}: ${res.status()} ${res.url()}`.slice(0, 200));
  });
  page.on("pageerror", (err) => consoleErrors.push(`${label}: pageerror ${String(err).slice(0, 200)}`));
}

async function loadRoutes(page) {
  for (const route of ROUTES) {
    const res = await page.goto(BASE + route, { waitUntil: "load", timeout: 45000 });
    await page.waitForTimeout(300);
    const okStatus = res && res.status() === 200;
    const h1 = await page.locator("h1").first().textContent().catch(() => "");
    record(`route ${route}`, okStatus && !!(h1 && h1.trim()), `status=${res ? res.status() : "none"} h1=${(h1 || "").trim().slice(0, 60)}`);
    const sw = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      win: window.innerWidth,
    }));
    if (sw.doc > sw.win + 1) overflow.push(`${route} @${sw.win}: scrollWidth ${sw.doc}`);
    const header = await page.locator("header").first().isVisible().catch(() => false);
    const footer = await page.locator("footer").first().isVisible().catch(() => false);
    record(`chrome ${route}`, header && footer, `header=${header} footer=${footer}`);
  }
}

async function runTool(page, label, { phone = false } = {}) {
  await page.goto(BASE + "/", { waitUntil: "load", timeout: 45000 });
  await page.waitForSelector('#pdf-files', { state: "attached", timeout: 15000 });
  const tool = page.locator('[data-capability="batch-pdf-check"]');
  record(`${label}: tool present`, await tool.count() > 0, "tool root");

  // Not-ready primary: aria-disabled and label, no result yet.
  const primary = page.locator("[data-primary-action]").first();
  const idleDisabled = await primary.getAttribute("aria-disabled");
  record(`${label}: not-ready primary`, idleDisabled === "true", `aria-disabled=${idleDisabled}`);

  // Load real PDFs.
  await page.setInputFiles("#pdf-files", [goodPdf, badPdf]);
  await page.waitForSelector("[data-files] li", { timeout: 10000 });
  const fileCount = await page.locator("[data-files] li").count();
  record(`${label}: files listed`, fileCount === 2, `${fileCount} files`);

  const readyDisabled = await primary.getAttribute("aria-disabled");
  record(`${label}: ready primary`, readyDisabled !== "true", `aria-disabled=${readyDisabled}`);

  // Change a setting: units to inches, trim 8.5 x 11, bleed 0.125.
  await page.selectOption("#pdf-units", "in");
  await page.fill("#pdf-trim-w", "8.5");
  await page.fill("#pdf-trim-h", "11");
  await page.fill("#pdf-bleed", "0.125");
  const unitsVal = await page.locator("#pdf-units").inputValue();
  record(`${label}: units select`, unitsVal === "in", `units=${unitsVal}`);

  // Open More options and move the tolerance field.
  await page.locator("details.pbc-more summary").click();
  await page.fill("#pdf-tol", "1");
  const tolVal = await page.locator("#pdf-tol").inputValue();
  record(`${label}: tolerance field`, tolVal === "1", `tol=${tolVal}`);
  await page.locator("details.pbc-more summary").click();

  // Run.
  const t0 = Date.now();
  await primary.click();
  await page.waitForSelector('[data-tool-output][data-state="result"]', { timeout: 120000 });
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  const reportText = await page.locator('[data-result="batch"]').innerText();
  const hasNames = /good-letter\.pdf/.test(reportText) && /wrong-trim\.pdf/.test(reportText);
  const hasBoxes = /TrimBox/.test(reportText) && /BleedBox/.test(reportText);
  record(
    `${label}: result shows both files`,
    hasNames && hasBoxes && /Page 1/.test(reportText),
    `${seconds}s, names=${hasNames} boxes=${hasBoxes}`,
  );

  // Result rows exist per page.
  const rowCount = await page.locator(".pbc-readings > div").count();
  record(`${label}: readings rendered`, rowCount > 0, `${rowCount} reading rows`);

  // Download CSV.
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 20000 }),
    page.locator('[data-download="csv"]').click(),
  ]);
  const dlPath = await download.path();
  const bytes = fs.readFileSync(dlPath);
  const csvText = bytes.toString("utf8");
  const dlName = download.suggestedFilename();
  const dlOk = bytes.length > 0 && /\.csv$/i.test(dlName) && /good-letter\.pdf/.test(csvText);
  downloads.push({ name: `${label}-csv`, ok: dlOk, type: "text/csv", bytes: bytes.length });
  record(`${label}: csv download`, dlOk, `${dlName} ${bytes.length} bytes`);

  // Error state: clear files then run -> error next to control, still allows work.
  await page.locator(".pbc-file-remove").first().click();
  await page.locator(".pbc-file-remove").first().click();
  await page.waitForTimeout(150);
  await primary.click();
  await page.waitForSelector("[data-error]", { timeout: 10000 });
  const errText = (await page.locator("[data-error]").innerText()).trim();
  record(`${label}: empty-run error`, errText.length > 0, errText.slice(0, 60));

  // Invalid trim value produces an error and does not wipe the files.
  await page.setInputFiles("#pdf-files", [goodPdf]);
  await page.waitForSelector("[data-files] li", { timeout: 10000 });
  await page.fill("#pdf-trim-w", "");
  await primary.click();
  await page.waitForTimeout(300);
  const errAfter = (await page.locator("[data-error]").innerText().catch(() => "")).trim();
  record(`${label}: invalid trim error`, errAfter.length > 0, errAfter.slice(0, 60));

  // Desktop first-screen geometry after a successful run.
  if (!phone) {
    await page.fill("#pdf-trim-w", "8.5");
    await primary.click();
    await page.waitForSelector('[data-tool-output][data-state="result"]', { timeout: 120000 });
    await page.waitForTimeout(600);
    const geo = await page.evaluate(() => {
      const vh = window.innerHeight;
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
      };
      return {
        vh,
        tool: rect('[data-capability="batch-pdf-check"]'),
        choose: rect(".pbc-choose"),
        primary: rect("[data-primary-action]"),
        result: rect("[data-result='batch']"),
        download: rect('[data-download="csv"]'),
      };
    });
    const inside = (r) => r && r.bottom <= geo.vh + 2 && r.top >= -2;
    const allIn = inside(geo.tool) && inside(geo.primary) && inside(geo.download) && inside(geo.result);
    record(
      `${label}: first-screen geometry`,
      allIn,
      JSON.stringify(geo),
    );
  }
}

async function contactForm(page, label) {
  await page.goto(BASE + "/contact/", { waitUntil: "load", timeout: 45000 });
  const form = page.locator("form[data-shipsite-contact]");
  await form.waitFor({ timeout: 10000 });
  await page.fill('form[data-shipsite-contact] input[name="email"]', "visitor@example.com");
  await page.fill('form[data-shipsite-contact] textarea[name="message"]', "Batch check question from the live verification run.");
  const status = page.locator("[data-shipsite-status]");
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector("[data-shipsite-status]");
      return el && el.textContent && el.textContent.trim().length > 0;
    },
    undefined,
    { timeout: 20000 },
  );
  const text = ((await status.textContent()) || "").trim();
  record(`${label}: contact form status`, text.length > 8, text.slice(0, 100));
}

async function run() {
  const launcher = BROWSER === "webkit" ? webkit : chromium;
  const browser = await launcher.launch({ headless: true });
  try {
    // Desktop pass at 1440x900
    const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    wire(page, `${BROWSER}-desktop`);
    await loadRoutes(page);
    await runTool(page, `${BROWSER}-desktop`);
    await contactForm(page, `${BROWSER}-desktop`);
    await ctx.close();

    // Phone pass at 390x844 (Chromium only, without WebGPU)
    if (BROWSER === "chromium") {
      const pctx = await newContext(browser, {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      await pctx.addInitScript(() => {
        try {
          delete Navigator.prototype.gpu;
        } catch {}
      });
      const ppage = await pctx.newPage();
      wire(ppage, "chromium-phone");
      for (const route of ROUTES) {
        const res = await ppage.goto(BASE + route, { waitUntil: "load", timeout: 45000 });
        await ppage.waitForTimeout(250);
        const sw = await ppage.evaluate(() => ({
          doc: document.documentElement.scrollWidth,
          win: window.innerWidth,
        }));
        if (sw.doc > sw.win + 1) overflow.push(`${route} @390: scrollWidth ${sw.doc}`);
        record(`phone route ${route}`, res && res.status() === 200, `status=${res ? res.status() : "none"}`);
      }
      await runTool(ppage, "chromium-phone", { phone: true });
      await pctx.close();
    }
  } finally {
    await browser.close();
  }

  const allOk =
    controls.every((c) => c.ok) &&
    downloads.every((d) => d.ok) &&
    overflow.length === 0 &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0;
  const summary = {
    controls,
    downloads,
    overflow,
    consoleErrors,
    failedRequests,
  };
  console.log("VERIFY_LIVE " + JSON.stringify(summary));
  if (!allOk) {
    for (const n of notes) console.error(n);
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("verify-live crashed:", err && err.stack ? err.stack : String(err));
  try {
    console.log(
      "VERIFY_LIVE " +
        JSON.stringify({
          controls,
          downloads,
          overflow,
          consoleErrors: [...consoleErrors, String(err && err.message ? err.message : err)],
          failedRequests,
        }),
    );
  } catch {}
  process.exit(1);
});
