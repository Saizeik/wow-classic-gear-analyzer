import fs from "fs";
import path from "path";
import csvParser from "csv-parser";
import { fileURLToPath } from "url";
import * as dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN;
if (!TOKEN) {
  throw new Error("❌ BLIZZARD_ACCESS_TOKEN missing from .env");
}

async function fetchJSON<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) {
    console.error("❌ Fetch failed", res.status, res.statusText, url);
    return null;
  }
  return (await res.json()) as T;
}

// ✅ Item Search API (search by item name only)
async function searchItemByName(name: string) {
  const params = new URLSearchParams({
    namespace: "static-us",
    "name.en_US": name,
    orderby: "id",
    _page: "1",
    locale: "en_US",
  });

  const url = `https://us.api.blizzard.com/data/wow/search/item?${params}`;
  return fetchJSON<any>(url);
}

// ✅ Media Search API (get icon URL by itemId)
async function fetchMediaByItemId(itemId: number) {
  const params = new URLSearchParams({
    namespace: "static-us",
    tags: "item",
    orderby: "id",
    _page: "1",
    id: String(itemId),
  });

  const url = `https://us.api.blizzard.com/data/wow/search/media?${params}`;
  const data = await fetchJSON<any>(url);

  if (data && data.results && data.results.length > 0) {
    const doc = data.results[0].data;
    return doc.assets?.[0]?.value ?? "";
  }
  return "";
}

function flattenItem(item: any, icon_url: string) {
  return {
    id: item.id,
    name: item.name?.en_US ?? "",
    quality: item.quality?.type ?? "",
    quality_name: item.quality?.name?.en_US ?? "",
    item_class: item.item_class?.name?.en_US ?? "",
    item_subclass: item.item_subclass?.name?.en_US ?? "",
    inventory_type: item.inventory_type?.name?.en_US ?? "",
    level: item.level ?? "",
    required_level: item.required_level ?? "",
    icon_url,
  };
}

async function main() {
  const csvFile = path.join(__dirname, "csv_only_fixed.csv");
  if (!fs.existsSync(csvFile)) {
    throw new Error(`CSV not found at ${csvFile}`);
  }

  // Load original CSV rows (item name + source)
  const originals: { name: string; source: string }[] = [];
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(csvFile)
      .pipe(csvParser({ headers: false }))
      .on("data", (row) => {
        const itemName = row[0]?.trim().replace(/^"|"$/g, "");
        const source = row[1]?.trim();
        if (itemName) originals.push({ name: itemName, source });
      })
      .on("end", () => resolve())
      .on("error", reject);
  });

  console.log(`📂 Loaded ${originals.length} items from csv_only_fixed.csv`);

  // Map item name → Blizzard enriched data
  const enriched = new Map<string, Record<string, any>>();

  for (const orig of originals) {
    if (enriched.has(orig.name)) continue; // skip duplicate names

    console.log(`🔍 Querying Blizzard for: ${orig.name}`);
    const data = await searchItemByName(orig.name);

    if (data && data.results && data.results.length > 0) {
      const item = data.results[0].data;
      const icon = await fetchMediaByItemId(item.id);
      const flat = flattenItem(item, icon);
      enriched.set(orig.name, flat);
    } else {
      console.warn(`⚠️ No data found for: ${orig.name}`);
    }
  }

  // Write merged CSV
  const outFile = path.join(__dirname, "blizzard_items_merged.csv");
  const outStream = fs.createWriteStream(outFile);

  const headers = [
    "source",
    "id",
    "name",
    "quality",
    "quality_name",
    "item_class",
    "item_subclass",
    "inventory_type",
    "level",
    "required_level",
    "icon_url",
  ];
  outStream.write(headers.join(",") + "\n");

  for (const orig of originals) {
    const flat = enriched.get(orig.name);
    if (flat) {
      const row = { source: orig.source, ...flat };

      // 🚀 Write plain values (no quotes)
      const values = headers.map((h) =>
        row[h] !== undefined ? String(row[h]).replace(/"/g, "") : ""
      );

      outStream.write(values.join(",") + "\n");
    }
  }

  outStream.end();
  console.log(`✅ Finished! Saved merged CSV → ${outFile}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
});
