// Price agent: searches 5 stores in Chrome and reads the first non-sponsored price.
// On a laptop Chrome opens a window. On a server there is no screen, so it runs headless.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const query = process.argv[2] ?? "usb c hub";
const q = encodeURIComponent(query);
const stores = [
  ["Walmart", `https://www.walmart.com/search?q=${q}`, "[data-item-id]"],
  ["Amazon", `https://www.amazon.com/s?k=${q}`, "[data-component-type=s-search-result]"],
  ["Target", `https://www.target.com/s?searchTerm=${q}`, "[data-test*=ProductCardWrapper]"],
  ["Best Buy", `https://www.bestbuy.com/site/searchpage.jsp?st=${q}`, ".product-list-item, .sku-item, [data-testid*=product]"],
  ["Newegg", `https://www.newegg.com/p/pl?d=${q}`, ".item-cell"],
];
const BLOCKED = /robot or human|press & hold|quick verification|security verification|access denied|enter the characters|unusual traffic/i;

const out = process.env.OUT ?? "out";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: process.env.CI === "true" });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const results = [];

for (const [store, url, card] of stores) {
  const page = await context.newPage();
  const r = { store, price: null, title: null, http: null, note: "" };
  try {
    r.http = (await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 }))?.status();
    await page.waitForTimeout(4000);
    await page.mouse.wheel(0, 900); // many stores load prices as you scroll
    await page.waitForTimeout(3000);
    let body = await page.title();
    for (const frame of page.frames()) body += "\n" + (await frame.locator("body").innerText({ timeout: 3000 }).catch(() => ""));
    const block = body.match(BLOCKED);
    if (block) r.note = `blocked: "${block[0]}"`;
    else {
      for (const el of (await page.locator(card).all()).slice(0, 12)) {
        const text = await el.innerText();
        const price = text.replace(/\n/g, " ").match(/\$\s?(\d[\d,]*)[. ]\s?(\d\d)\b/);
        if (/sponsored/i.test(text) || !price) continue;
        r.price = Number(`${price[1].replace(",", "")}.${price[2]}`);
        r.title = text.split("\n").find((l) => l.length > 25 && !l.includes("$")) ?? null;
        break;
      }
      if (r.price === null) r.note = "page opened, no price found";
    }
  } catch (e) {
    r.note = e.message.includes("Timeout") ? "page never finished loading" : e.message.split("\n")[0].slice(0, 80);
  }
  if (process.env.SAVE_HTML) writeFileSync(`${out}/${store.replace(" ", "")}.html`, await page.content().catch(() => ""));
  await page.screenshot({ path: `${out}/${store.replace(" ", "")}.png`, timeout: 8000 }).catch(() => {});
  await page.close().catch(() => {});
  results.push(r);
  console.log(`${r.price ? "OK  " : "FAIL"} ${store.padEnd(9)} ${(r.price ? "$" + r.price.toFixed(2) : r.note).padEnd(32)} ${(r.title ?? "").slice(0, 60)}`);
}

await browser.close();
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
console.log(`\n${results.filter((r) => r.price).length} of ${results.length} stores gave a price`);
