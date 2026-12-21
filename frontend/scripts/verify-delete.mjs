/**
 * Verifies the history sidebar delete flow: two-step confirm, removal from
 * the list, and the record disappearing from the API.
 */

import puppeteer from "puppeteer-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const APP = process.env.APP_URL ?? "http://localhost:3200";
const API = process.env.API_URL ?? "http://localhost:8001";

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
  await page.goto(APP, { waitUntil: "networkidle0", timeout: 60000 });
  await sleep(1500);

  const before = await page.evaluate(async () => {
    const items = await (await fetch("http://localhost:8001/api/history")).json();
    return items.length;
  });
  check("history has at least one record to delete", before >= 1, `count=${before}`);

  // First click on the delete icon asks for confirmation.
  await page.evaluate(() => {
    const del = document.querySelector("[aria-label='Delete generation']");
    del?.click();
  });
  await sleep(400);
  const confirmPrompt = await page.evaluate(() =>
    /click again to confirm/i.test(document.body.innerText),
  );
  check("first delete click asks for confirmation", confirmPrompt);

  // Second click actually deletes.
  await page.evaluate(() => {
    const del = document.querySelector("[aria-label='Delete generation']");
    del?.click();
  });
  await sleep(1200);

  const after = await page.evaluate(async () => {
    const items = await (await fetch("http://localhost:8001/api/history")).json();
    return items.length;
  });
  check("record is removed from the API", after === before - 1, `${before} -> ${after}`);

  const sidebarText = await page.evaluate(() => {
    const aside = document.querySelector("aside");
    return aside ? aside.innerText : "";
  });
  check(
    "sidebar reflects the deletion",
    /No generations yet|Run a prompt/i.test(sidebarText) || after === 0,
    sidebarText.slice(0, 120),
  );
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} delete check(s) failed:`);
  failures.forEach((f) => console.error(` - ${f}`));
  process.exit(1);
}
console.log("\nALL DELETE FLOW CHECKS PASSED");
