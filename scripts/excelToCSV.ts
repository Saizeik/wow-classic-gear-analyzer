// seed-gear-items.ts
import fs from 'fs';
import Papa from 'papaparse';
import { createClient } from '@supabase/supabase-js';

// --- Supabase setup ---
const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

// --- CSV file ---
const csvFile = fs.readFileSync('./output.csv', 'utf-8');

// --- Parse CSV ---
const parsed = Papa.parse<string[]>(csvFile, { skipEmptyLines: true });

// --- Filter valid rows ---
const rows: string[][] = (parsed.data as unknown[]).filter(
  (r): r is string[] => Array.isArray(r) && r.length >= 7
);

// --- Map to your table ---
interface GearItemSeed {
  id: number;
  name: string;
  slot: string | null;
  required_level: number | null;
  source_name: string | null;
  source_type: string | null;
  armor_type: string | null;
}

const items: GearItemSeed[] = rows.map((row) => ({
  id: Number(row[1]),
  name: row[2].trim(),
  slot: row[4].trim() || null,
  required_level: Number(row[3]) || null,
  source_name: row[5].trim() || null,
  source_type: row[5].trim() || null, // you can adjust if needed
  armor_type: row[6].trim() || null,
}));

console.log('Parsed items:', items.length);

// --- Insert into Supabase ---
async function insertItems() {
  const batchSize = 100; // avoid big inserts
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);

    const { data, error } = await supabase.from('gear_items').upsert(batch, {
      onConflict: 'id', // id is PK
    });

    if (error) {
      console.error('❌ Error inserting batch:', error);
    } else {
      console.log(`✅ Inserted batch: ${data?.length} rows`);
    }
  }
}

insertItems().then(() => console.log('All done!'));
