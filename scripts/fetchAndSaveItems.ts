import fs from "fs";
import path from "path";
import csvParser from "csv-parser";
import { fileURLToPath } from "url";
import * as dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN;
if (!TOKEN) {
  throw new Error("❌ BLIZZARD_ACCESS_TOKEN missing from .env");
}

async function fetchJSON<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) {
    console.error("❌ Fetch failed", res.status, res.statusText, url);
    return null;
  }
  return (await res.json()) as T;
}

async function searchItemByName(name: string) {
  const params = new URLSearchParams({
    namespace: "static-classic-us",
    "name.en_US": name,
    orderby: "id",
    _page: "1",
    locale: "en_US",
  });

  const url = `https://us.api.blizzard.com/data/wow/search/item?${params}`;
  return fetchJSON<any>(url);
}

function flattenItem(item: any): Record<string, any> {
  const preview = item.preview_item ?? {};

  // Extract stats
  const stats = (preview.stats || []).reduce(
    (acc: Record<string, string>, stat: any) => {
      const statName = stat.type?.name?.en_US || "Unknown";
      acc[`stat_${statName.replace(/\s+/g, "_").toLowerCase()}`] = String(
        stat.value
      );
      return acc;
    },
    {}
  );

  // Extract armor
  const armor = preview.armor?.value ?? "";

  // Extract weapon damage
  const weaponDamage =
    preview.damage?.damage_class?.name?.en_US === "Physical"
      ? `${preview.damage.min}-${preview.damage.max}`
      : "";

  // Extract weapon speed
  const weaponSpeed = preview.weapon?.attack_speed?.value ?? "";

  // Extract spell effects (Equip/Use/Proc text)
  const spells = (preview.spells || []).map(
    (s: any) => s.description?.en_US || ""
  );
  const spellCols: Record<string, string> = {};
  spells.forEach((desc: string, i: number) => {
    spellCols[`spell_${i + 1}`] = desc;
  });

  return {
    id: item.id,
    name: item.name?.en_US ?? "",
    quality: item.quality?.type ?? "",
    quality_name: item.quality?.name?.en_US ?? "",
    item_class: item.item_class?.name?.en_US ?? "",
    item_subclass: item.item_subclass?.name?.en_US ?? "",
    inventory_type: item.inventory_type?.name?.en_US ?? "",
    level: item.level ?? "",
    required_level: item.required_level ?? "",
    icon_url: item.media?.key?.href ?? "",
    armor,
    weapon_damage: weaponDamage,
    weapon_speed: weaponSpeed,
    ...stats,
    ...spellCols,
  };
}

async function main() {
  const csvFile = path.join(__dirname, "csv_only_cleaned.csv");
  if (!fs.existsSync(csvFile)) {
    throw new Error(`CSV not found at ${csvFile}`);
  }

  const names: string[] = [];
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(csvFile)
      .pipe(csvParser({ headers: false }))
      .on("data", (row) => {
        const itemName = row[1]?.trim().replace(/^"|"$/g, "");
        if (itemName) names.push(itemName);
      })
      .on("end", () => resolve())
      .on("error", reject);
  });

  console.log(`📂 Found ${names.length} items to fetch from Blizzard`);

  const outFile = path.join(__dirname, "blizzard_items.csv");
  const outStream = fs.createWriteStream(outFile);

  const allRows: Record<string, any>[] = [];

  for (const name of names) {
    console.log(`🔍 Looking up: ${name}`);
    const data = await searchItemByName(name);

    if (data && data.results && data.results.length > 0) {
      const item = data.results[0].data;
      const flat = flattenItem(item);
      allRows.push(flat);
    } else {
      console.warn(`⚠️ No data found for: ${name}`);
    }
  }

  // Collect all unique headers (dynamic for stats + spells)
  const headers = Array.from(
    new Set(allRows.flatMap((row) => Object.keys(row)))
  );

  // Write CSV
  outStream.write(headers.join(",") + "\n");
  for (const row of allRows) {
    const values = headers.map((h) =>
      row[h] !== undefined ? `"${String(row[h]).replace(/"/g, '""')}"` : ""
    );
    outStream.write(values.join(",") + "\n");
  }

  outStream.end();
  console.log(`✅ Finished! Data saved to ${outFile}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
});
