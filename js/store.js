// Edistyminen ja asetukset tallennetaan selaimeen (localStorage). Varmuuskopio JSON-tiedostona.
const KEY = "lajintunnistus:v1";
const DEFAULTS = {
  cards: {},            // "lajiId:tapa" -> FSRS-kortti
  introduced: {},       // lajiId -> päivä, jolloin otettiin opetteluun
  settings: { examDate: "", pace: 5, extraBirds: false, extraInExam: false, minBirdCount: 30, group: "kaikki" },
  log: [],              // maastohavainnot {id, t}
  days: {},             // "YYYY-MM-DD" -> {reviews, correct}
  exams: [],            // {t, score, total, byGroup}
};
let state;
export function load() {
  try { state = { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { state = structuredClone(DEFAULTS); }
  state.settings = { ...DEFAULTS.settings, ...state.settings };
  return state;
}
export const S = () => state;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export const today = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export function bumpDay(correct) {
  const k = today();
  const d = state.days[k] || (state.days[k] = { reviews: 0, correct: 0 });
  d.reviews++; if (correct) d.correct++;
}
export function streak() {
  let n = 0; const d = new Date();
  if (!state.days[today(d)]) d.setDate(d.getDate() - 1);
  while (state.days[today(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function exportJson() { return JSON.stringify(state, null, 1); }
export function importJson(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || !data.cards) throw new Error("Tiedosto ei ole Lajintunnistuksen varmuuskopio.");
  state = { ...structuredClone(DEFAULTS), ...data, settings: { ...DEFAULTS.settings, ...data.settings } };
  save();
}
export function reset() { state = structuredClone(DEFAULTS); save(); }
