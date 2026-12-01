// Benches for Walking Away (lapse assumptions for a 20-year term block, life).
import { esc, fmt, pct, spct, num, money } from '../../util.js';
import { lineChart, barChart } from '../../ui/charts.js';
import { STUDY, CUR, SELECT, SEL, ULT, MODEL_SEL, POST, PREMIUM, BASES, curRate, project, premiumFor, persisterMult } from '../lib/lapse.js';

const SKEYS = ['lpS1', 'lpS2', 'lpS3', 'lpS4', 'lpS5'];
/** The learner's proposed select rates (decimals) and ultimate, or null where a box is empty or invalid. */
export function studyInputs(st) {
  const f = k => { const x = num(st[k]); return isFinite(x) && x >= 0 && x < 100 ? x / 100 : null; };
  return { sel: SKEYS.map(f), ult: f('lpU') };
}
/** Credibility-weighted targets (decimals) the select-and-ultimate task checks against. */
export const STUDY_TARGET = { sel: SEL.map(c => c.cred), ult: ULT.cred };

/** Select-and-ultimate builder: the learner types rates for policy years 1–5 and an ultimate rate. */
export const lpStudy = {
  inputs(st) {
    const box = (k, l) => `<label class="field">${l} <input class="f" type="text" inputmode="decimal" style="width:84px" data-field="${k}" value="${esc(st[k] ?? '')}" aria-label="${esc(l)} lapse rate, percent"></label>`;
    return `<div class="row" style="flex-wrap:wrap">${SKEYS.map((k, i) => box(k, `Year ${i + 1} (%)`)).join('')}${box('lpU', 'Years 6–19 (%)')}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm quiet" data-act="cur">Start from the current assumption</button><button class="btn sm quiet" data-act="clear">Clear</button></div>`;
  },
  outputs(st) {
    const y = studyInputs(st), yours = t => t <= SELECT ? y.sel[t - 1] : y.ult;
    const filled = y.sel.every(v => v != null) && y.ult != null;
    const act = STUDY.map(c => c.L / c.E), cur = STUDY.map(c => curRate(c.t)), mine = STUDY.map(c => yours(c.t));
    const rows = STUDY.map(c => {
      const r = yours(c.t), ae = r ? c.L / (c.E * r) : null;
      return `<tr><td>${c.t}</td><td class="num">${pct(c.L / c.E, 2)}</td><td class="num">${pct(curRate(c.t), 1)}</td><td class="num">${(c.L / (c.E * curRate(c.t))).toFixed(3)}</td><td class="num">${r == null ? '—' : pct(r, 2)}</td><td class="num">${ae == null ? '—' : ae.toFixed(3)}</td></tr>`;
    }).join('');
    let persist = '';
    if (filled) {
      const pc = project({ ...BASES.current }), py = project({ sel: y.sel, ult: y.ult, shock: CUR.shock, mp: 1 });
      persist = `<div class="kpis" style="margin-top:12px">
        <div class="kpi"><div class="l">In force at the end of year 20, per 1,000 issued: current assumption</div><div class="v">${fmt(1000 * pc.inforce20)}</div></div>
        <div class="kpi hero"><div class="l">In force at the end of year 20, per 1,000 issued: your rates</div><div class="v">${fmt(1000 * py.inforce20)}</div></div></div>
        <p class="tiny muted" style="margin:6px 0 0">Both include deaths from the table. Your full vector: years 1–5 as typed, years 6–19 at ${pct(y.ult, 2)}, then the shock lapse at the end of year 20.</p>`;
    }
    return `<div class="panel" style="margin-top:12px"><div class="small muted">Lapse rate by policy year: Bluestem's experience, the current assumption and your rates</div>
      ${lineChart([
        { v: cur, c: 'var(--chart-muted)', w: 1.8, label: 'Current' },
        { v: act, c: 'var(--chart-3)', w: 2.2, label: 'Actual' },
        { v: mine, c: 'var(--chart-1)', w: 2.6, dash: true, label: 'Yours' }], { x: STUDY.map(c => 'yr ' + c.t), yfmt: v => pct(v, 0), aria: 'Lapse rate by policy year: actual, current assumption and your proposed rates', h: 220, min: 0 })}
      <div class="legend"><span><i style="background:var(--chart-3)"></i>Actual</span><span><i style="background:var(--chart-muted)"></i>Current assumption</span><span><i style="background:var(--chart-1)"></i>Your rates (dashed)</span></div></div>
      <div class="tblwrap" style="margin-top:10px"><table><thead><tr><th>Policy year</th><th>Actual rate</th><th>Current assumption</th><th>A/E vs current</th><th>Your rate</th><th>A/E vs yours</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="tiny muted" style="margin:6px 0 0">Years 6–8 share one ultimate rate. An A/E near 1.000 means the assumption reproduces the experience; credibility deliberately leaves thin cells a little short of that.</p>${persist}`;
  },
  action(name, arg, st) {
    if (name === 'cur') { SKEYS.forEach((k, i) => { st[k] = String(+(CUR.sel[i] * 100).toFixed(2)); }); st.lpU = String(CUR.ult * 100); return true; }
    if (name === 'clear') { SKEYS.forEach(k => { st[k] = ''; }); st.lpU = ''; return true; }
    return false;
  },
};

/** Defaults for the profit bench: the current pricing basis. */
export const PDEF = { lpBasis: 'cur', lpUlt: 5, lpShock: 30, lpMp: 100 };
const pval = (st, k) => { if (k === 'lpBasis') return st.lpBasis === 'study' ? 'study' : 'cur'; const x = num(st[k]); return isFinite(x) ? x : PDEF[k]; };
/** Basis described by the profit bench's controls. */
export function benchBasis(st) {
  return { sel: pval(st, 'lpBasis') === 'study' ? MODEL_SEL : CUR.sel, ult: pval(st, 'lpUlt') / 100, shock: pval(st, 'lpShock') / 100, mp: pval(st, 'lpMp') / 100 };
}

/** Profit bench: lapse basis → PV profit of the 20-year term (plus the 5 ART years) at today's premium. */
export const lpProfit = {
  inputs(st) {
    const sl = (k, label, min, max, step) => `<label class="slider"><span class="sl-top"><span>${label}</span><output>${pval(st, k)}%</output></span><input type="range" min="${min}" max="${max}" step="${step}" data-field="${k}" value="${pval(st, k)}" aria-label="${esc(label)}, percent"></label>`;
    const b = pval(st, 'lpBasis');
    return `<div class="slider-grid">
      <div class="panel"><b class="small">Select rates, years 1–5</b><div style="margin-top:8px"><div class="seg" role="group" aria-label="Select lapse rates"><button data-act="basis" data-arg="cur" aria-pressed="${b === 'cur'}">Current</button><button data-act="basis" data-arg="study" aria-pressed="${b === 'study'}">Study</button></div></div>
        <p class="tiny muted" style="margin:6px 0 0">Current: ${CUR.sel.map(x => pct(x, 0)).join(', ')}. Study: ${MODEL_SEL.map(x => pct(x, 1)).join(', ')} (credibility-weighted, rounded).</p>
        ${sl('lpUlt', 'Ultimate lapse rate, years 6–19', 2, 9, 0.1)}</div>
      <div class="panel"><b class="small">End of the level period</b>${sl('lpShock', 'Shock lapse at the end of year 20', 0, 90, 5)}${sl('lpMp', 'Persister mortality after the shock, % of table', 100, 250, 5)}
        <p class="tiny muted" style="margin:6px 0 0">If lapsers have ${pct(POST.lapserMort, 0)} of table mortality, a ${pval(st, 'lpShock')}% shock implies persisters at ${pval(st, 'lpShock') < 100 ? fmt(100 * persisterMult(pval(st, 'lpShock') / 100), 0) + '%' : '—'} of table.</p></div></div>
      <div class="row" style="margin-top:8px"><button class="btn sm quiet" data-act="reset">Reset to the current basis</button></div>`;
  },
  outputs(st) {
    const b = benchBasis(st), r = project(b), g5 = premiumFor(b), base = project(BASES.current);
    const kpi = (l, v, sub, hero) => `<div class="kpi ${hero ? 'hero' : ''}"><div class="l">${l}</div><div class="v">${v}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>`;
    const ults = []; for (let k = 20; k <= 90; k++) ults.push(k / 10);
    const curve = ults.map(u => project({ ...b, ult: u / 100 }).total);
    const at = Math.max(0, Math.min(ults.length - 1, Math.round(b.ult * 1000) - 20));
    const mark = ults.map((u, k) => k === at ? curve[k] : null);
    const yrs = r.rows.map(x => x.k), infY = r.rows.map(x => 1000 * x.inf), infC = base.rows.map(x => 1000 * x.inf);
    return `<div class="kpis">
        ${kpi(`PV profit per policy at ${money(PREMIUM)}`, money(r.total, 2), `${spct(r.total / base.total - 1)} vs. the current basis`, true)}
        ${kpi('Level period (years 1–20)', money(r.level, 2))}
        ${kpi('Post-level ART (years 21–25)', money(r.post, 2))}
        ${kpi('Profit margin, % of PV level premium', pct(r.margin, 1))}
        ${kpi(`Premium for a ${pct(0.05, 0)} margin`, money(g5, 2), `Current basis: ${money(premiumFor(BASES.current), 2)}`)}</div>
      <div class="grid-2" style="margin-top:12px">
        <div class="panel"><div class="small muted">PV profit per policy at ${money(PREMIUM)} by ultimate lapse rate (other settings as chosen)</div>
          ${lineChart([{ v: curve, c: 'var(--chart-1)', w: 2.4, dot: false }, { v: mark, c: 'var(--chart-3)', w: 2, label: 'You' }], { x: ults.map(u => Number.isInteger(u) ? u + '%' : ''), yfmt: v => '$' + fmt(v), aria: 'PV profit per policy by ultimate lapse rate', h: 220 })}
          <p class="cap">The curve rises: more lapses in years 6–19 mean fewer policies reach the late years, when claims cost more than the level premium. That is <b>lapse-supported</b> pricing.</p></div>
        <div class="panel"><div class="small muted">Policies in force at the start of each year, per 1,000 issued</div>
          ${lineChart([{ v: infC, c: 'var(--chart-muted)', w: 1.8, label: 'Current' }, { v: infY, c: 'var(--chart-1)', w: 2.4, dash: true, label: 'Yours' }], { x: yrs.map(k => k === 1 || k % 5 === 0 ? 'yr ' + k : ''), yfmt: v => fmt(v), aria: 'Policies in force by policy year, current basis versus your settings', h: 220, min: 0 })}
          <p class="cap">${fmt(1000 * r.inforce20)} of 1,000 are still in force at the end of year 20; ${fmt(1000 * r.inforce21)} pay the first ART premium (current basis: ${fmt(1000 * base.inforce21)}).</p></div></div>
      <div class="panel" style="margin-top:12px"><div class="small muted">Where the PV profit per policy comes from</div>${barChart([
        { l: 'Current basis: level period', v: base.level, c: 'var(--chart-muted)' },
        { l: 'Current basis: post-level ART', v: base.post, c: base.post < 0 ? 'var(--bad)' : 'var(--chart-muted)' },
        { l: 'Your settings: level period', v: r.level, c: 'var(--chart-1)', strong: true },
        { l: 'Your settings: post-level ART', v: r.post, c: r.post < 0 ? 'var(--bad)' : 'var(--chart-1)', strong: true }], { fmt: v => money(v), aria: 'PV profit by period, current basis versus your settings', labelW: 250 })}
        <p class="tiny muted" style="margin:4px 0 0">Bars show size; read the sign from the value label.</p></div>`;
  },
  action(name, arg, st) {
    if (name === 'basis') { st.lpBasis = arg === 'study' ? 'study' : 'cur'; return true; }
    if (name === 'reset') { Object.assign(st, { lpBasis: 'cur', lpUlt: '5', lpShock: '30', lpMp: '100' }); return true; }
    return false;
  },
};
