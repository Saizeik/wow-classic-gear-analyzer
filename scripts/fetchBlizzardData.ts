// scripts/fetchBlizzardData.ts
import fs from "fs";
import path from "path";
import csvParser from "csv-parser";
import { fileURLToPath } from "url";
import * as dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN // must exist in .env
if (!TOKEN) {
  throw new Error("❌ BLIZZARD_TOKEN missing from .env");
}

async function fetchJSON<T>(url: string): Promise<T | null> {
  console.log("🌐 Fetching:", url); // log the full URL
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) {
    console.error("❌ Fetch failed", res.status, res.statusText);
    return null;
  }
  return (await res.json()) as T;
}

async function searchItemByName(name: string) {
  const params = new URLSearchParams({
    namespace: "static-classic-us",  // Classic namespace
    "name.en_US": name,
    orderby: "id",
    _page: "1",
    locale: "en_US",
  });

  const url = `https://us.api.blizzard.com/data/wow/search/item?${params}`;
  return fetchJSON<any>(url);
}

async function main() {
  const csvFile = path.join(__dirname, "csv_only_cleaned.csv");
  if (!fs.existsSync(csvFile)) {
    throw new Error(`CSV not found at ${csvFile}`);
  }

  const names: string[] = [];
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(csvFile)
      .pipe(csvParser({ headers: false }))
      .on("data", (row) => {
        const itemName = row[1]?.trim().replace(/^"|"$/g, "");
        if (itemName) names.push(itemName);
      })
      .on("end", () => resolve())
      .on("error", reject);
  });

  console.log(`📂 Found ${names.length} items`);
  for (const name of names.slice(0, 5)) { // test only first 5
    console.log(`🔍 Looking up: ${name}`);
    const data = await searchItemByName(name);
    console.dir(data, { depth: 4 });
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
});
