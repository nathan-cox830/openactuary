// Still Coming In: setting the month-end IBNR (unpaid claim liability) for a health plan's large-group block.
// Lag triangle, completion factors, an operational outlier, the PMPM method for recent months, margin,
// hindsight and PMPM-trend checks. All data is illustrative.
import { fmt, pct, spct, num, colL } from '../../util.js';
import { lineChart, barChart, columnChart } from '../../ui/charts.js';
import {
  MONTHS, MM, NM, LAGS, NF, LAST, OUTLIER, TRI, CUM, PAID, PAID_TOT, FAC, AVG_ALL, AVG_6, AVG_6X, MODEL_SEL, MODEL_K, MODEL_MARGIN,
  TREND, UCAE, MARGIN_POLICY, LY, LY_RUNOUT, LY_DEV, MODEL, RUNOUT, RUN6, RUN_LATER, ACTUAL, ACT_INC, SIMP,
  latestLag, avgRows, readSel, completion, reserve, reserveSt, pmpmLY, pmpmEst, bfEst, simulate, adequacy,
} from '../lib/ibnr.js';

const setBtn = (obj, label = 'Use these values') => `<button class="btn sm ghost" style="margin-top:8px" data-setstate='${JSON.stringify(obj).replace(/'/g, '&#39;')}'>${label}</button>`;
const mD = x => '$' + fmt(x / 1000, 1) + 'M';           // $000 -> "$58.0M"
const k0 = x => fmt(x);                                  // $000 whole
const sk = x => (x >= 0 ? '+' : '−') + '$' + fmt(Math.abs(x) / 1000, 1) + 'M';
const CTRL = reserve({ sel: AVG_ALL, k: 0, margin: 0 });  // controller's automated lag report
const M = MODEL;
const MAY = 19, JUN = 20, SEP = LAST;                     // month indexes used by tasks
const PM_SEP = pmpmEst(SEP);
const selC = st => { const r = readSel(st); return r.ok ? completion(r.s) : null; };

/* ---------------- workbook layout ---------------- */
function buildWb() {
  const r = [], at = {}, row = () => r.length;
  const LC = j => colL(2 + j);                            // lag j (or factor j) lives in column C + j
  r.push(['OpenActuary | Still Coming In (Northstar Health Plan, large-group block) | illustrative data, $000 unless noted']);
  r.push(['Paid claims by incurred month and payment lag, paid through September 30, 2026. Lag 0 = paid in the month the service happened.']);
  r.push(['HOW TO USE: fill the cells marked YOUR INPUT. Everything else is a live formula: click a cell to see how it is calculated.']);
  r.push(['STEP 1: The cumulative triangle adds the incremental payments across lags. Age-to-age factor = cumulative at the next lag / cumulative at this lag.']);
  r.push(['STEP 2: Type your selected factors in the SELECTED row (the averages are guides; April 2026 pended in the claims-system conversion).']);
  r.push(['STEP 3: Completion factor at lag j = 1 / (product of the selected factors from lag j to lag 12). Completion-method incurred = paid to date / completion factor.']);
  r.push(['STEP 4: Enter how many recent months use the PMPM method (PMPM = same month last year x (1 + trend) x member months) and your margin as a decimal.']);
  r.push(['STEP 5: IBNR = selected incurred - paid to date, summed over months. Then check the implied PMPM trend and last year\'s hindsight test.']);
  r.push([]);
  r.push(['Incremental paid claims ($000)']);
  r.push(['Incurred month', 'Member months', ...Array.from({ length: LAGS }, (_, j) => 'Lag ' + j)]);
  at.inc0 = row() + 1;
  TRI.forEach((t, i) => r.push([MONTHS[i], MM[i], ...t.map(v => v == null ? '' : v)]));
  r.push([]); r.push(['Cumulative paid claims ($000)']);
  r.push(['Incurred month', '', ...Array.from({ length: LAGS }, (_, j) => 'Lag ' + j)]);
  at.cum0 = row() + 1;
  TRI.forEach((t, i) => {
    const n = at.cum0 + i, s = at.inc0 + i;
    r.push([MONTHS[i], '', ...t.map((v, j) => v == null ? '' : j === 0 ? `=C${s}` : `=${LC(j - 1)}${n}+${LC(j)}${s}`)]);
  });
  r.push([]); r.push(['Age-to-age factors (cumulative at lag j+1 / cumulative at lag j)']);
  r.push(['Incurred month', '', ...Array.from({ length: NF }, (_, j) => j + '-' + (j + 1))]);
  at.f0 = row() + 1;
  FAC.forEach((f, i) => { const n = at.cum0 + i; r.push([MONTHS[i] + (i === OUTLIER ? ' (pended)' : ''), '', ...f.map((v, j) => v == null ? '' : `=${LC(j + 1)}${n}/${LC(j)}${n}`)]); });
  r.push([]);
  const fref = i => at.f0 + i;
  r.push(['Average, all months', '', ...Array.from({ length: NF }, (_, j) => { const rows = avgRows(j, 0); return `=AVERAGE(${LC(j)}${fref(rows[0])}:${LC(j)}${fref(rows[rows.length - 1])})`; })]); at.avAll = row();
  r.push(['Average, latest 6', '', ...Array.from({ length: NF }, (_, j) => { const rows = avgRows(j, 6); return `=AVERAGE(${LC(j)}${fref(rows[0])}:${LC(j)}${fref(rows[rows.length - 1])})`; })]); at.av6 = row();
  r.push(['Average, latest 6 excl. Apr 2026', '', ...Array.from({ length: NF }, (_, j) => `=AVERAGE(${avgRows(j, 6, true).map(i => LC(j) + fref(i)).join(',')})`)]); at.av6x = row();
  r.push(['SELECTED factors (YOUR INPUT)', '', ...Array.from({ length: NF }, () => '')]); at.sel = row();
  const selR = `$C$${at.sel}:$N$${at.sel}`;
  r.push(['Factor to lag 12 (product of selected)', '', ...Array.from({ length: NF }, (_, j) => `=IF(COUNT(${selR})<${NF},"",PRODUCT(${LC(j)}${at.sel}:$N$${at.sel}))`), 1]); at.cdf = row();
  r.push(['Completion factor (share paid by this lag)', '', ...Array.from({ length: NF }, (_, j) => `=IF(${LC(j)}${at.cdf}="","",1/${LC(j)}${at.cdf})`), 1]); at.cf = row();
  r.push([]);
  r.push(['Annual claims trend (Northstar pricing)', TREND]); at.tr = row();
  r.push(['Months on the PMPM method (YOUR INPUT, e.g. 3)', '']); at.k = row();
  r.push(['Margin, share of best estimate (YOUR INPUT, e.g. 0.05)', '']); at.mg = row();
  r.push(['UCAE, share of unpaid claims (booked separately)', UCAE]); at.ucae = row();
  r.push([]);
  r.push(['Incurred month', 'Member months', 'Months since valuation', 'Paid to date', 'Completion factor', 'Completion-method incurred', 'PMPM same month last year ($)', 'PMPM-method incurred', 'Method', 'Selected incurred', 'Unpaid (IBNR)', 'Incurred PMPM ($)', 'Paid after 9/30/2025 (hindsight)']);
  at.p0 = row() + 1;
  MONTHS.forEach((m, i) => {
    const n = at.p0 + i, cum = at.cum0 + i, L = latestLag(i);
    const old = i >= 12 ? i - 12 : -1;
    r.push([m, `=B${at.inc0 + i}`, LAST - i, `=${LC(L)}${cum}`,
      `=INDEX($C$${at.cf}:$O$${at.cf},MIN(C${n},${LAGS - 1})+1)`,
      `=IF(E${n}="","",D${n}/E${n})`,
      old >= 0 ? `=O${at.cum0 + old}/B${at.inc0 + old}*1000` : '',
      old >= 0 ? `=G${n}*(1+$B$${at.tr})*B${n}/1000` : '',
      old >= 0 ? `=IF($B$${at.k}="","",IF(C${n}<$B$${at.k},"PMPM","Completion"))` : 'Completion',
      old >= 0 ? `=IF(OR(I${n}="",F${n}=""),"",IF(I${n}="PMPM",H${n},F${n}))` : `=F${n}`,
      `=IF(J${n}="","",J${n}-D${n})`,
      `=IF(J${n}="","",J${n}/B${n}*1000)`,
      i <= 11 ? `=O${cum}-${LC(11 - i)}${cum}` : '']);
  });
  at.p1 = row();
  const P = c => `${c}${at.p0}:${c}${at.p1}`;
  r.push(['Total', `=SUM(${P('B')})`, '', `=SUM(${P('D')})`, '', '', '', '', '', `=IF(COUNT(${P('J')})<${NM},"",SUM(${P('J')}))`, `=IF(COUNT(${P('K')})<${NM},"",SUM(${P('K')}))`, '', `=SUM(${P('M')})`]); at.ptot = row();
  r.push([]);
  r.push(['Best-estimate IBNR (unpaid claims)', `=IF(K${at.ptot}="","",K${at.ptot})`]); at.be = row();
  r.push(['Margin', `=IF(OR(B${at.be}="",ISBLANK($B$${at.mg})),"",B${at.be}*$B$${at.mg})`]); at.mga = row();
  r.push(['RECOMMENDED UNPAID CLAIM LIABILITY (with margin)', `=IF(B${at.mga}="","",B${at.be}+B${at.mga})`]); at.tot = row();
  r.push(['UCAE reserve (booked separately)', `=IF(B${at.be}="","",B${at.be}*$B$${at.ucae})`]); at.ucaeA = row();
  r.push(['Incurred PMPM, Oct 2024-Sep 2025 ($)', `=SUM(J${at.p0}:J${at.p0 + 11})/SUM(B${at.p0}:B${at.p0 + 11})*1000`]); at.pm1 = row();
  r.push(['Incurred PMPM, Oct 2025-Sep 2026 ($)', `=IF(COUNT(J${at.p0 + 12}:J${at.p1})<12,"",SUM(J${at.p0 + 12}:J${at.p1})/SUM(B${at.p0 + 12}:B${at.p1})*1000)`]); at.pm2 = row();
  r.push(['Implied annual incurred PMPM trend', `=IF(B${at.pm2}="","",B${at.pm2}/B${at.pm1}-1)`]); at.itr = row();
  r.push([]);
  r.push(['Hindsight: best estimate booked at 9/30/2025 (months through Sep 2025)', LY.be]); at.lyb = row();
  r.push(['Paid since 9/30/2025 on those months', `=M${at.ptot}`]); at.lyp = row();
  r.push(['Deficiency (+) or redundancy (-) of last year\'s best estimate', `=B${at.lyp}/B${at.lyb}-1`]); at.lyd = row();
  return { rows: r, at };
}
const WB = buildWb(), A = WB.at;

/* ---------------- exhibits ---------------- */
function triExhibit() {
  let h = `<section class="exhibit"><h3><span class="ex-n">1</span>Incremental paid claims by incurred month and payment lag ($000) <span class="pill">illustrative</span></h3><div class="tblwrap"><table><thead><tr><th>Incurred</th><th>Member months</th>${Array.from({ length: LAGS }, (_, j) => `<th>${j}</th>`).join('')}<th>Paid to date</th></tr></thead><tbody>`;
  TRI.forEach((t, i) => { h += `<tr><td>${MONTHS[i]}${i === OUTLIER ? ' *' : ''}</td><td class="num">${fmt(MM[i])}</td>${t.map(v => v == null ? '<td class="na">·</td>' : `<td class="num">${fmt(v)}</td>`).join('')}<td class="num">${fmt(PAID[i])}</td></tr>`; });
  h += `<tr class="total"><td>Total</td><td class="num">${fmt(MM.reduce((s, x) => s + x, 0))}</td>${Array.from({ length: LAGS }, () => '<td></td>').join('')}<td class="num">${fmt(PAID_TOT)}</td></tr></tbody></table></div>
    <p class="cap">Lag = months between the month the service was provided (incurred) and the month the claim was paid. Lag 0 is the same month. Each diagonal is one payment month; the last diagonal is September 2026. Payments after lag 12 are under 0.05% of claims and are ignored. * See Exhibit 3.</p></section>`;
  return h;
}
function pmpmExhibit() {
  const ptd = PAID.map((p, i) => p / MM[i] * 1000);
  return `<section class="exhibit"><h3><span class="ex-n">2</span>Paid-to-date PMPM by incurred month</h3><div class="card">
    ${lineChart([{ v: ptd, c: 'var(--chart-1)', w: 2.4 }], { x: MONTHS.map((m, i) => i % 3 === 0 ? m : ''), yfmt: v => '$' + fmt(v), min: 0, aria: 'Paid-to-date claims per member per month by incurred month, falling off for recent months', h: 240 })}
    <p class="cap">Paid to date ÷ member months, in dollars. The fall-off on the right is not a drop in costs: those months have not been paid yet. Older months are complete and show the real level, around $${fmt(ptd[0])}–$${fmt(ptd[11])} PMPM.</p></div></section>`;
}
function memoExhibit() {
  return `<section class="exhibit"><h3><span class="ex-n">3</span>Memo from Claims Operations</h3><div class="callout">
    <p style="margin-top:0"><b>Re: April 2026 pend.</b> Northstar's new claims system went live for April 1, 2026 plan-year renewals. The benefit setup for several large renewing groups was loaded late, so many claims for services in <b>April 2026</b> pended (were held unpaid) from April through July. The pend queue was released in <b>August 2026</b>, and those claims paid then. Claims for other incurred months were not affected. We do not expect it to happen again.</p>
    <p style="margin-bottom:0">In the triangle, April 2026 paid ${fmt(TRI[OUTLIER][0])}, ${fmt(TRI[OUTLIER][1])}, ${fmt(TRI[OUTLIER][2])} and ${fmt(TRI[OUTLIER][3])} at lags 0–3, then ${fmt(TRI[OUTLIER][4])} at lag 4 (August).</p></div></section>`;
}
function assumeExhibit() {
  return `<section class="exhibit"><h3><span class="ex-n">4</span>Assumptions and last year's reserve</h3><div class="split">
    <div class="tblwrap"><table><tbody>
      <tr><td>Valuation date (claims paid through)</td><td>September 30, 2026</td></tr>
      <tr><td>Block</td><td>Fully insured large group, about ${fmt(Math.round(MM[LAST] / 1000))},000 members</td></tr>
      <tr><td>Annual claims trend (Northstar pricing team)</td><td class="num">${pct(TREND, 1)}</td></tr>
      <tr><td>Margin for adverse deviation, reserving policy</td><td class="num">${MARGIN_POLICY[0]}% to ${MARGIN_POLICY[1]}% of best estimate</td></tr>
      <tr><td>Unpaid claim adjustment expense (UCAE)</td><td class="num">${pct(UCAE, 0)} of unpaid claims, booked separately</td></tr>
      <tr><td>Controller's automated lag report (all-month averages, completion factors on every month)</td><td class="num">${mD(CTRL.be)}</td></tr></tbody></table></div>
    <div class="tblwrap"><table><thead><tr><th>Reserve at 9/30/2025 (incurred through Sep 2025)</th><th>$000</th></tr></thead><tbody>
      <tr><td>Best estimate</td><td class="num">${fmt(LY.be)}</td></tr>
      <tr><td>Margin (${LY.marginPct}%)</td><td class="num">${fmt(LY.booked - LY.be)}</td></tr>
      <tr class="total"><td>Booked unpaid claim liability</td><td class="num">${fmt(LY.booked)}</td></tr></tbody></table>
      <p class="cap">Every month before October 2024 was fully paid (lag 12 or older) by 9/30/2025, so the payments since then on Oct 2024 – Sep 2025 can be read from Exhibit 1.</p></div></div></section>`;
}

/* ---------------- debrief helpers ---------------- */
function histogram(sim, mark) {
  const lo = 48000, step = 1000, bins = [];
  for (let b = lo; b < 70000; b += step) bins.push({ l: '$' + b / 1000 + 'M', v: 0, from: b });
  sim.v.forEach(v => { const k = Math.min(bins.length - 1, Math.max(0, Math.floor((v - lo) / step))); bins[k].v++; });
  return columnChart(bins.map((b, i) => ({ l: i % 4 === 0 ? b.l : '', v: b.v / sim.v.length, c: b.from + step <= mark ? 'var(--chart-1)' : b.from >= mark ? 'var(--chart-3)' : 'var(--chart-2)' })), { yfmt: v => pct(v, 0), aria: 'Distribution of simulated total unpaid claims at September 30, 2026', h: 220 });
}

export default {
  id: 'still-coming-in',
  title: 'Still Coming In',
  sub: 'Setting a health plan\'s month-end IBNR',
  line: 'health',
  level: 'advanced',
  levelLabel: 'Advanced',
  exams: ['Exam P', 'GH track'],
  minutes: 90,
  icon: 'table',
  audience: 'CFO and controller',
  tagline: 'September\'s claims are mostly unpaid, April\'s were stuck in a new claims system, and the CFO wants one number by Friday.',
  concepts: ['IBNR', 'Lag triangle', 'Completion factors', 'PMPM method', 'Outliers', 'Margin', 'Hindsight test'],
  exam: 'Health claim reserving (completion factors, the PMPM projection method, margins and hindsight tests) is core to the SOA Group & Health (GH) track. Reading the reserve as a distribution, and the chance it is adequate, uses Exam P ideas: sums of independent random amounts and percentiles.',
  inspiration: [
    ['Actuarial Standards Board: standards of practice (see ASOP No. 5, Incurred Health and Disability Claims)', 'https://www.actuarialstandardsboard.org/standards-of-practice/'],
    ['SOA Health Section', 'https://www.soa.org/sections/health/'],
    ['BeAnActuary: what actuaries do', 'https://www.beanactuary.org/']],
  source: 'All figures are illustrative and were built for teaching. Northstar Health Plan is fictional (the same insurer as in Trend Watch). Claim levels, payment patterns, the claims-system pend and the runout are realistic in size for a US commercial large-group block but do not come from a specific insurer. The runout and simulation in the Debrief are illustrative too.',

  brief: () => `
  <div class="prose">
    <p><b>Your role:</b> valuation actuary at <b>Northstar Health Plan</b>, a regional insurer. It is early October 2026 and the finance team is closing the September books.</p>
    <p><b>The situation:</b> Northstar's fully insured large-group block covers about ${fmt(Math.round(MM[LAST] / 1000))},000 members and incurs roughly $40 million of medical claims a month. Most of a month's claims are paid one to three months after the service, so at every month-end Northstar must estimate what it still owes on services already provided: the <b>IBNR</b>, or unpaid claim liability.</p>
    <p>The controller's automated lag report says <b>${mD(CTRL.be)}</b>. Last year at this time Northstar booked ${mD(LY.booked)}. The CFO doubts the jump is real: a new claims system pended April's claims for four months, and she suspects that is distorting the report. She also asks why September, a normal month, carries so much of the total.</p>
    <div class="callout"><b>The question:</b> What unpaid claim liability should Northstar book at September 30, 2026, and how confident are you that it is enough?</div>
    <p><b>Deliverables:</b> selected completion factors, an estimate for each open month, a margin with a reason, reasonableness checks, a recommended liability, and a one-page summary for the CFO and controller (Recommend tab).</p>
  </div>`,
  briefStats: () => [
    { l: 'Controller\'s lag report', v: CTRL.be / 1000, pre: '$', suf: 'M', dec: 1 },
    { l: 'Booked a year ago', v: LY.booked / 1000, pre: '$', suf: 'M', dec: 1 },
    { l: 'Members', v: Math.round(MM[LAST] / 1000), pre: '~', suf: 'k', dec: 0 },
  ],

  primers: [
    { t: 'Incurred, paid, and the lag between them', tier: 'F', h: `<p>A claim is <b>incurred</b> when the service happens and <b>paid</b> when the plan pays the provider. Providers bill days or weeks later, and claims are processed, sometimes pended for review, and then paid. The gap in months is the <b>lag</b>.</p>
      <p>Financial statements count claims by incurred month. So at each month-end the plan books a liability for services already provided but not yet paid. Health actuaries usually call the whole amount <b>IBNR</b> or the <b>unpaid claim liability</b>; strictly it also includes claims already received and pending, not just those not yet reported.</p>
      <div class="formula">Incurred claims = paid to date + unpaid (IBNR)</div>
      <p>The liability moves earnings directly: booking $1 million too little makes this quarter look $1 million better and the next one worse. It also feeds the medical loss ratio.</p>` },
    { t: 'Reading a lag triangle', tier: 'F', h: `<p>Rows are <b>incurred months</b>; columns are <b>lags</b> (0 = paid in the same month). Each cell is what was paid on that row's services at that lag. Each diagonal is one payment month, so the bottom-right edge is what was paid by the valuation date.</p>
      <p>Add across a row to get <b>cumulative paid</b> by lag. An <b>age-to-age factor</b> (development factor) is cumulative paid at the next lag ÷ cumulative paid at this lag.</p>
      <div class="example"><b>Mini example.</b> A month pays 20 at lag 0, 50 at lag 1 and 15 at lag 2. Cumulative: 20, 70, 85. Factors: 70/20 = 3.50 and 85/70 = 1.214.</div>` },
    { t: 'Completion factors (and how they differ from P&C LDFs)', tier: 'F', h: `<p>Chain the selected factors from a lag to the end of the triangle and invert the product. The result is the <b>completion factor</b>: the share of the month's claims already paid by that lag.</p>
      <div class="formula">Completion at lag j = 1 ÷ (f(j→j+1) × f(j+1→j+2) × … × f(11→12))</div>
      <div class="formula">Estimated incurred = paid to date ÷ completion factor</div>
      <div class="example">Factors 1.10 and 1.05 to the end: completion at that lag = 1 ÷ 1.155 = 86.6%. With 866 paid, estimated incurred is about 1,000 and IBNR about 134.</div>
      <p>This is the chain ladder from P&amp;C reserving (see The Stale Triangle) with three differences. Health uses <b>months</b>, not years, because claims settle within about a year. It uses <b>paid</b> claims, because health plans don't set case reserves claim by claim. And actuaries think in completion percentages (1 ÷ the P&amp;C cumulative development factor), because "September is 20% paid" is easy to explain.</p>` },
    { t: 'Selecting factors: averages, outliers, operations', tier: 'F', h: `<p>Health actuaries usually take <b>simple averages of recent months</b> (for example the latest 6), because payment speed changes with staffing, provider billing and claims systems, and old months may not represent today.</p>
      <p>Look before you average. A month hit by a <b>one-time operational event</b>, such as a claims-system conversion, a pend backlog, a provider dispute or a large settlement payment, will have distorted factors. If the event won't recur, leave that month out of the averages. If it changed the payment pattern going forward, use only data from after the change.</p>
      <p>The leverage matters: one bad factor at lag 3 changes the completion factor at lags 0–3 for every open month.</p>` },
    { t: 'The recent months problem and the PMPM method', tier: 'F', h: `<p>The latest incurred month may be only about 20% paid. Its completion-method estimate multiplies a small, noisy number by about 5, so a 2% wobble in what happened to be paid becomes a 2% error on a whole month of claims, and a slow payment week looks like a cheap month.</p>
      <p>For the most recent 2–3 months, actuaries usually switch to a <b>PMPM projection</b> (an expected-claims method):</p>
      <div class="formula">Estimated incurred = expected PMPM × member months</div>
      <p>Expected PMPM comes from completed months trended forward. Using the <b>same month last year</b> trended 12 months automatically handles seasonality (January deductibles reset; December members spend after meeting deductibles).</p>
      <div class="example">Same month last year: $600 PMPM. Trend 7% → $642 PMPM. With 63,000 member months, estimated incurred = $40.4M.</div>
      <p>Older months use completion factors; the newest use PMPM. Where to switch is a judgment, usually where the completion factor passes about 85–90%.</p>` },
    { t: 'Margin and claim adjustment expense', tier: 'F', h: `<p>The method gives a <b>best estimate</b>, about as likely to be too high as too low. Most health plans book a <b>margin</b> on top (often a few percent of the best estimate), so the liability is adequate in most outcomes. Actuarial Standard of Practice No. 5 covers incurred health claim liabilities and the role of provisions for uncertainty.</p>
      <p>Margin is a judgment that must be justified: by past hindsight results, by how much of the reserve sits in the least-paid months, and by known disruptions such as a new claims system. Too little margin means adverse surprises in next quarter's earnings. Too much hides profit now and releases it later.</p>
      <p><b>Unpaid claim adjustment expense (UCAE)</b>, the cost of processing the claims still to be paid, is usually booked as a separate liability, often a small percentage of unpaid claims.</p>` },
    { t: 'Checking the reserve: hindsight, PMPM trend and BF', tier: 'S', h: `<p><b>Hindsight test.</b> A year later, compare last year's best estimate with what was actually paid on those months since. Health statutory statements include a similar test of the prior year's claim liability. A pattern of shortfalls means factors or margins are too thin.</p>
      <p><b>PMPM trend check.</b> Divide estimated incurred claims by member months. If the latest 12 months imply a PMPM trend far from pricing trend, ask why: a real cost change, or a factor problem?</p>
      <p><b>Bornhuetter-Ferguson (BF) in health.</b> Instead of choosing completion factors or PMPM for a month, blend them:</p>
      <div class="formula">BF incurred = paid to date + (1 − completion) × PMPM-method expected claims</div>
      <p>The paid amount counts in full and the unpaid share comes from the expectation. For a month 20% paid, BF is mostly the PMPM estimate; for a month 95% paid it is almost all actual payments.</p>` },
  ],

  exhibits: () => triExhibit() + pmpmExhibit() + memoExhibit() + assumeExhibit(),

  tasks: [
    { id: 'ib1', tier: 'F', type: 'multi', title: 'Build cumulative paid and one factor',
      prompt: () => `Using Exhibit 1, for claims incurred in <b>May 2026</b>: what is cumulative paid through lag 2 and through lag 3 ($000), and what is the lag 2→3 age-to-age factor (4 decimals)?`,
      fields: [['ib1a', 'Cumulative, lag 2', 0], ['ib1b', 'Cumulative, lag 3', 1], ['ib1c', 'Factor 2→3', 2]],
      answer: i => [CUM[MAY][2], CUM[MAY][3], CUM[MAY][3] / CUM[MAY][2]][i], rtol: 0.0005,
      explain: () => `${TRI[MAY].slice(0, 3).map(fmt).join(' + ')} = ${fmt(CUM[MAY][2])}; adding lag 3's ${fmt(TRI[MAY][3])} gives ${fmt(CUM[MAY][3])}. Factor = ${fmt(CUM[MAY][3])} ÷ ${fmt(CUM[MAY][2])} = ${(CUM[MAY][3] / CUM[MAY][2]).toFixed(4)}.` },
    { id: 'ib2', tier: 'F', type: 'mcq', title: 'What to do with April 2026',
      prompt: () => `April 2026's factors are ${FAC[OUTLIER][0].toFixed(3)}, ${FAC[OUTLIER][1].toFixed(3)}, ${FAC[OUTLIER][2].toFixed(3)} and ${FAC[OUTLIER][3].toFixed(3)} at lags 0–1 through 3–4, against typical values near ${AVG_6X[0].toFixed(2)}, ${AVG_6X[1].toFixed(2)}, ${AVG_6X[2].toFixed(2)} and ${AVG_6X[3].toFixed(2)}. Exhibit 3 explains why. How should April 2026 enter your factor selection?`,
      options: [
        'Keep it: it is real data, and excluding data is never justified.',
        'Exclude April 2026 from the averages: its slow early payments and August catch-up came from a one-time pend that Claims Operations does not expect to recur, so its factors don\'t describe how other months will pay.',
        'Exclude April 2026 and also set its own IBNR to zero, since its claims have now been paid.',
        'Use only April 2026\'s factors, because they are the most recent evidence about the new claims system.'],
      correct: 1, explain: 'A one-time processing event distorts the factors of the month it hit. Left in, April\'s lag 3–4 factor alone pushes the latest-6 average from about 1.033 to 1.174, which lowers the completion factor for every open month at lag 3 or younger and inflates their estimates by millions. April itself is still estimated like any other month: at lag 5 it is about 97% paid, so a little remains unpaid.' },
    { id: 'ib3', tier: 'F', type: 'bench', title: 'Select development factors', bench: 'ibFactors',
      prompt: () => `Select an age-to-age factor for each lag. The bench turns them into completion factors and a completion-method estimate for every open month. Compare the "Latest 6" and "Latest 6, excl. Apr" rows before you choose.`,
      check: st => {
        const r = readSel(st); if (!r.ok) return { ok: false, msg: `Enter all ${NF} factors.` };
        if (r.s.some(x => x < 1)) return { ok: false, msg: 'At least one factor is below 1.000. Cumulative paid claims don\'t fall here, so every factor should be at least 1.' };
        if (r.s[3] > 1.05 || r.s[2] > 1.12) return { ok: false, msg: `Your lag 2–3 or 3–4 factor (${r.s[2].toFixed(4)}, ${r.s[3].toFixed(4)}) still reflects the pended April 2026 month. Other months run near ${AVG_6X[2].toFixed(3)} and ${AVG_6X[3].toFixed(3)}.` };
        const c = completion(r.s);
        if (c[0] < 0.15 || c[0] > 0.3) return { ok: false, msg: `Your factors imply September 2026 is ${pct(c[0])} paid at lag 0. The triangle shows lag-0 payments are about 20% of a month's claims. Recheck the 0–1 factor.` };
        const res = reserve({ sel: r.s, k: 0, margin: 0 });
        return { ok: true, msg: `Complete. Using completion factors on every month gives ${mD(res.be)}, of which ${mD(res.rows[SEP].unpaid)} is September 2026 alone. Next: is that number trustworthy?` };
      } },
    { id: 'ib4', tier: 'F', type: 'num', title: 'Complete one month',
      prompt: st => selC(st) ? `Using your selected factors, estimate incurred claims for <b>June 2026</b> (lag 3, paid to date ${fmt(PAID[JUN])}) with the completion method. ($000)` : 'Complete the factor selection task first.',
      answer: st => { const c = selC(st); return c ? PAID[JUN] / c[3] : NaN; }, rtol: 0.002,
      explain: st => { const c = selC(st); return c ? `Completion at lag 3 = 1 ÷ (product of your factors from 3–4 to 11–12) = ${pct(c[3], 2)}. ${fmt(PAID[JUN])} ÷ ${c[3].toFixed(4)} = ${fmt(PAID[JUN] / c[3])}, so about ${fmt(PAID[JUN] / c[3] - PAID[JUN])} is still unpaid.` : ''; } },
    { id: 'ib5', tier: 'F', type: 'mcq', title: 'Why not complete September too?',
      prompt: () => `September 2026 has ${fmt(PAID[SEP])} paid at lag 0 and a completion factor near 20%. Why do actuaries usually not rely on the completion method for the latest month or two?`,
      options: [
        'Completion factors cannot be computed for lag 0.',
        'The estimate multiplies a small, noisy paid amount by about 5, so random swings in payment timing (one extra check run, a slow week, a big claim paid early) become large errors in a whole month\'s claims.',
        'Recent months always cost less than older ones, so the completion method overstates them.',
        'Regulators require the PMPM method for the latest three months.'],
      correct: 1, explain: 'Leverage. At 20% complete, each $1 paid becomes $5 of estimated incurred, so payment-timing noise is magnified five times. An expected-claims (PMPM) method is far more stable for those months; the completion method becomes reliable once most of the month is paid.' },
    { id: 'ib6', tier: 'F', type: 'num', title: 'PMPM method for September 2026',
      prompt: () => `Estimate September 2026 incurred claims with the PMPM method: September 2025's complete PMPM (Exhibit 1: lag-12 cumulative ÷ member months) trended 12 months at ${pct(TREND, 1)}, times September 2026's ${fmt(MM[SEP])} member months. ($000)`,
      answer: () => PM_SEP, rtol: 0.002,
      explain: () => `September 2025: ${fmt(CUM[SEP - 12][LAGS - 1])} ÷ ${fmt(MM[SEP - 12])} = $${pmpmLY(SEP).toFixed(2)} PMPM. × ${(1 + TREND).toFixed(2)} = $${(pmpmLY(SEP) * (1 + TREND)).toFixed(2)}. × ${fmt(MM[SEP])} member months = ${fmt(PM_SEP)} ($000). The completion method gives about ${fmt(PAID[SEP] / M.c[0])} with the model factors.` },
    { id: 'ib7', tier: 'F', type: 'bench', title: 'Blend the methods and set a margin', bench: 'ibBlend',
      prompt: () => `Choose how many recent months use the PMPM method instead of completion factors, and a margin within Northstar's ${MARGIN_POLICY[0]}%–${MARGIN_POLICY[1]}% policy. Watch the incurred PMPM chart: a good reserve gives a smooth PMPM pattern that tracks trend.`,
      check: st => {
        if (!readSel(st).ok) return { ok: false, msg: 'Select your development factors in the factor task first.' };
        const k = num(st.ibK), mg = num(st.ibMargin);
        if (!isFinite(k)) return { ok: false, msg: 'Choose how many recent months use the PMPM method.' };
        if (k === 0) return { ok: false, msg: 'With 0 months on the PMPM method, September 2026 (about 20% paid) rests on a 5× multiplier. Use the PMPM method for at least the latest month.' };
        if (!isFinite(mg)) return { ok: false, msg: 'Enter a margin (% of the best estimate).' };
        if (mg < 0 || mg > 15) return { ok: false, msg: 'Enter a margin between 0% and 15%.' };
        const r = reserveSt(st);
        const note = mg < MARGIN_POLICY[0] || mg > MARGIN_POLICY[1] ? ` Your margin is outside the ${MARGIN_POLICY[0]}%–${MARGIN_POLICY[1]}% policy range: be ready to explain why.` : '';
        const kn = k > 4 ? ' Using the PMPM method for months already 95%+ paid throws away good information.' : k === 1 ? ' August is only about 69% paid; many actuaries would use PMPM for it too.' : '';
        return { ok: true, msg: `Complete. Best estimate ${mD(r.be)}, liability with margin ${mD(r.total)}. Implied incurred PMPM trend ${pct(r.trend, 1)} against ${pct(TREND, 1)} pricing trend.${kn}${note}` };
      } },
    { id: 'ib8', tier: 'S', type: 'num', title: 'Hindsight: how did last year\'s reserve do?',
      prompt: () => `At 9/30/2025 Northstar booked a best estimate of ${fmt(LY.be)} ($000) for months incurred through September 2025. Using Exhibit 1, how much has been paid on those months since then, compared with that best estimate? Give the deficiency (+) or redundancy (−) as a % of the best estimate (1 decimal).`,
      answer: () => LY_DEV * 100, tol: 0.15,
      explain: () => `For each month Oct 2024 – Sep 2025, paid since = cumulative at lag 12 − cumulative at the lag it had reached on 9/30/2025 (Oct 2024 was at lag 11, Sep 2025 at lag 0). Total ${fmt(LY_RUNOUT)}, against ${fmt(LY.be)}: ${spct(LY_DEV)}. The best estimate was short, but the ${LY.marginPct}% margin (booked ${fmt(LY.booked)}) covered it. That is evidence a margin of about this size is earning its keep.` },
    { id: 'ib9', tier: 'S', type: 'num', title: 'Bornhuetter-Ferguson for September',
      prompt: st => selC(st) ? `Blend the methods for September 2026: paid to date plus (1 − your lag-0 completion factor) × the PMPM-method expected claims from the earlier task. ($000)` : 'Complete the factor selection task first.',
      answer: st => { const c = selC(st); return c ? bfEst(c, SEP) : NaN; }, rtol: 0.002,
      explain: st => { const c = selC(st); return c ? `${fmt(PAID[SEP])} + (1 − ${c[0].toFixed(4)}) × ${fmt(PM_SEP)} = ${fmt(bfEst(c, SEP))}. It sits between the PMPM estimate (${fmt(PM_SEP)}) and the completion estimate (${fmt(PAID[SEP] / c[0])}), close to PMPM because only about a fifth of the month is paid.` : ''; } },
    { id: 'ib10', tier: 'S', type: 'num', title: 'Reasonableness: implied PMPM trend',
      prompt: st => reserveSt(st) ? `With your selections, what annual trend do your estimates imply? Divide estimated incurred PMPM for Oct 2025 – Sep 2026 by the complete PMPM for Oct 2024 – Sep 2025, minus 1. (%, 1 decimal)` : 'Complete the factor selection and blending tasks first.',
      answer: st => { const r = reserveSt(st); return r ? r.trend * 100 : NaN; }, tol: 0.15,
      explain: st => { const r = reserveSt(st); return r ? `$${r.pmpmCur.toFixed(2)} ÷ $${r.pmpmPrior.toFixed(2)} − 1 = ${pct(r.trend, 2)}, against ${pct(TREND, 1)} pricing trend. A big gap would point to factors that are too thin or too heavy, or to a real change in costs that pricing should hear about.` : ''; } },
    { id: 'ib11', tier: 'F', type: 'pick', title: 'Lock your recommended liability', prompt: () => `Enter the unpaid claim liability (best estimate plus margin, excluding UCAE) you recommend booking at September 30, 2026, in $000, then lock it. The Debrief shows what was actually paid over the next six months.`, key: 'pick' },
  ],
  pickShow: st => fmt(num(st.pick)) + ' ($000) unpaid claim liability, ' + mD(num(st.pick)),
  pickHint: '$000, e.g. 60000',
  pickOk: st => isFinite(num(st.pick)) && num(st.pick) > 1000 && num(st.pick) < 500000,

  stages: [['Read the triangle', ['ib1', 'ib2']], ['Completion factors', ['ib3', 'ib4']], ['Recent months', ['ib5', 'ib6']], ['Set the reserve', ['ib7']], ['Check it', ['ib8', 'ib9', 'ib10'], true], ['Decide', ['ib11']]],

  hints: {
    ib1: ['Cumulative paid adds the incremental payments across the row from lag 0. The factor is the later cumulative divided by the earlier one.',
      () => `May 2026's lags 0–3 are ${TRI[MAY].slice(0, 4).map(fmt).join(', ')}. Add the first three, then the fourth.`],
    ib2: ['Read Exhibit 3. Will what happened to April happen to other months?', 'Two options keep April\'s factors in the selection. One sets a paid month\'s IBNR to zero even though it isn\'t fully paid. Which option is left?'],
    ib3: ['Compare the two "Latest 6" rows. Where do they differ, and which month causes it?',
      `Lags 0–1 through 3–4 are where the pended April month distorts the latest-6 average. Fill with "Latest 6, excl. Apr" and check that the lag-0 completion is near 20%.`,
      () => `Model selection: simple average of the latest 6 months excluding April 2026, rounded to 4 decimals: ${MODEL_SEL.join(', ')}.<br>${setBtn({ sel: MODEL_SEL }, 'Use these factors')}`],
    ib4: ['Completion at lag 3 = 1 ÷ (f 3–4 × f 4–5 × … × f 11–12). The bench\'s completion row shows it.',
      st => { const c = selC(st); return c ? `Your completion factor at lag 3 is ${c[3].toFixed(4)}. Divide June's paid to date, ${fmt(PAID[JUN])}, by it.` : 'Complete the factor selection task first.'; }],
    ib5: ['What does the completion factor do to a small paid amount?', 'At 20% complete, by how much is a $1 change in paid magnified?'],
    ib6: ['Find September 2025 in Exhibit 1. It is at lag 12, so its cumulative paid is complete. Add its 13 payments.',
      () => `September 2025: cumulative ${fmt(CUM[SEP - 12][LAGS - 1])} ($000) over ${fmt(MM[SEP - 12])} member months. PMPM in dollars = ${fmt(CUM[SEP - 12][LAGS - 1])} × 1,000 ÷ ${fmt(MM[SEP - 12])}. Multiply by 1.07, then by ${fmt(MM[SEP])} and divide by 1,000.`],
    ib7: ['Find where the completion factor passes about 85–90%. Months younger than that are the ones to put on the PMPM method.',
      `July is about ${pct(M.c[2], 0)} paid, August about ${pct(M.c[1], 0)} and September about ${pct(M.c[0], 0)}. For the margin, think about last year's hindsight result, the claims-system disruption, and how much of the reserve sits in the latest months.`,
      () => `Model: PMPM method for the latest ${MODEL_K} months (July–September 2026) and a ${MODEL_MARGIN}% margin, the middle of the policy range, supported by last year's ${pct(LY_DEV, 1)} shortfall and the new claims system.<br>${setBtn({ ibK: String(MODEL_K), ibMargin: String(MODEL_MARGIN) }, 'Use these values')}`],
    ib8: ['On 9/30/2025, October 2024 was at lag 11 and September 2025 at lag 0. Everything each month paid after that lag was paid since.',
      () => `Paid since for each month = cumulative at lag 12 − cumulative at lag (11 − months after Oct 2024). For example September 2025: ${fmt(CUM[SEP - 12][LAGS - 1])} − ${fmt(CUM[SEP - 12][0])}. Add the 12 months, divide by ${fmt(LY.be)}, subtract 1.`],
    ib9: ['BF counts what is paid in full and uses the expectation only for the unpaid share.',
      st => { const c = selC(st); return c ? `Paid ${fmt(PAID[SEP])}; unpaid share 1 − ${c[0].toFixed(4)} = ${(1 - c[0]).toFixed(4)}; expected claims ${fmt(PM_SEP)}.` : 'Complete the factor selection task first.'; }],
    ib10: ['Older months are complete, so their PMPM is paid ÷ member months. The recent year uses your selected incurred estimates.',
      st => { const r = reserveSt(st); return r ? `The bench gives the pieces: Oct 2024 – Sep 2025 PMPM $${r.pmpmPrior.toFixed(2)}; Oct 2025 – Sep 2026 estimated PMPM $${r.pmpmCur.toFixed(2)}.` : 'Complete the factor selection and blending tasks first.'; }],
  },

  model: () => `<h3>Model solution</h3><div class="prose">
    <p><b>Factors.</b> Simple averages of the latest 6 months, excluding April 2026 (pended in the claims-system conversion, released in August). Left in, April pushes the lag 3–4 average from ${AVG_6X[3].toFixed(3)} to ${AVG_6[3].toFixed(3)}. Selected: ${MODEL_SEL.join(', ')}. Completion: ${pct(M.c[0], 1)} at lag 0, ${pct(M.c[1], 1)} at lag 1, ${pct(M.c[2], 1)} at lag 2, ${pct(M.c[3], 1)} at lag 3.</p>
    <p><b>Methods.</b> Completion factors for October 2025 – June 2026. PMPM method for July–September 2026: the same month of 2025, complete, trended 12 months at ${pct(TREND, 1)}, times member months. September 2026 by PMPM is ${fmt(PM_SEP)} against ${fmt(PAID[SEP] / M.c[0])} by completion: the completion estimate leans on ${fmt(PAID[SEP])} of lag-0 payments × ${(1 / M.c[0]).toFixed(2)}.</p>
    <p><b>Best estimate.</b> ${mD(M.be)} of unpaid claims (${fmt(M.be)} $000). The controller's ${mD(CTRL.be)} lag report was inflated by the April pend in its averages and by completing September at lag 0. The implied incurred PMPM trend is ${pct(M.trend, 1)}, in line with the ${pct(TREND, 1)} pricing trend.</p>
    <p><b>Margin.</b> ${MODEL_MARGIN}%, or ${mD(M.margin)}: last year's best estimate proved ${pct(LY_DEV, 1)} short, the new claims system adds uncertainty, and ${pct((M.rows[SEP].unpaid + M.rows[SEP - 1].unpaid + M.rows[SEP - 2].unpaid) / M.be, 0)} of the reserve sits in the three months on the PMPM method. <b>Recommended unpaid claim liability: ${mD(M.total)}</b> (${fmt(Math.round(M.total))} $000), plus UCAE of ${mD(M.ucae)} booked separately. Reasonable answers run from about $59.5M to $62.5M with the reasoning stated.</p></div>`,

  debrief(st) {
    const pick = num(st.pick), mine = reserveSt(st), sim = simulate();
    const gap = pick - ACTUAL;
    const items = [
      { l: 'Controller\'s lag report', v: CTRL.be, c: 'var(--chart-muted)' },
      ...(mine ? [{ l: 'Your best estimate', v: mine.be, c: 'var(--chart-1)' }] : []),
      { l: 'Your locked liability', v: pick, c: 'var(--chart-3)', strong: true },
      { l: 'Model best estimate', v: M.be, c: 'var(--chart-2)' },
      { l: `Model with ${MODEL_MARGIN}% margin`, v: M.total, c: 'var(--chart-2)' },
      { l: 'Actually needed (runout)', v: ACTUAL, c: 'var(--chart-4)', strong: true }];
    const adq = [['Model best estimate (no margin)', M.be], [`Model + 3%`, M.be * 1.03], [`Your liability (${mD(pick)})`, pick], [`Model + ${MODEL_MARGIN}%`, M.total], ['Model + 8%', M.be * 1.08]];
    const open = M.rows.filter(x => x.lag < NF);
    return `<div class="stack-lg">
      <div class="kpis">
        <div class="kpi hero"><div class="l">Actually needed (paid after 9/30/2026)</div><div class="v" data-count="${(ACTUAL / 1000).toFixed(1)}" data-dec="1" data-prefix="$" data-suffix="M">${mD(ACTUAL)}</div></div>
        <div class="kpi"><div class="l">Your liability vs. actual</div><div class="v" style="color:${gap >= 0 ? 'var(--good)' : 'var(--bad)'}">${isFinite(gap) ? sk(gap) : '—'}</div></div>
        <div class="kpi"><div class="l">Model (with margin) vs. actual</div><div class="v">${sk(M.total - ACTUAL)}</div></div>
        <div class="kpi"><div class="l">Chance your number is enough (simulated)</div><div class="v">${isFinite(pick) ? pct(adequacy(sim, pick), 0) : '—'}</div></div>
      </div>
      <div class="callout"><b>What happened (illustrative).</b> Over the next six months (October 2026 – March 2027) Northstar paid <b>${mD(RUN6)}</b> on services incurred through September 2026, and about ${mD(RUN_LATER)} more is expected after March. Total needed: <b>${mD(ACTUAL)}</b>. The older months finished close to their completion-method estimates. The miss was in the newest months: an early respiratory season and several high-cost claimants pushed August and September 2026 to $${fmt(ACT_INC[SEP - 1] / MM[SEP - 1] * 1000)} and $${fmt(ACT_INC[SEP] / MM[SEP] * 1000)} PMPM, about ${pct(ACT_INC[SEP] / PM_SEP - 1, 0)} above the trended PMPM estimate. The model's best estimate fell ${mD(ACTUAL - M.be)} short (${pct(ACTUAL / M.be - 1, 1)}); its ${MODEL_MARGIN}% margin covered that with ${mD(M.total - ACTUAL)} to spare. ${isFinite(gap) ? (gap >= 0 ? `Your ${mD(pick)} was enough, by ${mD(gap)}.` : `Your ${mD(pick)} fell ${mD(-gap)} short: that amount would show up as adverse development in Q4 earnings.`) : ''}</div>
      <div class="card"><h3 style="margin-bottom:6px">Estimates against the runout ($M)</h3>${barChart(items, { fmt: v => mD(v), aria: 'IBNR estimates compared with what was actually needed', labelW: 220 })}
        <p class="cap">The controller's report was ${mD(CTRL.be - ACTUAL)} too high: booking it would have understated Q3 earnings and released the excess in later quarters.</p></div>
      <div><h3 style="margin-bottom:10px">By incurred month ($000)</h3><div class="tblwrap"><table><thead><tr><th>Incurred</th><th>Paid at 9/30/26</th><th>Model unpaid</th>${mine ? '<th>Your unpaid</th>' : ''}<th>Paid Oct 26 – Mar 27</th><th>Paid later</th><th>Actual unpaid</th><th>Model − actual</th></tr></thead><tbody>
        ${open.map(x => `<tr><td>${x.m}</td><td class="num">${k0(x.paid)}</td><td class="num">${k0(x.unpaid)}</td>${mine ? `<td class="num">${k0(mine.rows[x.i].unpaid)}</td>` : ''}<td class="num">${k0(RUNOUT[x.i].six)}</td><td class="num">${k0(RUNOUT[x.i].later)}</td><td class="num">${k0(RUNOUT[x.i].total)}</td><td class="num">${fmt(x.unpaid - RUNOUT[x.i].total)}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td class="num">${k0(open.reduce((s, x) => s + x.paid, 0))}</td><td class="num">${k0(M.be)}</td>${mine ? `<td class="num">${k0(mine.be)}</td>` : ''}<td class="num">${k0(RUN6)}</td><td class="num">${k0(RUN_LATER)}</td><td class="num">${k0(ACTUAL)}</td><td class="num">${fmt(M.be - ACTUAL)}</td></tr></tbody></table></div>
        <p class="cap">"Paid later" is what was still expected after March 2027 at that valuation. Months incurred before October 2025 were already fully paid.</p></div>
      <div class="card"><h3 style="margin-bottom:6px">How likely is a reserve to be enough?</h3>
        <p class="small muted" style="margin:0 0 6px">${fmt(SIMP.scen)} simulated runouts around the model best estimate (seeded, so everyone sees the same results). Each open month's ultimate claims vary with a spread that shrinks as the month gets more paid (${pct(SIMP.cv[0], 0)} of a month's claims at lag 0, ${pct(SIMP.cv[3], 1)} at lag 3), and the three newest months share a common shock for trend and seasonality.</p>
        ${histogram(sim, isFinite(pick) ? pick : M.total)}
        <p class="cap">Simulated total unpaid claims. Orange bins are runouts above your liability (${mD(pick)}); the purple bin contains it; the rest are covered. Mean ${mD(sim.mean)}; middle 90% from ${mD(sim.v[Math.floor(0.05 * sim.v.length)])} to ${mD(sim.v[Math.floor(0.95 * sim.v.length)])}.</p>
        ${barChart(adq.map(([l, v], i) => ({ l, v: adequacy(sim, v), c: i === 2 ? 'var(--chart-3)' : 'var(--chart-1)', strong: i === 2 })), { fmt: v => pct(v, 0), aria: 'Chance the reserve is adequate, by reserve level', labelW: 250 })}
        <p class="cap">Share of simulated runouts at or below each reserve. A best estimate is enough only about half the time. Each extra point of margin buys adequacy, at the cost of holding back reported earnings until the claims run out.</p></div>
      <div class="callout"><b>The judgment that matters.</b> Two things drove the controller's number up, and neither was about claims costs: an operational outlier in the averages, and a 5× multiplier on September's thin lag-0 payments. Judges look for a reserve that removes both for a stated reason, checks itself two ways (hindsight and PMPM trend), and then holds a margin sized to the evidence rather than to an earnings target.</div>
      <div class="card">${this.model()}</div></div>`;
  },

  modelSummary: `**Recommendation:** Book an unpaid claim liability of ${mD(M.total)} at September 30, 2026: a ${mD(M.be)} best estimate plus a ${MODEL_MARGIN}% margin. Book UCAE of ${mD(M.ucae)} separately.

**Why not the lag report's ${mD(CTRL.be)}:** two distortions, neither about costs. April 2026 claims pended for four months in the claims-system conversion and were paid in a lump in August, which makes April's development factors look far slower than any normal month. Left in the averages, it lowers every recent month's completion factor. We excluded April from the averages (Claims Operations confirms it was one-time). Second, the report completes September 2026 from lag-0 payments that are only about 20% of the month, a 5× multiplier on noisy data.

**Method:** completion factors (latest-6-month averages excluding April) for October 2025 – June 2026; for July–September 2026, the same month of 2025 trended at Northstar's ${pct(TREND, 1)} pricing trend, times member months.

**Checks:** the estimates imply ${pct(M.trend, 1)} incurred PMPM trend, consistent with pricing. Last year's best estimate proved ${pct(LY_DEV, 1)} short, inside its ${LY.marginPct}% margin.

**Margin:** ${MODEL_MARGIN}%, mid-policy, because about ${pct((M.rows[SEP].unpaid + M.rows[SEP - 1].unpaid + M.rows[SEP - 2].unpaid) / M.be, 0)} of the reserve sits in the three least-paid months and the new claims system is still settling in.

**Risks and next steps:** a hot respiratory season or unusual high-cost claimants in August–September would not yet show in the paid data. Track October payments weekly against the expected lag-1 pattern, and re-test the April exclusion once April is fully paid.`,

  judgeBank: [
    ['Why exclude April 2026? Isn\'t that throwing away data?', 'A one-time processing pend changed when April\'s claims were paid, not how much they cost. Its factors describe the backlog, not how other months pay. Including it moves the lag 3–4 average from about 1.033 to 1.174 and adds about $5.6M to the reserve. April itself is still reserved for normally.'],
    ['Why not use completion factors for September? It is real data.', 'At lag 0 the month is about 20% paid, so the estimate is 5× the paid amount and payment-timing noise is magnified five times. The PMPM method uses the much more stable expected cost, and BF-style blending is an alternative that still gives some weight to actual payments.'],
    ['How did you choose the margin?', 'Last year\'s best estimate proved about 2.4% short; most of the reserve sits in the least-paid months; the claims system is new. A 5% margin covered last year\'s miss and is mid-policy. Shows how much each point costs ($0.6M) and what adequacy it buys.'],
    ['The CFO wants to book the best estimate with no margin to help the quarter. What do you say?', 'A best estimate is short about half the time; the shortfall then hits next quarter as adverse development. The margin is not a cushion for earnings management but a provision for real uncertainty, sized by evidence such as hindsight results. Offer to revisit once October\'s payments come in.'],
    ['What if trend is really 9%, not 7%?', 'Only the PMPM months move: roughly 2% of about $126M of incurred claims for July–September, or about $2.4M, most of the $2.9M margin. Name it as the main assumption risk and watch October lag-1 payments for evidence.'],
    ['Your PMPM method uses one month from last year. Isn\'t that noisy?', 'Yes, single months carry noise (a large claimant, a holiday). Same-month-last-year handles seasonality. Alternatives: a 3-month or 12-month base with seasonality factors. Check the result against the completion and BF estimates and the incurred PMPM chart.'],
    ['How would you know next month whether this reserve was right?', 'Compare October\'s actual payments by incurred month with what the selected pattern expected (an actual-versus-expected test), especially lag-1 payments on September. Track the reserve\'s runout monthly and run the formal hindsight test at year-end.'],
    ['How does the IBNR affect the medical loss ratio?', 'Incurred claims = paid + change in unpaid liability. Over-reserving raises reported claims and the MLR now and lowers them later; under-reserving does the reverse. Rebate calculations use claims with runout, so the true value comes through eventually.'],
  ],

  context(st) {
    const r = reserveSt(st), c = selC(st);
    return `CASE: Northstar Health Plan (fictional, illustrative), fully insured large-group block, ~${fmt(Math.round(MM[LAST] / 1000))}k members, ~$40M incurred claims a month. Valuation 9/30/2026: monthly paid lag triangle (lags 0-12), incurred Oct 2024-Sep 2026, $000. April 2026 claims pended in a claims-system conversion and paid in a lump at lag 4 (one-time). Controller's lag report (all-month average factors, completion on every month): ${fmt(CTRL.be)}. Pricing trend ${pct(TREND, 1)}. Margin policy ${MARGIN_POLICY[0]}-${MARGIN_POLICY[1]}%. UCAE ${pct(UCAE, 0)} booked separately. Last year: BE ${fmt(LY.be)} booked with ${LY.marginPct}% margin; hindsight shows the BE ${pct(LY_DEV, 1)} short. Model: latest-6 averages excluding April, PMPM method for Jul-Sep 2026, BE ${fmt(M.be)}, ${MODEL_MARGIN}% margin, liability ${fmt(Math.round(M.total))}.
STUDENT WORK: selected factors ${readSel(st).ok ? (st.sel || []).join(', ') : 'not complete'}; lag-0 completion ${c ? pct(c[0], 1) : 'n/a'}; June 2026 completion estimate ${st.ans?.ib4 || '?'}; Sep 2026 PMPM estimate ${st.ans?.ib6 || '?'}; PMPM-method months ${st.ibK ?? '?'}; margin ${st.ibMargin ?? '?'}%; best estimate ${r ? fmt(r.be) : 'n/a'}; implied PMPM trend ${r ? pct(r.trend, 1) : 'n/a'}; recommended liability ${st.pick || 'not yet selected'} ($000).`;
  },

  workbook: {
    inputs: [`C${A.sel}:N${A.sel}`, `B${A.k}`, `B${A.mg}`],
    cols: { A: 300, B: 110 },
    formats: {
      [`B${A.inc0}:O${A.inc0 + NM - 1}`]: 'int', [`C${A.cum0}:O${A.cum0 + NM - 1}`]: 'int',
      [`C${A.f0}:N${A.f0 + NM - 1}`]: 'dec4', [`C${A.avAll}:O${A.cdf}`]: 'dec4', [`C${A.cf}:O${A.cf}`]: 'pct1',
      [`B${A.tr}`]: 'pct1', [`B${A.mg}:B${A.ucae}`]: 'pct1',
      [`B${A.p0}:B${A.ptot}`]: 'int', [`D${A.p0}:D${A.ptot}`]: 'int', [`E${A.p0}:E${A.p1}`]: 'pct1', [`F${A.p0}:F${A.p1}`]: 'int',
      [`G${A.p0}:G${A.p1}`]: 'money2', [`H${A.p0}:H${A.p1}`]: 'int', [`J${A.p0}:K${A.ptot}`]: 'int', [`L${A.p0}:L${A.p1}`]: 'money2', [`M${A.p0}:M${A.ptot}`]: 'int',
      [`B${A.be}:B${A.ucaeA}`]: 'int', [`B${A.pm1}:B${A.pm2}`]: 'money2', [`B${A.itr}`]: 'pct2', [`B${A.lyb}:B${A.lyp}`]: 'int', [`B${A.lyd}`]: 'pct2',
    },
    checks: [
      { cell: `F${A.cum0 + MAY}`, label: 'Cumulative paid, May 2026, lag 3', answer: CUM[MAY][3], tol: 0.5 },
      { cell: `C${A.cf}`, label: 'Lag-0 completion (model factors)', answer: M.c[0], tol: 0.0005 },
      { cell: `B${A.be}`, label: 'Best-estimate IBNR (model inputs)', answer: M.be, rtol: 0.001 },
      { cell: `B${A.tot}`, label: 'Liability with margin (model inputs)', answer: M.total, rtol: 0.001 },
      { cell: `B${A.lyd}`, label: 'Hindsight: last year\'s best estimate', answer: LY_DEV, tol: 0.0005 },
    ],
    links: [...Array.from({ length: NF }, (_, j) => ({ cell: colL(2 + j) + A.sel, path: 'sel.' + j })), { cell: 'B' + A.k, path: 'ibK' }, { cell: 'B' + A.mg, path: 'ibMargin', scale: 0.01 }],
  },
  csv() { return WB.rows.map(r => r.slice()); },
};

/** Exposed for tests: workbook row numbers. */
export const WB_AT = A;
