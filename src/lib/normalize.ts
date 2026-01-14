// lib/normalize.ts

// Map of common DB values → canonical subclass name
const subclassMap: Record<string, string> = {
    // Axes
    "One-Handed Axe": "One-Handed Axes",
    "Two-Handed Axe": "Two-Handed Axes",
  
    // Maces
    "One-Handed Mace": "One-Handed Maces",
    "Two-Handed Mace": "Two-Handed Maces",
  
    // Swords
    "One-Handed Sword": "One-Handed Swords",
    "Two-Handed Sword": "Two-Handed Swords",
  
    // Fist
    "Fist Weapon": "Fist Weapons",
  
    // Ranged
    "Bow": "Bows",
    "Crossbow": "Crossbows",
    "Gun": "Guns",
    "Thrown Weapon": "Thrown",
  
    // Armor (sometimes singular)
    "Cloth": "Cloth",
    "Leather": "Leather",
    "Mail": "Mail",
    "Plate": "Plate",
  
    // Misc
    "Staff": "Staves",
    "Wand": "Wands",
    "Shield": "Shields",
  };
  
  export function normalizeSubclass(value: string | null | undefined): string {
    if (!value) return "";
    return subclassMap[value] || value;
  }
  