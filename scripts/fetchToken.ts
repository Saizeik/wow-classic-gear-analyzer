import fetch from "node-fetch";
import { getBlizzardToken } from "./BlizzardAuth.js";

async function searchItem() {
  const token = await getBlizzardToken();

  const url =
    "https://us.api.blizzard.com/data/wow/search/item?namespace=static-us&name.en_US=Thunderfury&orderby=id&_page=1";

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    console.error("Request failed:", res.status, res.statusText);
    return;
  }

  const json = await res.json();
  console.log(json);
}

searchItem();
