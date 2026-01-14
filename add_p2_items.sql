
INSERT INTO gear_item_tiers (gear_item_id, tier)
SELECT id, 'P2 Raid Content'
FROM gear_items
WHERE name IN (
  'Green Lens of Arcane Wrath',
  'Chocker of the Firelord',
  'Cenarion Spaulders',
  'Archivist Cape of Arcane Wrath',
  'Robe of Volatile Power',
  'Flameweave Cuffs of Arcane Wrath',
  'Slaghide Gauntlets of Arcane Wrath',
  'Mana Igniting Cord',
  'Skyshroud Leggings',
  'Omnicast Boots',
  'Ring of Spell Power',
  'Ring of Spell Power',
  'Talisman of Ephemeral Power',
  'Briarwood Reed',
  'Staff of Dominance'
)
ON CONFLICT DO NOTHING;
