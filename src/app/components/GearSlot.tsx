// components/GearSlot.tsx
import React from 'react';

type GearItem = {
  id: number;
  name: string;
  slot: string;
  required_level: number;
  class_restrictions?: string[];
  armor_type: string;
  source_name: string;
  quality?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'; // optional
};

// Map item quality to border/glow colors
const qualityColors: Record<string, string> = {
  common: 'border-gray-500',
  uncommon: 'border-green-500',
  rare: 'border-blue-500',
  epic: 'border-purple-500',
  legendary: 'border-yellow-400',
};

const hoverGlowColors: Record<string, string> = {
  common: 'hover:shadow-gray-500/50',
  uncommon: 'hover:shadow-green-500/50',
  rare: 'hover:shadow-blue-500/75',
  epic: 'hover:shadow-purple-500/75',
  legendary: 'hover:shadow-yellow-400/90',
};

type GearSlotProps = {
  slot: string;
  items: GearItem[];
};

const GearSlot: React.FC<GearSlotProps> = ({ slot, items }) => {
  return (
    <div className="mb-6">
      <h3 className="font-bold text-2xl text-indigo-400 mb-3 border-b border-yellow-400">
        {slot.toUpperCase()}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {items.map((item) => {
          const borderClass = item.quality ? qualityColors[item.quality] : 'border-gray-500';
          const glowClass = item.quality ? hoverGlowColors[item.quality] : 'hover:shadow-gray-500/50';

          return (
            <a
              key={item.id}
              href={`https://classic.wowhead.com/item=${item.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`border ${borderClass} rounded-lg p-4 bg-gradient-to-br from-gray-800 via-gray-900 to-gray-800
                          hover:bg-indigo-900 transition transform hover:scale-105 ${glowClass} shadow-lg`}
            >
              <h4 className="text-lg font-bold text-yellow-300 hover:text-yellow-400 transition-colors duration-200">
                {item.name}
              </h4>
              <p className="text-sm text-gray-300">Armor/Weapon: {item.armor_type}</p>
              <p className="text-sm text-gray-400">Required Level: {item.required_level}</p>
              <p className="text-sm text-gray-400">Source: {item.source_name}</p>
            </a>
          );
        })}
      </div>
    </div>
  );
};

export default GearSlot;
