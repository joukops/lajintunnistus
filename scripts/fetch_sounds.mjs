// Hakee xeno-canto-äänitteet ääniharjoituksen lajeille ja kirjoittaa data/sounds.json.
// API-avain luetaan ympäristömuuttujasta XC_API_KEY, eikä sitä koskaan tallenneta tiedostoihin.
// Käyttö: XC_API_KEY=... node scripts/fetch_sounds.mjs   (Node 18+)
import { readFile, writeFile } from "node:fs/promises";

const KEY = process.env.XC_API_KEY;
if (!KEY) { console.error("Aseta XC_API_KEY-ympäristömuuttuja (xeno-canto API v3 -avain)."); process.exit(1); }
const species = JSON.parse(await readFile(new URL("../data/species.json", import.meta.url), "utf8"));
const PER_SPECIES = 12;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function query(q) {
  const url = `https://xeno-canto.org/api/3/recordings?query=${encodeURIComponent(q)}&key=${KEY}&per_page=100`;
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url);
    if (res.ok) return (await res.json()).recordings || [];
    if (res.status === 429) { await sleep(5000); continue; }
    throw new Error(`xeno-canto ${res.status} haulle ${q}`);
  }
  return [];
}
const pickTypes = (recs) => {
  // Laulu ja kutsuääni molempia mukaan, parhaat laadut ensin, Suomi etusijalla.
  const score = (r) => ("ABCDE".indexOf(r.q) + 1 || 6) - (r.cnt === "Finland" ? 2 : 0) + (Number(r.length?.split(":")[0]) > 1 ? 1 : 0);
  const sorted = recs.filter((r) => r.file).sort((a, b) => score(a) - score(b));
  const songs = sorted.filter((r) => /song/i.test(r.type)), calls = sorted.filter((r) => /call|drum/i.test(r.type) && !/song/i.test(r.type));
  const out = []; for (let i = 0; out.length < PER_SPECIES && (i < songs.length || i < calls.length); i++) { if (songs[i]) out.push(songs[i]); if (calls[i] && out.length < PER_SPECIES) out.push(calls[i]); }
  return out;
};
const TYPE_FI = (t) => /song/i.test(t) ? "laulu" : /drum/i.test(t) ? "rummutus" : /flight/i.test(t) ? "lentoääni" : /call/i.test(t) ? "kutsuääni" : t;

const out = {};
for (const sp of species.filter((s) => s.modes.includes("aani"))) {
  const [gen, epi] = sp.q.split(" ");
  if (!epi) { console.warn("ohitetaan (ei lajitaso):", sp.fi); continue; }
  let recs = await query(`gen:${gen} sp:${epi} cnt:finland q:">C"`);
  if (recs.length < 6) recs = recs.concat(await query(`gen:${gen} sp:${epi} q:">C"`));
  out[sp.id] = pickTypes(recs).map((r) => ({ id: r.id, file: r.file, rec: r.rec, lic: r.lic?.startsWith("//") ? "https:" + r.lic : r.lic, type: TYPE_FI(r.type), cnt: r.cnt, loc: r.loc, month: r.date ? Number(r.date.slice(5, 7)) || null : null, src: "xeno-canto", url: `https://xeno-canto.org/${r.id}` }));
  console.log(`${sp.fi}: ${out[sp.id].length} äänitettä`);
  await sleep(1100);
}
await writeFile(new URL("../data/sounds.json", import.meta.url), JSON.stringify(out));
console.log("Valmis:", Object.keys(out).length, "lajia");
