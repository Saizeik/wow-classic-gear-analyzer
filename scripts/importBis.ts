// scripts/importBis.ts
import fs from "fs";
import path from "path";
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { parse } from "csv-parse/sync";  // ✅ fixed import

// ---------- Supabase Setup ----------
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing Supabase credentials in .env");
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

// ---------- Helpers ----------
function cleanNumber(value: string): number | null {
  if (!value) return null;
  const cleaned = value.replace(/%/g, "").trim();
  if (cleaned === "" || cleaned.toLowerCase() === "nan") return null;
  return Number(cleaned);
}

function loadCsv(filePath: string) {
  const content = fs.readFileSync(filePath, "utf8");
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
  });
}

// ---------- Main ----------
async function main() {
  const args = process.argv.slice(2);
  const inputFile = args[0];
  if (!inputFile) {
    console.error("❌ Usage: npx ts-node --esm scripts/importBis.ts <file.csv>");
    process.exit(1);
  }

  console.log("📥 Reading BiS CSV...");
  const rows = loadCsv(path.resolve(inputFile));
  console.log(`🔎 Parsed ${rows.length} rows from CSV`);

  // transform rows → DB schema
  const transformed = rows.map((row: any) => ({
    name: row.name?.trim() || null,
    quality: row.quality || null,
    item_level: cleanNumber(row.item_level),
    required_level: cleanNumber(row.required_level),
    item_class: row.item_class || null,
    item_subclass: row.item_subclass || row.misc || null,
    inventory_type: row.inventory_type || row.slot || null,
    binding: row.binding || null,
    unique_equipped: row.unique_equipped || null,
    weapon_damage_min: cleanNumber(row.weapon_damage_min),
    weapon_damage_max: cleanNumber(row.weapon_damage_max),
    weapon_dps: cleanNumber(row.weapon_dps),
    sell_price: cleanNumber(row.sell_price),

    // Blizzard media
    icon: row.icon || null,
    source: row.source || row.location || null,
    source_info: row.source_info || row["boss/quest name"] || null,

    // BiS-specific additions
    tier: row.tier || null,
    class_set: row.class_set || null,
    spec: row.spec || null,

    // New stats (cleaned)
    dps: cleanNumber(row.dps),
    overall: cleanNumber(row.overall),
    mana: cleanNumber(row.mana),
    dmg: cleanNumber(row.dmg),
    hit: cleanNumber(row.hit),
    crit: cleanNumber(row.crit),
    int: cleanNumber(row.int),
    mp5: cleanNumber(row.mp5),
    spirit: cleanNumber(row.spirit),
    stam: cleanNumber(row.stam),
  }));

  // batch upload to avoid hitting row limits
  const batchSize = 50;
  for (let i = 0; i < transformed.length; i += batchSize) {
    const batch = transformed.slice(i, i + batchSize);
    console.log(`⬆️ Uploading batch ${i / batchSize + 1}/${Math.ceil(transformed.length / batchSize)}...`);

    const { error } = await supabase
      .from("gear_items")
      .upsert(batch, { onConflict: "name" });

    if (error) {
      console.error("❌ Error during upsert:", error);
      process.exit(1);
    }
  }

  console.log("✅ Import complete!");
}

main().catch((err) => {
  console.error("❌ Unexpected error:", err);
  process.exit(1);
});
