const { fetchWithBlizzardToken } = require("./scripts/BlizzardAuth.cjs");

async function main() {
  try {
    const data = await fetchWithBlizzardToken(
      "https://us.api.blizzard.com/data/wow/search/item?namespace=static-us&name.en_US=Thunderfury&orderby=id&_page=1"
    );
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Failed:", err.message);
  }
}

main();
