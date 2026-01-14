import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';
import csv from 'fast-csv';

const API_BASE = 'https://us.api.blizzard.com/data/wow';
const ACCESS_TOKEN = 'USIK3rJQWQOzGqbiEkCe9t1Th9EL5M6KC8'; // Replace with your Blizzard API token
const NAMESPACE_STATIC = 'static-classic-us';
const NAMESPACE_SEARCH = 'static-us';
const LOCALE = 'en_US';

interface GearItem {
  id: string;
  name: string;
  armorType?: string;
  icon?: string;
}

async function fetchItemMedia(itemId: number): Promise<string | undefined> {
  const url = `${API_BASE}/media/item/${itemId}?namespace=${NAMESPACE_STATIC}&locale=${LOCALE}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } });
  if (!res.ok) return undefined;
  const data = await res.json();
  const iconAsset = data.assets?.find((a: any) => a.key === 'icon');
  return iconAsset?.value;
}

async function searchItemByName(name: string): Promise<number | undefined> {
  const url = `${API_BASE}/search/item?namespace=${NAMESPACE_SEARCH}&_page=1&orderby=id&name.en_US=${encodeURIComponent(name)}&locale=${LOCALE}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } });
  if (!res.ok) return undefined;
  const data = await res.json();
  return data.results?.[0]?.data?.id;
}

async function processCSV() {
  const gearItems: GearItem[] = [];

  // Read existing CSV
  fs.createReadStream(path.resolve('./scripts/gear_items_rows.csv'))
    .pipe(csv.parse({ headers: true }))
    .on('data', (row: any) => {
      gearItems.push({ id: row.id, name: row.name, armorType: row.armorType });
    })
    .on('end', async () => {
      const newItems: GearItem[] = [];

      for (const item of gearItems) {
        try {
          const itemId = await searchItemByName(item.name);
          if (itemId) {
            const icon = await fetchItemMedia(itemId);
            item.icon = icon;
          } else if (item.armorType) {
            newItems.push(item);
          }
          console.log(`Processed: ${item.name}`);
        } catch (err) {
          console.error(`Error processing ${item.name}:`, err);
        }
      }

      // Write updated CSV with icons
      const ws1 = fs.createWriteStream('./scripts/gear_items_with_icons.csv');
      csv.write(gearItems, { headers: true }).pipe(ws1);

      // Write new items CSV
      const ws2 = fs.createWriteStream('new_armor_items.csv');
      csv.write(newItems, { headers: true }).pipe(ws2);

      console.log('Processing complete!');
    });
}

processCSV();
