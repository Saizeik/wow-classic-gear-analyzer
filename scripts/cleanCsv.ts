// scripts/cleanCsv.ts
import fs from "fs";
import path from "path";
import csvParser from "csv-parser";
import { fileURLToPath } from "url";

interface CsvRow {
  name: string;
  source: string;
}

// Recreate __dirname and __filename in ESM/TS
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function cleanCsv() {
  const input = path.join(__dirname, "csv_only_cleaned.csv");
  const output = path.join(__dirname, "csv_only_fixed.csv");

  if (!fs.existsSync(input)) {
    throw new Error(`❌ Input CSV not found: ${input}`);
  }

  const rows: CsvRow[] = [];

  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(input)
      .pipe(csvParser({ headers: false }))
      .on("data", (row: string[]) => {
        const name = row[0]?.trim();
        const source = row[1]?.trim();

        // Skip the header row
        if (!name || name.toLowerCase() === "name") return;

        rows.push({ name, source: source || "" });
      })
      .on("end", resolve)
      .on("error", reject);
  });

  const header = "name,source\n";
  const body = rows.map((r) => `${r.name},${r.source}`).join("\n"); // ✅ no quotes

  fs.writeFileSync(output, header + body, "utf8");
  console.log(`✅ Cleaned CSV written → ${output} with ${rows.length} items`);
}

cleanCsv().catch((err) => console.error("Fatal error:", err));
