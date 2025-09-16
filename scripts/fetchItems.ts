import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

const OUTPUT_FILE = path.resolve(process.cwd(), 'wow_classic_items.csv');

// Base URL for your filter
const BASE_URL = 'https://www.wowhead.com/classic/items/min-req-level:1/max-req-level:60?filter=195;1;0&_page=';

// Columns for CSV
const COLUMNS = ['Item', 'Name', 'Req.', 'Slot', 'Source', 'Type', 'Wowhead Markup'];

// Fetch the HTML of a page
async function fetchWowheadPage(page: number) {
  const url = BASE_URL + page;
  console.log(`Fetching page ${page}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch page ${page}: ${res.status}`);
  return await res.text();
}

// Extract items JSON from the HTML
function extractItemsFromHTML(html: string) {
  const match = html.match(/Listview\.init\(\{listview:\{data:(\[.*?\])\}\}\)/s);
  if (!match) return [];
  const dataJSON = match[1];
  return JSON.parse(dataJSON);
}

// Save all items to CSV
function saveCSV(allItems: any[]) {
  const rows = allItems.map((item) => [
    item.id,
    item.name,
    item.reqlevel ?? '',
    item.slot ?? '',
    item.source ?? '',
    item.type ?? '',
    `https://www.wowhead.com/classic/item=${item.id}`,
  ]);

  const csvString =
    COLUMNS.join(',') +
    '\n' +
    rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');

  fs.writeFileSync(OUTPUT_FILE, csvString);
  console.log(`CSV saved: ${OUTPUT_FILE} (${rows.length} items)`);
}

// Main function to loop through all pages
(async () => {
  let allItems: any[] = [];
  let page = 1;

  while (true) {
    try {
      const html = await fetchWowheadPage(page);
      const items = extractItemsFromHTML(html);

      if (items.length === 0) {
        console.log(`No more items found. Scraping complete.`);
        break;
      }

      console.log(`Page ${page} done, items found: ${items.length}`);
      allItems.push(...items);

      page++;
    } catch (err) {
      console.error(`Error on page ${page}:`, err);
      break;
    }
  }

  if (allItems.length) saveCSV(allItems);
})();
