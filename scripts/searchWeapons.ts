// scripts/searchClassicWeapons.ts
import fs from "fs";
import fetch from "node-fetch";
import "dotenv/config";

const API_BASE = "https://us.api.blizzard.com";
const NAMESPACE = "static-classic-us"; // ✅ WoW Classic US only
const BLIZZARD_ACCESS_TOKEN = process.env.BLIZZARD_ACCESS_TOKEN!;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;
const PAGE_SIZE_HINT = 100;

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
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry<T>(
  url: string,
  retries = MAX_RETRIES,
  delay = RETRY_DELAY
): Promise<T | null> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${BLIZZARD_ACCESS_TOKEN}` },
      });
      if (!res.ok) {
        console.error(`❌ Fetch failed (${res.status} ${res.statusText}) [${url}]`);
        return null;
      }
      return (await res.json()) as T;
    } catch (err) {
      console.error(`⚠️ Fetch error (attempt ${attempt}):`, (err as Error).message);
      if (attempt < retries) await sleep(delay * attempt);
      else {
        console.error("❌ Max retries reached. Skipping:", url);
        return null;
      }
    }
  }
  return null;
}

// ---------- Per-item Media (icon_url) ----------
async function fetchItemIconUrl(itemId: number): Promise<string | null> {
  const url = `${API_BASE}/data/wow/media/item/${itemId}?namespace=${NAMESPACE}`;
  const data = await fetchWithRetry<{ assets?: Array<{ key: string; value: string }> }>(url);
  if (!data?.assets) return null;
  const iconAsset = data.assets.find((a) => a.key?.toLowerCase() === "icon");
  return iconAsset?.value ?? null;
}

// ---------- Transform -> Schema ----------
function toSchemaRow(item: any, iconUrl: string | null): GearRow {
  const itemLevel =
    typeof item.level === "number"
      ? item.level
      : item.preview_item?.level?.value ?? null;
  const dmg = item.preview_item?.weapon?.damage;
  return {
    blizzard_id: item.id ?? null,
    name: item.name?.en_US ?? null,
    quality: item.quality?.name?.en_US ?? item.quality?.type ?? null,
    item_level: itemLevel,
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
    icon: iconUrl,
    source: null,
  };
}

// ---------- Search Weapons ----------
async function searchClassicWeapons(): Promise<any[]> {
  const baseParams = new URLSearchParams();
  baseParams.append("namespace", NAMESPACE);
  baseParams.append("orderby", "id");
  baseParams.append("item_class.name.en_US", "Weapon"); // Weapons only

  const all: any[] = [];
  let page = 1;

  while (true) {
    const params = new URLSearchParams(baseParams);
    params.append("_page", String(page));
    const url = `${API_BASE}/data/wow/search/item?${params.toString()}`;

    const data = await fetchWithRetry<{ results?: Array<{ data: any }> }>(url);
    const results = data?.results?.map((r) => r.data) ?? [];

    // Client-side filter: equippable, required_level 1–60
    const filtered = results.filter((it) => {
      const invType = it.inventory_type?.name?.en_US ?? "";
      const reqLevel = it.required_level ?? 0;
      return invType !== "Non-Equippable" && reqLevel >= 1 && reqLevel <= 60;
    });

    all.push(...filtered);

    if (results.length < PAGE_SIZE_HINT) break;
    page++;
  }

  return all;
}

// ---------- CSV ----------
function writeCsv(rows: GearRow[], outPath: string) {
  const headers = [
    "blizzard_id","name","quality","item_level","required_level",
    "item_class","item_subclass","inventory_type","binding","unique_equipped",
    "weapon_damage_min","weapon_damage_max","weapon_dps","sell_price",
    "icon","source"
  ];

  const lines = rows.map(r =>
    headers.map(h => {
      const v = (r as any)[h];
      return v === null || v === undefined ? "" : `"${String(v).replace(/"/g, '""')}"`;
    }).join(",")
  );

  const csv = headers.join(",") + "\n" + lines.join("\n");
  fs.writeFileSync(outPath, csv, "utf-8");
  console.log(`✅ CSV written to ${outPath} with ${rows.length} items`);
}

// ---------- Main ----------
async function main() {
  if (!BLIZZARD_ACCESS_TOKEN) {
    console.error("❌ Missing BLIZZARD_ACCESS_TOKEN in .env");
    process.exit(1);
  }

  console.log("🔎 Searching Classic US Weapons (Equippable, 1–60)");

  const items = await searchClassicWeapons();
  const rows: GearRow[] = [];

  for (const it of items) {
    const iconUrl = await fetchItemIconUrl(it.id);
    rows.push(toSchemaRow(it, iconUrl));
  }

  writeCsv(rows, "weapons.csv");
}

main();
