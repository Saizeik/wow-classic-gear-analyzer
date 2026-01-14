import fs from "fs";
import fetch from "node-fetch";
import "dotenv/config";

const SHEET_ID = "10IV_3NEmZdhh8iQXrs2Ek77YyUJbjBMWO5UxIWLlZl0";
const SHEET_GID = "1246215761"; // BiS tab
const GOOGLE_API_KEY = process.env.GOOGLE_SHEETS_API_KEY!;
const BLIZZARD_ACCESS_TOKEN = process.env.BLIZZARD_ACCESS_TOKEN!;
const API_BASE = "https://us.api.blizzard.com";
const NAMESPACE = "static-classic-us";

// --------------- Helpers ----------------
async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
  return res.json();
}

async function fetchWithAuth<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${BLIZZARD_ACCESS_TOKEN}` },
  });
  if (!res.ok) throw new Error(`Blizzard fetch failed: ${res.status} ${res.statusText}`);
  return res.json();
}

async function fetchItemIcon(itemId: number): Promise<string | null> {
  try {
    const data = await fetchWithAuth<{ assets?: { key: string; value: string }[] }>(
      `${API_BASE}/data/wow/media/item/${itemId}?namespace=${NAMESPACE}&locale=en_US`
    );
    return data.assets?.find((a) => a.key === "icon")?.value ?? null;
  } catch {
    return null;
  }
}

// --------------- Main ----------------
async function fetchSheetRows() {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/'BiS List'!A1:Z1000?key=${GOOGLE_API_KEY}`;
  const data = await fetchJson<{ values: string[][] }>(url);
  const [headers, ...rows] = data.values;

  return rows.map((r) => {
    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h.trim()] = r[i] ?? ""));
    return row;
  });
}

async function enrichWithBlizzard(row: Record<string, string>) {
  const name = row["Item"] || row["item"] || "";
  if (!name) return null;

  // Search Blizzard API by name
  const searchUrl = `${API_BASE}/data/wow/search/item?namespace=${NAMESPACE}&_page=1&name.en_US=${encodeURIComponent(
    `"${name}"`
  )}&orderby=id`;
  const search = await fetchWithAuth<any>(searchUrl);
  const item = search.results?.[0]?.data;
  if (!item) {
    console.warn(`⚠️ Not found: ${name}`);
    return null;
  }

  const icon = await fetchItemIcon(item.id);

  return {
    blizzard_id: item.id ?? null,
    name: item.name?.en_US ?? name,
    quality: item.quality?.name?.en_US ?? null,
    item_level: item.level ?? null,
    required_level: item.required_level ?? null,
    item_class: item.item_class?.name?.en_US ?? null,
    item_subclass: item.item_subclass?.name?.en_US ?? null,
    inventory_type: item.inventory_type?.name?.en_US ?? null,
    binding: item.preview_item?.binding?.name?.en_US ?? null,
    unique_equipped: item.preview_item?.unique_equipped ?? null,
    weapon_damage_min: item.preview_item?.weapon?.damage?.min_value ?? null,
    weapon_damage_max: item.preview_item?.weapon?.damage?.max_value ?? null,
    weapon_dps: item.preview_item?.weapon?.damage?.dps?.value ?? null,
    sell_price: item.preview_item?.sell_price?.value ?? null,
    icon,
    source: row["Source"] || row["Raid"] || null,
    tier: row["Phase"] || row["Tier"] || null,
  };
}

async function main() {
  console.log("📥 Fetching BiS sheet rows...");
  const rows = await fetchSheetRows();

  const results: any[] = [];
  for (const r of rows) {
    const enriched = await enrichWithBlizzard(r);
    if (enriched) results.push(enriched);
  }

  // Write CSV
  const headers = Object.keys(results[0]);
  const csv =
    headers.join(",") +
    "\n" +
    results
      .map((r) =>
        headers
          .map((h) =>
            r[h] === null || r[h] === undefined
              ? ""
              : `"${String(r[h]).replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

  fs.writeFileSync("bis_items.csv", csv, "utf-8");
  console.log(`✅ Wrote bis_items.csv with ${results.length} items`);
}

main().catch((e) => {
  console.error("❌ Error:", e);
  process.exit(1);
});
