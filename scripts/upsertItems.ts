// scripts/upsertItems.ts
import fs from "fs";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

console.log("✅ Supabase URL loaded:", supabaseUrl);
const supabase = createClient(supabaseUrl, supabaseKey);

// ---------- CSV Loader ----------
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

// ---------- CSV Writer for Report ----------
function writeCsv(rows: Record<string, any>[], outPath: string) {
  if (rows.length === 0) {
    console.log("ℹ️ No new items, no CSV written.");
    return;
  }

  const headers = Object.keys(rows[0]);
  const lines = rows.map((r) =>
    headers
      .map((h) => {
        const v = r[h];
        return v === null || v === undefined
          ? ""
          : `"${String(v).replace(/"/g, '""')}"`;
      })
      .join(",")
  );

  const csv = headers.join(",") + "\n" + lines.join("\n");
  fs.writeFileSync(outPath, csv, "utf-8");
  console.log(`📝 Report written to ${outPath} with ${rows.length} items`);
}

// ---------- MAIN ----------
async function main() {
  const items = await loadCsv("classic_raids_by_ids.csv");

  const casted = items.map((it) => ({
    blizzard_id: it.blizzard_id ? Number(it.blizzard_id) : null,
    name: it.name,
    quality: it.quality,
    item_level: it.item_level ? Number(it.item_level) : null,
    required_level: it.required_level ? Number(it.required_level) : null,
    item_class: it.item_class,
    item_subclass: it.item_subclass,
    inventory_type: it.inventory_type,
    binding: it.binding,
    unique_equipped: it.unique_equipped,
    weapon_damage_min: it.weapon_damage_min ? Number(it.weapon_damage_min) : null,
    weapon_damage_max: it.weapon_damage_max ? Number(it.weapon_damage_max) : null,
    weapon_dps: it.weapon_dps ? Number(it.weapon_dps) : null,
    sell_price: it.sell_price ? Number(it.sell_price) : null,
    icon: it.icon,
    source: it.source,
  }));

  console.log("🚀 Prepared", casted.length, "rows from classic_raids_by_ids.csv");

  const BATCH_SIZE = 100;
  const successfullyInserted: typeof casted = [];

  for (let i = 0; i < casted.length; i += BATCH_SIZE) {
    const batch = casted.slice(i, i + BATCH_SIZE);
    console.log(`➡️ Batch ${i / BATCH_SIZE + 1} (${batch.length} rows)`);

    const { data: inserted, error: insertError } = await supabase
      .from("gear_items")
      .insert(batch)
      .select();

    if (insertError) {
      console.error(`⚠️ Batch ${i / BATCH_SIZE + 1} error: ${insertError.message}`);
      console.log("↪️ Retrying rows one by one...");

      // fallback row-by-row
      for (const row of batch) {
        let finalRow = { ...row };

        const { data: single, error: singleError } = await supabase
          .from("gear_items")
          .insert([finalRow])
          .select();

        if (singleError) {
          if (singleError.message.includes("gear_items_blizzard_id_key")) {
            // ⚠️ Duplicate Blizzard ID: retry with null blizzard_id
            console.warn(
              `   ↳ Conflict on blizzard_id=${row.blizzard_id} (${row.name}). Retrying with blizzard_id=null`
            );

            finalRow = { ...row, blizzard_id: null };

            const { data: retried, error: retryError } = await supabase
              .from("gear_items")
              .insert([finalRow])
              .select();

            if (retryError) {
              console.error(
                `   ↳ Still failed (${row.name}): ${retryError.message}`
              );
            } else {
              successfullyInserted.push(...(retried ?? []));
            }
          } else if (singleError.message.includes("gear_items_name_key")) {
            // ⚠️ Duplicate name → skip
            console.warn(
              `   ↳ Skipped (${row.name}): name already exists`
            );
          } else {
            console.error(
              `   ↳ Skipped (${row.name}): ${singleError.message}`
            );
          }
        } else {
          successfullyInserted.push(...(single ?? []));
        }
      }
    } else {
      successfullyInserted.push(...(inserted ?? []));
    }
  }

  console.log(`✅ Insert complete. Rows added: ${successfullyInserted.length}`);

  if (successfullyInserted.length > 0) {
    writeCsv(successfullyInserted, "new_raid_items_report.csv");
  }

  process.exit(0);
}

main();
