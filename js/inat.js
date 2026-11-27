// iNaturalist API (ei avainta, CORS sallittu). Vastaukset välimuistiin localStorageen.
const API = "https://api.inaturalist.org/v1";
export const PLACE_FI = 7020;      // Suomi
export const PLACE_EU = 97391;     // Eurooppa
export const GROUP_TAXA = { linnut: ["Aves"], nisakkaat: ["Mammalia"], matelijat: ["Reptilia", "Amphibia"], kalat: ["Actinopterygii", "Petromyzontiformes"], hyonteiset: ["Insecta", "Arachnida"], kasvit: ["Tracheophyta"], sammalet: ["Bryophyta"], sienet: ["Fungi"], jakalat: ["Fungi"] };
const KNOWN = { Aves: 3, Mammalia: 40151, Reptilia: 26036, Amphibia: 20978, Actinopterygii: 47178, Insecta: 47158, Arachnida: 47119, Fungi: 47170 };
// Ryhmän iNat-taksonien id:t (tuntemattomat haetaan nimellä).
export async function groupIds(g) {
  const names = GROUP_TAXA[g] || [];
  const ids = [];
  for (const n of names) {
    if (KNOWN[n]) { ids.push(KNOWN[n]); continue; }
    const r = await get("/taxa", { q: n, per_page: 5 }, 180 * 864e5);
    const t = r.results.find((x) => x.name === n);
    if (t) ids.push(t.id);
  }
  return ids;
}
// Annotaatiot: 1 elinvaihe, 9 sukupuoli, 12 kasvin fenologia, 22 havainnon todiste
// iNaturalistin annotaatioarvot (term 1 elinvaihe, 9 sukupuoli, 12 kasvin vaihe, 22 havainnon todiste)
export const ANNO = { 2: "aikuinen", 3: "kuoriutunut", 4: "kotelo", 5: "nymfi", 6: "toukka", 7: "muna", 8: "nuori", 10: "naaras", 11: "koiras", 13: "kukkiva", 14: "hedelmöivä", 15: "nupulla", 21: "ei kukkia", 23: "sulka", 24: "eliö", 25: "uloste", 26: "jälki", 27: "luu", 28: "nahanluonti", 29: "äkämä", 30: "muna", 31: "karva", 35: "rakennelma" };
export const TERM = { stage: 1, sex: 9, plant: 12, evidence: 22 };
const MONTHS = ["tammikuu","helmikuu","maaliskuu","huhtikuu","toukokuu","kesäkuu","heinäkuu","elokuu","syyskuu","lokakuu","marraskuu","joulukuu"];
export const monthName = (m) => MONTHS[m - 1];

const mem = new Map();
const inflight = new Map();
let lastCall = 0;

function cacheGet(key, ttl) {
  if (mem.has(key)) return mem.get(key);
  try {
    const raw = localStorage.getItem("c:" + key);
    if (!raw) return null;
    const { t, v } = JSON.parse(raw);
    if (Date.now() - t > ttl) return null;
    mem.set(key, v);
    return v;
  } catch { return null; }
}
function cacheSet(key, v) {
  mem.set(key, v);
  try { localStorage.setItem("c:" + key, JSON.stringify({ t: Date.now(), v })); }
  catch { pruneCache(); }
}
function pruneCache() {
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("c:"));
    keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

// iNat pyytää enintään ~1 pyyntö/s; pidetään väli.
async function throttle() {
  const wait = Math.max(0, lastCall + 400 - Date.now());
  lastCall = Date.now() + wait;
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

export async function get(path, params = {}, ttl = 7 * 864e5) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();
  const url = `${API}${path}${qs ? "?" + qs : ""}`;
  const hit = cacheGet(url, ttl);
  if (hit) return hit;
  if (inflight.has(url)) return inflight.get(url);
  const p = (async () => {
    await throttle();
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`iNaturalist ${res.status}`);
    const json = await res.json();
    cacheSet(url, json);
    return json;
  })().finally(() => inflight.delete(url));
  inflight.set(url, p);
  return p;
}

let PRE = {};
export const setPreloaded = (m) => (PRE = m || {});
// Lajin iNaturalist-taksoni tieteellisellä (tai suomenkielisellä) nimellä.
export async function taxon(sp) {
  if (PRE[sp.id]) return PRE[sp.id];
  const key = "tx:" + sp.id;
  const hit = cacheGet(key, 90 * 864e5);
  if (hit) return hit;
  const q = sp.q || sp.fi.replace(/\(.*?\)/g, "").trim();
  const words = q.split(" ").length;
  const r = await get("/taxa", { q, locale: "fi", per_page: 30, is_active: true, rank: words === 3 ? "subspecies" : words === 2 ? "species" : undefined }, 90 * 864e5);
  let best = r.results.find((t) => t.name.toLowerCase() === q.toLowerCase()) || r.results[0];
  if (!best) return null;
  const t = { id: best.id, name: best.name, rank: best.rank, fi: best.preferred_common_name || "", photo: best.default_photo ? best.default_photo.medium_url : null, attribution: best.default_photo ? best.default_photo.attribution : "", count: best.observations_count };
  cacheSet(key, t);
  return t;
}

export async function taxonDetails(id) {
  const r = await get(`/taxa/${id}`, { locale: "fi" }, 30 * 864e5);
  const t = r.results[0];
  return {
    wiki: t.wikipedia_summary || "",
    wikiUrl: t.wikipedia_url || "",
    photos: (t.taxon_photos || []).slice(0, 8).map((p) => ({ url: p.photo.medium_url || p.photo.url, att: p.photo.attribution })),
    status: t.conservation_status ? t.conservation_status.status_name : "",
  };
}

function annoText(o) {
  return (o.annotations || []).map((a) => ANNO[a.controlled_value_id]).filter(Boolean);
}
function placeShort(o) {
  if (!o.place_guess) return "";
  const parts = o.place_guess.split(",").map((s) => s.trim()).filter(Boolean);
  return parts.slice(-2).join(", ");
}
function bigPhoto(url, size = "large") { return url.replace(/\/(square|small|thumb|medium)\./, `/${size}.`); }

// Kuratoidut kuvat: iNaturalistin lajisivun valitut kuvat (yleensä parhaat).
export async function curatedPhotos(taxonId) {
  const r = await get(`/taxa/${taxonId}`, { locale: "fi" }, 30 * 864e5);
  const t = r.results[0] || {};
  return (t.taxon_photos || []).map((p) => ({ url: bigPhoto(p.photo.url || p.photo.medium_url), att: p.photo.attribution, curated: true, tags: [], month: null, place: "" }));
}

// Havaintokuvat: Suomi ensin, tarvittaessa Eurooppa. evidence: 26 jälki, 25 uloste.
export async function photos(taxonId, { evidence, month } = {}) {
  // Suosituimmat (suosikiksi merkityt) tutkimustason havainnot, vain eliö itse (ei jälkiä tms.).
  const base = { taxon_id: taxonId, photos: true, quality_grade: "research", per_page: 40, order_by: "votes", locale: "fi", popular: true, captive: false };
  if (evidence) Object.assign(base, { term_id: 22, term_value_id: evidence, quality_grade: "any", popular: undefined });
  if (month) base.month = month;
  let all = [];
  const tries = evidence ? [[PLACE_EU, true], [null, true]] : [[PLACE_FI, true], [PLACE_EU, true], [PLACE_FI, false]];
  for (const [place, pop] of tries) {
    const r = await get("/observations", { ...base, place_id: place || undefined, popular: evidence ? undefined : pop || undefined });
    all = all.concat(r.results.filter((o) => !all.some((x) => x.id === o.id)));
    if (all.length >= 12) break;
  }
  // vain havainnon ensimmäinen kuva: havainnoija valitsee sen yleensä parhaaksi
  return all.flatMap((o) => (o.photos || []).slice(0, 1).map((p) => ({
    url: bigPhoto(p.url), att: p.attribution, month: o.observed_on_details ? o.observed_on_details.month : null,
    tags: annoText(o), place: placeShort(o), obsUrl: o.uri, license: p.license_code,
  })));
}

// Opetustilan kuvat yhdellä annotaatiolla (esim. sukupuoli tai elinvaihe) ja/tai kuukausilla.
// Ensin Euroopan suosituimmat, tarvittaessa kaikki tutkimustason havainnot.
export async function annoPhotos(taxonId, { term, value, month, n = 6 } = {}) {
  const base = { taxon_id: taxonId, photos: true, quality_grade: "research", per_page: Math.max(10, n * 2), order_by: "votes", locale: "fi", captive: false, place_id: PLACE_EU };
  if (term) Object.assign(base, { term_id: term, term_value_id: value });
  if (month) base.month = month;
  let all = (await get("/observations", { ...base, popular: true })).results;
  if (all.length < n) {
    const more = (await get("/observations", base)).results;
    all = all.concat(more.filter((o) => !all.some((x) => x.id === o.id)));
  }
  return all.flatMap((o) => (o.photos || []).slice(0, 1).map((p) => ({
    url: bigPhoto(p.url), att: p.attribution, month: o.observed_on_details ? o.observed_on_details.month : null,
    tags: annoText(o), place: placeShort(o), obsUrl: o.uri, license: p.license_code,
  })));
}

export async function sounds(taxonId) {
  const r = await get("/observations", { taxon_id: taxonId, sounds: true, quality_grade: "research", per_page: 30, order_by: "votes", place_id: PLACE_EU });
  return r.results.flatMap((o) => (o.sounds || []).filter((s) => s.file_url).map((s) => ({
    file: s.file_url, rec: o.user ? o.user.login : "", lic: s.license_code || "", src: "iNaturalist", url: o.uri,
    month: o.observed_on_details ? o.observed_on_details.month : null, place: placeShort(o), type: "",
  })));
}

// Havaintomäärät kuukausittain Suomessa (muuttoaikojen kaavio).
export async function histogram(taxonId) {
  const r = await get("/observations/histogram", { taxon_id: taxonId, place_id: PLACE_FI, date_field: "observed", interval: "month_of_year", verifiable: true }, 60 * 864e5);
  const m = r.results.month_of_year;
  return Array.from({ length: 12 }, (_, i) => m[i + 1] || 0);
}

// Lajit, joita havaitaan Suomessa tiettynä kuukautena (maastotila).
export async function speciesNow(g, month) {
  const ids = (await groupIds(g)).join(",");
  const r = await get("/observations/species_counts", { taxon_id: ids, place_id: PLACE_FI, month, verifiable: true, per_page: 500 }, 14 * 864e5);
  return r.results.map((x) => ({ id: x.taxon.id, name: x.taxon.name, count: x.count, ancestors: x.taxon.ancestor_ids || [] }));
}

// Kaikki Suomen linnut: tutkimustason havaintojen lajimäärät, harvinaisuudet pois kynnysarvolla.
export async function finnishBirds(minCount) {
  const r = await get("/observations/species_counts", { taxon_id: 3, place_id: PLACE_FI, quality_grade: "research", rank: "species", locale: "fi", per_page: 500 }, 30 * 864e5);
  return r.results.filter((x) => x.count >= minCount).map((x) => ({
    taxonId: x.taxon.id, sci: x.taxon.name, fi: x.taxon.preferred_common_name || x.taxon.name, count: x.count,
    photo: x.taxon.default_photo ? x.taxon.default_photo.medium_url : null,
  }));
}

// Tuoreimmat havainnot kartalle.
export async function latest({ taxonId, place, days }) {
  const d1 = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const r = await get("/observations", { taxon_id: taxonId, place_id: place, d1, order_by: "observed_on", order: "desc", per_page: 200, verifiable: true, geo: true, locale: "fi" }, 10 * 6e4);
  return { total: r.total_results, items: r.results.filter((o) => o.geojson).map((o) => ({
    lat: o.geojson.coordinates[1], lng: o.geojson.coordinates[0], obscured: o.obscured || o.geoprivacy === "obscured",
    name: o.taxon ? (o.taxon.preferred_common_name || o.taxon.name) : "?", sci: o.taxon ? o.taxon.name : "",
    when: o.time_observed_at || o.observed_on, place: placeShort(o), photo: o.photos && o.photos[0] ? o.photos[0].url : null,
    user: o.user ? o.user.login : "", url: o.uri, taxonId: o.taxon ? o.taxon.id : null,
  })) };
}
