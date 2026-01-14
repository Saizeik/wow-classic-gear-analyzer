import fetch from "node-fetch";
import * as cheerio from "cheerio";

export async function scrapeWowClassicItem(itemId: number) {
  const url = `https://wowclassicdb.com/item/${itemId}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Failed to fetch item ${itemId}: ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  // Item name (example selector, may need adjustment)
  const name = $("h1").first().text().trim();

  // Example: pull stats from the tooltip box
  const stats: Record<string, string> = {};
  $(".tt_content table tr").each((_, el) => {
    const text = $(el).text().trim();
    if (text.startsWith("+")) {
      // e.g. "+15 Strength"
      const match = text.match(/\+(\d+)\s+(.+)/);
      if (match) {
        stats[match[2]] = match[1];
      }
    }
  });

  // Example: weapon damage/DPS
  let dps: string | undefined;
  $(".tt_content table tr").each((_, el) => {
    const text = $(el).text().trim();
    if (text.includes("damage per second")) {
      dps = text;
    }
  });

  return {
    id: itemId,
    name,
    stats,
    dps,
    source: url,
  };
}

// Run directly for testing
if (require.main === module) {
  scrapeWowClassicItem(18803) // Finkle's Lava Dredger (example)
    .then(console.log)
    .catch(console.error);
}