// scripts/downloadBisCsv.ts
import fs from "fs";
import fetch from "node-fetch";

const SHEET_ID = "10IV_3NEmZdhh8iQXrs2Ek77YyUJbjBMWO5UxIWLlZl0";
const GID = "1246215761";
const OUTPUT = "bis_items.csv";

async function main() {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID}`;
  console.log(`📥 Downloading CSV from ${url}`);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);

  const csv = await res.text();
  fs.writeFileSync(OUTPUT, csv, "utf8");

  console.log(`✅ Saved ${OUTPUT} (${csv.split("\n").length} rows)`);
}

main().catch(err => {
  console.error("❌ Error:", err);
  process.exit(1);
});
