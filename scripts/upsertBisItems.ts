import fs from "fs";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function loadCsv(filePath: string) {
  const raw = fs.readFileSync(filePath, "utf-8");
  const [headerLine, ...lines] = raw.split("\n").filter(Boolean);
  const headers = headerLine.split(",");

  return lines.map((line) => {
    const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
    const row: Record<string, any> = {};
    headers.forEach((h, i) => {
      let v = values[i]?.replace(/^"|"$/g, "").trim() ?? null;
      if (v === "") v = null;
      row[h] = v;
    });
    return row;
  });
}

async function main() {
  const items = await loadCsv("./bis_druid_balance_p1.csv");

  console.log(`🚀 Processing ${items.length} BiS items...`);

  for (const item of items) {
    const name = item.name;

    // Look up existing item by name
    const { data: existing, error } = await supabase
      .from("gear_items")
      .select("id")
      .eq("name", name)
      .maybeSingle();

    if (error) {
      console.error(`⚠️ Error fetching ${name}:`, error.message);
      continue;
    }

    if (existing) {
      // Update existing row
      const { error: updateError } = await supabase
        .from("gear_items")
        .update({
          tier: "Tier 1",
          class_set: "Druid",
          spec: "Balance Druid",
        })
        .eq("id", existing.id);

      if (updateError) {
        console.error(`❌ Failed to update ${name}:`, updateError.message);
      } else {
        console.log(`✅ Updated ${name} with Tier 1, Druid, Balance Druid`);
      }
    } else {
      // Insert new row
      const { error: insertError } = await supabase.from("gear_items").insert([
        {
          blizzard_id: item.blizzard_id ? Number(item.blizzard_id) : null,
          name: item.name,
          quality: item.quality,
          item_level: item.item_level ? Number(item.item_level) : null,
          required_level: item.required_level ? Number(item.required_level) : null,
          item_class: item.item_class,
          item_subclass: item.item_subclass,
          inventory_type: item.inventory_type,
          binding: item.binding,
          unique_equipped: item.unique_equipped,
          weapon_damage_min: item.weapon_damage_min ? Number(item.weapon_damage_min) : null,
          weapon_damage_max: item.weapon_damage_max ? Number(item.weapon_damage_max) : null,
          weapon_dps: item.weapon_dps ? Number(item.weapon_dps) : null,
          sell_price: item.sell_price ? Number(item.sell_price) : null,
          icon: item.icon,
          source: item.source,
          tier: "Tier 1",
          class_set: "Druid",
          spec: "Balance Druid",
        },
      ]);

      if (insertError) {
        console.error(`❌ Failed to insert ${name}:`, insertError.message);
      } else {
        console.log(`➕ Inserted ${name} as new BiS item`);
      }
    }
  }

  console.log("🎉 Done processing BiS items.");
  process.exit(0);
}

main();
