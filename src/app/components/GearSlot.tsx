// src/app/components/GearSlot.tsx
import React from "react";
import { TIER_LABELS } from "@/lib/tierLabels";

export type GearItem = {
  id: number | string;
  name: string;
  inventory_type: string;
  required_level: number;
  item_level: number;
  item_class: string;
  item_subclass: string;
  icon?: string;
  blizzard_id?: number;
  quality?: string;
  source?: string;
  tier?: { tier: string }[];       // joined table result
  spec?: { spec: string }[];       // joined table result
  weapon_dps?: number | null;
};

const qualityColors: Record<string, string> = {
  poor: "border-gray-500",
  common: "border-white",
  uncommon: "border-green-500",
  rare: "border-blue-500",
  epic: "border-purple-500",
  legendary: "border-orange-500",
};

const hoverGlowColors: Record<string, string> = {
  poor: "hover:shadow-gray-500/50",
  common: "hover:shadow-white/50",
  uncommon: "hover:shadow-green-500/50",
  rare: "hover:shadow-blue-500/75",
  epic: "hover:shadow-purple-500/75",
  legendary: "hover:shadow-orange-500/90",
};

type GearSlotProps = {
  slot: string;
  items: GearItem[];
  activeTier?: string;
};

const GearSlot: React.FC<GearSlotProps> = ({ slot, items, activeTier }) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="mb-6">
      <h3 className="font-bold text-2xl text-indigo-400 mb-3 border-b border-yellow-400">
        {slot.toUpperCase()}
      </h3>
      <div
        className={`grid gap-4 ${
          slot === "Finger" || slot === "Trinket"
            ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        }`}
      >
        {items.map((item) => {
          if (
            item.inventory_type === "Non-equippable" ||
            item.name.startsWith("TEST")
          ) {
            return null;
          }

          const borderClass = item.quality
            ? qualityColors[item.quality.toLowerCase()] || "border-gray-500"
            : "border-gray-500";

          const glowClass = item.quality
            ? hoverGlowColors[item.quality.toLowerCase()] ||
              "hover:shadow-gray-500/50"
            : "hover:shadow-gray-500/50";

          // Handle multiple tiers/specs
          const tierLabels =
            item.tier && item.tier.length > 0
              ? item.tier.map((t) => TIER_LABELS[t.tier] || t.tier).join(", ")
              : null;

          const specLabels =
            item.spec && item.spec.length > 0
              ? item.spec.map((s) => s.spec).join(", ")
              : null;

          return (
            <a
              key={item.id}
              href={`https://classic.wowhead.com/item=${item.blizzard_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`border ${borderClass} rounded-lg p-4 bg-gradient-to-br from-gray-800 via-gray-900 to-gray-800 
                hover:bg-indigo-900 transition transform hover:scale-105 ${glowClass} 
                shadow-lg flex flex-col items-center`}
            >
              {item.icon ? (
                <img
                  src={item.icon}
                  alt={item.name}
                  className="w-16 h-16 mb-2 object-contain"
                />
              ) : (
                <div className="w-16 h-16 mb-2 bg-gray-700 flex items-center justify-center text-gray-400 text-xs">
                  No Icon
                </div>
              )}

              <h4 className="text-lg font-bold text-yellow-300 hover:text-yellow-400 text-center">
                {item.name}
              </h4>

              <p className="text-sm text-gray-300">
                iLvl {item.item_level} • Req {item.required_level}
              </p>

              {/* Show Tier(s) if any */}
              {tierLabels && (
                <p className="text-sm font-bold text-yellow-400">
                  Tier: {tierLabels}
                </p>
              )}

              {/* Show Spec(s) if any */}
              {specLabels && (
                <p className="text-sm text-green-400">Spec: {specLabels}</p>
              )}

              {item.weapon_dps !== null &&
                item.weapon_dps !== undefined &&
                item.weapon_dps > 0 && (
                  <p className="text-sm font-bold text-green-400">
                    DPS: {item.weapon_dps.toFixed(2)}
                  </p>
                )}

              {item.source && (
                <p className="text-sm text-gray-400 mt-1">{item.source}</p>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
};

export default GearSlot;
