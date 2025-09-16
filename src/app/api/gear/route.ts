import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { playerClass, playerLevel } = await req.json();

    const { data, error } = await supabase
      .from('gear_items')
      .select('id,name,slot,required_level,class_restrictions,armor_type,source_name')
      .not('required_level','is',null)
      .not('slot','is',null)
      .not('source_name','is',null)
      .not('armor_type','is',null);

    if (error) throw error;

    // Filter client-side class/level/armor rules
    const filtered = (data ?? []).filter((item: any) => {
      // Only items within 5 levels below or equal to playerLevel
      if (item.required_level > playerLevel || item.required_level < playerLevel - 5) return false;

      // Class restrictions
      if (item.class_restrictions?.length && !item.class_restrictions.includes(playerClass)) return false;

      // Armor preference rules
      if (['Mage','Priest','Warlock'].includes(playerClass) && item.armor_type !== 'Cloth') return false;
      if (['Druid','Rogue'].includes(playerClass) && item.armor_type === 'Mail' && playerLevel < 40) return false;
      if (['Hunter','Shaman'].includes(playerClass) && item.armor_type === 'Mail' && playerLevel < 40) return false;
      if (['Warrior','Paladin'].includes(playerClass) && item.armor_type === 'Plate' && playerLevel < 40) return false;

      // Ranged/weapon restrictions
      if (item.slot === 'Ranged') {
        if (!['Hunter','Rogue','Warrior'].includes(playerClass)) return false;
        if (item.armor_type.toLowerCase().includes('wand')) return false;
      }
      if (item.armor_type.toLowerCase().includes('wand') && ['Warrior','Paladin','Shaman','Hunter','Rogue','Druid'].includes(playerClass)) return false;

      // Paladin weapon example
      if (playerClass === 'Paladin') {
        const allowed = ['2-Handed Mace','2-Handed Sword','Main Hand Sword','Off Hand Shield'];
        if (item.slot.includes('Hand') && !allowed.includes(item.armor_type)) return false;
      }

      return true;
    });

    return new Response(JSON.stringify(filtered), { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: 'Failed to fetch gear' }), { status: 500 });
  }
}
