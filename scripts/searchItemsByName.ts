import fs from "fs";
import fetch from "node-fetch";
import "dotenv/config";

const API_BASE = "https://us.api.blizzard.com";
const NAMESPACE = "static-classic-us"; // Classic data
const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN!;
const INPUT_FILE = "./lists/druid_balance_p1_pre_raid.json";
const OUTPUT_FILE = "./bis_druid_balance_p1.csv";

type ItemInput = {
  name: string;
  inventory_type_hint?: string;
};

type GearRow = {
  blizzard_id: number | null;
  name: string | null;
  quality: string | null;
  item_level: number | null;
  required_level: number | null;
  item_class: string | null;
  item_subclass: string | null;
  inventory_type: string | null;
  binding: string | null;
  unique_equipped: string | null;
  weapon_damage_min: number | null;
  weapon_damage_max: number | null;
  weapon_dps: number | null;
  sell_price: number | null;
  icon: string | null;
  source: string | null;
};

// ---------- Helpers ----------
async function fetchWithAuth<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) {
    console.error(`❌ Request failed ${res.status} [${url}]`);
    return null;
  }
  return (await res.json()) as T;
}

async function searchItemByName(name: string): Promise<any | null> {
  const url = `${API_BASE}/data/wow/search/item?namespace=${NAMESPACE}&locale=en_US&orderby=id&name.en_US=${encodeURIComponent(
    `"${name}"`
  )}&_page=1`;
  const data = await fetchWithAuth<any>(url);
  if (!data?.results?.length) return null;
  return data.results[0].data;
}

async function fetchIcon(itemId: number): Promise<string | null> {
  const url = `${API_BASE}/data/wow/media/item/${itemId}?namespace=${NAMESPACE}&locale=en_US`;
  const data = await fetchWithAuth<{ assets?: Array<{ key: string; value: string }> }>(url);
  if (!data?.assets) return null;
  const icon = data.assets.find((a) => a.key.toLowerCase() === "icon");
  return icon?.value ?? null;
}

function toSchemaRow(item: any, icon: string | null, source: string | null): GearRow {
  const dmg = item.preview_item?.weapon?.damage;
  return {
    blizzard_id: item.id ?? null,
    name: item.name?.en_US ?? null,
    quality: item.quality?.name?.en_US ?? null,
    item_level: item.level ?? null,
    required_level: item.required_level ?? null,
    item_class: item.item_class?.name?.en_US ?? null,
    item_subclass: item.item_subclass?.name?.en_US ?? null,
    inventory_type: item.inventory_type?.name?.en_US ?? null,
    binding: item.preview_item?.binding?.name?.en_US ?? null,
    unique_equipped: item.preview_item?.unique_equipped ?? null,
    weapon_damage_min: dmg?.min_value ?? null,
    weapon_damage_max: dmg?.max_value ?? null,
    weapon_dps: dmg?.dps?.value ?? null,
    sell_price: item.preview_item?.sell_price?.value ?? null,
    icon,
    source,
  };
}

// ---------- CSV Writer ----------
function writeCsv(rows: Record<string, any>[], outPath: string) {
  if (rows.length === 0) {
    console.log("ℹ️ No rows written");
    return;
  }
  const headers = Object.keys(rows[0]);
  const lines = rows.map((r) =>
    headers
      .map((h) => {
        const v = r[h];
        return v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;
      })
      .join(",")
  );
  fs.writeFileSync(outPath, headers.join(",") + "\n" + lines.join("\n"), "utf-8");
  console.log(`✅ CSV written to ${outPath} with ${rows.length} items`);
}

// ---------- MAIN ----------
async function main() {
  if (!TOKEN) {
    console.error("❌ Missing BLIZZARD_ACCESS_TOKEN in .env");
    process.exit(1);
  }

  const items: ItemInput[] = JSON.parse(fs.readFileSync(INPUT_FILE, "utf-8"));
  const results: GearRow[] = [];

  for (const entry of items) {
    console.log(`🔎 Searching: ${entry.name}...`);
    const item = await searchItemByName(entry.name);
    if (!item) {
      console.error(`❌ Not found: ${entry.name}`);
      continue;
    }
    const icon = await fetchIcon(item.id);
    results.push(toSchemaRow(item, icon, "Pre-Raid P1")); // you can adjust source here
  }

  writeCsv(results, OUTPUT_FILE);
}

main();
