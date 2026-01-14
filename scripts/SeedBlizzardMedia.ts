import fs from 'fs';
import path from 'path';
import csv from 'fast-csv';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// --- Supabase client ---
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface GearItemCSV {
  name: string;
  id: string; // Blizzard item id
  icon?: string;
}

async function main() {
  const gearItems: GearItemCSV[] = [];

  // Read CSV
  fs.createReadStream(path.resolve('./scripts/gear_items_with_icons.csv'))
    .pipe(csv.parse({ headers: true }))
    .on('data', (row: any) => {
      if (row.name && row.id) {     
        gearItems.push({ name: row.name, id: row.id, icon: row.icon });
      }
    })
    .on('end', async () => {
      console.log(`CSV loaded: ${gearItems.length} valid items`);

      // Fetch existing rows with non-null slot
      const { data: existingItems, error: fetchError } = await supabase
        .from('gear_items')
        .select('id, name, slot')
        .not('slot', 'is', null);

      if (fetchError) {
        console.error('Error fetching existing items:', fetchError);
        return;
      }

      const updates: { id: number; blizzard_id: string; icon?: string }[] = [];
      const inserts: { name: string; blizzard_id: string; icon?: string }[] = [];

      for (const item of gearItems) {
        const existing = existingItems?.find((e) => e.name === item.name);

        if (existing) {
          updates.push({
            id: existing.id,
            blizzard_id: item.id,
            icon: item.icon,
          });
        } else {
          inserts.push({
            name: item.name,
            blizzard_id: item.id,
            icon: item.icon,
          });
        }
      }

      // Bulk update existing rows
      for (const u of updates) {
        const { error } = await supabase
          .from('gear_items')
          .update({ blizzard_id: u.blizzard_id, icon: u.icon })
          .eq('id', u.id);

        if (error) console.error('Error updating item:', u.id, error);
      }

      console.log(`Updated ${updates.length} items.`);

      // Bulk insert new rows
      if (inserts.length > 0) {
        const { error } = await supabase
          .from('gear_items')
          .insert(inserts);

        if (error) console.error('Error inserting items:', error);
        else console.log(`Inserted ${inserts.length} new items.`);
      }

      console.log('CSV sync complete!');
    });
}

main();
