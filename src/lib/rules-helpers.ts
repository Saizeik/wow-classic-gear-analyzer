// lib/rules-helpers.ts

export interface GearRule {
  allowedArmor: string[];
  allowedWeapons: string[];
  priorityArmor: string[];
  bypass?: boolean;
}

// Armor progression
const ARMOR_TIERS: Record<string, string[]> = {
  Cloth: ["Cloth"],
  Leather: ["Cloth", "Leather"],
  Mail: ["Cloth", "Leather", "Mail"],
  Plate: ["Cloth", "Leather", "Mail", "Plate"],
};

export const CLASS_RULES: Record<string, (level: number, tier?: string) => GearRule> = {
  warrior: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Mail"] : ARMOR_TIERS["Plate"],
      allowedWeapons: [
        // One-Handed
        "Axe", "Sword", "Mace", "Dagger", "Fist Weapon",
        // Two-Handed
        "Two-Handed Axe", "Two-Handed Sword", "Two-Handed Mace", "Polearm", "Staff",
        // Ranged
        "Bow", "Crossbow", "Gun", "Thrown",
        // Shield & Offhand
        "Shield", "Off Hand",
      ],
      priorityArmor: level < 40 ? ["Mail"] : ["Plate"],
    };
  },

  paladin: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Mail"] : ARMOR_TIERS["Plate"],
      allowedWeapons: [
        "Axe", "Sword", "Mace",
        "Two-Handed Axe", "Two-Handed Sword", "Two-Handed Mace", "Polearm",
        "Shield", "Off Hand",
      ],
      priorityArmor: level < 40 ? ["Mail"] : ["Plate"],
    };
  },

  hunter: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Leather"] : ARMOR_TIERS["Mail"],
      allowedWeapons: [
        "Axe", "Sword", "Dagger", "Fist Weapon",
        "Two-Handed Axe", "Two-Handed Sword", "Polearm", "Staff",
        "Bow", "Crossbow", "Gun", "Thrown",
      ],
      priorityArmor: level < 40 ? ["Leather"] : ["Mail"],
    };
  },

  shaman: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: level < 40 ? ARMOR_TIERS["Leather"] : ARMOR_TIERS["Mail"],
      allowedWeapons: [
        "Axe", "Mace", "Dagger", "Fist Weapon",
        "Two-Handed Axe", "Two-Handed Mace", "Polearm", "Staff",
        "Shield", "Off Hand",
      ],
      priorityArmor: level < 40 ? ["Leather"] : ["Mail"],
    };
  },

  rogue: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Leather"],
      allowedWeapons: [
        "Dagger", "Fist Weapon",
        "Axe", "Mace", "Sword",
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
        "Mace", "Dagger", "Staff", "Fist Weapon", "Polearm", "Two-Handed Mace",
      ],
      priorityArmor: ["Leather"],
    };
  },

  mage: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: [
        "Wand", "Staff", "Sword", "Dagger", "Off Hand",
      ],
      priorityArmor: ["Cloth"],
    };
  },

  priest: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: [
        "Wand", "Staff", "Mace", "Dagger", "Off Hand",
      ],
      priorityArmor: ["Cloth"],
    };
  },

  warlock: (level, tier) => {
    if (tier) return { allowedArmor: [], allowedWeapons: [], priorityArmor: [], bypass: true };
    return {
      allowedArmor: ARMOR_TIERS["Cloth"],
      allowedWeapons: [
        "Wand", "Staff", "Sword", "Dagger", "Off Hand",
      ],
      priorityArmor: ["Cloth"],
    };
  },
};

export function getRulesForClass(playerClass: string, level: number, tier?: string): GearRule | undefined {
  const classFn = CLASS_RULES[playerClass.toLowerCase()];
  return classFn ? classFn(level, tier) : undefined;
}
