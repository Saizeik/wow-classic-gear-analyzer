// scripts/scrapeClassicDB.ts
import fetch from "node-fetch";
import * as cheerio from "cheerio";
import * as fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ItemData {
  name: string;
  detailHref: string;
}

async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }
  return res.text();
}

async function scrapeList(): Promise<ItemData[]> {
  const baseUrl =
    "https://classicdb.ch/?items=2&filter=minrl=1;maxrl=60;match=all";

  console.log(`🌐 Fetching list page: ${baseUrl}`);
  const html = await fetchPage(baseUrl);
  const $ = cheerio.load(html);

  const items: ItemData[] = [];

  // Try a few selectors:
  // 1) links that include '?item=' in href
  $('a[href*="?item="]').each((_, el) => {
    const href = $(el).attr("href");
    const text = $(el).text().trim();
    if (href && text) {
      items.push({ name: text, detailHref: href });
    }
  });

  console.log(`🔍 Found ${items.length} potential items`);

  return items;
}

async function main() {
  try {
    const items = await scrapeList();
    const outPath = path.join(__dirname, "classicdb_items.json");
    await fs.writeFile(outPath, JSON.stringify(items, null, 2), "utf-8");
    console.log(`💾 Saved ${items.length} items -> ${outPath}`);
  } catch (err) {
    console.error("❌ Error scraping ClassicDB:", err);
  }
}

main();
