// scripts/seedtoDB.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Papa from "papaparse";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config();

// Fix __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// CSV type
interface RawItem {
  id?: number;
  name: string;
  quality?: string;
  level?: number;
  required_level?: number;
  item_class?: string;
  item_subclass?: string;
  inventory_type?: string;
  binding?: string;
  unique_equipped?: string;
  weapon_damage_min?: number;
  weapon_damage_max?: number;
  weapon_dps?: number;
  sell_price?: number;
  icon_url?: string;

  // CSV may contain these, but we don't want them in DB
  additional_damage?: unknown;
  stats?: unknown;
  spells?: unknown;
  requirements_level?: unknown;
  durability?: unknown;
}

// Clean names
function cleanName(name: string) {
  return name.replace(/['",]/g, "").trim();
}

// Read CSV
async function readCSV(filePath: string): Promise<RawItem[]> {
  const file = fs.readFileSync(filePath, "utf8");

  return new Promise((resolve, reject) => {
    Papa.parse<RawItem>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => resolve(results.data),
      error: (err) => reject(err),
    });
  });
}

// Seed function
async function seed(items: RawItem[]) {
  // ✅ Whitelist only DB columns
  const cleaned = items.map((item) => ({
    blizzard_id: item.id || null,
    name: cleanName(item.name),
    quality: item.quality || null,
    item_level: item.level || null,
    required_level: item.required_level || null,
    item_class: item.item_class || null,
    item_subclass: item.item_subclass || null,
    inventory_type: item.inventory_type || null,
    binding: item.binding || null,
    unique_equipped: item.unique_equipped || null,
    weapon_damage_min: item.weapon_damage_min || null,
    weapon_damage_max: item.weapon_damage_max || null,
    weapon_dps: item.weapon_dps || null,
    sell_price: item.sell_price || null,
    icon: item.icon_url || null, // DB column is `icon`, CSV has `icon_url`
  }));

  const chunkSize = 100;
  for (let i = 0; i < cleaned.length; i += chunkSize) {
    const batch = cleaned.slice(i, i + chunkSize);

    const { error } = await supabase
      .from("gear_items")
      .upsert(batch, {
        onConflict: "blizzard_id",
      });

    if (error) {
      console.error(`❌ Error upserting batch ${i / chunkSize + 1}:`, error);
    } else {
      console.log(`✅ Upserted batch ${i / chunkSize + 1} successfully.`);
    }
  }
}

// Main
async function main() {
  try {
    const csvPath = path.join(__dirname, "armor_weapon_full.csv");
    console.log("📂 Reading CSV from:", csvPath);

    const items = await readCSV(csvPath);
    console.log(`📊 Found ${items.length} items in CSV.`);

    console.log("🚀 Seeding database...");
    await seed(items);

    console.log("🎉 Database seeding completed!");
  } catch (err) {
    console.error("Fatal error during seeding:", err);
  }
}

main();
