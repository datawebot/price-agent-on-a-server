// Same job, same 5 stores. The store pages are read by datawebot instead of a browser on this machine.
import { mkdirSync, writeFileSync } from "node:fs";
import { searchStore } from "./datawebot.js";

const query = process.argv[2] ?? "usb c hub";
const stores = [["Walmart", "walmart.com"], ["Amazon", "amazon.com"], ["Target", "target.com"], ["Best Buy", "bestbuy.com"], ["Newegg", "newegg.com"]];

const results = await Promise.all(stores.map(async ([store, site]) => {
  try {
    const products = await searchStore(site, query);
    const p = products.find((x) => x.price?.amount);
    return p ? { store, price: p.price.amount, title: p.title, url: p.url } : { store, price: null, note: "no price found" };
  } catch (e) {
    return { store, price: null, note: e.message.slice(0, 80) };
  }
}));

const out = process.env.OUT ?? "out";
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/results-datawebot.json`, JSON.stringify(results, null, 2));
for (const r of results) console.log(`${r.price ? "OK  " : "FAIL"} ${r.store.padEnd(9)} ${(r.price ? "$" + r.price.toFixed(2) : r.note).padEnd(32)} ${(r.title ?? "").slice(0, 60)}`);
console.log(`\n${results.filter((r) => r.price).length} of ${results.length} stores gave a price`);
