// scripts/updateSourceWithFullReport.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Papa from "papaparse";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

// Fix __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/['",\n]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Read CSV without headers (col3=name, col6=source)
async function readCSV(filePath: string): Promise<[string, string][]> {
  const file = fs.readFileSync(filePath, "utf8");
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: false,
      skipEmptyLines: true,
      complete: (results) => {
        const pairs = (results.data as string[][]).map((row) => [
          row[2], // name
          row[5], // source
        ]);
        resolve(pairs);
      },
      error: (err) => reject(err),
    });
  });
}

async function updateSources(rows: [string, string][]) {
  const matchedUpdated: { name: string; source: string }[] = [];
  const matchedSkipped: { name: string; source: string }[] = [];
  const csvOnly: { name: string; source: string }[] = [];
  const dbOnly: { name: string }[] = [];

  // Fetch all DB items
  const { data: dbItems, error: dbError } = await supabase
    .from("gear_items")
    .select("id, name, source");

  if (dbError || !dbItems) {
    throw new Error("Failed to fetch DB items: " + dbError?.message);
  }

  // Build lookup maps
  const dbMap = new Map(
    dbItems.map((item) => [normalizeName(item.name), item])
  );
  const csvMap = new Map(rows.map(([name, source]) => [normalizeName(name), source]));

  // Process CSV rows
  for (const [name, source] of rows) {
    if (!name || !source) continue;
    const norm = normalizeName(name);
    const dbItem = dbMap.get(norm);

    if (!dbItem) {
      csvOnly.push({ name, source });
      continue;
    }

    if (!dbItem.source || dbItem.source.trim() === "") {
      const { error } = await supabase
        .from("gear_items")
        .update({ source })
        .eq("id", dbItem.id);

      if (error) {
        console.error(`❌ Error updating ${name}:`, error.message);
      } else {
        console.log(`✅ Updated source for: ${name}`);
        matchedUpdated.push({ name, source });
      }
    } else {
      console.log(`⏩ Skipped (already has source): ${name}`);
      matchedSkipped.push({ name, source });
    }
  }

  // DB-only items
  for (const item of dbItems) {
    if (!csvMap.has(normalizeName(item.name))) {
      dbOnly.push({ name: item.name });
    }
  }

  // Write reconciliation report
  const reportPath = path.join(__dirname, "source_report.csv");
  const reportData = [
    ["status", "name", "source"],
    ...matchedUpdated.map((m) => ["UPDATED", m.name, m.source]),
    ...matchedSkipped.map((s) => ["SKIPPED_HAS_SOURCE", s.name, s.source]),
    ...csvOnly.map((c) => ["CSV_ONLY", c.name, c.source]),
    ...dbOnly.map((d) => ["DB_ONLY", d.name, ""]),
  ];

  fs.writeFileSync(reportPath, Papa.unparse(reportData));
  console.log(`\n📄 Full report written to ${reportPath}`);
}

async function main() {
  try {
    const csvPath = path.join(__dirname, "output.csv");
    console.log(`📂 Reading CSV: ${csvPath}`);

    const rows = await readCSV(csvPath);
    console.log(`Found ${rows.length} rows.`);

    await updateSources(rows);
    console.log("🎉 Done updating sources with full reconciliation!");
  } catch (err) {
    console.error("Fatal error:", err);
  }
}

main();
