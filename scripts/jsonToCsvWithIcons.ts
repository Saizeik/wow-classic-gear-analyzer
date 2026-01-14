// scripts/jsonToCsvWithIcons.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parse as csvParse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputJSON = path.resolve(__dirname, "comparison.json");
const iconCSVFile = path.resolve(__dirname, "gear_items_with_icons.csv");
const outputFile = path.resolve(__dirname, "comparison_with_icons.csv");

function normalizeName(name: string) {
  return name.trim().toLowerCase().replace(/["',]/g, "");
}

function main() {
  // 1. Load JSON
  const raw = fs.readFileSync(inputJSON, "utf8");
  const data = JSON.parse(raw);

  // Flatten JSON into row objects
  const rows = [
    ...data.matches.map((r: any) => ({
      name: r.name,
      required_level: r.required_level,
      source: r.source,
      match_type: "match",
    })),
    ...data.noMatches.map((r: any) => ({
      name: r.name,
      required_level: r.required_level,
      source: "",
      match_type: "noMatch",
    })),
  ];

  // 2. Load icons.csv
  const iconCSV = fs.readFileSync(iconCSVFile, "utf8");
  const iconRows = csvParse(iconCSV, { columns: true, skip_empty_lines: true });

  // Build lookup for icons
  const iconMap = new Map<string, string>();
  for (const row of iconRows) {
    if (!row.name) continue;
    iconMap.set(normalizeName(row.name), row.icon);
  }

  // 3. Merge data
  const merged = rows.map((row) => {
    const norm = normalizeName(row.name);
    return {
      ...row,
      icon: iconMap.get(norm) || "",
    };
  });

  // 4. Save to CSV
  const csv = stringify(merged, { header: true });
  fs.writeFileSync(outputFile, csv);
  console.log(`✅ Wrote merged CSV with icons to ${outputFile}`);
}

main();
