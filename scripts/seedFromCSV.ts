// scripts/seedFromWowhead.ts
import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import Papa from 'papaparse';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { createClient } from '@supabase/supabase-js';

// --- Supabase client ---
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // service key for server-side upserts
);

// --- Type definition ---
export type GearItem = {
  id: number;
  name: string;
  slot?: string | null;
  required_level?: number | null;
  source_name?: string | null;
  armor_type?: string | null;
  stats?: Record<string, number | null> | null;
  image_url?: string | null;
};

// --- Read CSV ---
const csvFile = fs.readFileSync('./output.csv', 'utf-8');
const parsed = Papa.parse<string[]>(csvFile, { skipEmptyLines: true });
const rows: string[][] = (parsed.data as unknown[]).filter(
  (r): r is string[] => Array.isArray(r) && r.length >= 6
);

const items: GearItem[] = rows.map((row) => ({
  id: Number(row[0]),
  name: row[1].trim(),
  slot: row[2].trim(),
  required_level: Number(row[3]),
  source_name: row[4].trim(),
  armor_type: row[5].trim(),
  stats: null,
  image_url: null,
}));

console.log('Parsed items:', items.length);

// --- Scrape Wowhead for stats & image ---
async function getWowheadData(item: GearItem): Promise<Partial<GearItem>> {
  try {
    const url = `https://www.wowhead.com/classic/item=${item.id}`;
    const res = await fetch(url);
    const html = await res.text();
    const $ = cheerio.load(html);

    const stats: Record<string, number> = {};
    $('.q-item-stat').each((_, el) => {
      const text = $(el).text(); // e.g. "+5 Strength"
      const match = text.match(/\+?(\d+)\s+(\w+)/);
      if (match) {
        const [, value, key] = match;
        stats[key] = Number(value);
      }
    });

    const imageUrl = $('meta[property="og:image"]').attr('content') || null;

    return {
      stats: Object.keys(stats).length > 0 ? stats : null,
      image_url: imageUrl,
    };
  } catch (err) {
    console.error(`Error fetching Wowhead data for ${item.name}:`, err);
    return {};
  }
}

// --- Upsert items to Supabase ---
async function upsertItems() {
  for (const item of items) {
    console.log('Processing:', item.name);

    const wowData = await getWowheadData(item);
    const fullItem: GearItem = { ...item, ...wowData };

    const { error } = await supabase
      .from('gear_items')
      .upsert(fullItem, { onConflict: 'id' });

    if (error) {
      console.error('❌ Upsert error:', item.name, error);
    } else {
      console.log('✅ Upserted:', item.name);
    }

    await new Promise((r) => setTimeout(r, 500));
  }
}

upsertItems().then(() => console.log('All done!'));
