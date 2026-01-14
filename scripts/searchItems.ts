// scripts/searchItem.ts
import fs from "fs";
import fetch from "node-fetch";
import "dotenv/config";

const CLIENT_ID = process.env.BLIZZARD_CLIENT_ID;
const CLIENT_SECRET = process.env.BLIZZARD_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("❌ Missing BLIZZARD_CLIENT_ID or BLIZZARD_CLIENT_SECRET in .env");
  process.exit(1);
}

const TOKEN_FILE = ".token.json";
const ENV_FILE = ".env";

// ---------- 1. Load cached token ----------
function loadCachedToken(): { access_token: string; expires_at: number } | null {
  if (!fs.existsSync(TOKEN_FILE)) return null;
  try {
    const raw = fs.readFileSync(TOKEN_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ---------- 2. Save token to cache + .env ----------
function saveToken(token: string, expiresIn: number) {
  const expires_at = Date.now() + expiresIn * 1000 - 60 * 1000; // expire 1m early

  // Save cache file
  fs.writeFileSync(
    TOKEN_FILE,
    JSON.stringify({ access_token: token, expires_at }, null, 2),
    "utf-8"
  );

  // Update .env file with BLIZZARD_ACCESS_TOKEN
  let envContent = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8") : "";
  if (envContent.includes("BLIZZARD_ACCESS_TOKEN=")) {
    envContent = envContent.replace(
      /BLIZZARD_ACCESS_TOKEN=.*/g,
      `BLIZZARD_ACCESS_TOKEN=${token}`
    );
  } else {
    envContent += `\nBLIZZARD_ACCESS_TOKEN=${token}`;
  }
  fs.writeFileSync(ENV_FILE, envContent, "utf-8");

  console.log("🔄 Token saved to .token.json and updated in .env");
}

// ---------- 3. Fetch new token if needed ----------
async function getBlizzardToken(): Promise<string> {
  const cached = loadCachedToken();
  if (cached && cached.expires_at > Date.now()) {
    return cached.access_token;
  }

  console.log("🔑 Fetching new Blizzard token...");
  const res = await fetch("https://us.battle.net/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:
        "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new Error(`Token request failed: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  saveToken(json.access_token, json.expires_in);
  return json.access_token;
}

// ---------- 4. Example search ----------
async function searchItem() {
  const token = await getBlizzardToken();
  console.log("✅ Using token:", token.slice(0, 8) + "...");

  const url =
    "https://us.api.blizzard.com/data/wow/search/item?namespace=static-classic-us&name.en_US=Thunderfury&orderby=id&_page=1";

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    console.error("❌ Request failed:", res.status, res.statusText);
    return;
  }

  const json = await res.json();
  console.log("📦 Search results:", JSON.stringify(json, null, 2));
}

searchItem().catch((err) => console.error("❌ Error:", err));
