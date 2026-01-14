// lib/rules-helpers.ts

export interface GearRule {
  allowedArmor: string[];
  allowedWeapons: string[];
  priorityArmor: string[];
  bypass?: boolean;
}

// Armor hierarchy
const ARMOR_TIERS: Record<string, string[]> = {
  Cloth: ["Cloth"],
  Leather: ["Leather", "Cloth"],
  Mail: ["Mail", "Leather", "Cloth"],
  Plate: ["Plate", "Mail", "Leather", "Cloth"],
};

export const CLASS_RULES: Record<string, (level: number, tier?: string) => GearRule> = {
  warrior: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Mail"] : ARMOR_TIERS["Plate"],
      allowedWeapons: [
        "Axe", "Mace", "Sword", "Polearm", "Dagger", "Fist Weapon", "Staff",
        "Bow", "Crossbow", "Gun", "Thrown",
      ],
      priorityArmor: level < 40 ? ["Mail"] : ["Plate"],
    };
  },
  paladin: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Mail"] : ARMOR_TIERS["Plate"],
      allowedWeapons: [
        "Axe", "Mace", "Sword", "Polearm",
      ],
      priorityArmor: level < 40 ? ["Mail"] : ["Plate"],
    };
  },
  shaman: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Leather"] : ARMOR_TIERS["Mail"],
      allowedWeapons: [
        "Axe", "Mace", "Polearm", "Staff", "Fist Weapon", "Dagger",
      ],
      priorityArmor: level < 40 ? ["Leather"] : ["Mail"],
    };
  },
  hunter: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Leather"] : ARMOR_TIERS["Mail"],
      allowedWeapons: [
        "Axe", "Sword", "Polearm", "Staff", "Dagger", "Fist Weapon",
        "Bow", "Crossbow", "Gun", "Thrown",
      ],
      priorityArmor: level < 40 ? ["Leather"] : ["Mail"],
    };
  },
  rogue: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Leather"],
      allowedWeapons: [
        "Dagger", "Fist Weapon", "Axe", "Mace", "Sword",
        "Bow", "Crossbow", "Gun", "Thrown",
      ],
      priorityArmor: ["Leather"],
    };
  },
  druid: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Leather"],
      allowedWeapons: [
        "Mace", "Dagger", "Staff", "Fist Weapon", "Polearm",
      ],
      priorityArmor: ["Leather"],
    };
  },
  mage: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: ["Sword", "Dagger", "Staff", "Wand"],
      priorityArmor: ["Cloth"],
    };
  },
  priest: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: ["Mace", "Dagger", "Staff", "Wand"],
      priorityArmor: ["Cloth"],
    };
  },
  warlock: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: ["Sword", "Dagger", "Staff", "Wand"],
      priorityArmor: ["Cloth"],
    };
  },
};

export function getRulesForClass(playerClass: string, level: number, tier?: string): GearRule | undefined {
  const classFn = CLASS_RULES[playerClass.toLowerCase()];
  return classFn ? classFn(level, tier) : undefined;
}
