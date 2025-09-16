'use client';

import { useState, useEffect } from 'react';
import GearSlot from './components/GearSlot';

type GearItem = {
  id: number;
  name: string;
  slot: string;
  required_level: number;
  class_restrictions?: string[];
  armor_type: string;
  source_name: string;
};

const CLASS_OPTIONS = [
  "Warrior", "Paladin", "Hunter", "Rogue", 
  "Priest", "Shaman", "Mage", "Warlock", "Druid"
];

export default function Home() {
  const [playerClass, setPlayerClass] = useState("Warrior");
  const [playerLevel, setPlayerLevel] = useState(1);
  const [gear, setGear] = useState<GearItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchGear() {
      setLoading(true);
      try {
        const res = await fetch('/api/gear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerClass, playerLevel })
        });
        const data = await res.json();
        setGear(data || []);
      } catch (err) {
        console.error(err);
        setGear([]);
      }
      setLoading(false);
    }

    fetchGear();
  }, [playerClass, playerLevel]);

  const grouped: Record<string, GearItem[]> = {};
  gear.forEach(item => {
    if (!grouped[item.slot]) grouped[item.slot] = [];
    grouped[item.slot].push(item);
  });

  return (
    <div className="p-6 max-w-6xl mx-auto bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 min-h-screen text-gray-100">
      <h1 className="text-4xl font-bold mb-6 text-yellow-400 drop-shadow-lg">
        WoW Classic Gear Analyzer
      </h1>

      <div className="flex gap-4 mb-6">
        <select
          className="border rounded p-2 bg-gray-800 text-gray-100 hover:bg-yellow-500 transition-colors duration-200"
          value={playerClass}
          onChange={(e) => setPlayerClass(e.target.value)}
        >
          {CLASS_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <input
          type="number"
          min={1}
          max={60}
          className="border rounded p-2 w-20 bg-gray-800 text-gray-100 focus:ring-2 focus:ring-yellow-400"
          value={playerLevel}
          onChange={(e) => setPlayerLevel(Number(e.target.value) || 1)}
        />
      </div>

      {loading && <p>Loading gear...</p>}

      {!loading && Object.keys(grouped).map(slot => (
        <GearSlot key={slot} slot={slot} items={grouped[slot]} />
      ))}
    </div>
  );
}
