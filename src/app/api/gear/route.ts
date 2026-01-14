// src/app/api/gear/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabaseClient";
import { getRulesForClass, GearRule } from "@/lib/rules-helpers";
import { normalizeSubclass } from "@/lib/normalize";

const supabase = createServerSupabaseClient();

async function fetchGear(
  playerClass: string,
  level: number,
  tier?: string,
  spec?: string
) {
  console.log("Fetching gear for:", { playerClass, level, tier, spec });

  let query;

  // --- Mode 1: Tier + Spec ---
  if (tier && spec) {
    query = supabase
      .from("gear_items")
      .select(`
        id, name, inventory_type, required_level, item_level,
        item_class, item_subclass, quality, icon, blizzard_id,
        source, weapon_dps,
        gear_item_tiers!inner(tier),
        gear_item_specs!inner(spec)
      `)
      .eq("gear_item_tiers.tier", tier)
      .eq("gear_item_specs.spec", spec);

  // --- Mode 2: Tier only ---
  } else if (tier) {
    query = supabase
      .from("gear_items")
      .select(`
        id, name, inventory_type, required_level, item_level,
        item_class, item_subclass, quality, icon, blizzard_id,
        source, weapon_dps,
        gear_item_tiers!inner(tier)
      `)
      .eq("gear_item_tiers.tier", tier);

  // --- Mode 3: Non-tier ---
  } else {
    query = supabase
      .from("gear_items")
      .select(`
        id, name, inventory_type, required_level, item_level,
        item_class, item_subclass, quality, icon, blizzard_id,
        source, weapon_dps
      `)
      .lte("required_level", level)
      .gte("required_level", Math.max(1, level - 5));
  }

  query = query
    .neq("inventory_type", "Non-equippable")
    .not("name", "ilike", "TEST%");

  const { data, error } = await query;
  if (error) {
    console.error("Supabase error fetching gear:", error);
    return {};
  }

  const specRules: GearRule | undefined = getRulesForClass(playerClass, level, tier);
  const grouped: Record<string, any[]> = {};

  for (const item of data || []) {
    const slot = item.inventory_type || "Other";

    // Always allowed slots
    const alwaysAllowed = ["Neck", "Finger", "Trinket", "Back"];
    if (alwaysAllowed.includes(slot)) {
      grouped[slot] = grouped[slot] || [];
      grouped[slot].push(item);
      continue;
    }

    // Apply class restrictions only for non-tier gear
    if (!tier && specRules && !specRules.bypass) {
      const subclass = normalizeSubclass(item.item_subclass ?? "");
      const isArmor = item.item_class === "Armor";
      const isWeapon = item.item_class === "Weapon";

      if (isArmor && !specRules.allowedArmor.includes(subclass)) continue;
      if (isWeapon && !specRules.allowedWeapons.includes(subclass)) continue;
    }

    grouped[slot] = grouped[slot] || [];
    grouped[slot].push(item);
  }

  // Sorting & trimming
  for (const slot in grouped) {
    grouped[slot] = grouped[slot].sort((a, b) => {
      if (tier) {
        return (b.weapon_dps || 0) - (a.weapon_dps || 0);
      }
      return (b.item_level || 0) - (a.item_level || 0);
    });

    if (slot === "Trinket") {
      grouped[slot] = grouped[slot].slice(0, 2);
    } else if (slot === "Finger") {
      // show all rings if tiered, top 2 if non-tier
      grouped[slot] = tier ? grouped[slot] : grouped[slot].slice(0, 2);
    } else {
      grouped[slot] = grouped[slot].slice(0, 5);
    }
  }

  return grouped;
}

// --- API Routes ---
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const playerClass = searchParams.get("class") || "";
  const level = parseInt(searchParams.get("level") || "60", 10);

  // --- Fetch tiers ---
  if (searchParams.get("meta") === "tiers") {
    const { data, error } = await supabase
      .from("gear_item_tiers")
      .select("tier, gear_item_id, gear_items!inner(id)");

    if (error) {
      console.error("Supabase error fetching tiers:", error);
      return NextResponse.json([]);
    }

    const distinctTiers = [...new Set((data || []).map((d) => d.tier))].sort();
    return NextResponse.json(distinctTiers);
  }

  // --- Fetch specs ---
  if (searchParams.get("meta") === "specs") {
    const tier = searchParams.get("tier");
    if (!tier) return NextResponse.json([]);

    const { data, error } = await supabase
      .from("gear_item_specs")
      .select("spec, gear_item_id, gear_items!inner(id)")
      .not("spec", "is", null);

    if (error) {
      console.error("Supabase error fetching specs:", error);
      return NextResponse.json([]);
    }

    const distinctSpecs = [...new Set((data || []).map((d) => d.spec).filter(Boolean))].sort();
    return NextResponse.json(distinctSpecs);
  }

  // --- Default: fetch gear ---
  const tier = searchParams.get("tier") || undefined;
  const spec = searchParams.get("spec") || undefined;
  const gear = await fetchGear(playerClass, level, tier, spec);
  return NextResponse.json(gear);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const playerClass = body.playerClass || "";
  const level = parseInt(body.playerLevel || "60", 10);
  const tier = body.tier || undefined;
  const spec = body.spec || undefined;

  const gear = await fetchGear(playerClass, level, tier, spec);
  return NextResponse.json(gear);
}
