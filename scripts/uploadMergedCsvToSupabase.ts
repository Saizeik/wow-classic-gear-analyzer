import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const csvFile = path.join(process.cwd(), "scripts", "blizzard_items_merged.csv");

async function main() {
  console.log(`📄 Reading from: ${csvFile}`);

  const fileContent = fs.readFileSync(csvFile, "utf-8");

  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true,
  });

  console.log(`📂 Loaded ${records.length} items from CSV`);

  // Fetch existing names & IDs
  const { data: existingItems, error: fetchError } = await supabase
    .from("gear_items")
    .select("name, blizzard_id");

  if (fetchError) throw fetchError;

  const existingNames = new Set(existingItems.map((x) => x.name));
  const existingIds = new Set(existingItems.map((x) => x.blizzard_id?.toString()));

  console.log(`🔎 Found ${existingNames.size} existing item names in Supabase`);

  const usedIds = new Set(existingIds);
  const newItems = [];
  let skipped = 0;

  for (const row of records) {
    if (!row.name) continue; // must have a name
    if (existingNames.has(row.name)) {
      skipped++;
      continue; // skip duplicate names
    }

    let blizzard_id = row.id ? parseInt(row.id, 10) : null;

    // Ensure Blizzard ID is unique by bumping number
    if (blizzard_id !== null) {
      let candidate = blizzard_id;
      while (usedIds.has(candidate.toString())) {
        candidate++;
      }
      blizzard_id = candidate;
      usedIds.add(candidate.toString());
    }

    newItems.push({
      blizzard_id,
      name: row.name || null,
      quality: row.quality || null,
      item_level: row.level ? parseInt(row.level, 10) : null,
      required_level: row.required_level ? parseInt(row.required_level, 10) : null,
      item_class: row.item_class || null,
      item_subclass: row.item_subclass || null,
      inventory_type: row.inventory_type || null,
      icon: row.icon_url || null,
      source: row.source || null,
    });
  }

  console.log(`🆕 Prepared ${newItems.length} new items for insert`);
  console.log(`✔️ Skipped ${skipped} existing names`);

  const batchSize = 100;
  for (let i = 0; i < newItems.length; i += batchSize) {
    const batch = newItems.slice(i, i + batchSize);
    console.log(`⏳ Uploading batch ${i / batchSize + 1} (${batch.length} items)`);

    const { error } = await supabase.from("gear_items").insert(batch);

    if (error) {
      console.error(`❌ Batch ${i / batchSize + 1} failed:`, error.message);
    } else {
      console.log(`✅ Batch ${i / batchSize + 1} inserted`);
    }
  }

  console.log("🎉 Done inserting new items into Supabase");
}

main().catch((err) => {
  console.error("💥 Fatal error:", err);
});
