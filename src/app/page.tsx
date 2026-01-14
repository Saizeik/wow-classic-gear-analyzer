'use client';

import { useState, useEffect } from 'react';
import GearSlot, { GearItem } from './components/GearSlot';
import { TIER_LABELS, TIER_DESCRIPTIONS } from '@/lib/tierLabels';

const CLASS_OPTIONS = [
  "Warrior", "Paladin", "Hunter", "Rogue", "Priest",
  "Shaman", "Mage", "Warlock", "Druid"
];

export default function Home() {
  const [playerClass, setPlayerClass] = useState("Warrior");
  const [playerLevel, setPlayerLevel] = useState(1);
  const [tier, setTier] = useState<string | undefined>(undefined);
  const [spec, setSpec] = useState<string | undefined>(undefined);
  const [tiers, setTiers] = useState<string[]>([]);
  const [specs, setSpecs] = useState<string[]>([]);
  const [gear, setGear] = useState<Record<string, GearItem[]>>({});
  const [loading, setLoading] = useState(false);

  // --- Fetch gear ---
  useEffect(() => {
    async function fetchGear() {
      setLoading(true);
      try {
        const res = await fetch('/api/gear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerClass, playerLevel, tier, spec })
        });
        const data = await res.json();
        setGear(data && typeof data === "object" ? data : {});
      } catch {
        setGear({});
      }
      setLoading(false);
    }
    fetchGear();
  }, [playerClass, playerLevel, tier, spec]);

  // --- Fetch tiers ---
  useEffect(() => {
    async function fetchTiers() {
      if (playerLevel === 60) {
        try {
          const res = await fetch(`/api/gear?class=${playerClass}&level=60&meta=tiers`);
          const data = await res.json();
          // Only set tiers if API returned real tiers
          setTiers(Array.isArray(data) ? data : []);
          console.log("Fetched tiers for", playerClass, data);
        } catch {
          setTiers([]);
        }
      } else {
        setTiers([]);
        setSpecs([]);
        setTier(undefined);
        setSpec(undefined);
      }
      
    }
    fetchTiers(); 
  }, [playerClass, playerLevel]);

  // --- Fetch specs ---
  useEffect(() => {
    async function fetchSpecs() {
      if (playerLevel === 60 && tier) {
        try {
          const res = await fetch(`/api/gear?class=${playerClass}&level=60&tier=${tier}&meta=specs`);
          const data = await res.json();
          setSpecs(Array.isArray(data) ? data : []);
        } catch {
          setSpecs([]);
        }
      } else {
        setSpecs([]);
        setSpec(undefined);
      }
    }
    fetchSpecs();
  }, [playerClass, playerLevel, tier]);

  return (
    <div className="p-6 max-w-7xl mx-auto bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 min-h-screen text-gray-100">
      <h1 className="text-5xl font-extrabold mb-8 text-yellow-400 text-center">
        WoW Classic Gear Analyzer
      </h1>

      {/* Class & Level */}
      <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
        <select
          className="border rounded-lg p-3 bg-gray-800 text-gray-100"
          value={playerClass}
          onChange={(e) => {
            setPlayerClass(e.target.value);
            setTier(undefined);
            setSpec(undefined);
          }}
        >
          {CLASS_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <input
          type="number"
          min={1}
          max={60}
          className="border rounded-lg p-3 w-24 bg-gray-800 text-gray-100"
          value={playerLevel}
          onChange={(e) => {
            setPlayerLevel(Number(e.target.value) || 1);
            setTier(undefined);
            setSpec(undefined);
          }}
        />
      </div>

      {/* Tier & Spec */}
      {playerLevel === 60 && tiers.length > 0 && (
        <>
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-4">
            {/* Only render Tier dropdown if this class actually has tier items */}
            {tiers.length > 0 && (
              <select
                className="border rounded-lg p-3 bg-gray-800 text-gray-100"
                value={tier || ""}
                onChange={(e) => {
                  setTier(e.target.value || undefined);
                  setSpec(undefined);
                }}
              >
                <option value="">Select Tier</option>
                {tiers.map(t => (
                  <option key={t} value={t}>
                    {TIER_LABELS[t] || t}
                  </option>
                ))}
              </select>
            )}

            {/* Only render Spec dropdown if tier is selected AND class has specs */}
            {tier && specs.length > 0 && (
              <select
                className="border rounded-lg p-3 bg-gray-800 text-gray-100"
                value={spec || ""}
                onChange={(e) => setSpec(e.target.value || undefined)}
              >
                <option value="">All Specs</option>
                {specs.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>

          {tier && (
            <p className="text-center text-sm text-gray-400 mb-6">
              {TIER_DESCRIPTIONS[tier] || ""}
            </p>
          )}
        </>
      )}

      {loading && <p className="text-center text-yellow-300">Loading gear...</p>}
      {!loading && Object.keys(gear).length === 0 && (
        <p className="text-center text-gray-400">
          No gear found for this class/level combination.
        </p>
      )}
      {!loading && Object.entries(gear).map(([slot, items]) => (
        <GearSlot key={slot} slot={slot} items={items} activeTier={tier} />
      ))}
    </div>
  );
}
