import fetch from 'node-fetch';
import fs from 'fs';
import { parse } from 'json2csv';
import dotenv from 'dotenv';
dotenv.config();

const TOKEN = process.env.BLIZZARD_ACCESS_TOKEN!;
const REGION = 'us';
const NAMESPACE = 'static-classic-us';
const LOCALE = 'en_US';
const BASE = `https://${REGION}.api.blizzard.com/data/wow`;

const OUTPUT = 'armor_weapon_full.csv';
const BATCH_SIZE = 20;
const DELAY = 500; // ms between batches

interface ItemDetail {
  id: number;
  name: string;
  quality?: { name: string };
  level?: number;
  required_level?: number;
  item_class?: { name: string; id: number };
  item_subclass?: { name: string };
  inventory_type?: { name: string };
  binding?: { name: string };
  unique_equipped?: string;
  weapon?: any;
  stats?: Array<any>;
  spells?: Array<any>;
  requirements?: any;
  durability?: any;
  purchase_price?: number;
  sell_price?: any;
}

async function fetchJSON<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) {
    // console.error('Fetch error', url, res.status, res.statusText);
    return null;
  }
  return (await res.json()) as T;
}

async function fetchSearchItems(page = 1): Promise<number[]> {
  // Try the search endpoint if available
  const url = `${BASE}/search/item?namespace=${NAMESPACE}&locale=${LOCALE}&_page=${page}&pageSize=100&orderby=id`;
  const data: any = await fetchJSON<any>(url);
  if (!data || !data.results) return [];
  const ids: number[] = [];
  for (const r of data.results) {
    const cls = r.data?.item_class?.name;
    if (cls === 'Weapon' || cls === 'Armor') {
      ids.push(r.data.id);
    }
  }
  return ids;
}

async function fetchItemDetail(id: number): Promise<ItemDetail | null> {
  const url = `${BASE}/item/${id}?namespace=${NAMESPACE}&locale=${LOCALE}`;
  return await fetchJSON<ItemDetail>(url);
}

async function fetchItemMediaIcon(id: number): Promise<string | null> {
  const url = `${BASE}/media/item/${id}?namespace=${NAMESPACE}&locale=${LOCALE}`;
  const data: any = await fetchJSON<any>(url);
  if (data?.assets && Array.isArray(data.assets) && data.assets.length > 0) {
    return data.assets[0].value;
  }
  return null;
}

function transform(detail: ItemDetail, iconUrl: string | null) {
  const itemClassId = detail.item_class?.id;
  if (itemClassId !== 2 && itemClassId !== 4) { // 2 = Weapon, 4 = Armor
    return null;
  }

  return {
    id: detail.id,
    name: detail.name,
    quality: detail.quality?.name ?? '',
    level: detail.level ?? '',
    required_level: detail.required_level ?? '',
    item_class: detail.item_class?.name ?? '',
    item_subclass: detail.item_subclass?.name ?? '',
    inventory_type: detail.inventory_type?.name ?? '',
    binding: detail.binding?.name ?? '',
    unique_equipped: detail.unique_equipped ?? '',
    weapon_damage_min: detail.weapon?.damage?.min_value ?? '',
    weapon_damage_max: detail.weapon?.damage?.max_value ?? '',
    weapon_dps: detail.weapon?.dps?.display_string ?? '',
    additional_damage: detail.weapon?.additional_damage?.map((d: any) => d.display_string).join('; ') ?? '',
    stats: detail.stats?.map(s => s.display?.display_string).join('; ') ?? '',
    spells: detail.spells?.map(s => `${s.spell?.name}: ${s.description}`).join(' | ') ?? '',
    requirements_level: detail.requirements?.level?.display_string ?? '',
    durability: detail.durability?.display_string ?? '',
    sell_price: detail.sell_price ?? '',
    icon_url: iconUrl ?? ''
  };
}

async function main() {
  const allItems: any[] = [];
  let idsSet = new Set<number>();

  console.log('Trying search to get some armor/weapon IDs...');
  // Try first page
  const searchIds = await fetchSearchItems(1);
  searchIds.forEach(id => idsSet.add(id));

  if (idsSet.size === 0) {
    console.warn('Search endpoint didn’t return armor/weapon IDs, falling back to brute force by ID range.');
  }

  // If searchIds are empty or incomplete, fallback
  const START = 1;
  const END = 20000; // adjust range upward as needed
  for (let i = START; i <= END; i += BATCH_SIZE) {
    const batch = [];
    for (let j = 0; j < BATCH_SIZE; j++) {
      const id = i + j;
      if (!idsSet.has(id)) {
        batch.push(id);
      }
    }
    const details = await Promise.all(batch.map(fetchItemDetail));
    await Promise.all(details.map(async (d, idx) => {
      if (!d) return;
      const icon = await fetchItemMediaIcon(d.id);
      const tr = transform(d, icon);
      if (tr) {
        allItems.push(tr);
      }
    }));

    console.log(`Processed IDs ${i} to ${i + BATCH_SIZE -1}, found items so far: ${allItems.length}`);
    await new Promise(r => setTimeout(r, DELAY));
  }

  if (allItems.length === 0) {
    console.error('No armor/weapon items found in detail. Check namespace / token / endpoint support.');
    return;
  }

  // safely get header keys
  const fields = Object.keys(allItems[0]);
  const csv = parse(allItems, { fields });
  fs.writeFileSync(OUTPUT, csv, 'utf-8');
  console.log(`Saved CSV: ${OUTPUT}, total items: ${allItems.length}`);
}

main().catch(err => {
  console.error('Fatal error', err);
});
