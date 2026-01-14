// scripts/scrapeWowdbByNames.ts
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer";

type InputItem = { name: string; inventory_type_hint: string };
type WowdbItem = {
  name: string;
  quality: string | null;
  item_level: number | null;
  required_level: number | null;
  item_class: string | null;
  item_subclass: string | null;
  inventory_type: string | null;
  icon: string | null;
  source: string | null;
};

async function scrapeItem(page: puppeteer.Page, item: InputItem): Promise<WowdbItem | null> {
  console.log(`🔎 Searching WowDB for "${item.name}" ...`);
  const searchUrl = `https://www.wowdb.com/search?term=${encodeURIComponent(item.name)}&type=items`;

  try {
    await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

    // Click first result link (if search results exist)
    const firstLink = await page.$(".search-results .search-results-row a");
    if (!firstLink) {
      console.warn(`⚠️ No results found for "${item.name}"`);
      return null;
    }
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded" }),
      firstLink.click(),
    ]);

    const data = await page.evaluate(() => {
      const getText = (sel: string) => document.querySelector(sel)?.textContent?.trim() || null;
      const iconEl = document.querySelector<HTMLImageElement>(".iconlarge img");

      return {
        name: getText("h1"),
        quality: document.querySelector("h1 span")?.className || null, // quality often encoded in CSS class
        itemLevel: parseInt(getText(".q1") || "") || null,
        requiredLevel: parseInt(getText(".required-level") || "") || null,
        itemClass: getText(".detail-left .detail-row:has(.detail-name:contains('Class')) .detail-value"),
        itemSubclass: getText(".detail-left .detail-row:has(.detail-name:contains('Subclass')) .detail-value"),
        inventoryType: getText(".detail-left .detail-row:has(.detail-name:contains('Slot')) .detail-value"),
        icon: iconEl?.src || null,
        source: getText(".drop-location"),
      };
    });

    return {
      name: data.name || item.name,
      quality: data.quality,
      item_level: data.itemLevel,
      required_level: data.requiredLevel,
      item_class: data.itemClass,
      item_subclass: data.itemSubclass,
      inventory_type: data.inventoryType || item.inventory_type_hint,
      icon: data.icon,
      source: data.source,
    };
  } catch (err) {
    console.error(`❌ Failed to scrape "${item.name}":`, (err as Error).message);
    return null;
  }
}

async function main() {
  const inputFile = process.argv[2] || "./lists/druid_balance_p1_pre_raid.json";
  const outFile = process.argv[3] || "wowdb_items.json";

  const items: InputItem[] = JSON.parse(fs.readFileSync(path.resolve(inputFile), "utf-8"));

  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  const results: WowdbItem[] = [];

  for (const item of items) {
    const scraped = await scrapeItem(page, item);
    if (scraped) results.push(scraped);
  }

  await browser.close();

  fs.writeFileSync(outFile, JSON.stringify(results, null, 2), "utf-8");
  console.log(`✅ Saved ${results.length} items → ${outFile}`);
}

main();
