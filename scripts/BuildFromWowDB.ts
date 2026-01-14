// scripts/buildFromWowdb.ts
import fs from "fs";
import path from "path";

type InputItem = {
  name: string;
  inventory_type_hint?: string;
};

type WowdbItem = {
  id: number;
  name: string;
  quality?: string;
  item_level?: number;
  required_level?: number;
  item_class?: string;
  item_subclass?: string;
  inventory_type?: string;
  icon?: string;
  source?: string;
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

function toSchemaRow(w: WowdbItem): GearRow {
  return {
    blizzard_id: w.id,
    name: w.name,
    quality: w.quality ?? null,
    item_level: w.item_level ?? null,
    required_level: w.required_level ?? null,
    item_class: w.item_class ?? null,
    item_subclass: w.item_subclass ?? null,
    inventory_type: w.inventory_type ?? null,
    binding: null,
    unique_equipped: null,
    weapon_damage_min: null,
    weapon_damage_max: null,
    weapon_dps: null,
    sell_price: null,
    icon: w.icon ? `https://wow.zamimg.com/images/wow/icons/large/${w.icon}.jpg` : null,
    source: w.source ?? null,
  };
}

function writeCsv(rows: GearRow[], outPath: string) {
  if (rows.length === 0) {
    console.log("ℹ️ No rows to write");
    return;
  }
  const headers = Object.keys(rows[0]);
  const lines = rows.map((r) =>
    headers
      .map((h) => {
        const v = (r as any)[h];
        return v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;
      })
      .join(",")
  );
  fs.writeFileSync(outPath, headers.join(",") + "\n" + lines.join("\n"), "utf-8");
  console.log(`✅ CSV written to ${outPath} with ${rows.length} items`);
}

async function main() {
  const args = process.argv.slice(2);
  const inputFile = args[0];
  const outFile = args[1] ?? "./wowdb_output.csv";

  if (!inputFile) {
    console.error("❌ Usage: node scripts/buildFromWowdb.ts <input.json> [out.csv]");
    process.exit(1);
  }

  console.log(`🔎 Building from WowDB JSON for list: ${inputFile}`);

  const items: InputItem[] = JSON.parse(fs.readFileSync(inputFile, "utf-8"));
  const wowdb: WowdbItem[] = JSON.parse(fs.readFileSync("./wowdb_items.json", "utf-8"));

  const results: GearRow[] = [];
  const missing: string[] = [];

  for (const item of items) {
    const found = wowdb.find((w) => w.name.toLowerCase() === item.name.toLowerCase());
    if (!found) {
      console.warn(`⚠️ No match found for "${item.name}"`);
      missing.push(item.name);
      continue;
    }
    results.push(toSchemaRow(found));
  }

  writeCsv(results, outFile);

  if (missing.length) {
    console.log("⚠️ Missing items:");
    missing.forEach((m) => console.log(" - " + m));
  }
}

main();
