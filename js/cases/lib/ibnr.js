// Health claims reserving (IBNR) math and the illustrative dataset for "Still Coming In".
// Monthly paid-claims lag triangle: incurred month x payment lag (0-12 months), $000.
// All figures are illustrative and were built for teaching (Northstar Health Plan is fictional).
import { num, sum, mulberry } from '../../util.js';

/* ---------------- dataset ---------------- */
const MON = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
/** Incurred months October 2024 to September 2026. Valuation: paid through September 30, 2026. */
export const NM = 24;
export const MONTHS = Array.from({ length: NM }, (_, i) => MON[i % 12] + ' ' + (2024 + Math.floor((i + 9) / 12)));
export const LAGS = 13;                         // lags 0..12; payments after lag 12 are immaterial and ignored
export const NF = LAGS - 1;                     // age-to-age factors 0-1 ... 11-12
export const LAST = NM - 1;                     // index of the latest incurred month (Sep 2026)
/** Member months by incurred month (fully insured large-group block, about 62,000 members). */
export const MM = [60035, 60284, 60308, 61536, 61195, 61522, 61432, 61440, 61839, 61763, 61885, 61795, 61947, 61768, 61964, 62931, 63020, 62959, 63613, 63695, 63675, 63869, 63955, 63710];
/**
 * Incremental paid claims ($000) by incurred month (row) and payment lag (column), INCLUDING the payments
 * made after the valuation date. Only cells with month + lag <= 23 (paid by 9/30/2026) are shown to the learner;
 * the rest are the illustrative "runout" revealed in the debrief.
 */
const INC_ALL = [
  [7539, 17480, 6174, 2266, 1068, 646, 375, 220, 140, 88, 57, 40, 28],
  [7173, 16932, 5768, 2188, 1092, 551, 334, 209, 137, 84, 53, 41, 27],
  [7906, 17430, 6639, 2547, 1152, 606, 389, 256, 148, 91, 55, 47, 31],
  [6992, 16833, 5698, 2327, 1035, 534, 338, 214, 134, 89, 52, 45, 29],
  [7145, 16972, 5894, 2288, 984, 595, 384, 192, 151, 81, 49, 42, 28],
  [8105, 18420, 6906, 2437, 1305, 656, 382, 236, 151, 112, 62, 47, 33],
  [7479, 17516, 6301, 2626, 1031, 570, 380, 236, 134, 95, 55, 42, 30],
  [7541, 18805, 6306, 2268, 1087, 622, 399, 214, 147, 90, 56, 43, 30],
  [7989, 17746, 6590, 2597, 1119, 595, 359, 230, 137, 99, 57, 44, 33],
  [8096, 17828, 6783, 2400, 1182, 630, 357, 236, 147, 97, 63, 49, 30],
  [7750, 18497, 6706, 2572, 1165, 621, 402, 242, 159, 93, 56, 43, 31],
  [7549, 18549, 6712, 2433, 1098, 600, 398, 224, 160, 97, 57, 48, 34],
  [8208, 18903, 6562, 2610, 1173, 531, 401, 252, 169, 104, 62, 49, 31],
  [8061, 18698, 6969, 2492, 1065, 602, 380, 225, 157, 92, 58, 47, 29],
  [7981, 19715, 7147, 2658, 1354, 712, 365, 238, 156, 107, 67, 51, 35],
  [7865, 18091, 6301, 2417, 1194, 603, 388, 228, 141, 97, 53, 47, 29],
  [7797, 18918, 6688, 2692, 1199, 599, 406, 221, 157, 92, 58, 46, 30],
  [8054, 20613, 7174, 2699, 1341, 709, 378, 236, 156, 98, 61, 52, 31],
  [3855, 11147, 4672, 1655, 18704, 632, 400, 225, 156, 105, 58, 49, 33],
  [8698, 20161, 7512, 2618, 1217, 709, 420, 264, 174, 100, 66, 55, 35],
  [8592, 19442, 7109, 2695, 1158, 597, 391, 242, 152, 95, 56, 49, 33],
  [8786, 20110, 7164, 2687, 1278, 674, 419, 252, 171, 115, 65, 50, 32],
  [9023, 21419, 6970, 2825, 1326, 699, 423, 271, 172, 103, 65, 53, 39],
  [9031, 21104, 7421, 2840, 1238, 698, 425, 279, 180, 107, 64, 55, 38],
];
/** Observed incremental triangle (null after the valuation date). */
export const TRI = INC_ALL.map((r, i) => r.map((v, j) => i + j <= LAST ? v : null));
/** The incurred month whose claims pended in the claims-system conversion (April 2026). */
export const OUTLIER = 18;
/** Latest observed lag for each incurred month (capped at 12). */
export const latestLag = i => Math.min(LAGS - 1, LAST - i);

/** Cumulative paid by lag (null where not yet observed). */
export const CUM = TRI.map(r => { let s = 0; return r.map(v => v == null ? null : (s += v)); });
/** Paid to date at 9/30/2026 by incurred month. */
export const PAID = CUM.map((r, i) => r[latestLag(i)]);
export const PAID_TOT = sum(PAID);

/** Age-to-age factors f[i][j] = cum(j+1) / cum(j), null where lag j+1 is not observed. */
export const FAC = CUM.map(r => Array.from({ length: NF }, (_, j) => (r[j] != null && r[j + 1] != null) ? r[j + 1] / r[j] : null));
/** Rows (incurred months) that have factor j, oldest first. */
const rowsFor = j => FAC.map((r, i) => r[j] != null ? i : -1).filter(i => i >= 0);
/** Simple average of factors: all months, latest n, or latest n excluding the outlier month. */
export function avgFac(n, exclude) {
  return Array.from({ length: NF }, (_, j) => {
    let rows = rowsFor(j); if (exclude) rows = rows.filter(i => i !== OUTLIER); if (n) rows = rows.slice(-n);
    return sum(rows.map(i => FAC[i][j])) / rows.length;
  });
}
/** Which rows feed the "latest n" average for factor j (for the workbook formulas). */
export function avgRows(j, n, exclude) { let rows = rowsFor(j); if (exclude) rows = rows.filter(i => i !== OUTLIER); return n ? rows.slice(-n) : rows; }
export const AVG_ALL = avgFac(0), AVG_6 = avgFac(6), AVG_6X = avgFac(6, true);

/** Model selections: simple average of the latest 6 months excluding April 2026, rounded to 4 decimals. */
export const MODEL_SEL = AVG_6X.map(x => x.toFixed(4));
export const MODEL_K = 3, MODEL_MARGIN = 5;      // PMPM method for the latest 3 months; 5% margin

/* ---------------- assumptions ---------------- */
export const TREND = 0.07;                       // Northstar's annual claims trend for this block (pricing team)
export const UCAE = 0.03;                        // unpaid claim adjustment expense, share of unpaid claims (booked separately)
export const MARGIN_POLICY = [3, 8];             // reserving policy: margin of 3% to 8% of the best estimate
/** Last year's reserve, valued 9/30/2025 on incurred months through Sep 2025 ($000). */
export const LY = { be: 53100, marginPct: 5 };
LY.booked = Math.round(LY.be * (1 + LY.marginPct / 100));

/* ---------------- calculations ---------------- */
/** Read the learner's 12 selected factors. */
export function readSel(st) { const s = (st.sel || []).slice(0, NF).map(num); return { s, ok: s.length === NF && s.every(x => isFinite(x) && x > 0) }; }
/** Completion factors (cumulative share paid) by lag 0..12 from selected age-to-age factors. */
export function completion(s) { const c = new Array(LAGS); c[LAGS - 1] = 1; for (let j = LAGS - 2; j >= 0; j--) c[j] = c[j + 1] / s[j]; return c; }
/** Complete incurred PMPM of the same month one year earlier (lag 12 is complete). */
export const pmpmLY = i => i >= 12 ? CUM[i - 12][LAGS - 1] / MM[i - 12] * 1000 : NaN;
/** PMPM-method estimate of incurred claims ($000) for month i: last year's same-month PMPM x (1 + trend) x member months. */
export const pmpmEst = i => pmpmLY(i) * (1 + TREND) * MM[i] / 1000;

/**
 * Full reserve calculation. o = { sel: number[12], k: months using the PMPM method, margin: % }.
 * Returns per-month rows and totals ($000). Months older than 12 are complete (unpaid 0).
 */
export function reserve(o) {
  const c = completion(o.sel), k = o.k, margin = (o.margin ?? 0) / 100;
  const rows = MONTHS.map((m, i) => {
    const lag = LAST - i, L = latestLag(i), paid = PAID[i], cf = c[L];
    const cfEst = paid / cf, pm = i >= 12 ? pmpmEst(i) : NaN;
    const usePm = lag < k && i >= 12;
    const est = usePm ? pm : cfEst;
    return { m, i, lag, L, paid, cf, cfEst, pm, usePm, est, unpaid: est - paid, pmpm: est / MM[i] * 1000 };
  });
  const be = sum(rows.map(r => r.unpaid));
  const pmpmPrior = sum(rows.slice(0, 12).map(r => r.est)) / sum(MM.slice(0, 12)) * 1000;
  const pmpmCur = sum(rows.slice(12).map(r => r.est)) / sum(MM.slice(12)) * 1000;
  return { c, rows, be, margin: be * margin, total: be * (1 + margin), ucae: be * UCAE, pmpmPrior, pmpmCur, trend: pmpmCur / pmpmPrior - 1 };
}
/** Reserve from case state (sel.*, ibK, ibMargin). Returns null until the factors and the PMPM months are set. */
export function reserveSt(st) {
  const r = readSel(st), k = num(st.ibK);
  if (!r.ok || !isFinite(k)) return null;
  const mg = num(st.ibMargin);
  return reserve({ sel: r.s, k, margin: isFinite(mg) ? mg : 0 });
}
/** Completion-method-only result from the learner's factors (for the factor bench). */
export function cfOnly(st) { const r = readSel(st); return r.ok ? reserve({ sel: r.s, k: 0, margin: 0 }) : null; }

export const MODEL = reserve({ sel: MODEL_SEL.map(Number), k: MODEL_K, margin: MODEL_MARGIN });

/** Bornhuetter-Ferguson-style estimate for month i: paid + (1 - completion) x PMPM-method expected claims. */
export const bfEst = (c, i) => PAID[i] + (1 - c[latestLag(i)]) * pmpmEst(i);

/** Hindsight test: payments after 9/30/2025 on months incurred through Sep 2025 (from the triangle). */
export const LY_RUNOUT = sum(Array.from({ length: 12 }, (_, i) => CUM[i][LAGS - 1] - CUM[i][11 - i]));
export const LY_DEV = LY_RUNOUT / LY.be - 1;

/* ---------------- the runout (debrief) ---------------- */
/** Actual payments after 9/30/2026 by incurred month: first 6 months (Oct 2026-Mar 2027) and later. */
export const RUNOUT = INC_ALL.map((r, i) => {
  let six = 0, later = 0;
  r.forEach((v, j) => { const cal = i + j; if (cal > LAST && cal <= LAST + 6) six += v; else if (cal > LAST + 6) later += v; });
  return { six, later, total: six + later };
});
export const RUN6 = sum(RUNOUT.map(r => r.six)), RUN_LATER = sum(RUNOUT.map(r => r.later)), ACTUAL = RUN6 + RUN_LATER;
export const ACT_INC = INC_ALL.map(r => sum(r));

/* ---------------- simulation of the runout ---------------- */
/**
 * Illustrative model of reserve uncertainty around the model best estimate. Each open month's ultimate claims are
 * normal around the model estimate with a CV that shrinks with lag; the three most recent months also share a
 * common shock (trend and seasonality uncertainty). Seeded, so everyone sees the same results.
 */
export const SIMP = { cv: [0.05, 0.03, 0.02, 0.012, 0.008, 0.005, 0.004, 0.003, 0.002, 0.0015, 0.001, 0.0008], common: 0.015, scen: 4000, seed: 930 };
let SIM = null;
export function simulate(P = SIMP) {
  if (SIM && P === SIMP) return SIM;
  const r = mulberry(P.seed), out = [];
  const nrm = () => { const a = r() || 1e-12, b = r(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); };
  const open = MODEL.rows.filter(x => x.lag < NF);
  for (let s = 0; s < P.scen; s++) {
    const shock = P.common * nrm();
    let tot = 0;
    open.forEach(x => { const ult = x.est * (1 + P.cv[x.lag] * nrm() + (x.lag < 3 ? shock : 0)); tot += ult - x.paid; });
    out.push(tot);
  }
  out.sort((a, b) => a - b);
  const res = { v: out, mean: sum(out) / out.length };
  if (P === SIMP) SIM = res;
  return res;
}
/** Share of simulated runouts at or below a reserve of x ($000). */
export const adequacy = (sim, x) => sim.v.filter(v => v <= x).length / sim.v.length;
