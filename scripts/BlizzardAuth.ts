// scripts/BlizzardAuth.ts
import fetch from "node-fetch";
import "dotenv/config";

const TOKEN_URL = "https://us.battle.net/oauth/token";

/**
 * Get a fresh Blizzard API token using Client ID/Secret
 */
export async function getBlizzardToken(): Promise<string> {
  const clientId = process.env.BLIZZARD_CLIENT_ID;
  const clientSecret = process.env.BLIZZARD_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("❌ Missing BLIZZARD_CLIENT_ID or BLIZZARD_CLIENT_SECRET in .env");
  }

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new Error(`❌ Failed to get token: ${res.status} ${res.statusText}`);
  }

  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}
