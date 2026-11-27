import * as inat from "./inat.js";
import * as srs from "./srs.js";
import * as store from "./store.js";
import { zoomable } from "./zoom.js";

const GROUPS = [["kaikki", "Kaikki"], ["linnut", "Linnut"], ["nisakkaat", "Nisäkkäät"], ["matelijat", "Matelijat ja sammakot"], ["kalat", "Kalat"], ["hyonteiset", "Hyönteiset"], ["kasvit", "Kasvit"], ["sammalet", "Sammalet"], ["sienet", "Sienet"], ["jakalat", "Jäkälät"]];
const GNAME = Object.fromEntries(GROUPS);
const MODE = { kuva: "Kuva", aani: "Ääni", jalki: "Jäljet" };
const HABITATS = ["Metsät", "Lehdot", "Pientareet, pellot ja ojat", "Pihat", "Kalliot ja kuivat ympäristöt", "Ranta- ja vesikasvit", "Suokasvit"];
const SEASONS = [["kevat", "Kevät", [3, 4, 5]], ["kesa", "Kesä", [6, 7, 8]], ["syksy", "Syksy", [9, 10, 11]], ["talvi", "Talvi", [12, 1, 2]]];
const LOOKALIKES = [["kuha", "ahven"], ["metsäjänis", "rusakko"], ["kyy", "rantakäärme"], ["karhunputki", "koiranputki", "vuohenputki"], ["vesisiippa", "viiksisiippa"], ["poro", "metsäpeura"], ["kärppä", "lumikko"], ["harmaalokki", "selkälokki", "kalalokki"], ["naurulokki", "kalatiira"], ["laulujoutsen", "kyhmyjoutsen"], ["metsähanhi", "merihanhi", "tundrahanhi"], ["isokoskelo", "tukkakoskelo"], ["telkkä", "tukkasotka"], ["kanahaukka", "varpushaukka"], ["merikotka", "maakotka"], ["hiirihaukka", "ruskosuohaukka"], ["liro", "rantasipi"], ["taivaanvuohi", "lehtokurppa"], ["pajulintu", "tiltaltti"], ["peippo", "järripeippo"], ["varpunen", "pikkuvarpunen"], ["käpytikka", "harmaapäätikka", "pohjantikka"], ["kaakkuri", "kuikka"], ["haarapääsky", "räystäspääsky", "tervapääsky"], ["lohi", "taimen", "kirjolohi"], ["muikku", "siiat", "kuore (norssi)"], ["silakka", "salakka", "särki"], ["kissankello", "harakankello"], ["huopaohdake", "pelto-ohdake"], ["peltosaunio", "pihasaunio"], ["rauduskoivu", "hieskoivu"], ["harmaaleppä", "tervaleppä"], ["katinlieko", "riidenlieko"], ["suippumyrkkyseitikki", "suppilovahvero"], ["myrkkynääpikkä", "koivunkantosieni"], ["metsämyyrä", "peltomyyrä", "vesimyyrä"], ["minkki", "saukko"], ["norppa", "halli (harmaahylje)"], ["laulurastas", "punakylkirastas"], ["hiiripöllö", "viirupöllö"], ["helmipöllö", "varpuspöllö"], ["teeri", "metso"], ["sinisorsa", "jouhisorsa", "tavi"]];
const LOOK = new Map();
LOOKALIKES.forEach((grp) => grp.forEach((a) => LOOK.set(a, new Set(grp.filter((b) => b !== a)))));
const isLook = (a, b) => (LOOK.get(a.fi) || new Set()).has(b.fi);
const MONTH_SHORT = ["T", "H", "M", "H", "T", "K", "H", "E", "S", "L", "M", "J"];

let COURSE = [], EXTRA = [], BYID = {}, SOUNDS = {};
const app = document.getElementById("app");
const st = () => store.S();
const set = () => st().settings;

// ---------- apurit ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const genus = (sp) => (sp.q || "").split(" ")[0];
const fiDate = (d) => new Date(d).toLocaleDateString("fi-FI", { day: "numeric", month: "numeric", year: "numeric" });
const spinner = '<div class="spinner" role="status" aria-label="Ladataan"></div>';
function toast(msg) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
const icon = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21c-5-3-8-7-8-11a8 8 0 0 1 16 0c0 4-3 8-8 11z"/><path d="M12 21V9"/><path d="M12 13l-3-3M12 11l3-3"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
};

// ---------- huonot kuvat ----------
const blocked = () => (st().badPhotos || (st().badPhotos = {}));
const photoKey = (url) => (url.match(/photos\/(\d+)\//) || [null, url])[1];
const isBlocked = (p) => !!blocked()[photoKey(p.url)];
function blockPhoto(p) { blocked()[photoKey(p.url)] = 1; store.save(); }
function pickPhoto(list) {
  const ok = list.filter((p) => !isBlocked(p));
  const cur = ok.filter((p) => p.curated), obs = ok.filter((p) => !p.curated);
  // kaksi kolmasosaa kuratoiduista kuvista, loput suosituista havainnoista (vuodenajat, puvut)
  if (cur.length && (!obs.length || Math.random() < 0.66)) return pick(cur);
  return obs.length ? pick(obs.slice(0, 24)) : null;
}

const badSounds = () => (st().badSounds || (st().badSounds = {}));
const isBadSound = (x) => !!badSounds()[x.file];
// Soitin + "huono äänite" -nappi; vaihtaa toiseen äänitteeseen samasta lajista.
function mountPlayer(box, media) {
  stopAudio();
  box.innerHTML = playerHtml(media.sound) + `<button class="chip" type="button" data-badsnd style="margin-top:8px">Huono äänite, vaihda</button>`;
  bindPlayer(box, media.sound);
  box.querySelector("[data-badsnd]").onclick = () => {
    badSounds()[media.sound.file] = 1; store.save();
    const rest = (media.all || []).filter((x) => !isBadSound(x));
    if (!rest.length) { toast("Muita äänitteitä ei ole"); box.querySelector("[data-badsnd]").remove(); return; }
    media.sound = pick(rest); mountPlayer(box, media); toast("Äänite merkitty huonoksi, ei soiteta enää");
  };
}

// ---------- lajit ----------
function active() { return set().extraBirds ? COURSE.concat(EXTRA) : COURSE; }
const inGroup = (sp, g) => g === "kaikki" || sp.g === g;
const keys = (sp) => sp.modes.map((m) => sp.id + ":" + m);
function spStage(sp) {
  const cs = keys(sp).map((k) => st().cards[k]).filter(Boolean);
  if (!cs.length) return "uusi";
  const order = ["uusi", "opettelu", "osattu", "hallittu"];
  return cs.map(srs.stage).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
}
const stageChip = (s) => `<span class="chip static ${s === "hallittu" ? "good" : s === "opettelu" ? "warn" : ""}">${s}</span>`;
const name = (sp) => cap(sp.fi);

async function loadExtraBirds() {
  if (!set().extraBirds) { EXTRA = []; return; }
  try {
    const birds = await inat.finnishBirds(set().minBirdCount);
    const known = new Set(COURSE.filter((s) => s.g === "linnut").map((s) => s.q.toLowerCase()));
    const knownGen = new Set(COURSE.filter((s) => s.g === "linnut" && s.rank === "suku").map((s) => s.q.toLowerCase()));
    EXTRA = birds.filter((b) => !known.has(b.sci.toLowerCase()) && !knownGen.has(b.sci.split(" ")[0].toLowerCase()))
      .map((b) => ({ id: "x" + b.taxonId, fi: b.fi.toLowerCase(), sci: b.sci, q: b.sci, g: "linnut", sub: "Lisälaji", rank: "laji", modes: ["kuva", "aani"], src: "iNaturalist, Suomen havainnot", note: `${b.count} tutkimustason havaintoa Suomesta`, hint: "", tox: 0, course: false, taxonId: b.taxonId, photo: b.photo }));
    EXTRA.forEach((s) => (BYID[s.id] = s));
  } catch (e) { EXTRA = []; toast("Lisälintuja ei saatu ladattua. Tarkista verkkoyhteys."); }
}

// ---------- päivän kertaus ----------
function dueCards(g, now = Date.now()) {
  return Object.entries(st().cards).filter(([k, c]) => {
    const [id, mode] = k.split(":"), sp = BYID[id];
    return sp && sp.modes.includes(mode) && c.due <= now && inGroup(sp, g) && (sp.course || set().extraBirds);
  }).sort((a, b) => a[1].due - b[1].due);
}
function unseen(g = "kaikki") { return active().filter((sp) => inGroup(sp, g) && !st().introduced[sp.id]); }
function pace() { return srs.pacePerDay({ examDate: set().examDate, unseen: unseen().length, manualPace: set().pace }); }
function newLeftToday() {
  const t = store.today();
  const done = Object.values(st().introduced).filter((d) => d === t).length;
  return Math.max(0, pace().perDay - done);
}
function pickNew(g, n) {
  const pool = unseen(g);
  if (g !== "kaikki") return pool.slice(0, n);
  const by = {}; pool.forEach((s) => (by[s.g] = by[s.g] || []).push(s));
  const out = []; const lists = Object.values(by);
  for (let i = 0; out.length < n && lists.some((l) => l.length); i++) { const l = lists[i % lists.length]; if (l.length) out.push(l.shift()); }
  return out;
}

// ---------- reititys ----------
let cleanup = null, routeSeq = 0;
function route() {
  routeSeq++;
  if (cleanup) { cleanup(); cleanup = null; }
  document.body.classList.remove("field-mode");
  const h = location.hash.slice(1) || "tanaan";
  const [view, arg] = h.split(/-(.+)/);
  const tab = { tanaan: "tanaan", lajit: "lajit", laji: "lajit", opettele: "lajit", kartta: "kartta", edistyminen: "edistyminen", asetukset: "edistyminen" }[view];
  renderTabs(tab);
  window.scrollTo(0, 0);
  ({ tanaan: viewToday, lajit: viewList, laji: () => viewSpecies(arg), opettele: () => viewTeach(arg), kartta: () => viewMap(arg), edistyminen: viewProgress, asetukset: viewSettings, maasto: viewField, harjoitus: () => startSession(arg), tentti: viewExamStart }[view] || viewToday)();
}
function renderTabs(on) {
  let bar = document.querySelector(".tabbar");
  if (!bar) { bar = document.createElement("nav"); bar.className = "tabbar"; bar.setAttribute("aria-label", "Päävalikko"); document.body.appendChild(bar); }
  bar.hidden = !on;
  bar.innerHTML = [["tanaan", "Tänään", icon.today], ["lajit", "Lajit", icon.list], ["kartta", "Kartta", icon.map], ["edistyminen", "Edistyminen", icon.prog]]
    .map(([k, l, i]) => `<a href="#${k}" class="${on === k ? "on" : ""}" ${on === k ? 'aria-current="page"' : ""}>${i}<span>${l}</span></a>`).join("");
}
function groupChips(current, attr = "data-group") {
  return `<div class="groups" role="tablist" aria-label="Lajiryhmä">${GROUPS.map(([k, l]) => `<button class="chip ${k === current ? "on" : ""}" role="tab" aria-selected="${k === current}" ${attr}="${k}">${l}</button>`).join("")}</div>`;
}
function bindGroupChips(onChange) {
  app.querySelectorAll("[data-group]").forEach((b) => b.addEventListener("click", () => { set().group = b.dataset.group; store.save(); onChange(); }));
}

// ---------- Tänään ----------
function viewToday() {
  const g = set().group;
  const due = dueCards(g).length;
  const nNew = Math.min(newLeftToday(), unseen(g).length);
  const newCards = pickNew(g, nNew).reduce((a, s) => a + s.modes.length, 0);
  const total = due + newCards;
  const mins = Math.max(1, Math.round(total * 0.3 + nNew * 0.3));
  const hr = new Date().getHours();
  const greet = hr < 10 ? "Hyvää huomenta" : hr < 17 ? "Hyvää päivää" : "Hyvää iltaa";
  const p = pace();
  const done = (st().days[store.today()] || {}).reviews || 0;
  const all = active().filter((s) => inGroup(s, g));
  const learned = all.filter((s) => spStage(s) !== "uusi").length;
  const pct = all.length ? learned / all.length : 0;
  const C = 2 * Math.PI * 24;
  const cnt = (m) => active().filter((s) => inGroup(s, g) && s.modes.includes(m)).length;
  const habitatN = active().filter((s) => inGroup(s, g) && HABITATS.includes(s.sub)).length;
  app.innerHTML = `<div class="view fade-in">
    <div><p class="sm muted">${cap(new Date().toLocaleDateString("fi-FI", { weekday: "long", day: "numeric", month: "numeric" }))}</p><h1>${greet}</h1></div>
    ${groupChips(g)}
    <div class="card ring">
      <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="24" fill="none" stroke="var(--chip)" stroke-width="7"/><circle cx="30" cy="30" r="24" fill="none" stroke="var(--spruce)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 30 30)"/></svg>
      <div class="grow"><h2>${total ? `${total} korttia tänään` : done ? "Päivän kertaus tehty" : "Ei kerrattavaa juuri nyt"}</h2>
      <p class="sm muted">${due} kertausta · ${nNew} uutta lajia${total ? ` · n. ${mins} min` : ""}</p>
      <p class="xs muted">${learned} / ${all.length} lajia opeteltu${g !== "kaikki" ? " ryhmässä " + GNAME[g].toLowerCase() : ""}</p></div>
    </div>
    <a class="btn" href="#harjoitus-paiva" ${total ? "" : 'aria-disabled="true"'}>${total ? "Aloita kertaus" : "Harjoittele silti"}</a>
    <p class="subhead">Pikaharjoitukset</p>
    <div class="tiles">
      <a class="tile" href="#opettele" style="text-decoration:none;color:inherit"><b>Opetustila</b><span class="sm muted">Kuvat, tuntomerkit, koiras ja naaras</span></a>
      ${cnt("aani") ? `<a class="tile" href="#harjoitus-aani" style="text-decoration:none;color:inherit"><b>Äänet</b><span class="sm muted">${cnt("aani")} lajia</span></a>` : ""}
      ${cnt("jalki") ? `<a class="tile" href="#harjoitus-jalki" style="text-decoration:none;color:inherit"><b>Jäljet ja jätökset</b><span class="sm muted">${cnt("jalki")} lajia</span></a>` : ""}
      ${habitatN ? `<a class="tile" href="#harjoitus-elinymparisto" style="text-decoration:none;color:inherit"><b>Elinympäristöt</b><span class="sm muted">${habitatN} kasvia</span></a>` : ""}
      <a class="tile" href="#harjoitus-heikot" style="text-decoration:none;color:inherit"><b>Heikoimmat</b><span class="sm muted">Useimmin väärin menneet</span></a>
      <a class="tile" href="#tentti" style="text-decoration:none;color:inherit"><b>Tenttiharjoitus</b><span class="sm muted">Ilman vihjeitä, tulos ryhmittäin</span></a>
      <a class="tile" href="#maasto" style="text-decoration:none;color:inherit"><b>Maastotila</b><span class="sm muted">Mitä nyt näkee luonnossa</span></a>
    </div>
    <div class="card row between"><div><p class="sm muted">Tenttipäivä</p>
      <b>${set().examDate ? `${fiDate(set().examDate)} · ${p.daysLeft} pv` : "Ei asetettu"}</b>
      <p class="xs muted">${set().examDate ? `${p.perDay} uutta lajia päivässä, kaikki opittu n. ${fiDate(p.finishBy)}` : `Oma tahti: ${set().pace} uutta lajia päivässä`}</p></div>
      <a class="btn small alt" href="#asetukset">${set().examDate ? "Muuta" : "Aseta"}</a></div>
    <p class="sm muted">Putki: ${store.streak()} päivää · tänään ${done} vastausta</p>
  </div>`;
  bindGroupChips(viewToday);
}

// ---------- harjoitussessio ----------
function buildSession(kind) {
  const g = set().group;
  const q = [];
  const act = active().filter((s) => inGroup(s, g));
  if (kind === "paiva") {
    dueCards(g).slice(0, 120).forEach(([k]) => { const [id, mode] = k.split(":"); q.push({ sp: BYID[id], mode, grade: true }); });
    const fresh = pickNew(g, Math.min(newLeftToday(), unseen(g).length));
    const intro = [];
    fresh.forEach((sp) => { intro.push({ sp, mode: sp.modes[0], intro: true }); sp.modes.forEach((m) => intro.push({ sp, mode: m, grade: true, isNew: true })); });
    const mixed = shuffle(q);
    // uudet esittelyt alkuun, niiden kysymykset sekaan kertausten loppupuolelle
    const intros = intro.filter((x) => x.intro), newQs = intro.filter((x) => !x.intro);
    const out = intros.concat(mixed);
    newQs.forEach((x, i) => out.splice(Math.min(out.length, intros.length + 2 + i * 2), 0, x));
    if (!out.length) return shuffle(act.filter((s) => s.modes.includes("kuva"))).slice(0, 15).map((sp) => ({ sp, mode: "kuva", grade: !!st().introduced[sp.id] }));
    return out;
  }
  if (kind === "aani" || kind === "jalki") return shuffle(act.filter((s) => s.modes.includes(kind))).slice(0, 15).map((sp) => ({ sp, mode: kind, grade: !!st().cards[sp.id + ":" + kind] }));
  if (kind === "elinymparisto") return shuffle(act.filter((s) => HABITATS.includes(s.sub))).slice(0, 15).map((sp) => ({ sp, mode: "kuva", habitat: true }));
  if (kind === "heikot") {
    const weak = Object.entries(st().cards).filter(([k]) => BYID[k.split(":")[0]] && inGroup(BYID[k.split(":")[0]], g))
      .sort((a, b) => (b[1].lapses || 0) - (a[1].lapses || 0) || a[1].s - b[1].s).slice(0, 15);
    if (!weak.length) return [];
    return shuffle(weak).map(([k]) => { const [id, mode] = k.split(":"); return { sp: BYID[id], mode, grade: true }; });
  }
  return [];
}

let session = null;
function startSession(kind, prebuilt, opts = {}) {
  const items = prebuilt || buildSession(kind);
  if (!items.length) {
    app.innerHTML = `<div class="view"><div class="empty"><h2>Ei harjoiteltavaa</h2><p>${kind === "heikot" ? "Heikoimmat lajit löytyvät, kun olet vastannut muutamaan kysymykseen." : "Tässä ryhmässä ei ole tähän sopivia lajeja."}</p></div><a class="btn alt" href="#tanaan">Takaisin</a></div>`;
    return;
  }
  session = { kind, items, i: 0, right: 0, answered: 0, requeued: new Set(), exam: !!opts.exam, typed: !!opts.typed, results: [], started: Date.now() };
  renderTabs(null);
  nextItem();
}
function quitBar() {
  const n = session.items.length, i = session.i;
  return `<div class="row"><a href="#tanaan" class="chip" aria-label="Lopeta">✕</a><div class="progress grow" aria-hidden="true"><i style="width:${(i / n) * 100}%"></i></div><span class="sm muted">${Math.min(i + 1, n)} / ${n}</span></div>`;
}
function nextItem() {
  if (!session) return;
  if (session.i >= session.items.length) return finishSession();
  const it = session.items[session.i];
  if (it.intro) return renderIntro(it);
  renderQuestion(it);
}

async function mediaFor(sp, mode, opts = {}) {
  const t = sp.taxonId ? { id: sp.taxonId } : await inat.taxon(sp);
  if (!t) return null;
  if (mode === "aani") {
    let list = (SOUNDS[sp.id] || []).filter((x) => !isBadSound(x));
    if (!list.length) list = (await inat.sounds(t.id)).filter((x) => !isBadSound(x));
    return list.length ? { sound: pick(list.slice(0, 12)), taxonId: t.id, all: list } : null;
  }
  let ph = [];
  if (mode === "jalki") {
    ph = await inat.photos(t.id, { evidence: Math.random() < 0.6 ? 26 : 25 });
    if (!ph.length) ph = await inat.photos(t.id, { evidence: 26 });
    if (!ph.length) ph = await inat.photos(t.id, { evidence: 25 });
    if (!ph.length) return null;
    const p = pick(ph.filter((x) => !isBlocked(x)).slice(0, 30));
    return p ? { photo: p, taxonId: t.id, all: ph } : null;
  }
  const [cur, obs] = await Promise.all([inat.curatedPhotos(t.id).catch(() => []), inat.photos(t.id, opts).catch(() => [])]);
  const p = pickPhoto(cur.concat(obs));
  return p ? { photo: p, taxonId: t.id, all: cur.concat(obs) } : null;
}
function photoHtml(p) {
  return `<div class="media"><img src="${esc(p.url)}" alt="Havaintokuva" referrerpolicy="no-referrer"><div class="att">${esc(p.att || "")}</div></div>`;
}
// Vaihda kuva toiseen (huono kuva tai lataus epäonnistui).
function swapPhoto(media, it) {
  const next = pickPhoto((media.all || []).filter((p) => p.url !== media.photo.url));
  if (!next) return false;
  media.photo = next;
  const m = document.getElementById("m");
  if (m) { m.innerHTML = photoHtml(next).replace(/^<div class="media">|<\/div>$/g, ""); bindImgError(media, it); }
  const ctx = document.getElementById("ctx"); if (ctx) ctx.innerHTML = contextChips(next) + flagBtn();
  bindFlag(media, it);
  return true;
}
const flagBtn = () => `<button class="chip" id="flag" type="button" style="margin-top:8px">Huono kuva, vaihda</button>`;
function bindFlag(media, it) {
  const b = document.getElementById("flag"); if (!b) return;
  b.onclick = () => { blockPhoto(media.photo); if (!swapPhoto(media, it)) { b.remove(); toast("Muita kuvia ei ole"); } else toast("Kuva merkitty huonoksi, ei näytetä enää"); };
}
function bindImgError(media, it) {
  const img = document.querySelector("#m img"); if (img) img.onerror = () => swapPhoto(media, it);
  zoomable(document.getElementById("m"));
}
function contextChips(p) {
  const c = [];
  if (p.month) c.push(cap(inat.monthName(p.month)));
  (p.tags || []).filter((t) => t !== "eliö").forEach((t) => c.push(cap(t)));
  if (p.place) c.push(p.place);
  return c.length ? `<div class="chips">${c.map((x) => `<span class="chip static">${esc(x)}</span>`).join("")}</div>` : "";
}

function distractors(sp, n, mode) {
  let pool = active().filter((s) => s.g === sp.g && s.id !== sp.id && s.fi !== sp.fi);
  if (mode === "aani") { const a = pool.filter((s) => s.modes.includes("aani")); if (a.length >= n) pool = a; }
  if (mode === "jalki") { const a = pool.filter((s) => s.modes.includes("jalki")); if (a.length >= n) pool = a; }
  if (session && session.exam && !set().extraInExam) pool = pool.filter((s) => s.course);
  const scored = pool.map((s) => ({ s, v: (isLook(sp, s) ? 6 : 0) + (s.sub && s.sub === sp.sub && s.sub !== "Lisälaji" ? 3 : 0) + (genus(s) === genus(sp) ? 4 : 0) + (s.course ? 0.5 : 0) + Math.random() * 2.5 }));
  return scored.sort((a, b) => b.v - a.v).slice(0, n).map((x) => x.s);
}

function renderIntro(it) {
  const sp = it.sp;
  window.scrollTo(0, 0);
  app.innerHTML = `<div class="view fade-in">${quitBar()}
    <span class="chip static warn" style="align-self:start">Uusi laji</span>
    <div class="hero" id="m">${spinner}</div>
    <div><h1>${esc(name(sp))}</h1><p class="lat">${esc(sp.sci)}</p></div>
    <div class="chips">${sp.modes.map((m) => `<span class="chip static">${MODE[m]}</span>`).join("")}${sp.sub ? `<span class="chip static">${esc(sp.sub)}</span>` : ""}</div>
    ${featureList(sp).length ? `<div class="card hint"><b>Tuntomerkit</b>${featuresHtml(sp)}${sp.sex ? `<p class="sm"><b>Koiras:</b> ${esc(sp.sex.koiras)}<br><b>Naaras:</b> ${esc(sp.sex.naaras)}</p>` : ""}</div>` : ""}
    ${sp.tox ? `<p class="tox">${["", "Lievästi myrkyllinen", "Myrkyllinen", "Tappavan myrkyllinen"][sp.tox]}</p>` : ""}
    <div id="snd"></div>
    <button class="btn" id="ok">Selvä, kysy myöhemmin</button></div>`;
  document.getElementById("ok").onclick = () => { st().introduced[sp.id] = store.today(); store.save(); session.i++; nextItem(); };
  (async () => {
    try {
      const m = sp.modes.includes("kuva") || !sp.modes.includes("aani") ? await mediaFor(sp, "kuva") : null;
      const el = document.getElementById("m");
      if (el && m) zoomable(el);
      if (el) el.innerHTML = m ? `<img src="${esc(m.photo.url)}" alt="${esc(name(sp))}" referrerpolicy="no-referrer">` : `<p class="muted sm">${sp.modes.includes("kuva") ? "Kuvaa ei löytynyt" : "Tämä laji tunnistetaan äänestä"}</p>`;
      if (sp.modes.includes("aani")) {
        const s = await mediaFor(sp, "aani");
        const box = document.getElementById("snd");
        if (box && s) mountPlayer(box, s);
      }
    } catch { const el = document.getElementById("m"); if (el) el.innerHTML = '<p class="muted sm">Ei verkkoyhteyttä</p>'; }
  })();
}

function playerHtml(snd) {
  return `<div class="card player"><p class="sm muted">${esc([snd.type ? cap(snd.type) : "", snd.month ? cap(inat.monthName(snd.month)) : "", snd.place || snd.loc || ""].filter(Boolean).join(" · ") || "Äänite")}</p>
    <div class="wave">${Array.from({ length: 36 }, (_, i) => `<i style="height:${18 + Math.abs(Math.sin(i * 1.7) * 60) + (i % 5) * 4}%"></i>`).join("")}</div>
    <div class="row"><button class="btn grow" data-play>▶ Kuuntele</button><button class="btn alt small" data-rate style="width:72px">1×</button></div>
    <p class="xs muted">Äänite: ${esc(snd.src || "xeno-canto")}${snd.id ? " XC" + esc(snd.id) : ""}${snd.rec ? ", " + esc(snd.rec) : ""}${snd.lic ? ", " + esc(licName(snd.lic)) : ""}</p></div>`;
}
function licName(l) { const m = String(l).match(/licenses\/([a-z-]+)\//i); return m ? "CC " + m[1].toUpperCase() : String(l).toUpperCase(); }
let currentAudio = null;
function bindPlayer(root, snd) {
  const audio = new Audio(snd.file);
  audio.preload = "auto";
  currentAudio = audio;
  const play = root.querySelector("[data-play]"), rate = root.querySelector("[data-rate]"), bars = [...root.querySelectorAll(".wave i")];
  play.onclick = () => { if (audio.paused) { audio.play().catch(() => toast("Äänitettä ei voitu toistaa.")); } else audio.pause(); };
  audio.onplay = () => (play.textContent = "❚❚ Tauko");
  audio.onpause = audio.onended = () => (play.textContent = "▶ Kuuntele");
  audio.ontimeupdate = () => { const f = audio.duration ? audio.currentTime / audio.duration : 0; bars.forEach((b, i) => b.classList.toggle("on", i / bars.length <= f)); };
  rate.onclick = () => { audio.playbackRate = audio.playbackRate === 1 ? 0.75 : audio.playbackRate === 0.75 ? 0.5 : 1; rate.textContent = String(audio.playbackRate).replace(".", ",") + "×"; };
  return audio;
}
const stopAudio = () => { if (currentAudio) { currentAudio.pause(); currentAudio = null; } };

function normalize(s) { return s.toLowerCase().normalize("NFC").replace(/[^a-zåäö0-9 -]/g, "").replace(/\s+/g, " ").trim(); }
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function typedMatches(input, sp) {
  const v = normalize(input); if (!v) return false;
  const alts = sp.fi.split(/[(),]| eli |\//).map(normalize).filter((x) => x && !x.startsWith("esim") && !x.startsWith("diasarjassa"));
  return alts.some((a) => a === v || (a.length > 4 && lev(a, v) <= 1) || (a.endsWith("t") && lev(a.slice(0, -1), v) <= 1));
}

async function renderQuestion(it) {
  const sp = it.sp;
  window.scrollTo(0, 0);
  const exam = session.exam;
  const prompt = it.habitat ? "Missä elinympäristössä kasvaa?" : it.mode === "aani" ? "Kuka ääntelee?" : it.mode === "jalki" ? "Kenen jälki tai jätös?" : "Mikä laji?";
  app.innerHTML = `<div class="view fade-in">${quitBar()}<div id="m" class="${it.mode === "aani" ? "" : "media"}">${spinner}</div><div id="ctx"></div>
    <h2>${prompt}</h2>${it.habitat ? `<p><b>${esc(name(sp))}</b> <span class="lat sm">${esc(sp.sci)}</span></p>` : ""}
    <div id="ans"></div><div id="after" class="stack"></div></div>`;
  const t0 = Date.now();
  let media = null, hintUsed = false;
  try { media = await mediaFor(sp, it.mode); } catch { media = null; }
  if (!session || session.items[session.i] !== it) return;
  const m = document.getElementById("m");
  if (!media) {
    m.className = "card";
    m.innerHTML = `<p>${it.mode === "aani" ? "Tälle lajille ei löytynyt äänitettä." : it.mode === "jalki" ? "Tälle lajille ei löytynyt jälki- tai jätöskuvia." : "Kuvaa ei saatu ladattua."} ${navigator.onLine ? "" : "Laite on offline-tilassa."}</p>`;
    document.getElementById("ans").innerHTML = `<button class="btn alt" id="skip">Ohita</button>`;
    document.getElementById("skip").onclick = () => { session.i++; nextItem(); };
    return;
  }
  if (it.mode === "aani") mountPlayer(m, media);
  else { m.innerHTML = photoHtml(media.photo).replace(/^<div class="media">|<\/div>$/g, ""); document.getElementById("ctx").innerHTML = contextChips(media.photo) + flagBtn(); bindFlag(media, it); bindImgError(media, it); }

  const ans = document.getElementById("ans");
  const done = (correct, chosenLabel) => {
    const secs = (Date.now() - t0) / 1000;
    session.answered++; if (correct) session.right++;
    session.results.push({ id: sp.id, g: sp.g, mode: it.mode, correct });
    if (it.grade && !exam) {
      const grade = !correct ? srs.AGAIN : hintUsed || secs > 15 ? srs.HARD : secs < 4 ? srs.EASY : srs.GOOD;
      const k = sp.id + ":" + it.mode;
      st().cards[k] = srs.review(st().cards[k] || {}, grade);
      if (!st().introduced[sp.id]) st().introduced[sp.id] = store.today();
      if (!correct && !session.requeued.has(k)) { session.requeued.add(k); session.items.push({ ...it, isNew: false }); }
    }
    if (!exam) store.bumpDay(correct);
    store.save();
    showAfter(it, media, correct, chosenLabel);
  };

  if (it.habitat) {
    const others = shuffle(HABITATS.filter((h) => h !== sp.sub)).slice(0, 3);
    const opts = shuffle([sp.sub, ...others]);
    ans.innerHTML = `<div class="opts">${opts.map((o) => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
    ans.querySelectorAll(".opt").forEach((b) => b.onclick = () => {
      ans.querySelectorAll(".opt").forEach((x) => { x.disabled = true; if (x.dataset.o === sp.sub) x.classList.add("ok"); });
      if (b.dataset.o !== sp.sub) b.classList.add("no");
      done(b.dataset.o === sp.sub, b.dataset.o);
    });
    return;
  }
  if (session.typed) {
    ans.innerHTML = `<form class="answer stack" id="f"><input id="typed" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Kirjoita lajin nimi" aria-label="Lajin nimi"><button class="btn">Vastaa</button></form>`;
    const f = document.getElementById("f"); const inp = document.getElementById("typed"); inp.focus();
    f.onsubmit = (e) => { e.preventDefault(); inp.disabled = true; f.querySelector("button").remove(); done(typedMatches(inp.value, sp), inp.value); };
    return;
  }
  const opts = shuffle([sp, ...distractors(sp, 3, it.mode)]);
  ans.innerHTML = `<div class="opts">${opts.map((o) => `<button class="opt" data-id="${esc(o.id)}">${esc(name(o))}</button>`).join("")}</div>
    ${!exam && sp.hint ? `<button class="btn alt small" id="hintbtn" style="margin-top:10px">Näytä vihje</button><div id="hintbox"></div>` : ""}`;
  const hb = document.getElementById("hintbtn");
  if (hb) hb.onclick = () => { hintUsed = true; hb.remove(); document.getElementById("hintbox").innerHTML = `<div class="card hint" style="margin-top:10px"><p>${esc(sp.hint.replace(new RegExp(sp.fi.split(" ")[0], "ig"), "…"))}</p></div>`; };
  ans.querySelectorAll(".opt").forEach((b) => b.onclick = () => {
    ans.querySelectorAll(".opt").forEach((x) => { x.disabled = true; if (x.dataset.id === sp.id) x.classList.add("ok"); });
    if (b.dataset.id !== sp.id) b.classList.add("no");
    const hb2 = document.getElementById("hintbtn"); if (hb2) hb2.remove();
    done(b.dataset.id === sp.id, b.textContent);
  });
}

function showAfter(it, media, correct, chosen) {
  const sp = it.sp;
  const after = document.getElementById("after");
  const wrongSp = !correct && !it.habitat ? active().find((s) => name(s) === chosen && s.id !== sp.id) : null;
  after.innerHTML = `<p class="verdict ${correct ? "ok" : "no"}">${correct ? "Oikein!" : it.habitat ? `Oikea vastaus: ${esc(sp.sub)}` : `Oikea vastaus: ${esc(name(sp))}`}</p>
    ${!it.habitat ? `<p class="lat sm">${esc(sp.sci)}</p>` : ""}
    ${sp.hint && !session.exam ? `<div class="card hint"><b>Muistisääntö</b><p>${esc(sp.hint)}</p></div>` : ""}
    ${wrongSp && wrongSp.hint && !session.exam ? `<div class="card"><b>${esc(name(wrongSp))}</b><p class="sm">${esc(wrongSp.hint)}</p></div>` : ""}
    ${it.mode === "aani" && !session.exam ? '<div class="hero" id="revealimg"></div>' : ""}
    ${sp.tox ? `<p class="tox">${["", "Lievästi myrkyllinen", "Myrkyllinen", "Tappavan myrkyllinen"][sp.tox]}</p>` : ""}
    <button class="btn" id="next">${session.i + 1 >= session.items.length ? "Valmis" : "Seuraava"}</button>
    ${!session.exam ? `<a class="sm" href="#laji-${esc(sp.id)}" id="more">Lajikortti</a>` : ""}`;
  document.getElementById("next").onclick = () => { stopAudio(); session.i++; nextItem(); };
  document.getElementById("next").focus({ preventScroll: true });
  after.scrollIntoView({ behavior: "smooth", block: "nearest" });
  const ri = document.getElementById("revealimg");
  if (ri) inat.taxon(sp).then((t) => { if (t && t.photo) { ri.innerHTML = `<img src="${esc(t.photo)}" alt="${esc(name(sp))}" referrerpolicy="no-referrer">`; zoomable(ri); } else ri.remove(); }).catch(() => ri.remove());
}

function finishSession() {
  stopAudio();
  const s = session; session = null;
  renderTabs("tanaan");
  if (s.exam) {
    const byGroup = {};
    s.results.forEach((r) => { const b = byGroup[r.g] || (byGroup[r.g] = { r: 0, n: 0 }); b.n++; if (r.correct) b.r++; });
    st().exams.unshift({ t: Date.now(), score: s.right, total: s.answered, byGroup, typed: s.typed });
    st().exams = st().exams.slice(0, 30); store.save();
    const missed = s.results.filter((r) => !r.correct).map((r) => BYID[r.id]);
    app.innerHTML = `<div class="view fade-in"><h1>Tenttiharjoitus valmis</h1>
      <div class="card"><p class="verdict ${s.right / Math.max(1, s.answered) >= 0.8 ? "ok" : ""}">${s.right} / ${s.answered} oikein (${Math.round((100 * s.right) / Math.max(1, s.answered))} %)</p>
      <p class="sm muted">Aikaa kului ${Math.round((Date.now() - s.started) / 60000)} min</p></div>
      <div class="card stack">${Object.entries(byGroup).map(([g, b]) => `<div><div class="row between sm"><b>${GNAME[g]}</b><span>${b.r} / ${b.n}</span></div><div class="bar"><i class="s3" style="width:${(100 * b.r) / b.n}%"></i></div></div>`).join("")}</div>
      ${missed.length ? `<p class="subhead">Menivät väärin</p><div class="list">${missed.map((sp) => `<a class="li" href="#laji-${esc(sp.id)}"><div class="grow"><b>${esc(name(sp))}</b><span class="lat">${esc(sp.sci)}</span></div></a>`).join("")}</div>` : ""}
      <a class="btn" href="#tentti">Uusi tenttiharjoitus</a><a class="btn alt" href="#tanaan">Takaisin</a></div>`;
    return;
  }
  app.innerHTML = `<div class="view fade-in"><h1>Hyvää työtä!</h1>
    <div class="card"><p class="verdict ok">${s.right} / ${s.answered} oikein</p><p class="sm muted">Väärin menneet tulevat pian uudelleen kertaukseen.</p></div>
    <p class="sm muted">Putki: ${store.streak()} päivää</p>
    ${s.kind === "opettele" ? teachNextLinks(s.items[0].sp) : '<a class="btn" href="#tanaan">Takaisin</a>'}</div>`;
}

// ---------- tentti ----------
function viewExamStart() {
  const g = set().group;
  app.innerHTML = `<div class="view fade-in"><h1>Tenttiharjoitus</h1>
    <p class="muted">Kysymykset arvotaan kaikista listan lajeista. Ei vihjeitä, tulos lopuksi ryhmittäin. Harjoitus ei vaikuta kertausaikatauluun.</p>
    ${groupChips(g)}
    <label class="field">Kysymyksiä<select id="n"><option>20</option><option selected>40</option><option>60</option></select></label>
    <div class="seg" role="radiogroup" aria-label="Vastaustapa"><button class="on" data-t="0">Monivalinta</button><button data-t="1">Kirjoita nimi</button></div>
    <button class="btn" id="go">Aloita</button><a class="btn alt" href="#tanaan">Peruuta</a></div>`;
  bindGroupChips(viewExamStart);
  let typed = false;
  app.querySelectorAll(".seg button").forEach((b) => b.onclick = () => { typed = b.dataset.t === "1"; app.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === b)); });
  document.getElementById("go").onclick = () => {
    const n = +document.getElementById("n").value;
    const pool = (set().extraInExam ? active() : COURSE).filter((s) => inGroup(s, g));
    const items = shuffle(pool).slice(0, n).map((sp) => ({ sp, mode: sp.modes.includes("aani") && (Math.random() < 0.5 || !sp.modes.includes("kuva")) ? "aani" : sp.modes.includes("jalki") && Math.random() < 0.4 ? "jalki" : sp.modes[0] }));
    startSession("tentti", items, { exam: true, typed });
  };
}

// ---------- lajilista ----------
let listQuery = "";
function viewList() {
  const g = set().group;
  const showExtra = set().extraBirds && g === "linnut" && set().listExtra;
  let items = (g === "linnut" && showExtra ? EXTRA : COURSE).filter((s) => inGroup(s, g));
  const q = normalize(listQuery);
  if (q) items = active().filter((s) => inGroup(s, g) && (normalize(s.fi).includes(q) || s.sci.toLowerCase().includes(q)));
  let lastSub = null;
  const rows = items.map((sp) => {
    let head = "";
    if (!q && sp.sub && sp.sub !== lastSub && g !== "kaikki") { head = `<p class="subhead" style="padding:10px 14px 4px">${esc(sp.sub)}</p>`; lastSub = sp.sub; }
    return `${head}<a class="li" href="#laji-${esc(sp.id)}"><img class="thumb" data-thumb="${esc(sp.id)}" alt="" ${sp.photo ? `src="${esc(sp.photo)}"` : ""} referrerpolicy="no-referrer"><div class="grow"><b>${esc(name(sp))}</b><span class="lat">${esc(sp.sci)}</span></div>${sp.modes.includes("aani") ? '<span class="chip static" title="Tunnistetaan myös äänestä">Ääni</span>' : ""}${stageChip(spStage(sp))}</a>`;
  }).join("");
  app.innerHTML = `<div class="view fade-in"><h1>Lajit</h1>${groupChips(g)}
    ${g === "linnut" ? `<div class="seg" role="radiogroup" aria-label="Lintulista"><button data-l="0" class="${showExtra ? "" : "on"}">Oma lista · ${COURSE.filter((s) => s.g === "linnut").length}</button><button data-l="1" class="${showExtra ? "on" : ""}">Kaikki Suomen linnut${set().extraBirds ? " · " + (EXTRA.length + COURSE.filter((s) => s.g === "linnut").length) : ""}</button></div>
      ${showExtra ? `<p class="xs muted">Lisälajit: Suomesta vähintään ${set().minBirdCount} tutkimustason havaintoa iNaturalistissa, harvinaisuudet pois. ${set().extraInExam ? "Mukana tenttiharjoituksessa." : "Eivät tule tenttiharjoitukseen."}</p>` : ""}` : ""}
    <input class="search" type="search" id="q" placeholder="Hae nimellä tai tieteellisellä nimellä" value="${esc(listQuery)}" aria-label="Hae lajia">
    <div class="list">${rows || '<div class="empty">Ei osumia</div>'}</div></div>`;
  bindGroupChips(viewList);
  const qi = document.getElementById("q");
  qi.oninput = () => { listQuery = qi.value; const pos = qi.selectionStart; viewList(); const n = document.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
  app.querySelectorAll("[data-l]").forEach((b) => b.onclick = async () => {
    const seq = routeSeq;
    if (b.dataset.l === "1" && !set().extraBirds) { set().extraBirds = true; store.save(); app.querySelector(".list").innerHTML = `<div class="empty">${spinner}<p>Ladataan Suomen lintulajeja…</p></div>`; await loadExtraBirds(); }
    set().listExtra = b.dataset.l === "1"; store.save(); if (seq === routeSeq) viewList();
  });
  lazyThumbs();
}
// Pikkukuvat haetaan yksi kerrallaan vain näkyville riveille, jotta muut pyynnöt eivät jää jonoon.
function lazyThumbs() {
  const seq = routeSeq, queue = [];
  let running = false;
  const pump = async () => {
    if (running) return; running = true;
    while (queue.length && seq === routeSeq) {
      const img = queue.shift(); const sp = BYID[img.dataset.thumb];
      if (!sp || img.getAttribute("src") || !img.isConnected) continue;
      try { const t = await inat.taxon(sp); if (t && t.photo) img.src = t.photo.replace("/medium.", "/square."); } catch { break; }
    }
    running = false;
  };
  const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); pump(); } }), { rootMargin: "100px" });
  app.querySelectorAll("img[data-thumb]").forEach((i) => { if (!i.getAttribute("src")) io.observe(i); });
  cleanup = () => { io.disconnect(); queue.length = 0; };
}

// ---------- lajikortti ----------
async function viewSpecies(id) {
  const sp = BYID[id];
  if (!sp) { app.innerHTML = `<div class="view"><div class="empty">Lajia ei löytynyt.</div><a class="btn alt" href="#lajit">Lajilistaan</a></div>`; return; }
  const look = active().filter((s) => s.id !== sp.id && (isLook(sp, s) || (genus(s) === genus(sp) && s.g === sp.g))).slice(0, 4);
  const cards = sp.modes.map((m) => [m, st().cards[sp.id + ":" + m]]);
  app.innerHTML = `<div class="view fade-in">
    <a class="back" href="#lajit">‹ Lajit</a>
    <div class="hero" id="hero">${spinner}</div>
    <div><h1>${esc(name(sp))}</h1><p class="lat">${esc(sp.sci)}</p><p class="xs muted">${esc(GNAME[sp.g])}${sp.sub ? " · " + esc(sp.sub) : ""} · ${esc(sp.rank)}${sp.course ? "" : " · lisälaji"}</p></div>
    <div class="chips">${cards.map(([m, c]) => `<span class="chip static">${MODE[m]}: ${srs.stage(c)}</span>`).join("")}</div>
    ${sp.tox ? `<p class="tox">${["", "Lievästi myrkyllinen", "Myrkyllinen", "Tappavan myrkyllinen"][sp.tox]}</p>` : ""}
    <a class="btn" href="#opettele-${esc(sp.id)}">Opettele: kuvat ja tuntomerkit</a>
    ${featureList(sp).length ? `<div class="card hint"><b>Tuntomerkit</b>${featuresHtml(sp)}${sp.sex ? `<p class="sm"><b>Koiras:</b> ${esc(sp.sex.koiras)}<br><b>Naaras:</b> ${esc(sp.sex.naaras)}</p>` : ""}</div>` : ""}
    ${look.length ? `<div class="card"><b>Sekoitettavat</b><div class="stack" style="margin-top:6px">${look.map((s) => `<a href="#laji-${esc(s.id)}"><b>${esc(name(s))}</b></a>${s.hint ? `<span class="sm muted">${esc(s.hint)}</span>` : ""}`).join("")}</div></div>` : ""}
    <div id="snd"></div>
    <div class="stack"><div class="row between"><h3>Kuvat</h3></div>
      <div class="chips" id="seasons"><button class="chip on" data-s="">Kaikki</button>${SEASONS.map(([k, l]) => `<button class="chip" data-s="${k}">${l}</button>`).join("")}${sp.modes.includes("jalki") ? '<button class="chip" data-s="jalki">Jäljet</button><button class="chip" data-s="uloste">Jätökset</button>' : ""}</div>
      <div class="gallery" id="gal">${spinner}</div></div>
    <div class="card stack"><h3>Havainnot Suomessa kuukausittain</h3><div class="chart" id="chart">${spinner}</div><p class="sm" id="pheno"></p></div>
    <div class="card stack"><h3>Levinneisyys</h3><div class="minimap" id="mini"></div><p class="xs muted">Ruudut: iNaturalist-havainnot. <a href="#kartta-${esc(sp.id)}">Tuoreimmat havainnot kartalla</a></p></div>
    <div class="card stack" id="wiki" hidden></div>
    <p class="xs muted">Lähde: ${esc(sp.src)}${sp.note ? " · " + esc(sp.note) : ""}</p>
  </div>`;
  let t;
  try { t = sp.taxonId ? { id: sp.taxonId, photo: sp.photo } : await inat.taxon(sp); } catch { t = null; }
  const hero = document.getElementById("hero"); if (!hero) return;
  if (!t) { hero.innerHTML = '<p class="muted sm" style="padding:16px">Lajin tietoja ei saatu ladattua. Tarkista verkkoyhteys.</p>'; return; }
  hero.innerHTML = t.photo ? `<img src="${esc(t.photo.replace("/medium.", "/large."))}" alt="${esc(name(sp))}" referrerpolicy="no-referrer">` : "";
  zoomable(hero);
  const loadGal = async (s) => {
    const gal = document.getElementById("gal"); if (!gal) return; gal.innerHTML = spinner;
    try {
      const season = SEASONS.find((x) => x[0] === s);
      const ph = s === "jalki" ? await inat.photos(t.id, { evidence: 26 }) : s === "uloste" ? await inat.photos(t.id, { evidence: 25 }) : await inat.photos(t.id, season ? { month: season[2].join(",") } : {});
      const list = (s ? ph : (await inat.curatedPhotos(t.id).catch(() => [])).concat(ph)).filter((p) => !isBlocked(p)).slice(0, 14);
      gal.innerHTML = list.length ? list.map((p, i) => `<figure><div class="gz"><img loading="lazy" src="${esc(p.url)}" alt="" referrerpolicy="no-referrer"></div><figcaption class="xs muted">${esc([p.curated ? "Valittu kuva" : "", p.month ? cap(inat.monthName(p.month)) : "", ...(p.tags || []).filter((x) => x !== "eliö"), p.place].filter(Boolean).join(" · "))}<br>${esc(p.att || "")}<br><button class="chip" data-bad="${i}" type="button" style="margin-top:4px">Huono kuva</button></figcaption></figure>`).join("") : '<p class="sm muted">Ei kuvia tällä rajauksella.</p>';
      gal.querySelectorAll(".gz").forEach(zoomable);
      gal.querySelectorAll("[data-bad]").forEach((b) => b.onclick = () => { blockPhoto(list[+b.dataset.bad]); b.closest("figure").remove(); toast("Kuvaa ei näytetä enää"); });
    } catch { gal.innerHTML = '<p class="sm muted">Kuvia ei saatu ladattua.</p>'; }
  };
  document.getElementById("seasons").onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; document.querySelectorAll("#seasons .chip").forEach((x) => x.classList.toggle("on", x === b)); loadGal(b.dataset.s); };
  loadGal("");
  if (sp.modes.includes("aani")) mediaFor(sp, "aani").then((s) => { const box = document.getElementById("snd"); if (box && s) mountPlayer(box, s); }).catch(() => {});
  inat.histogram(t.id).then((h) => { const c = document.getElementById("chart"); if (c) { c.innerHTML = chartSvg(h); document.getElementById("pheno").textContent = phenoText(sp, h); } }).catch(() => { const c = document.getElementById("chart"); if (c) c.innerHTML = '<p class="sm muted">Ei saatavilla.</p>'; });
  inat.taxonDetails(t.id).then((d) => { const w = document.getElementById("wiki"); if (w && d.wiki) { w.hidden = false; w.innerHTML = `<h3>Wikipedia</h3><p class="wiki">${d.wiki}</p>${d.wikiUrl ? `<a class="sm" href="${esc(d.wikiUrl)}" target="_blank" rel="noopener">Lue lisää</a>` : ""}`; } }).catch(() => {});
  if (window.L) {
    const map = L.map("mini", { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView([60, 18], 3);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 12, attribution: "© OpenStreetMap" }).addTo(map);
    L.tileLayer(`https://api.inaturalist.org/v1/grid/{z}/{x}/{y}.png?taxon_id=${t.id}&color=%2324513B`, { opacity: 0.85, attribution: "iNaturalist" }).addTo(map);
    cleanup = () => map.remove();
  }
}
// ---------- opetustila ----------
// Noin 10 hyvää kuvaa eri asuista ja kehitysvaiheista + tuntomerkit. Koiras/naaras-valitsin
// lajeille, joilla sukupuolet eroavat selvästi (species.json: sex).
const featureList = (sp) => (sp.features && sp.features.length ? sp.features : sp.hint ? [sp.hint] : []);
const featuresHtml = (sp) => featureList(sp).length ? `<ul class="feats">${featureList(sp).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : "";
function teachSlots(sp, variant) {
  const T = inat.TERM, g = sp.g, sex = !!sp.sex;
  const SUMMER = "5,6,7", AUTUMN = "8,9,10", WINTER = "11,12,1,2,3";
  if (variant === "koiras" || variant === "naaras") {
    const v = variant === "koiras" ? 11 : 10, L = cap(variant);
    if (g === "linnut") return [{ term: T.sex, value: v, n: 5, label: L }, { term: T.sex, value: v, month: "4,5,6", n: 2, label: L + ", pesimäaika" }, { term: T.sex, value: v, month: "7,8,9,10", n: 2, label: L + ", loppukesä ja syksy" }, { term: T.sex, value: v, month: WINTER, n: 2, label: L + ", talvi" }];
    return [{ term: T.sex, value: v, n: 6, label: L }, { term: T.sex, value: v, month: SUMMER, n: 2, label: L + ", kesä" }, { term: T.sex, value: v, month: WINTER, n: 2, label: L + ", talvi" }];
  }
  if (variant === "nuori") return [{ term: T.stage, value: 8, n: 10, label: "Nuori" }];
  const s = [{ curated: true, n: 3, label: "Valittu kuva" }];
  const sexes = sex ? [{ term: T.sex, value: 11, n: 2, label: "Koiras" }, { term: T.sex, value: 10, n: 2, label: "Naaras" }] : [{ term: T.stage, value: 2, n: 2, label: "Aikuinen" }];
  if (g === "linnut") s.push(...sexes, { term: T.stage, value: 8, n: 2, label: "Nuori" }, { month: SUMMER, n: 1, label: "Kesä" }, { month: WINTER, n: 1, label: "Talvi" });
  else if (g === "nisakkaat") s.push(...sexes, { term: T.stage, value: 8, n: 2, label: "Nuori" }, { month: SUMMER, n: 1, label: "Kesä" }, { month: WINTER, n: 1, label: "Talvi" });
  else if (g === "matelijat" || g === "kalat") s.push(...(sex ? sexes : []), { term: T.stage, value: 8, n: 2, label: "Nuori" }, { month: SUMMER, n: 2, label: "Kesä" });
  else if (g === "hyonteiset") s.push(...(sex ? sexes : [{ term: T.stage, value: 2, n: 3, label: "Aikuinen" }]), { term: T.stage, value: 6, n: 2, label: "Toukka" }, { term: T.stage, value: 4, n: 1, label: "Kotelo" });
  else if (g === "kasvit") s.push({ term: T.plant, value: 13, n: 3, label: "Kukkiva" }, { term: T.plant, value: 14, n: 2, label: "Hedelmät tai siemenet" }, { term: T.plant, value: 15, n: 1, label: "Nupulla" }, { term: T.plant, value: 21, n: 1, label: "Ilman kukkia" });
  else s.push({ month: SUMMER, n: 3, label: "Kesä" }, { month: AUTUMN, n: 3, label: "Syksy" }, { month: WINTER, n: 1, label: "Talvi" });
  return s;
}
async function teachPhotos(sp, taxonId, variant) {
  const out = [], seen = new Set(), spare = [];
  const add = (p, label) => { const k = photoKey(p.url); if (seen.has(k) || isBlocked(p)) return false; seen.add(k); out.push({ ...p, label }); return true; };
  for (const sl of teachSlots(sp, variant)) {
    let list = [];
    try { list = sl.curated ? await inat.curatedPhotos(taxonId) : await inat.annoPhotos(taxonId, { term: sl.term, value: sl.value, month: sl.month, n: sl.n }); } catch { list = []; }
    let got = 0;
    for (const p of list) { if (got >= sl.n) { spare.push([p, sl.label]); continue; } if (add(p, sl.label)) got++; }
  }
  // täydennetään kymmeneen: ensin saman valinnan ylijäämät, sitten suosituimmat havainnot
  for (const [p, l] of spare) { if (out.length >= 10) break; add(p, l); }
  if (out.length < 10 && !variant) {
    try { for (const p of await inat.photos(taxonId)) { if (out.length >= 10) break; add(p, ""); } } catch {}
  }
  return out.slice(0, 10);
}
function teachLabel(p) {
  const tags = (p.tags || []).filter((t) => t !== "eliö" && !(p.label || "").toLowerCase().includes(t));
  return [p.label, ...tags.map(cap), p.month ? cap(inat.monthName(p.month)) : "", p.place].filter(Boolean).join(" · ");
}
function teachOrder(sp) {
  const g = set().group, inG = active().filter((s) => inGroup(s, g));
  return inG.some((s) => s.id === sp.id) ? inG : active();
}
function teachNextLinks(sp) {
  const order = teachOrder(sp), i = order.findIndex((s) => s.id === sp.id), next = order[(i + 1) % order.length];
  return `<a class="btn" href="#opettele-${esc(next.id)}">Seuraava laji: ${esc(name(next))}</a><a class="btn alt" href="#opettele-${esc(sp.id)}">Takaisin lajiin ${esc(name(sp))}</a>`;
}
async function viewTeach(id, variant = "") {
  if (!id) {
    const pool = active().filter((s) => inGroup(s, set().group));
    const first = pool.find((s) => !st().introduced[s.id]) || pool[0];
    if (first) { location.replace("#opettele-" + first.id); return; }
  }
  const sp = BYID[id];
  if (!sp) { app.innerHTML = `<div class="view"><div class="empty">Lajia ei löytynyt.</div><a class="btn alt" href="#lajit">Lajilistaan</a></div>`; return; }
  const seq = routeSeq;
  const order = teachOrder(sp), i = order.findIndex((s) => s.id === sp.id);
  const prev = order[(i - 1 + order.length) % order.length], next = order[(i + 1) % order.length];
  const segs = sp.sex ? [["", "Kaikki"], ["koiras", "Koiras"], ["naaras", "Naaras"]].concat(sp.g === "linnut" || sp.g === "nisakkaat" ? [["nuori", "Nuori"]] : []) : null;
  const sexInfo = () => !sp.sex ? "" : variant
    ? (sp.sex[variant] ? `<div class="sexbox on"><b>${cap(variant)}</b><p>${esc(sp.sex[variant])}</p></div>` : "")
    : `<div class="sexpair"><div class="sexbox"><b>Koiras</b><p>${esc(sp.sex.koiras)}</p></div><div class="sexbox"><b>Naaras</b><p>${esc(sp.sex.naaras)}</p></div></div>`;
  app.innerHTML = `<div class="view fade-in teach">
    <div class="row between"><a class="back" href="#laji-${esc(sp.id)}">‹ Lajikortti</a><span class="xs muted">Opetustila · ${i + 1} / ${order.length}</span></div>
    <div><h1>${esc(name(sp))}</h1><p class="lat">${esc(sp.sci)}</p><p class="xs muted">${esc(GNAME[sp.g])}${sp.sub ? " · " + esc(sp.sub) : ""}</p></div>
    ${segs ? `<div class="seg" style="grid-template-columns:repeat(${segs.length},1fr)" role="radiogroup" aria-label="Sukupuoli ja ikä">${segs.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === variant}" class="${k === variant ? "on" : ""}" data-v="${k}">${l}</button>`).join("")}</div>` : ""}
    <div class="carousel"><div class="hero stage" id="tm">${spinner}</div>
      <button class="cnav prev" type="button" aria-label="Edellinen kuva">‹</button><button class="cnav next" type="button" aria-label="Seuraava kuva">›</button></div>
    <div class="row between" style="align-items:start"><p class="sm" id="tcap"></p><span class="xs muted" id="tnum" style="white-space:nowrap"></span></div>
    <div class="thumbs" id="tth"></div>
    <div class="row between" style="align-items:start"><p class="xs muted grow" id="tatt"></p><button class="chip" id="tbad" type="button" hidden>Huono kuva</button></div>
    <div class="card hint"><b>Tuntomerkit</b>${featuresHtml(sp)}${sexInfo()}</div>
    ${sp.tox ? `<p class="tox">${["", "Lievästi myrkyllinen", "Myrkyllinen", "Tappavan myrkyllinen"][sp.tox]}</p>` : ""}
    <div id="snd"></div>
    <button class="btn" id="tq" type="button">Testaa itseäsi tällä lajilla</button>
    <div class="row"><a class="btn alt grow" href="#opettele-${esc(prev.id)}">‹ ${esc(name(prev))}</a><a class="btn alt grow" href="#opettele-${esc(next.id)}">${esc(name(next))} ›</a></div>
  </div>`;
  app.querySelectorAll(".seg [data-v]").forEach((b) => b.onclick = () => { if (b.dataset.v !== variant) viewTeach(sp.id, b.dataset.v); });
  document.getElementById("tq").onclick = () => {
    if (!st().introduced[sp.id]) { st().introduced[sp.id] = store.today(); store.save(); }
    startSession("opettele", sp.modes.map((m) => ({ sp, mode: m, grade: true, isNew: !st().cards[sp.id + ":" + m] })));
  };
  if (sp.modes.includes("aani") && !variant) mediaFor(sp, "aani").then((s) => { const box = document.getElementById("snd"); if (box && s && seq === routeSeq) mountPlayer(box, s); }).catch(() => {});
  let t;
  try { t = sp.taxonId ? { id: sp.taxonId } : await inat.taxon(sp); } catch { t = null; }
  const stage = document.getElementById("tm");
  if (!stage || seq !== routeSeq) return;
  if (!t) { stage.innerHTML = '<p class="muted sm" style="padding:16px">Kuvia ei saatu ladattua. Tarkista verkkoyhteys.</p>'; return; }
  const list = await teachPhotos(sp, t.id, variant);
  if (seq !== routeSeq || !document.getElementById("tm")) return;
  let cur = 0;
  const show = (k) => {
    if (!list.length) { stage.innerHTML = `<p class="muted sm" style="padding:16px">${variant ? "Tälle valinnalle ei löytynyt kuvia." : "Kuvia ei löytynyt."}</p>`; document.getElementById("tth").innerHTML = ""; document.getElementById("tbad").hidden = true; document.getElementById("tcap").textContent = ""; document.getElementById("tnum").textContent = ""; document.getElementById("tatt").textContent = ""; return; }
    cur = (k + list.length) % list.length;
    const p = list[cur];
    stage.innerHTML = `<img src="${esc(p.url)}" alt="${esc(name(sp) + (p.label ? ", " + p.label.toLowerCase() : ""))}" referrerpolicy="no-referrer">`;
    stage.querySelector("img").onerror = () => { list.splice(cur, 1); renderThumbs(); show(cur); };
    document.getElementById("tcap").textContent = teachLabel(p);
    document.getElementById("tnum").textContent = `${cur + 1} / ${list.length}`;
    document.getElementById("tatt").textContent = p.att || "";
    document.getElementById("tbad").hidden = false;
    document.querySelectorAll("#tth button").forEach((b, j) => { b.classList.toggle("on", j === cur); if (j === cur) b.scrollIntoView({ block: "nearest", inline: "center" }); });
  };
  const renderThumbs = () => {
    const th = document.getElementById("tth");
    th.innerHTML = list.map((p, j) => `<button type="button" aria-label="Kuva ${j + 1}${p.label ? ": " + esc(p.label) : ""}"><img loading="lazy" src="${esc(p.url.replace("/large.", "/small."))}" alt="" referrerpolicy="no-referrer"></button>`).join("");
    th.querySelectorAll("button").forEach((b, j) => b.onclick = () => show(j));
  };
  zoomable(stage, { onSwipe: (d) => show(cur + d) });
  app.querySelector(".cnav.prev").onclick = () => show(cur - 1);
  app.querySelector(".cnav.next").onclick = () => show(cur + 1);
  document.getElementById("tbad").onclick = () => { if (!list[cur]) return; blockPhoto(list[cur]); list.splice(cur, 1); renderThumbs(); show(cur); toast("Kuvaa ei näytetä enää"); };
  const onKey = (e) => { if (e.key === "ArrowLeft") show(cur - 1); else if (e.key === "ArrowRight") show(cur + 1); };
  document.addEventListener("keydown", onKey);
  cleanup = () => document.removeEventListener("keydown", onKey);
  renderThumbs(); show(0);
}

function chartSvg(h) {
  const max = Math.max(1, ...h); const W = 300, H = 110, bw = 20, gap = (W - 12 * bw) / 13;
  const bars = h.map((v, i) => { const bh = Math.max(v ? 2 : 1, (v / max) * 80); const x = gap + i * (bw + gap); return `<rect x="${x}" y="${88 - bh}" width="${bw}" height="${bh}" rx="3" fill="${v ? "var(--spruce)" : "var(--chip)"}"><title>${inat.monthName(i + 1)}: ${v} havaintoa</title></rect><text x="${x + bw / 2}" y="104" text-anchor="middle" font-size="10" fill="var(--muted)">${MONTH_SHORT[i]}</text>`; }).join("");
  const now = new Date().getMonth(); const nx = gap + now * (bw + gap) + bw / 2;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Havaintomäärät kuukausittain"><line x1="${nx}" x2="${nx}" y1="2" y2="90" stroke="var(--berry)" stroke-dasharray="3 3"/>${bars}</svg>`;
}
function phenoText(sp, h) {
  const total = h.reduce((a, b) => a + b, 0);
  if (total < 10) return "Liian vähän havaintoja Suomesta kausivaihtelun arvioimiseen.";
  const max = Math.max(...h); const on = h.map((v) => v >= max * 0.08);
  const peak = h.indexOf(max);
  const mn = (i) => inat.monthName(i + 1);
  if (on.every(Boolean)) return `Havaitaan ympäri vuoden, eniten ${mn(peak)}ssa. ${total} havaintoa.`;
  let start = on.findIndex((v, i) => v && !on[(i + 11) % 12]);
  let end = start; while (on[(end + 1) % 12]) end = (end + 1) % 12;
  const migr = sp.g === "linnut" ? `Saapuu tyypillisesti ${mn(start)}ssa, viimeiset havainnot ${mn(end)}ssa.` : sp.g === "kasvit" ? `Havaitaan ${mn(start)}sta ${mn(end)}hun.` : `Havaitaan pääasiassa ${mn(start)}–${mn(end)}.`;
  return `${migr} Eniten havaintoja ${mn(peak)}ssa. ${total} havaintoa.`;
}

// ---------- kartta ----------
function viewMap(presetId) {
  const g = set().group;
  const st8 = { sp: presetId && BYID[presetId] ? presetId : "", days: 7, place: "fi", range: false };
  const opts = active().filter((s) => inGroup(s, g)).sort((a, b) => a.fi.localeCompare(b.fi, "fi"));
  if (st8.sp && !opts.find((s) => s.id === st8.sp)) opts.unshift(BYID[st8.sp]);
  app.innerHTML = `<div class="mapview"><div id="map"></div>
    <div class="mapbar"><div class="groups" style="margin:0;padding:0">${GROUPS.map(([k, l]) => `<button class="chip ${k === g ? "on" : ""}" data-group="${k}">${l}</button>`).join("")}</div>
      <div class="chips"><select id="msp" aria-label="Laji"><option value="">Koko ryhmä</option>${opts.map((s) => `<option value="${esc(s.id)}" ${s.id === st8.sp ? "selected" : ""}>${esc(name(s))}</option>`).join("")}</select>
      ${[[1, "24 h"], [7, "7 vrk"], [30, "30 vrk"]].map(([d, l]) => `<button class="chip ${d === 7 ? "on" : ""}" data-days="${d}">${l}</button>`).join("")}
      <button class="chip on" data-place="fi">Suomi</button><button class="chip" data-place="eu">Eurooppa</button>
      <button class="chip" data-range hidden>Levinneisyys</button></div></div>
    <div class="mapinfo"><div class="card" id="minfo">${spinner}</div></div></div>`;
  bindGroupChips(() => viewMap(""));
  if (!window.L) { document.getElementById("minfo").innerHTML = "Karttakirjasto ei latautunut. Tarkista verkkoyhteys."; return; }
  const map = L.map("map", { zoomControl: false }).setView([64.5, 26], 5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "© OpenStreetMap" }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let rangeLayer = null, req = 0;
  cleanup = () => map.remove();
  const rangeBtn = app.querySelector("[data-range]");
  async function load() {
    const my = ++req;
    const info = document.getElementById("minfo"); info.innerHTML = spinner;
    try {
      let taxonId = "";
      const sp = st8.sp ? BYID[st8.sp] : null;
      if (sp) { const t = sp.taxonId ? { id: sp.taxonId } : await inat.taxon(sp); taxonId = t ? t.id : ""; }
      else if (g !== "kaikki") taxonId = (await inat.groupIds(g)).join(",");
      rangeBtn.hidden = !sp;
      if (rangeLayer) { map.removeLayer(rangeLayer); rangeLayer = null; }
      if (sp && st8.range) rangeLayer = L.tileLayer(`https://api.inaturalist.org/v1/grid/{z}/{x}/{y}.png?taxon_id=${taxonId}&color=%2324513B`, { opacity: 0.7 }).addTo(map);
      const res = await inat.latest({ taxonId, place: st8.place === "fi" ? inat.PLACE_FI : inat.PLACE_EU, days: st8.days });
      if (my !== req) return;
      layer.clearLayers();
      res.items.forEach((o) => {
        const mk = L.circleMarker([o.lat, o.lng], { radius: o.obscured ? 9 : 6, color: "#fff", weight: 1.5, fillColor: o.obscured ? "#8A9B90" : "#E3892B", fillOpacity: o.obscured ? 0.5 : 0.95 });
        mk.bindPopup(`${o.photo ? `<img src="${esc(o.photo.replace("/square.", "/small."))}" alt="" referrerpolicy="no-referrer">` : ""}<b>${esc(cap(o.name))}</b><br><i>${esc(o.sci)}</i><br>${esc(new Date(o.when).toLocaleString("fi-FI", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }))}${o.place ? " · " + esc(o.place) : ""}<br>${o.obscured ? "Sijainti karkeistettu<br>" : ""}<a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.user)} · iNaturalist</a>`);
        layer.addLayer(mk);
      });
      if (st8.place === "eu") map.setView([54, 15], 4); else if (map.getZoom() < 5) map.setView([64.5, 26], 5);
      const label = sp ? name(sp) : g === "kaikki" ? "Kaikki lajit" : GNAME[g];
      info.innerHTML = `<b>${esc(label)}</b> · ${res.total.toLocaleString("fi-FI")} havaintoa ${st8.days === 1 ? "vuorokaudessa" : st8.days + " päivässä"} (${st8.place === "fi" ? "Suomi" : "Eurooppa"})<p class="xs muted">${res.total > res.items.length ? `Näytetään tuoreimmat ${res.items.length}. ` : ""}Harmaat pisteet: sijainti karkeistettu. Lähde iNaturalist.</p>`;
    } catch { if (my === req) document.getElementById("minfo").innerHTML = "Havaintoja ei saatu ladattua. Tarkista verkkoyhteys."; }
  }
  document.getElementById("msp").onchange = (e) => { st8.sp = e.target.value; load(); };
  app.querySelectorAll("[data-days]").forEach((b) => b.onclick = () => { st8.days = +b.dataset.days; app.querySelectorAll("[data-days]").forEach((x) => x.classList.toggle("on", x === b)); load(); });
  app.querySelectorAll("[data-place]").forEach((b) => b.onclick = () => { st8.place = b.dataset.place; app.querySelectorAll("[data-place]").forEach((x) => x.classList.toggle("on", x === b)); load(); });
  rangeBtn.onclick = () => { st8.range = !st8.range; rangeBtn.classList.toggle("on", st8.range); load(); };
  load();
}

// ---------- maastotila ----------
function viewField() {
  document.body.classList.add("field-mode");
  renderTabs(null);
  let g = set().group === "kaikki" ? "linnut" : set().group;
  let hab = "";
  const month = new Date().getMonth() + 1;
  const draw = async () => {
    app.innerHTML = `<div class="view"><div class="row between"><h1>Maastossa</h1><a class="chip" href="#tanaan">Sulje</a></div>
      <div class="groups">${GROUPS.slice(1).map(([k, l]) => `<button class="chip ${k === g ? "on" : ""}" data-fg="${k}">${l}</button>`).join("")}</div>
      ${g === "kasvit" ? `<div class="chips">${["", ...HABITATS].map((h) => `<button class="chip ${h === hab ? "on" : ""}" data-hab="${esc(h)}">${h || "Kaikki"}</button>`).join("")}</div>` : ""}
      <div class="card"><b>Mitä näet tai kuulet?</b><p class="sm muted">Listan lajit, joita Suomessa havaitaan ${inat.monthName(month)}ssa, yleisimmät ensin. Napauta kirjataksesi havainnon.</p></div>
      <div id="fg">${spinner}</div>
      <div class="card stack"><b>Offline-paketti</b><p class="sm muted">Lataa tämän ryhmän kuvat ja äänet puhelimeen ennen maastoon lähtöä.</p><button class="btn alt" id="pack">Lataa ${GNAME[g].toLowerCase()} offline-käyttöön</button><p class="xs muted" id="packst"></p></div>
      <p class="sm muted" id="logsum"></p></div>`;
    app.querySelectorAll("[data-fg]").forEach((b) => b.onclick = () => { g = b.dataset.fg; hab = ""; draw(); });
    app.querySelectorAll("[data-hab]").forEach((b) => b.onclick = () => { hab = b.dataset.hab; draw(); });
    document.getElementById("pack").onclick = () => offlinePack(g);
    const todayLog = st().log.filter((l) => store.today(new Date(l.t)) === store.today());
    document.getElementById("logsum").textContent = todayLog.length ? `Tänään kirjattu: ${[...new Set(todayLog.map((l) => name(BYID[l.id] || { fi: "?" })))].join(", ")}` : "";
    let list = COURSE.filter((s) => s.g === g && (!hab || s.sub === hab));
    try {
      const now = await inat.speciesNow(g, month);
      const cnt = new Map(now.map((x) => [x.name.toLowerCase(), x.count]));
      const score = (s) => { const q = s.q.toLowerCase(); if (cnt.has(q)) return cnt.get(q); let sum = 0; if (s.rank !== "laji") for (const [n, c] of cnt) if (n.startsWith(q + " ")) sum += c; return sum; };
      list = list.map((s) => ({ s, c: score(s) })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c).map((x) => x.s);
    } catch { /* offline: näytetään koko lista */ }
    const box = document.getElementById("fg"); if (!box) return;
    const logged = new Set(todayLog.map((l) => l.id));
    box.innerHTML = list.length ? `<div class="field-grid">${list.slice(0, 40).map((s) => `<button data-log="${esc(s.id)}" class="${logged.has(s.id) ? "logged" : ""}">${esc(name(s))}</button>`).join("")}</div>` : '<div class="empty">Ei tähän aikaan tavallisia listan lajeja tässä ryhmässä.</div>';
    box.querySelectorAll("[data-log]").forEach((b) => b.onclick = () => { st().log.push({ id: b.dataset.log, t: Date.now() }); store.save(); b.classList.add("logged"); toast(`${b.textContent} kirjattu`); });
  };
  draw();
}
async function offlinePack(g) {
  const btn = document.getElementById("pack"), out = document.getElementById("packst");
  btn.disabled = true;
  const list = COURSE.filter((s) => s.g === g);
  let n = 0;
  for (const sp of list) {
    if (!document.getElementById("packst")) return;
    try {
      const t = await inat.taxon(sp);
      if (t) {
        const ph = sp.modes.includes("kuva") ? await inat.photos(t.id) : [];
        const urls = ph.slice(0, 4).map((p) => p.url).concat(t.photo ? [t.photo] : []);
        if (sp.modes.includes("aani")) { const snd = SOUNDS[sp.id] || (await inat.sounds(t.id)); snd.slice(0, 2).forEach((s) => urls.push(s.file)); }
        await Promise.all(urls.map((u) => fetch(u, { mode: "no-cors" }).catch(() => {})));
      }
    } catch {}
    out.textContent = `${++n} / ${list.length} lajia ladattu`;
    await new Promise((r) => setTimeout(r, 600)); // iNaturalistin pyyntörajat
  }
  out.textContent = `Valmis: ${list.length} lajia tallennettu tälle laitteelle.`;
  btn.disabled = false;
}

// ---------- edistyminen ----------
function viewProgress() {
  const counts = (list) => { const c = { uusi: 0, opettelu: 0, osattu: 0, hallittu: 0 }; list.forEach((s) => c[spStage(s)]++); return c; };
  const all = counts(active());
  const n = active().length;
  const groupRows = GROUPS.slice(1).map(([k, l]) => { const list = active().filter((s) => s.g === k); if (!list.length) return ""; const c = counts(list); const m = list.length;
    return `<div><div class="row between sm"><b>${l}</b><span class="muted">${c.osattu + c.hallittu} / ${m} osattu</span></div><div class="bar" aria-hidden="true"><i class="s3" style="width:${(100 * c.hallittu) / m}%"></i><i class="s2" style="width:${(100 * c.osattu) / m}%"></i><i class="s1" style="width:${(100 * c.opettelu) / m}%"></i></div></div>`; }).join("");
  const forecast = Array.from({ length: 7 }, (_, i) => { const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() + i); return Object.values(st().cards).filter((c) => c.due <= end.getTime() && (i === 0 || c.due > end.getTime() - 864e5)).length; });
  const fmax = Math.max(1, ...forecast);
  const weak = Object.entries(st().cards).filter(([k, c]) => c.lapses && BYID[k.split(":")[0]]).sort((a, b) => b[1].lapses - a[1].lapses).slice(0, 8);
  app.innerHTML = `<div class="view fade-in"><div class="row between"><h1>Edistyminen</h1><a class="btn small alt" href="#asetukset">Asetukset</a></div>
    <div class="card stack"><div class="row between"><b>Kaikki lajit</b><span class="sm muted">${all.osattu + all.hallittu} / ${n} osattu</span></div>
      <div class="bar" style="height:12px"><i class="s3" style="width:${(100 * all.hallittu) / n}%"></i><i class="s2" style="width:${(100 * all.osattu) / n}%"></i><i class="s1" style="width:${(100 * all.opettelu) / n}%"></i></div>
      <div class="chips"><span class="chip static good">hallittu ${all.hallittu}</span><span class="chip static">osattu ${all.osattu}</span><span class="chip static warn">opettelu ${all.opettelu}</span><span class="chip static">uusi ${all.uusi}</span></div>
      <p class="xs muted">Hallittu: muistiväli yli 3 viikkoa. Osattu: yli 4 päivää.</p></div>
    <div class="card stack">${groupRows}</div>
    <div class="card stack"><b>Kerrattavaa tulevina päivinä</b><svg viewBox="0 0 300 90" role="img" aria-label="Kertausennuste 7 päivää">${forecast.map((v, i) => { const h = (v / fmax) * 56; const x = 12 + i * 41; return `<rect x="${x}" y="${66 - h}" width="30" height="${Math.max(1, h)}" rx="4" fill="${i ? "var(--spruce)" : "var(--berry)"}"/><text x="${x + 15}" y="${62 - h}" text-anchor="middle" font-size="10" fill="var(--ink)">${v}</text><text x="${x + 15}" y="82" text-anchor="middle" font-size="10" fill="var(--muted)">${i ? new Date(Date.now() + i * 864e5).toLocaleDateString("fi-FI", { weekday: "short" }) : "tänään"}</text>`; }).join("")}</svg></div>
    <div class="card"><b>Putki</b><p>${store.streak()} päivää peräkkäin</p></div>
    ${weak.length ? `<p class="subhead">Heikoimmat</p><div class="list">${weak.map(([k, c]) => { const [id, m] = k.split(":"); const sp = BYID[id]; return `<a class="li" href="#laji-${esc(id)}"><div class="grow"><b>${esc(name(sp))}</b><span class="lat">${MODE[m]} · ${c.lapses} kertaa väärin</span></div></a>`; }).join("")}</div>` : ""}
    ${st().exams.length ? `<p class="subhead">Tenttiharjoitukset</p><div class="list">${st().exams.slice(0, 6).map((e) => `<div class="li"><div class="grow"><b>${e.score} / ${e.total}</b><span class="sm muted">${fiDate(e.t)}${e.typed ? " · kirjoitettu" : ""}</span></div><span class="chip static ${e.score / e.total >= 0.8 ? "good" : ""}">${Math.round((100 * e.score) / e.total)} %</span></div>`).join("")}</div>` : ""}
  </div>`;
}

function viewSettings() {
  const s = set(); const p = pace();
  app.innerHTML = `<div class="view fade-in"><a class="back" href="#edistyminen">‹ Edistyminen</a><h1>Asetukset</h1>
    <div class="card stack"><h3>Tahti</h3>
      <label class="field">Tenttipäivä (valinnainen)<input type="date" id="exam" value="${esc(s.examDate)}" min="${store.today()}"></label>
      <p class="sm" id="paceinfo">${s.examDate ? `${p.perDay} uutta lajia päivässä. Kaikki ${unseen().length} jäljellä olevaa lajia opittu n. ${fiDate(p.finishBy)}, sen jälkeen ${p.reviewDays} päivää kertausta ennen tenttiä.` : "Ilman tenttipäivää käytetään omaa tahtia."}</p>
      ${s.examDate ? '<button class="btn small alt" id="clearexam">Poista tenttipäivä</button>' : ""}
      <label class="field">Oma tahti, kun tenttipäivää ei ole<select id="pace">${[3, 5, 10, 15].map((n) => `<option value="${n}" ${n === s.pace ? "selected" : ""}>${n} uutta lajia päivässä</option>`).join("")}</select></label></div>
    <div class="card stack"><h3>Linnut</h3>
      <label class="switch"><span>Kaikki Suomen linnut<br><span class="sm muted">Lisää oman listan ulkopuoliset, Suomessa säännöllisesti havaitut lajit</span></span><input type="checkbox" id="extra" ${s.extraBirds ? "checked" : ""}></label>
      <label class="field">Harvinaisuusraja<select id="minc">${[[10, "Vähintään 10 havaintoa (laajin)"], [30, "Vähintään 30 havaintoa"], [100, "Vähintään 100 havaintoa (vain yleiset)"]].map(([v, l]) => `<option value="${v}" ${v === s.minBirdCount ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="switch"><span>Lisälinnut tenttiharjoitukseen</span><input type="checkbox" id="xexam" ${s.extraInExam ? "checked" : ""}></label>
      <p class="xs muted">${set().extraBirds ? `${EXTRA.length} lisälajia ladattu.` : ""}</p></div>
    <div class="card stack"><h3>Varmuuskopio</h3><p class="sm muted">Edistyminen tallentuu tähän selaimeen. Tallenna varmuuskopio ennen puhelimen vaihtoa.</p>
      <div class="row"><button class="btn small alt" id="exp">Tallenna varmuuskopio</button><label class="btn small alt" for="imp" style="cursor:pointer">Palauta</label><input type="file" id="imp" accept="application/json" hidden></div></div>
    <div class="card stack"><h3>Aloita alusta</h3><p class="sm muted">Poistaa kaiken edistymisen tältä laitteelta.</p><button class="btn small alt" id="reset">Nollaa edistyminen</button><div id="confirm"></div></div>
    <p class="xs muted">Kuvat, äänet ja havainnot: iNaturalist ja xeno-canto, CC-lisensseillä. Kartta © OpenStreetMap.</p></div>`;
  const rerender = () => { store.save(); viewSettings(); };
  document.getElementById("exam").onchange = (e) => { s.examDate = e.target.value; rerender(); };
  const ce = document.getElementById("clearexam"); if (ce) ce.onclick = () => { s.examDate = ""; rerender(); };
  document.getElementById("pace").onchange = (e) => { s.pace = +e.target.value; rerender(); };
  document.getElementById("extra").onchange = async (e) => { s.extraBirds = e.target.checked; store.save(); await loadExtraBirds(); viewSettings(); };
  document.getElementById("minc").onchange = async (e) => { s.minBirdCount = +e.target.value; store.save(); await loadExtraBirds(); viewSettings(); };
  document.getElementById("xexam").onchange = (e) => { s.extraInExam = e.target.checked; rerender(); };
  document.getElementById("exp").onclick = () => {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `lajintunnistus-${store.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  document.getElementById("imp").onchange = async (e) => { try { store.importJson(await e.target.files[0].text()); toast("Varmuuskopio palautettu"); await loadExtraBirds(); viewSettings(); } catch (err) { toast(err.message); } };
  document.getElementById("reset").onclick = () => {
    document.getElementById("confirm").innerHTML = '<p class="sm">Haluatko varmasti poistaa kaiken edistymisen?</p><div class="row"><button class="btn small" id="yes" style="background:var(--bad)">Kyllä, nollaa</button><button class="btn small alt" id="no">Peruuta</button></div>';
    document.getElementById("yes").onclick = () => { store.reset(); toast("Edistyminen nollattu"); viewSettings(); };
    document.getElementById("no").onclick = () => (document.getElementById("confirm").innerHTML = "");
  };
}

// ---------- käynnistys ----------
async function boot() {
  store.load();
  COURSE = await (await fetch("data/species.json")).json();
  COURSE.forEach((s) => (BYID[s.id] = s));
  try { const r = await fetch("data/sounds.json"); if (r.ok) SOUNDS = await r.json(); } catch {}
  try { const r = await fetch("data/taxa.json"); if (r.ok) inat.setPreloaded(await r.json()); } catch {}
  window.addEventListener("hashchange", route);
  route();
  if (set().extraBirds) loadExtraBirds().then(() => { if (/^#(lajit|tanaan)?$/.test(location.hash)) route(); });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot().catch((e) => { app.innerHTML = `<div class="view"><div class="empty"><h2>Sovellus ei käynnistynyt</h2><p>${esc(e.message)}</p></div></div>`; });
