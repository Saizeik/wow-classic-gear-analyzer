// scripts/seedGear.ts
import axios from "axios";
import * as cheerio from "cheerio";
import fsExtra from "fs-extra";
const { ensureDir, writeJson } = fsExtra;
import { createClient, SupabaseClient } from "@supabase/supabase-js";

// ---------- SUPABASE TYPES ----------
export type Database = {
  public: {
    Tables: {
      gear: {
        Row: {
          id: number;
          name: string;
          slot: string;
          required_level: number;
          class_restrictions: string[];
          stats: Record<string, number>;
          source_type: string;
          source_name: string;
          zone: string;
        };
        Insert: {
          id: number;
          name: string;
          slot: string;
          required_level: number;
          class_restrictions: string[];
          stats: Record<string, number>;
          source_type: string;
          source_name: string;
          zone: string;
        };
        Update: Partial<Insert>;
      };
    };
    Views: {};
    Functions: {};
  };
};

// ---------- SUPABASE CLIENT ----------
const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase: SupabaseClient<Database> = createClient<Database>(supabaseUrl, supabaseKey);

// ---------- CONFIG ----------
const ITEM_IDS = [19019, 12662, 12663]; // start small
const DATA_FILE = "data/gear.json";

// ---------- SLOT & STAT MAP ----------
const SLOT_MAP: Record<string,string> = {
  Head: "head",
  Neck: "neck",
  Shoulders: "shoulders",
  Chest: "chest",
  Legs: "legs",
  Feet: "feet",
  Hands: "hands",
  Waist: "waist",
  Wrists: "wrists",
  Finger: "ring",       // duplicate to ring1 & ring2 in scraper
  Trinket: "trinket",   // duplicate to trinket1 & trinket2
  Weapon: "weapon",
  Shield: "offhand"
};

const STAT_MAP: Record<string,string> = {
  STR: "strength",
  AGI: "agility",
  STA: "stamina",
  INT: "intellect",
  SPI: "spirit",
  DEF: "defense",
  ARMOR: "armor",
  HIT: "hit",
  CRIT: "crit",
  SPELL_POWER: "spell_power",
  MP5: "mp5"
};

// ---------- SCRAPE FUNCTION ----------
async function scrapeItem(id: number) {
  try {
    const url = `https://classic.wowhead.com/item=${id}`;
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);

    const name = $("h1").first().text().trim();
    if (!name) return null;

    const lvlText = $(".icon-50 ~ b").first().text().trim();
    const required_level = parseInt(lvlText) || 0;

    const slotText = $("td:contains('Slot') + td").text().trim();
    let slots: string[] = [];
    if (slotText === "Finger") slots = ["ring1", "ring2"];
    else if (slotText === "Trinket") slots = ["trinket1", "trinket2"];
    else slots = [SLOT_MAP[slotText] || "unknown"];

    const classText = $("td:contains('Classes') + td").text().trim();
    const class_restrictions = classText.split(",").map(s => s.trim()).filter(Boolean);

    const stats: Record<string, number> = {};
    $("td:contains('Equip')").nextAll("td").each((i, el) => {
      const text = $(el).text().trim();
      const match = text.match(/\+?(\d+)\s+(\w+)/);
      if (match) {
        const [, value, stat] = match;
        const mappedStat = STAT_MAP[stat.toUpperCase()];
        if (mappedStat) stats[mappedStat] = parseInt(value);
      }
    });

    const source_type = $("td:contains('Dropped by')").length ? "drop" : "quest";
    const source_name = $("td:contains('Dropped by') + td").text().trim() || "";
    const zone = $("td:contains('Zone') + td").text().trim() || "";

    const baseItem = { id, name, required_level, class_restrictions, stats, source_type, source_name, zone };
    return slots.map(slot => ({ ...baseItem, slot }));
  } catch(err) {
    console.error(`❌ Failed to scrape item ${id}:`, err);
    return null;
  }
}

// ---------- MAIN FUNCTION ----------
async function seedGear() {
  await ensureDir("data");
  const gearBackup: Database["public"]["Tables"]["gear"]["Insert"][] = [];

  for (const id of ITEM_IDS) {
    const items = await scrapeItem(id);
    if (!items) continue;

    for (const item of items) {
      const { error } = await supabase
        .from("gear")
        .upsert(item, { onConflict: ["id","slot"] });
      if (error) console.error(`❌ Failed to insert ${item.id} (${item.slot}):`, error);
      else console.log(`✅ Inserted ${item.id} (${item.slot}) - ${item.name}`);

      gearBackup.push(item);
    }
  }

  await writeJson(DATA_FILE, gearBackup, { spaces: 2 });
  console.log(`🎉 Finished seeding ${gearBackup.length} items to Supabase and saved JSON!`);
}

// ---------- RUN ----------
seedGear();
