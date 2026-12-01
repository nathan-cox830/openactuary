// Benches for Still Coming In (health claims reserving: completion factors, PMPM method, margin).
// A bench is { inputs(st) -> html, outputs(st) -> html, action?(name, arg, st) -> bool }.
import { esc, fmt, pct, num, money } from '../../util.js';
import { lineChart } from '../../ui/charts.js';
import {
  MONTHS, MM, NF, OUTLIER, FAC, AVG_ALL, AVG_6, AVG_6X, TREND, UCAE, MARGIN_POLICY,
  completion, readSel, cfOnly, reserveSt, pmpmLY,
} from '../lib/ibnr.js';

const k0 = x => fmt(x);                                         // $000, whole
const mDol = x => '$' + fmt(x / 1000, 1) + 'M';                 // $000 -> $M
const lagHdr = j => `${j}–${j + 1}`;

/** Select age-to-age factors (lag 0-1 ... 11-12), see completion factors and a completion-only IBNR. */
export const ibFactors = {
  inputs(st) {
    let h = `<div class="tblwrap"><table><thead><tr><th>Incurred</th>${Array.from({ length: NF }, (_, j) => `<th>${lagHdr(j)}</th>`).join('')}</tr></thead><tbody>`;
    FAC.forEach((r, i) => {
      if (r.every(v => v == null)) return;
      const out = i === OUTLIER;
      h += `<tr${out ? ' class="flag"' : ''}><td>${MONTHS[i]}${out ? ' <span class="pill bad">pended</span>' : ''}</td>${r.map(v => v == null ? '<td class="na">·</td>' : `<td class="num">${v.toFixed(4)}</td>`).join('')}</tr>`;
    });
    const row = (l, a) => `<tr class="avg"><td>${l}</td>${a.map(v => `<td class="num">${v.toFixed(4)}</td>`).join('')}</tr>`;
    h += row('Average, all months', AVG_ALL) + row('Average, latest 6', AVG_6) + row('Latest 6, excl. Apr 2026', AVG_6X);
    h += `<tr class="sel"><td><b>Selected</b></td>${Array.from({ length: NF }, (_, j) => `<td><input class="f" type="text" inputmode="decimal" data-field="sel.${j}" value="${esc(st.sel?.[j] ?? '')}" aria-label="Selected factor, lag ${j} to ${j + 1}" style="min-width:64px"></td>`).join('')}</tr>`;
    h += `</tbody></table></div>
      <p class="cap">Each factor is cumulative paid at the next lag ÷ cumulative paid at this lag. Averages are simple averages of the factors in the column. "Latest 6, excl. Apr 2026" skips the pended month and takes the six most recent remaining months.</p>
      <div class="row small" style="margin-top:6px"><span class="muted">Fill selections with:</span>
        <button class="btn sm ghost" data-act="fill" data-arg="x6">Latest 6, excl. Apr</button>
        <button class="btn sm ghost" data-act="fill" data-arg="l6">Latest 6</button>
        <button class="btn sm ghost" data-act="fill" data-arg="all">All months</button>
        <button class="btn sm quiet" data-act="fill" data-arg="clear">Clear</button></div>`;
    return h;
  },
  outputs(st) {
    const r = readSel(st);
    if (!r.ok) return `<p class="small muted">Enter all ${NF} factors (or use a Fill button) to see completion factors and a completion-method estimate.</p>`;
    const c = completion(r.s), cx = completion(AVG_6);
    const res = cfOnly(st);
    let h = `<div class="tblwrap"><table><thead><tr><th>Lag (months)</th>${c.map((_, j) => `<th>${j}</th>`).join('')}</tr></thead><tbody>
      <tr><td>Factor to lag 12</td>${c.map(v => `<td class="num">${(1 / v).toFixed(4)}</td>`).join('')}</tr>
      <tr class="total"><td>Completion (share paid)</td>${c.map(v => `<td class="num">${pct(v, 1)}</td>`).join('')}</tr></tbody></table></div>
      <div class="panel" style="margin-top:12px"><div class="small muted" style="margin-bottom:4px">Completion pattern: share of an incurred month's claims paid by each lag</div>
      ${lineChart([{ v: c, c: 'var(--chart-1)', w: 2.6 }, { v: cx, c: 'var(--chart-3)', w: 2, dash: true, dot: false }], { x: c.map((_, j) => String(j)), yfmt: v => pct(v, 0), min: 0, max: 1, aria: 'Completion factor by payment lag: your selection and the latest-6 average including April 2026', h: 220 })}
      <div class="legend"><span><i style="background:var(--chart-1)"></i>Your selection</span><span><i style="background:var(--chart-3)"></i>Latest 6 including the pended April (dashed)</span></div></div>
      <div class="tblwrap" style="margin-top:12px"><table><thead><tr><th>Incurred</th><th>Lag</th><th>Paid to date</th><th>Completion</th><th>Estimated incurred</th><th>Unpaid</th></tr></thead><tbody>`;
    res.rows.filter(x => x.lag < NF).forEach(x => { h += `<tr><td>${x.m}</td><td class="num">${x.L}</td><td class="num">${k0(x.paid)}</td><td class="num">${pct(x.cf, 1)}</td><td class="num">${k0(x.cfEst)}</td><td class="num">${k0(x.unpaid)}</td></tr>`; });
    h += `<tr class="total"><td>Total</td><td></td><td class="num">${k0(res.rows.filter(x => x.lag < NF).reduce((s, x) => s + x.paid, 0))}</td><td></td><td></td><td class="num">${k0(res.be)}</td></tr></tbody></table></div>
      <div class="kpis" style="margin-top:12px"><div class="kpi hero"><div class="l">Completion method only, all months</div><div class="v">${mDol(res.be)}</div></div>
      <div class="kpi"><div class="l">Lag-0 completion (Sep 2026)</div><div class="v">${pct(c[0], 1)}</div></div>
      <div class="kpi"><div class="l">Sep 2026 multiplier (1 ÷ completion)</div><div class="v">${(1 / c[0]).toFixed(2)}×</div></div></div>
      <p class="cap">$000. Months incurred before October 2025 are at lag 12 or older and treated as fully paid. Look at how much of the total comes from September 2026 alone.</p>`;
    return h;
  },
  action(name, arg, st) {
    if (name !== 'fill') return false;
    const a = arg === 'x6' ? AVG_6X : arg === 'l6' ? AVG_6 : arg === 'all' ? AVG_ALL : null;
    st.sel = a ? a.map(x => x.toFixed(4)) : [];
    return true;
  },
};

const KS = [0, 1, 2, 3, 4, 6];
/** Choose how many recent months use the PMPM method, add a margin, and check reasonableness. */
export const ibBlend = {
  inputs(st) {
    const k = num(st.ibK);
    return `<div class="slider-grid">
      <div class="panel"><b class="small">Months on the PMPM method (most recent first)</b>
        <div class="seg" role="group" aria-label="Number of recent months using the PMPM method" style="margin-top:8px">${KS.map(v => `<button data-act="k" data-arg="${v}" aria-pressed="${k === v}">${v}</button>`).join('')}</div>
        <p class="tiny muted" style="margin:6px 0 0">0 = completion factors for every month. 3 = PMPM method for Jul, Aug and Sep 2026.</p></div>
      <div class="panel"><b class="small">Margin for adverse deviation</b>
        <label class="field" style="margin-top:8px">Margin (% of best estimate) <input class="f" type="text" inputmode="decimal" data-field="ibMargin" value="${esc(st.ibMargin ?? '')}" style="max-width:110px"></label>
        <p class="tiny muted" style="margin:6px 0 0">Northstar's reserving policy allows ${MARGIN_POLICY[0]}% to ${MARGIN_POLICY[1]}%.</p></div></div>`;
  },
  outputs(st) {
    if (!readSel(st).ok) return `<p class="small muted">Select your development factors in the factor task first.</p>`;
    if (!isFinite(num(st.ibK))) return `<p class="small muted">Choose how many recent months use the PMPM method.</p>`;
    const r = reserveSt(st), mg = num(st.ibMargin);
    let h = `<div class="tblwrap"><table><thead><tr><th>Incurred</th><th>Member months</th><th>Paid to date</th><th>Completion est.</th><th>PMPM est.</th><th>Method</th><th>Selected incurred</th><th>Unpaid</th><th>Incurred PMPM</th></tr></thead><tbody>`;
    r.rows.filter(x => x.lag < NF).forEach(x => {
      h += `<tr${x.usePm ? ' class="sel"' : ''}><td>${x.m}</td><td class="num">${fmt(MM[x.i])}</td><td class="num">${k0(x.paid)}</td><td class="num">${k0(x.cfEst)}</td><td class="num">${k0(x.pm)}</td><td>${x.usePm ? '<b>PMPM</b>' : 'Completion'}</td><td class="num">${k0(x.est)}</td><td class="num">${k0(x.unpaid)}</td><td class="num">${money(x.pmpm, 2)}</td></tr>`;
    });
    h += `<tr class="total"><td>Total</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="num">${k0(r.be)}</td><td></td></tr></tbody></table></div>
      <p class="cap">$000 except PMPM. PMPM estimate = same month last year's complete PMPM × (1 + ${pct(TREND, 1)} trend) × this month's member months.</p>
      <div class="kpis" style="margin-top:12px">
        <div class="kpi"><div class="l">Best-estimate IBNR</div><div class="v">${mDol(r.be)}</div></div>
        <div class="kpi"><div class="l">Margin${isFinite(mg) ? ' (' + fmt(mg, 1) + '%)' : ''}</div><div class="v">${isFinite(mg) ? mDol(r.margin) : '—'}</div></div>
        <div class="kpi hero"><div class="l">Unpaid claim liability with margin</div><div class="v">${isFinite(mg) ? mDol(r.total) : '—'}</div></div>
        <div class="kpi"><div class="l">Implied incurred PMPM trend</div><div class="v">${pct(r.trend, 1)}</div></div></div>
      <p class="small muted" style="margin:8px 0 0">Unpaid claim adjustment expense (UCAE) is booked separately at ${pct(UCAE, 0)} of unpaid claims: ${mDol(r.ucae)} on this best estimate.</p>
      <div class="panel" style="margin-top:12px"><div class="small muted" style="margin-bottom:4px">Incurred PMPM by month: your estimates (solid) and last year's same month trended at ${pct(TREND, 0)} (dashed)</div>
      ${lineChart([
        { v: r.rows.map(x => x.pmpm), c: 'var(--chart-1)', w: 2.4 },
        { v: r.rows.map(x => x.i >= 12 ? pmpmLY(x.i) * (1 + TREND) : null), c: 'var(--chart-2)', w: 2, dash: true, dot: false }],
        { x: MONTHS.map((m, i) => i % 3 === 0 ? m : ''), yfmt: v => '$' + fmt(v), aria: 'Estimated incurred PMPM by incurred month, with last year trended for comparison', h: 230 })}
      <div class="legend"><span><i style="background:var(--chart-1)"></i>Your incurred PMPM</span><span><i style="background:var(--chart-2)"></i>Last year × ${(1 + TREND).toFixed(2)} (dashed)</span></div></div>`;
    return h;
  },
  action(name, arg, st) {
    if (name !== 'k') return false;
    st.ibK = String(+arg); return true;
  },
};
