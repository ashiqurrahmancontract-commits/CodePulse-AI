/**
 * Browser verification for the CodePulse AI studio.
 *
 * Loads the running app in headless Chrome and asserts:
 *  - the empty state renders the three one-click demo prompts
 *  - clicking a history item loads code + diagram
 *  - every code row's line-number gutter aligns with its code text
 *  - clicking a line opens the explanation drawer with the right content
 *  - the copy button morphs to a "Copied" confirmation
 *  - the Mermaid diagram renders as an SVG and the toolbar is present
 */

import puppeteer from "puppeteer-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const APP = process.env.APP_URL ?? "http://localhost:3100";

const failures = [];
function check(name, condition, detail = "") {
  if (condition) {
    console.log(`[ok] ${name}`);
  } else {
    failures.push(name);
    console.error(`[FAIL] ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 950 });

  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  await page.goto(APP, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(600);

  // --- empty state -----------------------------------------------------
  // The workspace restores the latest generation on load, so the empty state
  // only appears when there is no history. Clear it to exercise that path.
  await page.evaluate(async () => {
    const api = "http://localhost:8000";
    const items = await (await fetch(`${api}/api/history`)).json();
    for (const i of items) {
      await fetch(`${api}/api/history/${i.id}`, { method: "DELETE" });
    }
  });
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(1800);

  const demoCards = await page.$$eval("button", (nodes) =>
    nodes
      .filter((n) =>
        ["Token Bucket Rate Limiter", "LRU Cache from Scratch", "Binary Search with Edge Cases"].includes(
          n.innerText.trim(),
        ),
      )
      .map((n) => n.innerText.trim()),
  );
  check("empty state shows 3 one-click demo prompts", demoCards.length === 3, `got ${demoCards.length}`);
  check("empty state heading renders",
    (await page.content()).includes("Design software at the speed of thought"));
  check("blueprint dot-grid canvas present",
    (await page.$(".blueprint-canvas")) !== null);

  // Seed a record back so the workspace sections can be verified. The real
  // API needs an LLM key, so the backend seed script writes a verified record
  // straight to the database instead.
  const { execFileSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const path = await import("node:path");
  const backendDir = fileURLToPath(new URL("../../backend", import.meta.url));
  execFileSync(
    path.join(backendDir, ".venv", "Scripts", "python.exe"),
    ["seed_demo.py"],
    { cwd: backendDir, stdio: "ignore" },
  );
  check("seeded a verified generation for the workspace checks", true);

  await page.reload({ waitUntil: "networkidle0" });
  await sleep(1500);

  // --- load a history item --------------------------------------------
  const historyClicked = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("aside button"));
    // The prompt button is the one whose text spans multiple lines;
    // the delete button is a small icon-only control.
    const target = nodes.find(
      (n) => n.innerText.includes("LRU cache") && n.innerText.trim().length > 20,
    );
    if (target) {
      target.click();
      return true;
    }
    return false;
  });
  check("history item is present and clickable", historyClicked);
  await sleep(1800);

  // --- code rows render ------------------------------------------------
  const rowCount = await page.$$eval("div.group.cursor-pointer", (n) => n.length);
  check("code rows rendered", rowCount > 5, `got ${rowCount} rows`);

  // --- gutter alignment: the number's baseline must match its code text --
  const misalignment = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.group.cursor-pointer"));
    const bad = [];
    for (const row of rows) {
      const num = row.querySelector("span.sticky span");
      const code = row.querySelector("span.whitespace-pre");
      if (!num || !code) continue;
      const nb = num.getBoundingClientRect();
      const cb = code.getBoundingClientRect();
      // The code text baseline sits at the vertical centre of its row.
      const numCentre = nb.top + nb.height / 2;
      const codeCentre = cb.top + cb.height / 2;
      if (Math.abs(numCentre - codeCentre) > 2.5) {
        bad.push({ row: rows.indexOf(row), delta: +(numCentre - codeCentre).toFixed(2) });
      }
    }
    return bad;
  });
  check(
    "line-number gutter aligns with code text on every row",
    misalignment.length === 0,
    `misaligned: ${JSON.stringify(misalignment.slice(0, 5))}`,
  );

  // --- mermaid diagram --------------------------------------------------
  const svgCount = await page.$$eval(".mermaid-host svg", (n) => n.length);
  check("mermaid diagram rendered as SVG", svgCount === 1, `got ${svgCount}`);
  const nodeCount = await page.$$eval(".mermaid-host .node", (n) => n.length);
  check("mermaid diagram contains nodes", nodeCount >= 3, `got ${nodeCount}`);

  // The SVG must actually occupy space inside the visible canvas.
  const svgVisible = await page.evaluate(() => {
    const svg = document.querySelector(".mermaid-host svg");
    const canvas = document.querySelector(".blueprint-canvas");
    if (!svg || !canvas) return { ok: false, reason: "missing element" };
    const s = svg.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    const overlaps =
      s.right > c.left && s.left < c.right && s.bottom > c.top && s.top < c.bottom;
    return {
      ok: s.width > 40 && s.height > 40 && overlaps,
      width: Math.round(s.width),
      height: Math.round(s.height),
      canvasWidth: Math.round(c.width),
      canvasHeight: Math.round(c.height),
    };
  });
  check(
    "mermaid diagram is visible within the canvas",
    svgVisible.ok,
    JSON.stringify(svgVisible),
  );

  // Node boxes must be painted (non-zero geometry), not collapsed.
  const nodeGeometry = await page.evaluate(() =>
    Array.from(document.querySelectorAll(".mermaid-host .node")).map((n) => {
      const b = n.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height) };
    }),
  );
  check(
    "every mermaid node has visible geometry",
    nodeGeometry.length > 0 && nodeGeometry.every((n) => n.w > 10 && n.h > 5),
    JSON.stringify(nodeGeometry.slice(0, 4)),
  );
  check("zoom toolbar present",
    (await page.$eval("[aria-label='Zoom in']", (n) => !!n)) === true);
  check("download SVG button present",
    (await page.$eval("[aria-label='Download SVG']", (n) => !!n)) === true);

  // --- telemetry badges --------------------------------------------------
  const bodyText = await page.evaluate(() => document.body.innerText);
  check("time complexity badge", /time complexity/i.test(bodyText));
  check("space complexity badge", /space complexity/i.test(bodyText));
  check("self-heal telemetry shown", /Self-healed|Verified/.test(bodyText));
  check("latency badge", /latency/i.test(bodyText));
  check("edge case note", /edge case note/i.test(bodyText));

  // --- click-to-explain --------------------------------------------------
  // Line 12 is `if key not in self._store:` and carries an explanation.
  const clickedLine = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.group.cursor-pointer"));
    const target = rows.find((r) => r.innerText.trim().startsWith("12"));
    if (!target) return null;
    target.click();
    return target.innerText.slice(0, 60);
  });
  check("code line is clickable", clickedLine !== null, `row=${clickedLine}`);
  await sleep(600);
  const drawerText = await page.evaluate(() => document.body.innerText);
  check(
    "explanation drawer opens on line click",
    /line explanation/i.test(drawerText),
  );
  check(
    "explanation text is populated",
    /Returns None early when the key is not cached/i.test(drawerText),
  );

  const activeGlow = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.group.cursor-pointer"));
    const active = rows.find((r) => r.className.includes("bg-signal-blue/[0.12]"));
    if (!active) return null;
    const bar = active.querySelector("span.absolute.left-0");
    return bar ? getComputedStyle(bar).opacity : null;
  });
  check("active line shows glowing left border", activeGlow === "1", `opacity=${activeGlow}`);

  // --- copy button morph --------------------------------------------------
  await page.evaluate(() => {
    const btn = document.querySelector("[aria-label='Copy code']");
    btn?.click();
  });
  await sleep(400);
  const copyLabel = await page.$eval("[aria-label='Copy code']", (n) => n.innerText.trim());
  check("copy button morphs to Copied", copyLabel.includes("Copied"), `label="${copyLabel}"`);

  // --- console cleanliness ------------------------------------------------
  const realErrors = consoleErrors.filter(
    (e) => !/favicon|Download the React DevTools|404 \(Not Found\)/i.test(e),
  );
  check("no console/hydration errors", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));

  await page.screenshot({ path: "scripts/studio-verified.png", fullPage: false });
  console.log("\nScreenshot written to scripts/studio-verified.png");
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} UI check(s) failed:`);
  failures.forEach((f) => console.error(` - ${f}`));
  process.exit(1);
}
console.log("\nALL UI CHECKS PASSED");
