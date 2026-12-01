// Lapse model for "Walking Away": an illustrative lapse experience study on Bluestem Mutual Life's 20-year
// level term block, actual-to-expected ratios, limited-fluctuation credibility against the current pricing
// assumption, select-and-ultimate lapse vectors, the shock lapse when the level period ends and premiums jump
// to annual renewable term (ART), anti-selective lapsation, and a profit test of the 20-year term product.
// Reuses the mortality table, policy, expenses and premium from ./life.js (which is not changed).
import { mulberry, num } from '../../util.js';
import { QX, POLICY, EXP, MODEL_G } from './life.js';

export { QX, POLICY, EXP };
/** The premium Bluestem charges today: the model premium from "The Mortality Table" ($ a year for $250,000). */
export const PREMIUM = MODEL_G;

/**
 * Bluestem's own lapse experience (illustrative), policy years 1–8, all issue years combined.
 * E = policies exposed to lapse (in force at the start of the policy year, counted in full); L = lapses in the year.
 */
export const STUDY = [
  { t: 1, E: 16200, L: 1782 },
  { t: 2, E: 12450, L: 1058 },
  { t: 3, E: 10280, L: 709 },
  { t: 4, E: 8310, L: 490 },
  { t: 5, E: 6420, L: 340 },
  { t: 6, E: 4610, L: 212 },
  { t: 7, E: 2980, L: 131 },
  { t: 8, E: 1450, L: 65 },
];
/** Lapse experience by premium mode, policy years 1–8 combined (illustrative). The mode mix differs by duration. */
export const MODE = [
  { m: 'Annual (paid by check or card)', E: 24700, L: 1529 },
  { m: 'Monthly (bank draft)', E: 38000, L: 3258 },
];

/** The current pricing assumption, taken from a reinsurer's industry table at launch. */
export const CUR = { sel: [0.08, 0.07, 0.06, 0.05, 0.05], ult: 0.05, shock: 0.30 };
/** Number of select years; the ultimate rate applies from policy year SELECT + 1 to 19. */
export const SELECT = 5;
/** Limited-fluctuation standard: 90% probability of being within 5% → (1.645 / 0.05)² ≈ 1,082 lapses. */
export const FULL_CRED = 1082;
/** Industry post-level-term study (illustrative): shock lapse at the end of the level period by premium jump. */
export const PLT_BANDS = [
  { lo: 0, hi: 2, lab: 'Under 2×', s: 0.35 },
  { lo: 2, hi: 4, lab: '2× to 4×', s: 0.60 },
  { lo: 4, hi: 6, lab: '4× to 6×', s: 0.75 },
  { lo: 6, hi: Infinity, lab: '6× or more', s: 0.85 },
];
/**
 * Post-level period: years 21–25 (ages 60–64), annual renewable term to age 65.
 * ART premium = artLoad × S × qₓ (table) at the attained age; 15% of persisters lapse each later year;
 * lapsers at the shock have mortality of `lapserMort` × table (the reinsurer's guidance).
 */
export const POST = { years: 5, lapse: 0.15, artLoad: 1.2, lapserMort: 0.6 };
/** Committee's profit target: PV profit = 5% of PV level premiums. */
export const TARGET = 0.05;

/* ---------------- the experience study ---------------- */
export const rateOf = c => c.L / c.E;
export const curRate = t => t <= SELECT ? CUR.sel[t - 1] : CUR.ult;
export const expected = c => c.E * curRate(c.t);
export const credZ = n => Math.min(1, Math.sqrt(n / FULL_CRED));
/** Credibility-weighted rate: blend the A/E ratio with 1 (the current assumption), then scale the assumption. */
export const credRate = (L, Exp, assumed) => { const z = credZ(L); return assumed * (z * (L / Exp) + 1 - z); };

const sumBy = (a, f) => a.reduce((s, x) => s + f(x), 0);
/** Ultimate cell: policy years 6–8 pooled. */
export const ULT = (() => {
  const cells = STUDY.filter(c => c.t > SELECT);
  const E = sumBy(cells, c => c.E), L = sumBy(cells, c => c.L), X = sumBy(cells, expected);
  return { E, L, X, rate: L / E, ae: L / X, z: credZ(L), cred: credRate(L, X, CUR.ult) };
})();
/** Select cells: each of policy years 1–5 on its own. */
export const SEL = STUDY.filter(c => c.t <= SELECT).map(c => {
  const X = expected(c);
  return { t: c.t, E: c.E, L: c.L, X, rate: rateOf(c), ae: c.L / X, z: credZ(c.L), cred: credRate(c.L, X, curRate(c.t)) };
});
export const TOTAL = (() => { const E = sumBy(STUDY, c => c.E), L = sumBy(STUDY, c => c.L), X = sumBy(STUDY, expected); return { E, L, X, ae: L / X, rate: L / E }; })();

/** The model's selected basis: credibility-weighted rates rounded to 0.1 percentage point. */
const r1 = x => Math.round(x * 1000) / 1000;
export const MODEL_SEL = SEL.map(c => r1(c.cred));
export const MODEL_U = r1(ULT.cred);

/* ---------------- shock lapse and anti-selection ---------------- */
export const artPremium = age => POST.artLoad * POLICY.S * QX[age];
/** Premium jump at the start of year 21: first ART premium ÷ level premium. */
export const JUMP = artPremium(POLICY.x + POLICY.n) / PREMIUM;
export const bandOf = ratio => PLT_BANDS.find(b => ratio >= b.lo && ratio < b.hi);
export const MODEL_SHOCK = bandOf(JUMP).s;
/**
 * Mortality multiplier for persisters after a shock lapse s, if lapsers have mortality h × table and the whole
 * group's expected deaths stay at the table: s·h + (1 − s)·m = 1 ⇒ m = (1 − s·h) ÷ (1 − s).
 */
export const persisterMult = (s, h = POST.lapserMort) => s >= 1 ? Infinity : (1 - s * h) / (1 - s);
export const MODEL_MP = persisterMult(MODEL_SHOCK);

/* ---------------- profit test ---------------- */
/** Lapse rate for policy years 1–25: select, ultimate to year 19, shock at the end of year 20, then the ART lapse. */
export function lapseVector(sel, ult, shock) {
  const w = [];
  for (let k = 1; k <= POLICY.n + POST.years; k++) w.push(k <= SELECT ? sel[k - 1] : k < POLICY.n ? ult : k === POLICY.n ? shock : POST.lapse);
  return w;
}

/**
 * Project one policy issued at age 40 for 25 years (20 level + 5 ART) and value every cash flow at 5%.
 * Premiums and expenses at the start of each year, deaths paid at the end, lapses at the end among survivors.
 * b = { sel, ult, shock, mp (post-level mortality multiplier for persisters), G (level premium) }.
 * Returns PV profit split into the level and post-level periods, PV level premiums, and the in-force by year.
 */
export function project(b = {}) {
  const sel = b.sel || CUR.sel, ult = b.ult ?? CUR.ult, shock = b.shock ?? CUR.shock, mp = b.mp ?? 1, G = b.G ?? PREMIUM;
  const { x, n, S, i } = POLICY, v = 1 / (1 + i), w = lapseVector(sel, ult, shock), E = EXP;
  let inf = 1, level = -E.issue, post = 0, premPV = 0, annPV = 0, benPV = 0;
  const rows = [];
  for (let k = 0; k < n + POST.years; k++) {
    const age = x + k, lvl = k < n;
    const q = Math.min(1, QX[age] * (lvl ? 1 : mp));
    const P = lvl ? G : artPremium(age);
    const ex = (lvl && k === 0 ? E.first : E.renew) * P + E.maint;
    const vk = Math.pow(v, k), cf = inf * (P - ex) * vk - inf * q * S * vk * v;
    rows.push({ k: k + 1, age, inf, q, w: w[k], P, deaths: inf * q, lapses: inf * (1 - q) * w[k], cf });
    if (lvl) { level += cf; premPV += inf * G * vk; annPV += inf * vk; benPV += inf * q * S * vk * v; } else post += cf;
    inf *= (1 - q) * (1 - w[k]);
  }
  const atEnd20 = rows[n - 1].inf * (1 - rows[n - 1].q);   // alive at the end of year 20, before the shock
  return { level, post, total: level + post, premPV, annPV, benPV, margin: (level + post) / premPV, rows, inforce20: atEnd20, inforce21: rows[n].inf };
}

/** Level premium that gives PV profit = margin × PV level premiums on basis b (PV profit is linear in G). */
export function premiumFor(b = {}, margin = TARGET) {
  const p0 = project({ ...b, G: 0 }), p1 = project({ ...b, G: 1 });
  const slope = p1.total - p0.total;          // = (1 − renew)·ä − (first − renew)
  return -p0.total / (slope - margin * p1.annPV);
}

/** Named bases used across the case. */
export const BASES = {
  current: { sel: CUR.sel, ult: CUR.ult, shock: CUR.shock, mp: 1 },
  study: { sel: MODEL_SEL, ult: MODEL_U, shock: MODEL_SHOCK, mp: 1 },
  studyAS: { sel: MODEL_SEL, ult: MODEL_U, shock: MODEL_SHOCK, mp: MODEL_MP },
};
export const P_CUR = project(BASES.current), P_STUDY = project(BASES.study), P_AS = project(BASES.studyAS);
export const G_AS = premiumFor(BASES.studyAS);

/* ---------------- what emerged (debrief) ---------------- */
/** The next five calendar years of experience, policy years 1–10 (illustrative). */
export const EMERGED = [
  { t: 1, E: 14900, L: 1627 }, { t: 2, E: 13100, L: 1121 }, { t: 3, E: 11050, L: 748 }, { t: 4, E: 9630, L: 541 },
  { t: 5, E: 8420, L: 432 }, { t: 6, E: 7450, L: 346 }, { t: 7, E: 6280, L: 288 }, { t: 8, E: 5120, L: 238 },
  { t: 9, E: 3890, L: 177 }, { t: 10, E: 2410, L: 112 },
];
export const EM_ULT = (() => { const c = EMERGED.filter(e => e.t > SELECT); const E = sumBy(c, e => e.E), L = sumBy(c, e => e.L); return { E, L, rate: L / E }; })();
export const EM_SEL = EMERGED.filter(e => e.t <= SELECT).map(rateOf);
/** Basis built from what emerged (shock and anti-selection as in the study basis: the level period has not ended yet). */
export const B_TRUE = { sel: EM_SEL, ult: EM_ULT.rate, shock: MODEL_SHOCK, mp: MODEL_MP };
export const P_TRUE = project(B_TRUE);

/**
 * Seeded re-runs of the original ultimate cell: lapses among ULT.E policies drawn at the emerged ultimate rate.
 * For each run we keep the raw rate and the credibility-weighted rate the study method would have produced.
 */
export function simulateStudy({ reps = 600, seed = 2031, p = EM_ULT.rate } = {}) {
  const r = mulberry(seed), n = ULT.E, X = ULT.X, out = [];
  for (let k = 0; k < reps; k++) {
    let L = 0; for (let j = 0; j < n; j++) if (r() < p) L++;
    out.push({ L, raw: L / n, cred: credRate(L, X, CUR.ult) });
  }
  return out;
}

/* ---------------- bench state helpers (shared by the benches and the case definition) ---------------- */
export const SKEYS = ['lpS1', 'lpS2', 'lpS3', 'lpS4', 'lpS5'];
/** The learner's proposed select rates (decimals) and ultimate, or null where a box is empty or invalid. */
export function studyInputs(st) {
  const f = k => { const x = num(st[k]); return isFinite(x) && x >= 0 && x < 100 ? x / 100 : null; };
  return { sel: SKEYS.map(f), ult: f('lpU') };
}
/** Credibility-weighted targets (decimals) the select-and-ultimate task checks against. */
export const STUDY_TARGET = { sel: SEL.map(c => c.cred), ult: ULT.cred };

/** Defaults for the profit bench: the current pricing basis. */
export const PDEF = { lpBasis: 'cur', lpUlt: 5, lpShock: 30, lpMp: 100 };
export const pval = (st, k) => { if (k === 'lpBasis') return st.lpBasis === 'study' ? 'study' : 'cur'; const x = num(st[k]); return isFinite(x) ? x : PDEF[k]; };
/** Basis described by the profit bench's controls. */
export function benchBasis(st) {
  return { sel: pval(st, 'lpBasis') === 'study' ? MODEL_SEL : CUR.sel, ult: pval(st, 'lpUlt') / 100, shock: pval(st, 'lpShock') / 100, mp: pval(st, 'lpMp') / 100 };
}
