// scripts/fetchAndTransformBis.ts
import fs from "fs";
import fetch from "node-fetch";
import { parse } from "csv-parse/sync";
import "dotenv/config";

const API_BASE = "https://us.api.blizzard.com/data/wow";
const NAMESPACE = "static-classic-us";
const LOCALE = "en_US";

const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN;

if (!TOKEN) {
  console.error("❌ Missing BLIZZARD_ACCESS_TOKEN in .env");
  process.exit(1);
}

// ---------- Helpers ----------
async function fetchItemByName(name: string) {
  const url = `${API_BASE}/search/item?namespace=${NAMESPACE}&locale=${LOCALE}&name.en_US=${encodeURIComponent(
    `"${name}"`
  )}&orderby=id&_page=1`;

  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) {
    console.error(`⚠️ Search failed for "${name}": ${res.status} ${res.statusText}`);
    return null;
  }

  const data: any = await res.json();
  const match = data.results?.find((r: any) => r.data?.name?.en_US === name);
  return match ? match.data : null;
}

async function fetchItemMedia(id: number) {
  const url = `${API_BASE}/media/item/${id}?namespace=${NAMESPACE}&locale=${LOCALE}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) {
    console.error(`⚠️ Media fetch failed for id=${id}: ${res.status} ${res.statusText}`);
    return null;
  }
  const data: any = await res.json();
  return data.assets?.find((a: any) => a.key === "icon")?.value ?? null;
}

function toCsv(rows: Record<string, any>[], outPath: string) {
  if (!rows.length) {
    console.log("ℹ️ No rows to write.");
    return;
  }
  const headers = Object.keys(rows[0]);
  const lines = rows.map((r) =>
    headers.map((h) => (r[h] == null ? "" : `"${String(r[h]).replace(/"/g, '""')}"`)).join(",")
  );
  fs.writeFileSync(outPath, headers.join(",") + "\n" + lines.join("\n"), "utf-8");
  console.log(`✅ CSV written to ${outPath} with ${rows.length} rows`);
}

// ---------- Main ----------
async function main() {
  const args = process.argv.slice(2);
  const inputFile = args[0];
  const outFile = args[1] || "./bis_output.csv";

  if (!inputFile) {
    console.error("❌ Usage: ts-node scripts/fetchAndTransformBis.ts <input.csv> <out.csv>");
    process.exit(1);
  }

  console.log("📥 Fetching BiS sheet...");
  const raw = fs.readFileSync(inputFile, "utf-8");
  const records = parse(raw, { columns: true, skip_empty_lines: true });

  const results: any[] = [];

  for (const row of records) {
    const name = row["Name"];
    const item = await fetchItemByName(name);

    let quality = null;
    let item_level = null;
    let required_level = null;
    let item_class = null;
    let blizzard_id = null;
    let icon = null;

    if (item) {
      blizzard_id = item.id;
      quality = item.quality?.name?.en_US ?? null;
      item_level = item.level ?? null;
      required_level = item.required_level ?? null;
      item_class = item.item_class?.name?.en_US ?? null;
      icon = await fetchItemMedia(item.id);
    }

    results.push({
      name,
      inventory_type: row["Slot"],
      item_subclass: row["Misc"],
      source: row["Location"],
      source_info: row["Boss/Quest Name"],
      dmg: row["Dmg"] || null,
      hit: row["Hit"] || null,
      crit: row["Crit"] || null,
      int: row["Int"] || null,
      mp5: row["Mp5"] || null,
      spirit: row["Spirit"] || null,
      stam: row["Stam"] || null,
      quality,
      item_level,
      required_level,
      item_class,
      icon,
      blizzard_id, // optional for debugging
    });
  }

  toCsv(results, outFile);
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
