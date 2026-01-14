// scripts/compareCSVs.ts
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const gearFile = path.resolve(__dirname, "gear_items_rows.csv");
const csvOnlyFile = path.resolve(__dirname, "csv_only_cleaned.csv");
const outputFile = path.resolve(__dirname, "comparison.json");

function normalizeName(name: string): string {
  return name.trim().replace(/["',]/g, "").toLowerCase();
}

function main() {
  // Load gear_item_rows.csv
  const gearCSV = fs.readFileSync(gearFile, "utf8");
  const gearRows = parse(gearCSV, { columns: true, skip_empty_lines: true });

  // Load csv_only_cleaned.csv
  const csvOnly = fs.readFileSync(csvOnlyFile, "utf8");
  const csvOnlyRows = parse(csvOnly, { columns: true, skip_empty_lines: true });

  // Build lookup from csv_only (name -> source)
  const csvOnlyMap = new Map<string, string>();
  for (const row of csvOnlyRows) {
    if (!row.name) continue;
    const norm = normalizeName(row.name);
    csvOnlyMap.set(norm, row.source || "");
  }

  const matches: any[] = [];
  const noMatches: any[] = [];

  for (const row of gearRows) {
    if (!row.name) continue;
    const norm = normalizeName(row.name);
    if (csvOnlyMap.has(norm)) {
      matches.push({
        name: row.name,
        required_level: row.required_level,
        source: csvOnlyMap.get(norm),
      });
    } else {
      noMatches.push({
        name: row.name,
        required_level: row.required_level,
      });
    }
  }

  const result = { matches, noMatches };
  fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
  console.log(`✅ Done. Wrote results to ${outputFile}`);
}

main();
