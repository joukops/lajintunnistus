// Kertausalgoritmi: FSRS-4.5 (oletuspainot), tavoitemuistaminen 90 %.
const W = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466, 0.5034, 0.6567];
const DECAY = -0.5, FACTOR = 19 / 81, RETENTION = 0.9;
const DAY = 864e5;
export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;

const clampD = (d) => Math.min(10, Math.max(1, d));
const initD = (g) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
export const retrievability = (elapsedDays, s) => Math.pow(1 + FACTOR * elapsedDays / s, DECAY);
const intervalDays = (s) => Math.max(1, Math.round((s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1)));

export function review(card, grade, now = Date.now()) {
  const c = { ...card };
  if (!c.s) {
    c.s = W[grade - 1];
    c.d = initD(grade);
  } else {
    const elapsed = Math.max(0, (now - c.last) / DAY);
    const r = retrievability(elapsed, c.s);
    if (grade === AGAIN) {
      c.s = Math.min(c.s, W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
      c.lapses = (c.lapses || 0) + 1;
    } else {
      const hard = grade === HARD ? W[15] : 1, easy = grade === EASY ? W[16] : 1;
      c.s = c.s * (Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
    }
    c.d = clampD(W[7] * initD(EASY) + (1 - W[7]) * (c.d - W[6] * (grade - 3)));
  }
  c.reps = (c.reps || 0) + 1;
  c.last = now;
  // Väärä vastaus: takaisin jonoon 10 min päästä (ja saman session lopussa).
  c.due = grade === AGAIN ? now + 10 * 6e4 : now + intervalDays(c.s) * DAY;
  return c;
}

// Tila lajikortin kuvaukseen.
export function stage(card) {
  if (!card || !card.reps) return "uusi";
  if (card.s >= 21) return "hallittu";
  if (card.s >= 4) return "osattu";
  return "opettelu";
}

// Uusien lajien päivätahti tenttipäivän mukaan: kaikki uudet opittu ennen kertausjaksoa.
export function pacePerDay({ examDate, unseen, manualPace }, today = new Date()) {
  if (!examDate) return { perDay: manualPace, finishBy: null, reviewDays: 0 };
  const exam = new Date(examDate + "T12:00:00");
  const daysLeft = Math.max(1, Math.ceil((exam - today) / DAY));
  const reviewDays = Math.min(35, Math.floor(daysLeft * 0.25));
  const learnDays = Math.max(1, daysLeft - reviewDays);
  const perDay = Math.max(1, Math.ceil(unseen / learnDays));
  const finishBy = new Date(today.getTime() + Math.ceil(unseen / perDay) * DAY);
  return { perDay, finishBy, reviewDays, daysLeft };
}
