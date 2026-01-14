import fs from "fs";
import fetch from "node-fetch";
import { parse } from "csv-parse/sync";
import "dotenv/config";

const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1qNJAhitHb94HmjH3-IXSpCjMmMaXkFU2YkivyAUecsc/export?format=csv&gid=920199567";

const API_BASE = "https://us.api.blizzard.com/data/wow";
const NAMESPACE = "static-classic-us";
const LOCALE = "en_US";

// ---------- Blizzard Token ----------
async function getBlizzardToken(): Promise<string> {
  const res = await fetch("https://us.battle.net/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(
        `${process.env.BLIZZARD_CLIENT_ID}:${process.env.BLIZZARD_CLIENT_SECRET}`
      ).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new Error(`Token request failed: ${res.status} ${res.statusText}`);
  }
  const json = await res.json();
  return json.access_token;
}

// ---------- Fetch CSV ----------
async function fetchCsv(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch CSV: ${res.status}`);
  const text = await res.text();
  return parse(text, { columns: true, skip_empty_lines: true });
}

// ---------- Header Normalization ----------
function normalizeHeaders(row: Record<string, string>): Record<string, string> {
  const mapping: Record<string, string> = {
    dps: "dps",
    overall: "overall",
    mana: "mana",
    slot: "inventory_type",
    name: "name",
    dmg: "dmg",
    hit: "hit",
    crit: "crit",
    int: "int",
    mp5: "mp5",
    spirit: "spirit",
    stam: "stam",
    misc: "item_subclass",
    location: "source",
    "boss/quest name": "source_info",
  };

  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!key) continue;
    const cleanKey = key.trim().toLowerCase();
    if (cleanKey === "dps calc" || cleanKey === "mana calc") continue; // skip
    const mappedKey = mapping[cleanKey] ?? cleanKey;
    normalized[mappedKey] = value;
  }
  return normalized;
}

// ---------- Blizzard Item Enrichment ----------
async function searchItemByName(token: string, name: string): Promise<any | null> {
  const url = `${API_BASE}/search/item?namespace=${NAMESPACE}&name.en_US=${encodeURIComponent(
    name
  )}&orderby=id&_page=1&locale=${LOCALE}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    console.error(`❌ Search failed for "${name}": ${res.status}`);
    return null;
  }
  const json: any = await res.json();
  const exact = json.results?.find(
    (r: any) => r.data?.name?.en_US?.toLowerCase() === name.toLowerCase()
  );
  return exact?.data ?? null;
}

async function fetchIcon(token: string, id: number): Promise<string | null> {
  const url = `${API_BASE}/media/item/${id}?namespace=${NAMESPACE}&locale=${LOCALE}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const json: any = await res.json();
  return json.assets?.find((a: any) => a.key === "icon")?.value ?? null;
}

// ---------- CSV Writer ----------
function writeCsv(rows: Record<string, any>[], outPath: string) {
  if (!rows.length) {
    console.log("ℹ️ No rows to write.");
    return;
  }
  const headers = Object.keys(rows[0]);
  const lines = rows.map((r) =>
    headers
      .map((h) => (r[h] == null ? "" : `"${String(r[h]).replace(/"/g, '""')}"`))
      .join(",")
  );
  fs.writeFileSync(outPath, headers.join(",") + "\n" + lines.join("\n"), "utf8");
  console.log(`✅ CSV written to ${outPath} with ${rows.length} rows`);
}

// ---------- MAIN ----------
async function main() {
  console.log("📥 Fetching BiS sheet...");
  const rawRows = await fetchCsv(SHEET_URL);
  console.log("🔑 First row keys:", Object.keys(rawRows[0] || {}));

  const normalized = rawRows.map(normalizeHeaders).filter((r) => r.name);

  const token = await getBlizzardToken();
  const enriched: any[] = [];

  for (const row of normalized) {
    const name = row.name;
    console.log(`   → Enriching "${name}" ...`);

    const item = await searchItemByName(token, name);
    if (!item) {
      enriched.push({
        ...row,
        quality: null,
        item_level: null,
        required_level: null,
        item_class: null,
        inventory_type: row.inventory_type,
        icon: null,
        tier: "P1",
        class_set: "Druid",
        spec: "Balance Druid",
      });
      continue;
    }

    const icon = await fetchIcon(token, item.id);

    enriched.push({
      ...row,
      quality: item.quality?.name?.en_US ?? null,
      item_level: item.level ?? null,
      required_level: item.required_level ?? null,
      item_class: item.item_class?.name?.en_US ?? null,
      item_subclass: item.item_subclass?.name?.en_US ?? row.item_subclass,
      inventory_type: item.inventory_type?.name?.en_US ?? row.inventory_type,
      icon,
      tier: "P1",
      class_set: "Druid",
      spec: "Balance Druid",
    });
  }

  writeCsv(enriched, "./bis_druid_balance_p1.csv");
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
