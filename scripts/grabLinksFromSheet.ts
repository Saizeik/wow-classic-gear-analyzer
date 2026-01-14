// scripts/grabLinksFromSheet.ts
import fs from "fs";
import fetch from "node-fetch";

/**
 * Usage:
 *   npx ts-node --esm scripts/grabLinksFromSheet.ts "<sheetUrl>" [range=D4:D19] [outFile=names.json]
 *
 * Example:
 *   npx ts-node --esm scripts/grabLinksFromSheet.ts \
 *     "https://docs.google.com/spreadsheets/d/10IV_3NEmZdhh8iQXrs2Ek77YyUJbjBMWO5UxIWLlZl0/edit?gid=1246215761#gid=1246215761" \
 *     D4:D19 items.json
 */

function parseSheetIdAndGid(url: string): { id: string; gid: string } {
  const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!m) throw new Error("Could not find spreadsheet ID in URL.");
  const id = m[1];

  // gid can be in query (?gid=) or after a # (…#gid=)
  const gidMatch = url.match(/[?#]gid=(\d+)/);
  const gid = gidMatch?.[1] ?? "0";
  return { id, gid };
}

function stripJsonp(jsonp: string): any {
  // gviz responds with: google.visualization.Query.setResponse({...});
  const start = jsonp.indexOf("{");
  const end = jsonp.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Unexpected GViz payload.");
  const json = jsonp.slice(start, end + 1);
  return JSON.parse(json);
}

function extractLink(htmlOrText: string): { name: string; url: string | null } {
  // Often GViz puts the hyperlink in the formatted cell as HTML <a href="...">Name</a>
  const a = /<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/i.exec(htmlOrText);
  if (a) {
    const url = a[1];
    const name = a[2].replace(/<[^>]*>/g, "").trim();
    return { name, url };
  }
  // No anchor; return plain text
  return { name: htmlOrText.trim(), url: null };
}

async function main() {
  const [sheetUrl, rangeArg, outArg] = process.argv.slice(2);
  if (!sheetUrl) {
    console.error("❌ Usage: ts-node scripts/grabLinksFromSheet.ts <sheetUrl> [range=D124:D137,D143] [outFile=names_Tier2_Balance_Druid.json]");
    process.exit(1);
  }
  const range = rangeArg || "D124:D137,D143";
  const outFile = outArg || "names_Tier2_Balance_Druid.json";

  const { id, gid } = parseSheetIdAndGid(sheetUrl);

  // GViz endpoint (works for viewable-public sheets even if file export is disabled)
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?gid=${gid}&tqx=out:json&range=${encodeURIComponent(
    range
  )}`;

  console.log("📥 Fetching GViz JSON...");
  console.log("🔗", gvizUrl);

  const res = await fetch(gvizUrl, {
    headers: {
      // A UA helps avoid some anti-bot edge cases
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Safari/605.1.15",
    },
  });

  if (!res.ok) {
    console.error(`❌ Failed to fetch GViz data: ${res.status} ${res.statusText}`);
    process.exit(1);
  }

  const body = await res.text();

  let data: any;
  try {
    data = stripJsonp(body);
  } catch (e) {
    console.error("❌ Could not parse GViz response. Body snippet:");
    console.error(body.slice(0, 300) + "...");
    throw e;
  }

  const table = data?.table;
  const rows = table?.rows || [];
  if (!Array.isArray(rows) || rows.length === 0) {
    console.log("⚠️ No rows returned for that range.");
    fs.writeFileSync(outFile, "[]", "utf-8");
    console.log(`✅ Wrote empty array → ${outFile}`);
    return;
  }

  // For a single-column range (D4:D19), each row.c is an array with one cell (col 0)
  const out = rows
    .map((r: any) => r?.c?.[0])
    .filter(Boolean)
    .map((cell: any) => {
      // cell.v is raw value; cell.f is formatted (often contains the <a> tag)
      const formatted = typeof cell.f === "string" ? cell.f : null;
      const raw = typeof cell.v === "string" ? cell.v : (cell.v ?? "").toString();

      if (formatted) {
        return extractLink(formatted);
      }
      // If no formatted HTML, still emit the name
      return { name: raw.trim(), url: null };
    })
    // Filter out empties
    .filter((x: any) => x.name);

  fs.writeFileSync(outFile, JSON.stringify(out, null, 2), "utf-8");
  console.log(`✅ Saved ${out.length} names → ${outFile}`);
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
