// scripts/cleanCSVOnly.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// ✅ ESM-safe __dirname replacement
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function cleanText(text: string): string {
  return text
    .replace(/[",]/g, "")    // remove quotes and commas
    .replace(/\(.*?\)/g, "") // remove parentheses content
    .replace(/\s+/g, " ")    // collapse multiple spaces
    .trim();
}

async function main() {
  const inputPath = path.resolve(__dirname, "source_report.csv");
  const outputPath = path.resolve(__dirname, "csv_only_cleaned.csv");

  const lines = fs.readFileSync(inputPath, "utf8").split("\n").filter(Boolean);

  // Write header first
  const cleaned: string[] = ["name,source"];

  for (const line of lines) {
    const parts = line.split(",");
    if (parts.length < 3) continue;

    const rawName = parts[1];
    const rawSource = parts[2];

    const name = cleanText(rawName);
    const source = cleanText(rawSource);

    cleaned.push(`${name},${source}`);
  }

  fs.writeFileSync(outputPath, cleaned.join("\n"), "utf8");
  console.log(`✅ Cleaned CSV written to ${outputPath}`);
}

main().catch(console.error);
