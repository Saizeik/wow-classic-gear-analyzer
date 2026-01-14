import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// --- Supabase client ---
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function removeDuplicateGearItems() {
  // Step 1: fetch all gear items ordered by id (or created_at if you have it)
  const { data: allItems, error } = await supabase
    .from('gear_items')
    .select('id, name')
    .order('id', { ascending: true });

  if (error) {
    console.error('Error fetching items:', error);
    return;
  }

  if (!allItems) {
    console.log('No items found.');
    return;
  }

  const seen = new Set<string>();
  const idsToDelete: number[] = [];

  for (const item of allItems) {
    if (seen.has(item.name)) {
      // duplicate found, mark for deletion
      idsToDelete.push(item.id);
    } else {
      seen.add(item.name);
    }
  }

  if (idsToDelete.length === 0) {
    console.log('No duplicates found.');
    return;
  }

  // Step 2: delete duplicates
  const { error: deleteError } = await supabase
    .from('gear_items')
    .delete()
    .in('id', idsToDelete);

  if (deleteError) {
    console.error('Error deleting duplicates:', deleteError);
  } else {
    console.log(`Deleted ${idsToDelete.length} duplicate items.`);
  }
}

removeDuplicateGearItems();