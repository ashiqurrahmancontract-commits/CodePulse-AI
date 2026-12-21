/**
 * Verifies the live generation flow in the browser against the mock backend
 * (port 8001), which forces a genuine self-heal round trip.
 */

import puppeteer from "puppeteer-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const APP = process.env.APP_URL ?? "http://localhost:3200";

const failures = [];
function check(name, condition, detail = "") {
  if (condition) console.log(`[ok] ${name}`);
  else {
    failures.push(name);
    console.error(`[FAIL] ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 950 });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(APP, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1200);

  // The workspace restores the latest generation on load. Clear the history
  // through the API so the empty state (with its demo cards) is reachable.
  const cleared = await page.evaluate(async () => {
    const res = await fetch("http://localhost:8001/api/history");
    const items = await res.json();
    for (const i of items) {
      await fetch(`http://localhost:8001/api/history/${i.id}`, { method: "DELETE" });
    }
    const after = await (await fetch("http://localhost:8001/api/history")).json();
    return { before: items.length, after: after.length };
  });
  check("history can be cleared via the API", cleared.after === 0, JSON.stringify(cleared));

  await page.reload({ waitUntil: "networkidle0" });
  await sleep(2000);

  const emptyState = await page.evaluate(() =>
    /one-click demo prompts/i.test(document.body.innerText),
  );
  check("empty state appears when there is no history", emptyState);

  // --- click a one-click demo prompt ----------------------------------
  // The empty-state card contains the title plus a complexity line, so match
  // on the card title prefix rather than exact innerText equality. The navbar
  // quick-start chip has the same label but only pre-fills the textarea.
  const demoLabel = "Binary Search with Edge Cases";
  const clicked = await page.evaluate((label) => {
    const btn = Array.from(document.querySelectorAll("button")).find(
      (b) => b.innerText.trim().startsWith(label) && b.innerText.includes("O(log n)"),
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, demoLabel);
  check("one-click demo prompt submits a generation", clicked);

  // --- the agent status pill must show the self-heal story ------------
  await sleep(2600);
  const statusText = await page.evaluate(() => document.body.innerText);
  check(
    "agent telemetry reports the self-heal",
    /Self-Healed|self-healed|Verified/i.test(statusText),
    statusText.slice(0, 200),
  );
  check(
    "verification badge shows a retry count",
    /Self-healed\s*·\s*\d+\s*retr/i.test(statusText),
    "no retry badge",
  );

  // --- code rendered ----------------------------------------------------
  const codeText = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.group.cursor-pointer"));
    return rows.map((r) => r.innerText).join("\n");
  });
  check("generated code is displayed", codeText.includes("def binary_search"), codeText.slice(0, 120));
  check("generated code is the repaired version", codeText.includes("arr[mid] == target:"));

  // --- diagram rendered -------------------------------------------------
  const svgVisible = await page.evaluate(() => {
    const svg = document.querySelector(".mermaid-host svg");
    if (!svg) return { ok: false };
    const b = svg.getBoundingClientRect();
    return { ok: b.width > 40 && b.height > 40, w: Math.round(b.width), h: Math.round(b.height) };
  });
  check("architecture diagram rendered", svgVisible.ok, JSON.stringify(svgVisible));

  // --- click-to-explain on a fresh generation ---------------------------
  const explained = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.group.cursor-pointer"));
    const target = rows.find((r) => r.innerText.trim().startsWith("5"));
    if (!target) return false;
    target.click();
    return true;
  });
  check("line click registers on fresh generation", explained);
  await sleep(500);
  const drawer = await page.evaluate(() => document.body.innerText);
  check("explanation drawer shows the pre-computed text", /Computes the midpoint index/i.test(drawer));

  // --- history now contains the new record ------------------------------
  const historyText = await page.evaluate(() => {
    const aside = document.querySelector("aside");
    return aside ? aside.innerText : "";
  });
  check("new generation appears in history", /Binary Search/i.test(historyText), historyText.slice(0, 150));

  // --- persistence across reload ----------------------------------------
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(2200);
  const afterReload = await page.evaluate(() => {
    const aside = document.querySelector("aside");
    return aside ? aside.innerText : "";
  });
  check("history persists across a browser reload", /Binary Search/i.test(afterReload));

  const restoredRows = await page.$$eval("div.group.cursor-pointer", (n) => n.length);
  check(
    "workspace is restored after a browser reload",
    restoredRows > 5,
    `got ${restoredRows} code rows`,
  );

  const realErrors = errors.filter(
    (e) => !/favicon|DevTools|404 \(Not Found\)|Failed to load resource/i.test(e),
  );
  check("no console errors during generation", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));

  await page.screenshot({ path: "scripts/generated-flow.png" });
  console.log("\nScreenshot written to scripts/generated-flow.png");
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} flow check(s) failed:`);
  failures.forEach((f) => console.error(` - ${f}`));
  process.exit(1);
}
console.log("\nALL GENERATION FLOW CHECKS PASSED");
