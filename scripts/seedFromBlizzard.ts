import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// --- Supabase client ---
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const sqlFilePath = path.resolve('./scripts/classic_wow_items.sql');
const sql = fs.readFileSync(sqlFilePath, 'utf-8');

// Match all INSERT statements
const inserts = sql.match(/INSERT INTO `items`.*?;/gs);

const itemsToUpsert: any[] = [];

// Helper: parse SQL values safely, respecting quotes and NULLs
function parseSqlValues(valuesStr: string) {
  const result: string[] = [];
  let current = '';
  let inString = false;

  for (let i = 0; i < valuesStr.length; i++) {
    const char = valuesStr[i];

    if (char === "'" && valuesStr[i - 1] !== "\\") {
      inString = !inString;
      current += char;
    } else if (char === "," && !inString) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current) result.push(current.trim());
  return result.map((v) => (v === 'NULL' ? null : v.replace(/^'|'$/g, '')));
}

inserts?.forEach((line) => {
  const matches = line.match(/\((.*?)\)/gs);
  matches?.forEach((m) => {
    const rawValues = m.slice(1, -1); // remove parentheses
    const values = parseSqlValues(rawValues);

    if (!values[0]) return; // skip empty lines

    const item = {
      id: Number(values[0]),
      name: values[1] || '',
      item_level: Number(values[3]) || 0,
      stats: {}, // fill as needed
      image_url: null,
    };

    itemsToUpsert.push(item);
  });
});

console.log(`Parsed ${itemsToUpsert.length} items. Upserting...`);

(async () => {
  for (const item of itemsToUpsert) {
    const { error } = await supabase
      .from('gear_items')
      .upsert(item, { onConflict: 'id' });

    if (error) {
      console.error(`❌ Upsert error for ${item.name} (${item.id}):`, error);
    } else {
      console.log(`✅ Upserted: ${item.name} (${item.id})`);
    }
  }

  console.log('Seeding complete.');
})();
