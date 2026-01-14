// scripts/generateTierSql.ts
import fs from "fs";

const items = JSON.parse(fs.readFileSync("names_Tier2_Balance_Druid.json", "utf8"));
const values = items.map((i: any) => `'${i.name.replace(/'/g, "''")}'`).join(",\n  ");

const sql = `
INSERT INTO gear_item_tiers (gear_item_id, tier)
SELECT id, 'P2 Raid Content'
FROM gear_items
WHERE name IN (
  ${values}
)
ON CONFLICT DO NOTHING;
`;

fs.writeFileSync("add_p2_items.sql", sql, "utf8");
console.log("✅ SQL script written to add_p2_items.sql");
