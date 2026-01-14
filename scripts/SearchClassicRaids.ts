// scripts/fetchRaidItems.ts
import fs from "fs";
import fetch from "node-fetch";
import "dotenv/config";

const API_BASE = "https://us.api.blizzard.com";
const NAMESPACE = "static-classic-us";
const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN!;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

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

type MissingRow = {
  blizzard_id: number;
  source: string;
};

// ---------- Helpers ----------
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry<T>(url: string): Promise<T | null> {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${TOKEN}` },
      });
      if (!res.ok) {
        if (res.status === 404) return null; // handled separately
        console.error(`❌ Fetch failed (${res.status}) [${url}]`);
        return null;
      }
      return (await res.json()) as T;
    } catch (err) {
      console.error(`⚠️ Fetch error (attempt ${attempt}):`, (err as Error).message);
      if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY * attempt);
    }
  }
  return null;
}

async function fetchItem(itemId: number): Promise<any | null> {
  const url = `${API_BASE}/data/wow/item/${itemId}?namespace=${NAMESPACE}&locale=en_US`;
  return fetchWithRetry<any>(url);
}

async function fetchIcon(itemId: number): Promise<string | null> {
  const url = `${API_BASE}/data/wow/media/item/${itemId}?namespace=${NAMESPACE}&locale=en_US`;
  const data = await fetchWithRetry<{ assets?: Array<{ key: string; value: string }> }>(url);
  if (!data?.assets) return null;
  const icon = data.assets.find((a) => a.key.toLowerCase() === "icon");
  return icon?.value ?? null;
}

// ---------- Transform ----------
function toSchemaRow(item: any, icon: string | null, source: string): GearRow {
  const itemLevel = item.level ?? item.preview_item?.level?.value ?? null;
  const dmg = item.preview_item?.weapon?.damage;

  return {
    blizzard_id: item.id ?? null,
    name: item.name?.en_US ?? item.name ?? null, // ✅ fallback to plain name
    quality: item.quality?.name?.en_US ?? item.quality?.type ?? null,
    item_level: itemLevel,
    required_level: item.required_level ?? null,
    item_class: item.item_class?.name?.en_US ?? item.item_class?.name ?? null, // ✅ fallback
    item_subclass: item.item_subclass?.name?.en_US ?? item.item_subclass?.name ?? null, // ✅ fallback
    inventory_type: item.inventory_type?.name?.en_US ?? item.inventory_type?.name ?? null, // ✅ fallback
    binding:
      item.preview_item?.binding?.name?.en_US ??
      item.preview_item?.binding?.name ??
      null,
    unique_equipped: item.preview_item?.unique_equipped ?? null,
    weapon_damage_min: dmg?.min_value ?? null,
    weapon_damage_max: dmg?.max_value ?? null,
    weapon_dps: dmg?.dps?.value ?? null,
    sell_price: item.preview_item?.sell_price?.value ?? null,
    icon,
    source,
  };
}

// ---------- CSV Writers ----------
function writeCsv(rows: Record<string, any>[], outPath: string) {
  if (rows.length === 0) {
    console.log(`ℹ️ No rows to write for ${outPath}`);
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
  console.log(`✅ CSV written to ${outPath} with ${rows.length} rows`);
}

// ---------- MAIN ----------
async function main() {
  if (!TOKEN) {
    console.error("❌ Missing BLIZZARD_ACCESS_TOKEN in .env");
    process.exit(1);
  }

  const raidList = JSON.parse(
    fs.readFileSync("raid_items.json", "utf-8")
  ) as Record<string, number[]>;

  const allRows: GearRow[] = [];
  const missing: MissingRow[] = [];

  for (const [raidName, itemIds] of Object.entries(raidList)) {
    console.log(`📥 Fetching ${raidName} (${itemIds.length} items)...`);
    for (const id of itemIds) {
      const item = await fetchItem(id);
      if (!item) {
        console.error(`❌ Missing item ${id} (${raidName})`);
        missing.push({ blizzard_id: id, source: raidName });
        continue;
      }
      const icon = await fetchIcon(id);
      allRows.push(toSchemaRow(item, icon, raidName));
    }
  }

  writeCsv(allRows, "classic_raids_by_ids.csv");
  writeCsv(missing, "classic_raids_missing.csv");
}

main();
