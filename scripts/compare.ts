// scripts/compare.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Papa from "papaparse";

// ✅ Define __dirname for ESM at the very top
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Helper: Read CSV and collect item names ---
async function readCSV(filePath: string): Promise<Set<string>> {
  const file = fs.readFileSync(filePath, "utf8");

  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const names = new Set(
          results.data.map((row: any) => (row.name ? row.name.trim() : ""))
        );
        resolve(names);
      },
      error: (err) => reject(err),
    });
  });
}

// --- Main ---
async function main() {
  try {
    // Adjust file names here
    const file1 = path.join(__dirname, "armor_weapon_full.csv");
    const file2 = path.join(__dirname, "output.csv");

    const names1 = await readCSV(file1);
    const names2 = await readCSV(file2);

    const missingInFile2 = [...names1].filter((n) => !names2.has(n));
    const missingInFile1 = [...names2].filter((n) => !names1.has(n));
    const matches = [...names1].filter((n) => names2.has(n));

    console.log("✅ Matches:", matches.length);
    console.log("❌ Missing in file2:", missingInFile2.length);
    console.log("❌ Missing in file1:", missingInFile1.length);

    const report = {
      totalFile1: names1.size,
      totalFile2: names2.size,
      matches,
      missingInFile1,
      missingInFile2,
    };

    const outPath = path.join(__dirname, "compare-report.json");
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log("📄 Report saved to", outPath);
  } catch (err) {
    console.error("Error comparing CSVs:", err);
  }
}

main();
