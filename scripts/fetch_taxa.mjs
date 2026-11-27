// Hakee listan lajien iNaturalist-taksonit valmiiksi (data/taxa.json), jotta sovellus käynnistyy nopeasti.
// Ei tarvitse avainta. Käyttö: node scripts/fetch_taxa.mjs
import { readFile, writeFile } from "node:fs/promises";
const species = JSON.parse(await readFile(new URL("../data/species.json", import.meta.url), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Aiemmin haetut säilytetään; FULL=1 hakee kaikki uudelleen.
let out = {};
try { if (!process.env.FULL) out = JSON.parse(await readFile(new URL("../data/taxa.json", import.meta.url), "utf8")); } catch {}
for (const sp of species) {
  if (out[sp.id]) continue;
  const q = sp.q || sp.fi.replace(/\(.*?\)/g, "").trim();
  const words = q.split(" ").length;
  const rank = words === 3 ? "&rank=subspecies" : words === 2 ? "&rank=species" : "";
  const url = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(q)}&locale=fi&per_page=30&is_active=true${rank}`;
  const res = await fetch(url, { headers: { "User-Agent": "lajintunnistus-build" } });
  if (!res.ok) { console.warn(sp.fi, res.status); await sleep(3000); continue; }
  const r = (await res.json()).results;
  const t = r.find((x) => x.name.toLowerCase() === q.toLowerCase()) || r[0];
  if (t) out[sp.id] = { id: t.id, name: t.name, rank: t.rank, fi: t.preferred_common_name || "", photo: t.default_photo?.medium_url || null, attribution: t.default_photo?.attribution || "", count: t.observations_count };
  if (t && t.name.toLowerCase() !== q.toLowerCase()) console.warn(`Tarkista: ${sp.fi} (${q}) -> ${t.name}`);
  await sleep(1100);
}
await writeFile(new URL("../data/taxa.json", import.meta.url), JSON.stringify(out));
console.log("Valmis:", Object.keys(out).length, "/", species.length);
