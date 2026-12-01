// Walking Away: set lapse assumptions for Bluestem Mutual Life's 20-year level term block. An actual-to-expected
// lapse study by policy year, limited-fluctuation credibility against the current assumption, select-and-ultimate
// rates, the shock lapse when level premiums end, cash values and surrender charges (conceptual), anti-selective
// lapsation and a profit re-test of the product priced in "The Mortality Table". All data is illustrative.
import { fmt, pct, spct, num, money } from '../../util.js';
import { lineChart, columnChart } from '../../ui/charts.js';
import {
  QX, POLICY, EXP, PREMIUM, STUDY, MODE, CUR, SELECT, FULL_CRED, PLT_BANDS, POST, TARGET,
  TOTAL, ULT, SEL, MODEL_SEL, MODEL_U, JUMP, MODEL_SHOCK, MODEL_MP, BASES, P_CUR, P_STUDY, P_AS, G_AS,
  EMERGED, EM_ULT, EM_SEL, B_TRUE, STUDY_TARGET, studyInputs, benchBasis, curRate, artPremium, project, premiumFor, simulateStudy,
} from '../lib/lapse.js';

const setBtn = (obj, label = 'Use these values') => `<button class="btn sm ghost" style="margin-top:8px" data-setstate='${JSON.stringify(obj).replace(/'/g, '&#39;')}'>${label}</button>`;
const m2 = x => money(x, 2);
const S = POLICY.S;
const D1 = SEL[0], U = ULT;
const G_CUR = premiumFor(BASES.current), G_STUDY = premiumFor(BASES.study);
const PROPOSED_CUT = Math.ceil(G_CUR / 5) * 5;                     // Sales' proposed price: the current basis, rounded up to $5
const ART60 = artPremium(POLICY.x + POLICY.n);
const H = POST.lapserMort;
const modelVec = t => t <= SELECT ? MODEL_SEL[t - 1] : MODEL_U;
const pickBasis = u => ({ ...BASES.studyAS, ult: u });
const trueMargin = G => project({ ...B_TRUE, G }).margin;
let SIM = null;                                                     // 600 seeded re-runs of the ultimate cell, built lazily
const sim = () => SIM || (SIM = simulateStudy());

export default {
  id: 'walking-away',
  title: 'Walking Away',
  sub: 'Setting lapse assumptions for a term life block',
  line: 'life',
  level: 'intermediate',
  levelLabel: 'Intermediate',
  exams: ['Exam P', 'Exam FM', 'LTAM'],
  minutes: 60,
  icon: 'heart',
  audience: 'pricing and valuation committee',
  tagline: 'Eight years of lapse data on a 20-year term block. Before Bluestem cuts its price, how many policyholders will really walk away?',
  concepts: ['Lapse rates', 'Actual-to-expected (A/E)', 'Exposure', 'Limited-fluctuation credibility', 'Select and ultimate rates', 'Shock lapse', 'Anti-selective lapsation', 'Surrender charges', 'Lapse-supported pricing', 'Profit testing'],
  exam: 'Rates as proportions and the square-root credibility rule rest on Exam P (binomial counts, the normal approximation). Present values of profit use Exam FM discounting. Multiple decrements (death and lapse), persistency and profit testing are LTAM / ALTAM topics.',
  inspiration: [
    ['SOA Research topics (includes lapse and persistency experience studies)', 'https://www.soa.org/research/research-topic-list/'],
    ['SOA Exam ALTAM syllabus (Advanced Long-Term Actuarial Mathematics)', 'https://www.soa.org/education/exam-req/edu-exam-altam/'],
    ['BeAnActuary: what life actuaries do', 'https://www.beanactuary.org/']],
  source: `All figures are illustrative and were built for teaching: the lapse counts, exposures, the "industry" post-level-term study and the five years that emerge in the debrief are invented, though realistic in shape. Mortality, expenses and the $${fmt(PREMIUM)} premium come from the companion case The Mortality Table (an illustrative Makeham table). Bluestem Mutual Life is fictional.`,

  brief: () => `
  <div class="prose">
    <p><b>Your role:</b> an actuarial analyst at <b>Bluestem Mutual Life</b>, eight years after the launch of its 20-year level term product (you priced it in the companion case, <a href="#/cases/mortality-table/brief">The Mortality Table</a>). A 40-year-old pays <b>${money(PREMIUM)} a year for ${money(S)} of cover</b>. When the 20 level years end, cover continues on <b>annual renewable term (ART)</b> to age 65, with a premium that jumps and then rises every year.</p>
    <p><b>The situation:</b> Sales wants to cut the price to <b>${money(PROPOSED_CUT)}</b>. That is what the current pricing basis supports at the committee's ${pct(TARGET, 0)} profit margin. But that basis uses lapse rates borrowed from a reinsurer's industry table at launch, and nobody has checked them against Bluestem's own policyholders. The valuation team adds a second worry: when the level premium ends, how many people will walk away, and who will be left?</p>
    <p>The chief actuary hands you eight years of lapse experience. "<i>A lapse is not just lost premium,</i>" she says. "<i>On term, the early ones cost us the commission we paid, and the late ones are the people we were counting on to leave before they got expensive.</i>"</p>
    <div class="callout"><b>The question:</b> What lapse assumption should Bluestem use to price and value the 20-year term, with the headline being the <b>ultimate annual lapse rate</b>, and what does it do to the price cut?</div>
    <p><b>Deliverables:</b> an actual-to-expected lapse study, credibility-weighted select and ultimate rates, a shock-lapse assumption for the end of the level period, a profit re-test, and a one-page recommendation for the pricing and valuation committee (Recommend tab).</p>
  </div>`,
  briefStats: () => [
    { l: 'Lapses studied', v: TOTAL.L },
    { l: 'Policy-years of exposure', v: TOTAL.E },
    { l: 'Current premium', v: PREMIUM, pre: '$' },
    { l: 'Proposed price', v: PROPOSED_CUT, pre: '$' },
  ],

  primers: [
    { t: 'What a lapse is, and why term insurers care', tier: 'F', h: `<p>A policy <b>lapses</b> when the owner stops paying premiums and the cover ends. <b>Persistency</b> is the flip side: the share of policies still in force. On a term policy with no cash value, a lapse ends both the premiums and the death benefit, so it looks harmless. It is not, for two reasons:</p>
      <ul><li><b>Acquisition cost.</b> Bluestem spends ${pct(EXP.first, 0)} of the first premium (mostly commission) plus $${EXP.issue} at issue. A policy that lapses after a year or two never pays that back. Early lapses <i>hurt</i> profit.</li>
      <li><b>Lapse support.</b> A level premium is more than the expected claim cost early on and less later. Every policy that leaves before the expensive later years takes its share of the future loss with it. If pricing counted on those later lapses and they don't happen, profit falls. Pricing that depends on lapses like this is called <b>lapse-supported</b>.</li></ul>
      <p>So for level term, <b>more early lapses</b> and <b>fewer later lapses</b> are both bad news. That is why the assumption is a <i>vector</i> by policy year, not one number.</p>` },
    { t: 'The lapse experience study and A/E', tier: 'F', h: `<p>An experience study compares what happened with what the assumption expected, cell by cell (here, by policy year):</p>
      <div class="formula">lapse rate = lapses ÷ exposure        expected lapses = exposure × assumed rate        A/E = actual lapses ÷ expected lapses</div>
      <p><b>Exposure</b> counts the policies that could have lapsed in the year: here, the policies in force at the start of each policy year, counted in full (a simple, common convention for annual lapse rates). An A/E above 1 means more lapses than assumed.</p>
      <div class="example"><b>Mini example.</b> 4,000 policies start their third year and 300 lapse, so the rate is 300 ÷ 4,000 = 7.5%. If the assumption is 6%, expected lapses are 240 and A/E = 300 ÷ 240 = 1.25.</div>
      <p>Always look at A/E by cell as well as in total. A total A/E blends cells with very different exposure, so a block can run above the assumption overall while running <i>below</i> it in exactly the durations that matter most.</p>` },
    { t: 'Credibility: how much to trust eight years of data', tier: 'F', h: `<p>A lapse count is roughly binomial, so a rate based on a few hundred lapses is noisy. <b>Limited-fluctuation credibility</b> asks how many lapses you need to be, say, 90% sure the observed count is within 5% of its true mean. By the normal approximation (Exam P):</p>
      <div class="formula">n<sub>full</sub> = (1.645 ÷ 0.05)² ≈ ${fmt(FULL_CRED)} lapses        Z = min(1, √(n ÷ ${fmt(FULL_CRED)}))</div>
      <p>The square root appears because the relative error of a count falls like 1 ÷ √n. The credibility-weighted A/E blends the study with the current assumption (A/E = 1), and the new rate scales the old one:</p>
      <div class="formula">blended A/E = Z × A/E<sub>study</sub> + (1 − Z) × 1        new rate = current rate × blended A/E</div>
      <div class="example"><b>Mini example.</b> 300 lapses against 250 expected: A/E = 1.20, Z = √(300 ÷ 1,082) = 0.527, blended A/E = 0.527 × 1.20 + 0.473 = 1.105. A 6% assumption becomes 6.63%.</div>
      <p>The complement of credibility (here the reinsurer's industry table) carries the weight the data can't. Some companies use a Bühlmann-style weight Z = n ÷ (n + k) instead; the idea is the same.</p>` },
    { t: 'Select and ultimate lapse rates', tier: 'F', h: `<p>Lapse rates on term are highest in the first policy years, when buyers' remorse, cheaper offers and missed payments catch up with new policies, and they settle to a lower, steady <b>ultimate</b> rate. A <b>select-and-ultimate</b> assumption gives each early year its own rate (here years 1–${SELECT}) and one ultimate rate after that (here years ${SELECT + 1}–19). Year 20 gets the shock lapse.</p>
      <p>Later durations have less data (only the oldest issue years have reached them), so actuaries <b>pool</b> them into one ultimate cell to get enough lapses for credibility.</p>
      <p><b>Premium mode</b> matters too. Monthly bank-draft payers usually lapse more than annual payers, partly because a single failed draft can end the policy. If the mix of modes changes, the overall lapse rate changes even when no individual's behavior does, so many companies set rates by mode.</p>` },
    { t: 'The shock lapse at the end of the level period', tier: 'F', h: `<p>When the 20 level years end, Bluestem's policy continues on <b>annual renewable term</b>: the premium is reset each year to the attained age. At age 60 that is ${POST.artLoad} × ${money(S)} × q₆₀ = ${m2(ART60)}, ${JUMP.toFixed(2)} times the level premium, and it keeps rising.</p>
      <p>Many policyholders walk away at that moment, which is the <b>shock lapse</b>. Its size depends mainly on the <b>premium jump</b> (ART premium ÷ level premium): the bigger the jump, the bigger the shock. Companies with little or no own experience (like Bluestem, whose oldest policies are 8 years old) take it from industry post-level-term studies, banded by the jump.</p>
      <div class="example"><b>Mini example.</b> A $500 level premium that becomes $1,600 is a 3.2× jump. In a study banded "2× to 4×: 60%", expect 60% of the policies still in force to lapse at the jump.</div>` },
    { t: 'Permanent products: cash values and surrender charges', tier: 'F', h: `<p>Whole life and universal life build a <b>cash value</b>. A policyholder who gives up the policy (a <b>surrender</b>) receives the cash value minus any <b>surrender charge</b>. Surrender charges are highest in the early years and grade down to zero (for example, over 10 to 15 years).</p>
      <div class="example"><b>Mini example.</b> Year 3 of a universal life policy: account value $10,000, surrender charge 8% of the account value. The surrender value is $10,000 − $800 = $9,200.</div>
      <p>Why charge at all? The insurer paid heavy acquisition costs up front and expected to recover them over many years. The surrender charge recovers the unamortized part from early leavers and discourages early surrender. Later, the surrender value roughly tracks the reserve, so each surrender has little effect on profit. The risk then becomes <b>mass surrender</b>: if market interest rates jump, policyholders can take their cash value and reinvest it elsewhere, just when the insurer's bonds are worth less (<b>disintermediation</b>).</p>
      <p>This case's numbers are all about term, where there is no cash value and the lapse economics are the ones in primer 1.</p>` },
    { t: 'Profit testing with lapses', tier: 'F', h: `<p>The profit test projects one policy year by year with two decrements: death (paid at the end of the year) and lapse (at the end of the year, among survivors). In force at the start of year k + 1:</p>
      <div class="formula">IF<sub>k+1</sub> = IF<sub>k</sub> × (1 − q<sub>40+k</sub>) × (1 − w<sub>k+1</sub>)</div>
      <p>Each year's cash flow is premium minus expenses (at the start) minus expected death claims (at the end), all weighted by IF. Discount at ${pct(POLICY.i, 0)} and add up for the <b>PV profit per policy</b>. Bluestem's <b>margin</b> is PV profit ÷ PV level premiums, and the committee's target is ${pct(TARGET, 0)}. Because PV profit is a straight line in the premium, the premium that hits the target can be solved directly.</p>
      <p>The ${money(PREMIUM)} premium was priced with <i>no</i> lapses. With lapses, the product looks more profitable (it is lapse-supported), and that apparent extra margin is what the proposed price cut would spend.</p>` },
    { t: 'Anti-selective lapsation', tier: 'S', h: `<p>Lapses are not random. When the premium jumps, the people who walk away are mostly those who can buy new cover cheaply, which means the <b>healthy</b> ones. Those who stay tend to be the ones who can't get cover elsewhere. The persisting group's mortality <b>deteriorates</b>.</p>
      <p>A simple, common model: the shock does not change how many of the whole group will die; it only sorts them. If a fraction s lapses with mortality h × table, the persisters must carry the rest:</p>
      <div class="formula">s × h + (1 − s) × m = 1   ⇒   m = (1 − s·h) ÷ (1 − s)</div>
      <div class="example"><b>Mini example.</b> If 50% lapse at 70% of table mortality, persisters run at (1 − 0.35) ÷ 0.5 = 130% of the table.</div>
      <p>An ART premium priced for table mortality then loses money on the persisters. The same effect, more mildly, runs through every year of the level period: healthy lives are the ones with the best reasons to lapse.</p>` },
  ],

  exhibits: () => {
    let h = `<section class="exhibit"><h3><span class="ex-n">1</span>The product and the pricing basis</h3><div class="tblwrap"><table><thead><tr><th>Item</th><th>Basis</th></tr></thead><tbody>
      <tr><td>Product</td><td>20-year level term to age 60, then annual renewable term (ART) to age 65. No cash value.</td></tr>
      <tr><td>Flagship case</td><td>Issue age 40, ${money(S)} death benefit, paid at the end of the year of death</td></tr>
      <tr><td>Level premium today</td><td class="num">${money(PREMIUM)} a year, at the start of each year (priced with no lapses)</td></tr>
      <tr><td>ART premium, years 21–25</td><td>${POST.artLoad} × ${money(S)} × q<sub>x</sub> at the attained age (Exhibit 4)</td></tr>
      <tr><td>Mortality</td><td>The Mortality Table's illustrative table (q₄₀ = ${QX[40]}, q₅₉ = ${QX[59]})</td></tr>
      <tr><td>Interest</td><td class="num">${pct(POLICY.i, 0)} effective per year</td></tr>
      <tr><td>Expenses</td><td>${pct(EXP.first, 0)} of the first premium, ${pct(EXP.renew, 0)} of every later premium (level and ART), $${EXP.issue} at issue, $${EXP.maint} at the start of each year in force</td></tr>
      <tr><td>Current lapse assumption</td><td>Years 1–5: ${CUR.sel.map(x => pct(x, 0)).join(', ')}. Years 6–19: ${pct(CUR.ult, 0)}. End of year 20 (shock): ${pct(CUR.shock, 0)}. Years 21–25: ${pct(POST.lapse, 0)}.</td></tr>
      <tr><td>Profit target</td><td>PV profit = ${pct(TARGET, 0)} of PV level premiums</td></tr></tbody></table></div>
      <p class="cap">Lapses happen at the end of the policy year, among policies that did not have a death claim.</p></section>`;
    h += `<section class="exhibit"><h3><span class="ex-n">2</span>Lapse experience by policy year, all issue years <span class="pill">illustrative</span></h3><div class="tblwrap"><table><thead><tr><th>Policy year</th><th>Exposure (policies)</th><th>Lapses</th><th>Current assumption</th></tr></thead><tbody>
      ${STUDY.map(c => `<tr><td>${c.t}</td><td class="num">${fmt(c.E)}</td><td class="num">${fmt(c.L)}</td><td class="num">${pct(curRate(c.t), 0)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td class="num">${fmt(TOTAL.E)}</td><td class="num">${fmt(TOTAL.L)}</td><td></td></tr></tbody></table></div>
      <p class="cap">Exposure = policies in force at the start of the policy year, counted in full. Eight issue years have reached policy year 1, but only the first issue year has reached year 8, so exposure falls with duration.</p>
      <div class="card"><div class="small muted">Exposure by policy year (policies)</div>${columnChart(STUDY.map(c => ({ l: 'yr ' + c.t, v: c.E, c: c.t <= SELECT ? 'var(--chart-1)' : 'var(--chart-4)' })), { yfmt: v => fmt(v / 1000, 0) + 'k', aria: 'Exposure by policy year, 1 to 8', h: 200 })}<p class="cap">Lighter columns (years 6–8) are the durations that set the ultimate rate.</p></div></section>`;
    h += `<section class="exhibit"><h3><span class="ex-n">3</span>Lapse experience by premium mode, policy years 1–8 combined</h3><div class="tblwrap"><table><thead><tr><th>Premium mode</th><th>Exposure</th><th>Lapses</th><th>Lapse rate</th></tr></thead><tbody>
      ${MODE.map(m => `<tr><td>${m.m}</td><td class="num">${fmt(m.E)}</td><td class="num">${fmt(m.L)}</td><td class="num">${pct(m.L / m.E, 1)}</td></tr>`).join('')}</tbody></table></div>
      <p class="cap">Monthly payers are a larger share of recent (early-duration) business, so part of this gap is a duration effect. Bluestem prices one rate for both modes today.</p></section>`;
    h += `<section class="exhibit"><h3><span class="ex-n">4</span>The end of the level period <span class="pill">illustrative</span></h3><div class="grid-2">
      <div><div class="tblwrap"><table><thead><tr><th>Premium jump (ART ÷ level)</th><th>Shock lapse</th></tr></thead><tbody>
        ${PLT_BANDS.map(b => `<tr><td>${b.lab}</td><td class="num">${pct(b.s, 0)}</td></tr>`).join('')}</tbody></table></div>
        <p class="cap">An industry post-level-term study shared by Bluestem's reinsurer: share of policies in force at the end of the level period that lapse rather than pay the first ART premium. The reinsurer also advises that shock lapsers have about ${pct(H, 0)} of table mortality.</p></div>
      <div><div class="tblwrap"><table><thead><tr><th>Policy year</th><th>Age</th><th>q<sub>x</sub></th><th>ART premium</th></tr></thead><tbody>
        ${[0, 1, 2, 3, 4].map(j => { const a = POLICY.x + POLICY.n + j; return `<tr><td>${POLICY.n + j + 1}</td><td>${a}</td><td class="num">${QX[a].toFixed(6)}</td><td class="num">${m2(artPremium(a))}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="cap">ART premium = ${POST.artLoad} × ${money(S)} × q<sub>x</sub>. After the shock, ${pct(POST.lapse, 0)} of persisters lapse each year.</p></div></div></section>`;
    h += `<section class="exhibit"><h3><span class="ex-n">5</span>The proposed price cut</h3><div class="tblwrap"><table><thead><tr><th>Item</th><th>Value</th></tr></thead><tbody>
      <tr><td>Premium today</td><td class="num">${money(PREMIUM)}</td></tr>
      <tr><td>PV profit per policy at ${money(PREMIUM)}, current lapse basis</td><td class="num">${m2(P_CUR.total)} (${pct(P_CUR.margin, 1)} of PV level premium)</td></tr>
      <tr><td>Premium for a ${pct(TARGET, 0)} margin, current lapse basis</td><td class="num">${m2(G_CUR)}</td></tr>
      <tr><td>Sales' proposal</td><td class="num">${money(PROPOSED_CUT)} (${spct(PROPOSED_CUT / PREMIUM - 1)})</td></tr></tbody></table></div>
      <p class="cap">Calculated by the pricing team on the current basis. The premium was set with no lapses, so on a lapse-supported basis it looks generous. That depends entirely on the lapse rates being right.</p></section>`;
    return h;
  },

  tasks: [
    { id: 'w1', tier: 'F', type: 'multi', title: 'Year 1: rate and A/E', prompt: () => `From Exhibit 2, what was Bluestem's lapse rate in policy year 1, and what is the year-1 actual-to-expected (A/E) ratio against the current ${pct(CUR.sel[0], 0)} assumption? (rate as a percent to 2 decimals, A/E to 3 decimals)`,
      fields: [['w1r', 'Year-1 lapse rate (%)', 0], ['w1a', 'Year-1 A/E', 1]], answer: i => [100 * D1.rate, D1.ae][i], tol: 0.006,
      explain: () => `Rate = ${fmt(D1.L)} ÷ ${fmt(D1.E)} = ${pct(D1.rate, 2)}. Expected = ${fmt(D1.E)} × ${CUR.sel[0]} = ${fmt(D1.X, 1)}, so A/E = ${fmt(D1.L)} ÷ ${fmt(D1.X, 1)} = ${D1.ae.toFixed(3)}. Bluestem loses ${pct(D1.ae - 1, 1)} more first-year policies than priced, each one taking its unrecovered acquisition cost with it.` },
    { id: 'w2', tier: 'F', type: 'num', title: 'The whole block in one number', prompt: () => `What is the overall A/E ratio for policy years 1–8 combined: total actual lapses ÷ total expected lapses under the current assumption? (3 decimals)`,
      answer: () => TOTAL.ae, tol: 0.002,
      explain: () => `Expected = Σ exposure × assumed rate = ${fmt(TOTAL.X, 1)}; actual = ${fmt(TOTAL.L)}; A/E = ${TOTAL.ae.toFixed(3)}. The block lapses ${pct(TOTAL.ae - 1, 0)} more than assumed overall, but this total is dominated by years 1–3, where the exposure is. Look at years 6–8 before concluding that every rate should go up.` },
    { id: 'w3', tier: 'F', type: 'multi', title: 'The ultimate cell and its credibility', prompt: () => `Pool policy years 6–8 into one ultimate cell. What is its lapse rate, and what credibility Z does it get under the limited-fluctuation standard of ${fmt(FULL_CRED)} lapses for full credibility? (rate as a percent to 2 decimals, Z to 3 decimals)`,
      fields: [['w3r', 'Ultimate lapse rate (%)', 0], ['w3z', 'Credibility Z', 1]], answer: i => [100 * U.rate, U.z][i], tol: 0.003,
      explain: () => `Pooled: ${fmt(U.L)} lapses ÷ ${fmt(U.E)} exposure = ${pct(U.rate, 2)}, below the ${pct(CUR.ult, 0)} assumption (A/E = ${fmt(U.L)} ÷ ${fmt(U.X)} = ${U.ae.toFixed(3)}). Z = √(${fmt(U.L)} ÷ ${fmt(FULL_CRED)}) = ${U.z.toFixed(3)}: real information, but not enough to throw the industry table away.` },
    { id: 'w4', tier: 'F', type: 'num', title: 'Credibility-weighted ultimate rate', prompt: () => `Blend the ultimate cell's A/E with the current assumption (A/E = 1) using your Z, then apply it to the ${pct(CUR.ult, 0)} ultimate assumption. What is the credibility-weighted ultimate lapse rate? (percent, 2 decimals)`,
      answer: () => 100 * U.cred, tol: 0.01,
      explain: () => `Blended A/E = ${U.z.toFixed(3)} × ${U.ae.toFixed(4)} + ${(1 - U.z).toFixed(3)} × 1 = ${(U.cred / CUR.ult).toFixed(4)}, so the rate is ${pct(CUR.ult, 0)} × ${(U.cred / CUR.ult).toFixed(4)} = ${pct(U.cred, 2)}. The raw ${pct(U.rate, 2)} is pulled ${(100 * (1 - U.z)).toFixed(0)}% of the way back toward ${pct(CUR.ult, 0)}. Rounded: ${pct(MODEL_U, 1)}.` },
    { id: 'w5', tier: 'F', type: 'bench', title: 'Build the select-and-ultimate vector', bench: 'lpStudy',
      prompt: () => `Credibility-weight each of policy years 1–${SELECT} on its own (same method as the ultimate cell, each against its own current rate), then enter the five select rates and your ultimate rate. The task completes when every rate is within 0.15 percentage points of its credibility-weighted value. Rounding to one decimal is fine.`,
      check: st => {
        const y = studyInputs(st);
        if (y.sel.some(v => v == null) || y.ult == null) return { ok: false, msg: 'Enter all six rates (years 1–5 and the ultimate) as percents, e.g. 8.5.' };
        const off = y.sel.map((v, i) => Math.abs(v - STUDY_TARGET.sel[i]) > 0.0015 ? `year ${i + 1}` : null).filter(Boolean);
        if (Math.abs(y.ult - STUDY_TARGET.ult) > 0.0015) off.push('the ultimate');
        if (off.length) return { ok: false, msg: `Not yet: check ${off.join(', ')}. For each year, Z = min(1, √(lapses ÷ ${fmt(FULL_CRED)})), blended A/E = Z × A/E + (1 − Z), and the rate = current rate × blended A/E.` };
        return { ok: true, msg: `Complete. Credibility-weighted select rates: ${SEL.map(c => pct(c.cred, 2)).join(', ')}; ultimate ${pct(U.cred, 2)}. Year 1 is fully credible (${fmt(D1.L)} lapses); year 5 gets Z = ${SEL[4].z.toFixed(2)}. Early lapses run well above the industry table and the ultimate runs below it: both cut profit on level term.` };
      } },
    { id: 'w6', tier: 'F', type: 'mcq', title: 'Meanwhile, on the whole life block', prompt: () => `Bluestem's whole life policies build a cash value and carry a surrender charge that grades from 10% of the cash value in year 1 to zero after year 10. A committee member asks why the company doesn't simply drop the surrender charge to look more customer-friendly. Which answer is best?`,
      options: [
        'The surrender charge is pure profit, so dropping it costs exactly the charges collected and nothing else.',
        'The surrender charge recovers acquisition costs the company has not yet earned back when a policy is surrendered early, and it discourages early surrenders. Without it, early surrenders would cause losses, and the premium (or cash values) would have to change to pay for them.',
        'Surrender charges exist to stop policyholders from ever surrendering, so they should never grade to zero.',
        'Surrender charges only matter for term insurance, where lapses are most common.'],
      correct: 1, explain: 'Permanent policies front-load acquisition costs just as term does, but a surrender pays out a cash value. The charge keeps the surrender value from exceeding what the policy has really earned while those costs are unrecovered, which protects persisting policyholders. Once costs are recovered (here after year 10) the charge disappears, and the main surrender risk becomes mass surrenders when interest rates spike.' },
    { id: 'w7', tier: 'F', type: 'num', title: 'Size the premium jump', prompt: () => `At the start of year 21 (age 60) the premium jumps from ${money(PREMIUM)} to the first ART premium in Exhibit 4. What is the premium jump ratio, ART premium ÷ level premium? (2 decimals) Then read the shock lapse for that jump from the industry study.`,
      answer: () => JUMP, tol: 0.006,
      explain: () => `ART₆₀ = ${POST.artLoad} × ${money(S)} × ${QX[60]} = ${m2(ART60)}; ${m2(ART60)} ÷ ${money(PREMIUM)} = ${JUMP.toFixed(2)}×, in the "2× to 4×" band, so assume a <b>${pct(MODEL_SHOCK, 0)}</b> shock lapse, double the ${pct(CUR.shock, 0)} in the current basis. Bluestem has no experience of its own at year 20, so the industry study is the only evidence.` },
    { id: 'w8', tier: 'F', type: 'bench', title: 'Re-test the profit', bench: 'lpProfit',
      prompt: () => `The bench projects a policy for 25 years and shows the PV profit at today's ${money(PREMIUM)} premium. It starts on the current basis. Switch to the study select rates, set the ultimate to your credibility-weighted rate and the shock to the industry figure, and watch the profit and the premium needed for a ${pct(TARGET, 0)} margin. The task completes when the bench shows the Study select rates, an ultimate within 0.15 points of ${pct(U.cred, 2)} and a ${pct(MODEL_SHOCK, 0)} shock (leave persister mortality at 100% for now).`,
      check: st => {
        const b = benchBasis(st);
        const okSel = st.lpBasis === 'study', okU = Math.abs(b.ult - U.cred) <= 0.0015, okS = Math.abs(b.shock - MODEL_SHOCK) < 0.025;
        if (!okSel || !okU || !okS) return { ok: false, msg: `Not yet: ${[!okSel && 'choose the Study select rates', !okU && `set the ultimate near ${pct(U.cred, 1)}`, !okS && `set the shock lapse to the study's ${pct(MODEL_SHOCK, 0)} (Exhibit 4)`].filter(Boolean).join('; ')}.` };
        const r = project(b);
        return { ok: true, msg: `Complete. On your basis PV profit per policy is ${m2(r.total)} (margin ${pct(r.margin, 1)}), down from ${m2(P_CUR.total)} (${pct(P_CUR.margin, 1)}) on the current basis. The premium for a ${pct(TARGET, 0)} margin rises from ${m2(G_CUR)} to ${m2(premiumFor(b))}${b.mp > 1.0001 ? ` (with persisters at ${fmt(b.mp * 100)}% of table)` : ''}. More early lapses waste acquisition cost, fewer late lapses remove lapse support, and a bigger shock removes the profitable ART years.` };
      } },
    { id: 'w9', tier: 'S', type: 'num', title: 'Who is left after the shock?', prompt: () => `Suppose the ${pct(MODEL_SHOCK, 0)} who lapse at the end of year 20 have ${pct(H, 0)} of table mortality, and the shock does not change the whole group's expected deaths. What is the mortality of the persisters, as a percent of the table? (nearest whole percent)`,
      answer: () => 100 * MODEL_MP, tol: 0.6,
      explain: () => `s·h + (1 − s)·m = 1 with s = ${MODEL_SHOCK} and h = ${H}: m = (1 − ${MODEL_SHOCK} × ${H}) ÷ (1 − ${MODEL_SHOCK}) = ${(1 - MODEL_SHOCK * H).toFixed(2)} ÷ ${(1 - MODEL_SHOCK).toFixed(2)} = ${MODEL_MP.toFixed(2)}, so <b>${fmt(100 * MODEL_MP)}%</b> of the table. The ART premium carries a ${pct(POST.artLoad - 1, 0)} loading over table mortality, which is not enough.` },
    { id: 'w10', tier: 'S', type: 'multi', title: 'Profit with anti-selection, and the price that works', prompt: () => `Keep your study basis on the bench and move persister mortality to your answer above. What is the PV profit per policy at ${money(PREMIUM)}, and what level premium gives the committee's ${pct(TARGET, 0)} margin? (dollars, to the nearest dollar)`,
      fields: [['w10p', `PV profit per policy at ${money(PREMIUM)} ($)`, 0], ['w10g', `Premium for a ${pct(TARGET, 0)} margin ($)`, 1]], answer: i => [P_AS.total, G_AS][i], tol: 1,
      explain: () => `With persisters at ${fmt(100 * MODEL_MP)}% of table, the post-level years turn from ${m2(P_STUDY.post)} to ${m2(P_AS.post)}, so PV profit falls to ${m2(P_AS.total)} (margin ${pct(P_AS.margin, 1)}). The premium for a ${pct(TARGET, 0)} margin is ${m2(G_AS)}, compared with ${m2(G_CUR)} on the current basis: Sales' ${money(PROPOSED_CUT)} would undercut the target by about ${money(G_AS - PROPOSED_CUT)} a policy a year.` },
    { id: 'w11', tier: 'F', type: 'pick', title: 'Lock your ultimate lapse rate', prompt: () => `Enter the ultimate annual lapse rate (percent, for policy years ${SELECT + 1}–19) you recommend Bluestem use to price and value the 20-year term, then lock it. Your select rates and shock assumption from the tasks go in your write-up. Locking opens the Debrief, which shows the next five years of experience and what your assumption would have done to the price.`, key: 'pick' },
  ],
  pickShow: st => pct(num(st.pick) / 100, 2) + ' a year ultimate lapse rate',
  pickHint: '% a year, e.g. 4.5',
  pickOk: st => isFinite(num(st.pick)) && num(st.pick) >= 0.5 && num(st.pick) <= 20,

  stages: [['Study', ['w1', 'w2']], ['Credibility', ['w3', 'w4']], ['Select & ultimate', ['w5', 'w6']], ['Shock & profit', ['w7', 'w8']], ['Anti-selection', ['w9', 'w10'], true], ['Decide', ['w11']]],

  hints: {
    w1: ['Rate = lapses ÷ exposure. Expected lapses = exposure × the assumed rate for that year.', () => `Year 1: ${fmt(D1.L)} ÷ ${fmt(D1.E)}. Expected: ${fmt(D1.E)} × ${CUR.sel[0]} = ${fmt(D1.X)}. A/E = actual ÷ expected.`],
    w2: ['Compute expected lapses for each year (exposure × that year\'s assumed rate), add them up, and divide total actual lapses by the total.', () => `Expected by year: ${STUDY.map(c => fmt(c.E * curRate(c.t), 1)).join(' + ')} = ${fmt(TOTAL.X, 1)}. Actual lapses total ${fmt(TOTAL.L)}.`],
    w3: ['Add the exposures and the lapses for years 6, 7 and 8, then divide. Credibility uses the number of lapses, not the exposure.', () => `Pooled: ${fmt(U.L)} lapses, ${fmt(U.E)} exposure. Z = min(1, √(${fmt(U.L)} ÷ ${fmt(FULL_CRED)})).`],
    w4: ['First the ultimate cell\'s A/E against the 5% assumption, then blend: Z × A/E + (1 − Z) × 1.', () => `A/E = ${fmt(U.L)} ÷ (${fmt(U.E)} × ${CUR.ult}) = ${U.ae.toFixed(4)}. Blended = ${U.z.toFixed(4)} × ${U.ae.toFixed(4)} + ${(1 - U.z).toFixed(4)}. Multiply by 5%.`],
    w5: ['Do each select year separately: A/E against its own current rate, Z from its own lapse count, then blend and scale. The workbook\'s columns E to I set this up row by row.',
      () => `Year 2: A/E = ${fmt(SEL[1].L)} ÷ ${fmt(SEL[1].X, 1)} = ${SEL[1].ae.toFixed(3)}, Z = √(${fmt(SEL[1].L)} ÷ ${fmt(FULL_CRED)}) = ${SEL[1].z.toFixed(3)}, rate = ${pct(CUR.sel[1], 0)} × (${SEL[1].z.toFixed(3)} × ${SEL[1].ae.toFixed(3)} + ${(1 - SEL[1].z).toFixed(3)}) = ${pct(SEL[1].cred, 2)}.`,
      () => `Credibility-weighted rates, rounded to 0.1 point: years 1–5 ${MODEL_SEL.map(x => pct(x, 1)).join(', ')}; ultimate ${pct(MODEL_U, 1)}.<br>${setBtn({ lpS1: '11.0', lpS2: '8.5', lpS3: '6.7', lpS4: '5.6', lpS5: '5.2', lpU: '4.7' })}`],
    w6: ['What did the company spend in the first year of a whole life policy, and when does it expect to earn it back?', 'If a policyholder surrenders in year 2 and receives the full cash value, who pays for the unrecovered commission?'],
    w7: ['The first ART premium is in Exhibit 4 (age 60). Divide it by the level premium.', () => `${m2(ART60)} ÷ ${money(PREMIUM)}. Then find the band in the industry study that contains the ratio.`],
    w8: ['Click "Study" for the select rates, then move the ultimate slider to about 4.7% and the shock slider to the band from the previous task.',
      'Watch the "Where the PV profit comes from" chart: which period loses the most when the shock rises?',
      () => `The study basis: Study select rates, ultimate ${pct(MODEL_U, 1)}, shock ${pct(MODEL_SHOCK, 0)}, persisters at table mortality.<br>${setBtn({ lpBasis: 'study', lpUlt: String(MODEL_U * 100), lpShock: String(MODEL_SHOCK * 100), lpMp: '100' }, 'Set the study basis')}`],
    w9: ['Write the whole group\'s mortality as a weighted average of the lapsers\' and the persisters\' mortality, weighted by the share in each group, and set it equal to 1 (the table).', () => `${MODEL_SHOCK} × ${H} + ${(1 - MODEL_SHOCK).toFixed(1)} × m = 1. Solve for m.`],
    w10: [() => `On the bench, keep Study / ${pct(MODEL_U, 1)} / ${pct(MODEL_SHOCK, 0)} and move persister mortality to ${fmt(100 * MODEL_MP)}%. Read the PV profit and the premium for a ${pct(TARGET, 0)} margin.`,
      () => `PV profit is linear in the premium G: profit(G) = profit(0) + G × slope. Solve profit(G) = ${TARGET} × G × ä, where ä is the APV of $1 of level premium on this basis (${P_AS.annPV.toFixed(4)}).<br>${setBtn({ lpBasis: 'study', lpUlt: String(MODEL_U * 100), lpShock: String(MODEL_SHOCK * 100), lpMp: String(Math.round(MODEL_MP * 100)) }, 'Set the bench to this basis')}`],
  },

  model: () => `<h3>Model solution</h3><div class="prose">
    <p><b>The study.</b> Year 1 lapses ran at ${pct(D1.rate, 2)} against ${pct(CUR.sel[0], 0)} assumed (A/E ${D1.ae.toFixed(3)}). Across years 1–8 the A/E is ${TOTAL.ae.toFixed(3)}, but that total hides the shape: years 1–5 run above the industry table and the pooled ultimate cell (years 6–8) runs below it, ${pct(U.rate, 2)} against ${pct(CUR.ult, 0)} (A/E ${U.ae.toFixed(3)}).</p>
    <p><b>Credibility.</b> With full credibility at ${fmt(FULL_CRED)} lapses, Z ranges from 1.00 (year 1) to ${SEL[4].z.toFixed(2)} (year 5); the ultimate cell gets Z = ${U.z.toFixed(3)}. Credibility-weighted rates: years 1–5 ${SEL.map(c => pct(c.cred, 2)).join(', ')}; ultimate <b>${pct(U.cred, 2)}</b>, rounded to <b>${pct(MODEL_U, 1)}</b>.</p>
    <p><b>Shock and anti-selection.</b> The first ART premium is ${m2(ART60)}, a ${JUMP.toFixed(2)}× jump, so the industry study gives a ${pct(MODEL_SHOCK, 0)} shock (not ${pct(CUR.shock, 0)}). If shock lapsers run at ${pct(H, 0)} of table, persisters run at ${fmt(100 * MODEL_MP)}%.</p>
    <p><b>Profit.</b> At ${money(PREMIUM)}: PV profit per policy ${m2(P_CUR.total)} on the current basis, ${m2(P_STUDY.total)} on the study basis, ${m2(P_AS.total)} with anti-selection. The premium for a ${pct(TARGET, 0)} margin rises from ${m2(G_CUR)} to ${m2(G_STUDY)} and then ${m2(G_AS)}.</p>
    <p><b>Recommendation.</b> Adopt the credibility-weighted select rates, a <b>${pct(MODEL_U, 1)}</b> ultimate, a ${pct(MODEL_SHOCK, 0)} shock with persisters at ${fmt(100 * MODEL_MP)}% of table, and do not cut below about ${money(Math.ceil(G_AS / 5) * 5)}. Re-run the study every year (the ultimate cell gains credibility fast), split it by premium mode, and treat the shock assumption as the biggest unknown: Bluestem won't see its own year-20 experience for 12 years.</p></div>`,

  debrief(st) {
    const u = num(st.pick) / 100, emU = EM_ULT.rate;
    const cands = [['Current basis', BASES.current], ['Raw study ultimate', { ...BASES.studyAS, ult: U.rate }], ['Model recommendation', BASES.studyAS], ['Your ultimate', pickBasis(u)]];
    const rows = cands.map(([l, b]) => { const g = premiumFor(b); const tr = project({ ...B_TRUE, G: g }); return { l, b, ult: b.ult, ae: EM_ULT.L / (EM_ULT.E * b.ult), g, tm: tr.margin, tp: tr.total, exp: project({ ...b, G: PREMIUM }).total }; });
    const mine = rows[3], diff = u - emU;
    const verdict = Math.abs(diff) <= 0.0025 ? `Your ${pct(u, 2)} is within a quarter point of the ${pct(emU, 2)} that emerged. Priced on your basis, the target premium would be ${m2(mine.g)}, and on the emerged experience that premium earns a ${pct(mine.tm, 1)} margin against the ${pct(TARGET, 0)} target.`
      : diff > 0 ? `Your ${pct(u, 2)} assumed more ultimate lapses than the ${pct(emU, 2)} that emerged. Because 20-year term is lapse-supported, that overstates profit: priced on your basis the premium would be ${m2(mine.g)}, and on the emerged experience it earns a ${pct(mine.tm, 1)} margin instead of ${pct(TARGET, 0)}.`
        : `Your ${pct(u, 2)} assumed fewer ultimate lapses than the ${pct(emU, 2)} that emerged. That is the conservative direction for lapse-supported term: priced on your basis the premium would be ${m2(mine.g)}, which earns ${pct(mine.tm, 1)} on the emerged experience. Safe, but every point of excess margin is price a competitor can undercut.`;
    // Emerged rates by policy year vs the model vector and yours
    const yrs = EMERGED.map(e => e.t);
    const chart = lineChart([
      { v: EMERGED.map(e => e.L / e.E), c: 'var(--chart-3)', w: 2.4, label: 'Emerged' },
      { v: yrs.map(t => modelVec(t)), c: 'var(--chart-muted)', w: 1.8, label: 'Model' },
      { v: yrs.map(t => t <= SELECT ? MODEL_SEL[t - 1] : u), c: 'var(--chart-1)', w: 2.4, dash: true, label: 'Yours' }], { x: yrs.map(t => 'yr ' + t), yfmt: v => pct(v, 0), aria: 'Emerged lapse rates by policy year versus the model and your assumption', h: 220, min: 0 });
    // Seeded re-runs of the original ultimate cell at the emerged rate
    const sm = sim(), raws = sm.map(s => s.raw), creds = sm.map(s => s.cred);
    const within = a => a.filter(x => Math.abs(x - emU) <= 0.0025).length / a.length;
    const rmse = a => Math.sqrt(a.reduce((s, x) => s + (x - emU) ** 2, 0) / a.length);
    const lo = 0.035, wdt = 0.0015, nb = 14;
    const bins = Array.from({ length: nb }, (_, k) => ({ a: lo + k * wdt, raw: 0, cred: 0 }));
    const put = (x, key) => { const k = Math.floor((x - lo) / wdt); if (k >= 0 && k < nb) bins[k][key]++; };
    raws.forEach(x => put(x, 'raw')); creds.forEach(x => put(x, 'cred'));
    const hist = key => columnChart(bins.map((b, k) => ({ l: k % 3 === 0 ? pct(b.a + wdt / 2, 1) : '', v: b[key], c: Math.abs(b.a + wdt / 2 - emU) <= 0.0025 ? 'var(--chart-1)' : 'var(--chart-muted)' })), { yfmt: x => fmt(x), aria: `Distribution of the ${key === 'raw' ? 'raw' : 'credibility-weighted'} ultimate rate over 600 simulated studies`, h: 180 });
    const pctile = creds.filter(x => x <= u).length / creds.length;
    // Profit at today's premium by ultimate rate, on the emerged select rates and the study shock
    const ults = []; for (let k = 20; k <= 80; k++) ults.push(k / 10);
    const pcurve = ults.map(x => project({ ...B_TRUE, ult: x / 100 }).total);
    const markAt = x => { const at = Math.round(x * 1000) - 20; return ults.map((_, k) => k === at ? pcurve[k] : null); };
    return `<div class="stack-lg">
      <div class="kpis">
        <div class="kpi hero"><div class="l">Ultimate rate that emerged (years 6–10)</div><div class="v">${pct(emU, 2)}</div></div>
        <div class="kpi"><div class="l">Your ultimate rate</div><div class="v">${pct(u, 2)}</div></div>
        <div class="kpi"><div class="l">A/E against your rate, next 5 years</div><div class="v">${mine.ae.toFixed(3)}</div></div>
        <div class="kpi"><div class="l">True margin at the premium your basis sets</div><div class="v" style="color:${mine.tm >= TARGET - 0.005 ? 'var(--good)' : 'var(--bad)'}">${pct(mine.tm, 1)}</div></div>
      </div>
      <div class="callout"><b>What emerged.</b> Over the next five years Bluestem saw ${fmt(EM_ULT.L)} lapses on ${fmt(EM_ULT.E)} policies in years 6–10, a rate of ${pct(emU, 2)}, close to the credibility-weighted ${pct(U.cred, 2)} and well below the industry ${pct(CUR.ult, 0)}. Early-duration rates stayed high (year 1: ${pct(EM_SEL[0], 2)}). ${verdict}</div>
      <div class="tblwrap"><table><thead><tr><th>Basis</th><th>Ultimate rate</th><th>A/E, years 6–10 emerged</th><th>Premium for a ${pct(TARGET, 0)} margin</th><th>True margin at that premium</th><th>True PV profit per policy at that premium</th></tr></thead><tbody>
        ${rows.map(r => `<tr${r.l === 'Your ultimate' ? ' class="total"' : ''}><td>${r.l}</td><td class="num">${pct(r.ult, 2)}</td><td class="num">${r.ae.toFixed(3)}</td><td class="num">${m2(r.g)}</td><td class="num">${pct(r.tm, 1)}</td><td class="num">${m2(r.tp)}</td></tr>`).join('')}</tbody></table></div>
      <p class="cap">"True" uses the emerged select and ultimate rates, the ${pct(MODEL_SHOCK, 0)} shock and persisters at ${fmt(100 * MODEL_MP)}% of table (the level period has not ended yet, so those two are still assumptions). The current basis also differs in its select rates and its ${pct(CUR.shock, 0)} shock. Cutting to ${money(PROPOSED_CUT)} as Sales proposed would have earned about ${pct(trueMargin(PROPOSED_CUT), 1)}.</p>
      <div class="grid-2">
        <div class="card"><h3 style="margin-bottom:6px">Emerged lapse rates by policy year</h3><p class="small muted" style="margin:0 0 6px">Next five years (solid) vs. the model vector and yours (your select years use the model's)</p>${chart}
          <div class="tblwrap"><table><thead><tr><th>Year</th><th>Exposure</th><th>Lapses</th><th>Rate</th><th>Model</th><th>A/E vs model</th></tr></thead><tbody>
          ${EMERGED.map(e => `<tr><td>${e.t}</td><td class="num">${fmt(e.E)}</td><td class="num">${fmt(e.L)}</td><td class="num">${pct(e.L / e.E, 2)}</td><td class="num">${pct(modelVec(e.t), 1)}</td><td class="num">${(e.L / (e.E * modelVec(e.t))).toFixed(3)}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h3 style="margin-bottom:6px">PV profit per policy at ${money(PREMIUM)} by ultimate rate</h3><p class="small muted" style="margin:0 0 6px">On the emerged select rates, ${pct(MODEL_SHOCK, 0)} shock, persisters at ${fmt(100 * MODEL_MP)}%</p>
          ${lineChart([{ v: pcurve, c: 'var(--chart-1)', w: 2.2, dot: false }, { v: markAt(emU), c: 'var(--chart-3)', w: 2, label: 'Emerged' }, { v: markAt(Math.min(0.08, Math.max(0.02, u))), c: 'var(--chart-4)', w: 2, label: 'Yours' }], { x: ults.map(x => Number.isInteger(x) ? x + '%' : ''), yfmt: v => '$' + fmt(v), aria: 'PV profit per policy by ultimate lapse rate, with the emerged rate and yours marked', h: 220 })}
          <p class="cap">Each point of ultimate lapse is worth about ${money((project({ ...B_TRUE, ult: 0.06 }).total - project({ ...B_TRUE, ult: 0.04 }).total) / 2)} of PV profit per policy. Assuming too many late lapses is the aggressive direction.</p></div>
      </div>
      <div class="card"><h3 style="margin-bottom:6px">Could the study have been fooled? 600 seeded re-runs</h3>
        <p class="small muted" style="margin:0 0 8px">We re-drew the ultimate cell's ${fmt(U.E)} policies 600 times at the emerged ${pct(emU, 2)} rate (same seed for everyone) and applied the case's method each time. Highlighted columns are within ±0.25 points of the truth.</p>
        <div class="grid-2"><div><b class="small">Raw rate (lapses ÷ exposure)</b>${hist('raw')}<p class="cap">Within ±0.25 points: ${pct(within(raws), 0)}. Root mean square error ${(100 * rmse(raws)).toFixed(2)} points.</p></div>
          <div><b class="small">Credibility-weighted rate</b>${hist('cred')}<p class="cap">Within ±0.25 points: ${pct(within(creds), 0)}. Root mean square error ${(100 * rmse(creds)).toFixed(2)} points. Your ${pct(u, 2)} sits at the ${fmt(100 * pctile)}th percentile of these estimates.</p></div></div>
        <p class="small" style="margin:8px 0 0">Credibility trades a little bias (it leans toward the ${pct(CUR.ult, 0)} industry rate) for less noise. With only ${fmt(U.L)} lapses behind the ultimate cell, that trade is worth making; as the block ages and the cell passes ${fmt(FULL_CRED)} lapses, Bluestem's own data takes over.</p></div>
      <div class="card">${this.model()}</div></div>`;
  },

  modelSummary: `**Recommendation:** Price and value the 20-year term with a **${pct(MODEL_U, 1)} ultimate annual lapse rate** (years ${SELECT + 1}–19), higher select rates in years 1–5 (${MODEL_SEL.map(x => pct(x, 1)).join(', ')}), and a ${pct(MODEL_SHOCK, 0)} shock lapse at the end of the level period. On that basis, do not cut the premium below about ${money(Math.ceil(G_AS / 5) * 5)}, not the ${money(PROPOSED_CUT)} Sales proposed.

**How we got there:** Eight years of Bluestem experience (${fmt(TOTAL.L)} lapses on ${fmt(TOTAL.E)} policy-years) run at ${TOTAL.ae.toFixed(2)} times the current assumption overall, but the shape matters more than the total. Year-1 lapses were ${pct(D1.rate, 1)} against ${pct(CUR.sel[0], 0)} assumed, while years 6–8 ran at ${pct(U.rate, 2)} against ${pct(CUR.ult, 0)}. With full credibility at ${fmt(FULL_CRED)} lapses, the ultimate cell (${fmt(U.L)} lapses) gets ${pct(U.z, 0)} weight, giving ${pct(U.cred, 2)}. The level premium jumps ${JUMP.toFixed(1)}× to ART at year 21, so the industry study gives a ${pct(MODEL_SHOCK, 0)} shock, double the current ${pct(CUR.shock, 0)}.

**Why it matters:** Level term is lapse-supported. More early lapses waste acquisition costs, and fewer late lapses mean more policies reach the years when claims exceed the premium. At ${money(PREMIUM)} the PV profit per policy falls from ${m2(P_CUR.total)} on the current basis to ${m2(P_STUDY.total)} on the study basis. If the healthiest lives lapse at the shock (persisters at about ${fmt(100 * MODEL_MP)}% of table), it falls to ${m2(P_AS.total)}, and the premium for a ${pct(TARGET, 0)} margin is ${m2(G_AS)} instead of ${m2(G_CUR)}.

**Risks:** The shock assumption rests on industry data; Bluestem has no year-20 experience until the first issue year gets there. Monthly-mode policies lapse more (${pct(MODE[1].L / MODE[1].E, 1)} vs ${pct(MODE[0].L / MODE[0].E, 1)}), so a shift in mode mix moves the total. A competitor re-underwriting our healthy policyholders would raise lapses and worsen persisting mortality at the same time.

**Next steps:** re-run the study annually and by premium mode, track mortality A/E on persisters after any lapse wave, and revisit the price once the ultimate cell is fully credible.`,

  judgeBank: [
    ['Your overall A/E is 1.20. Why are you lowering the ultimate lapse rate?', 'The total is dominated by years 1–3, where most of the exposure is and where lapses run well above the table. Years 6–8 run below it (A/E about 0.90). The assumption is a vector by duration, so each part is set from its own cells.'],
    ['Why not just use the raw 4.51% for the ultimate?', 'Only 408 lapses back it: Z = 0.61 against a 1,082-lapse standard. The credibility-weighted 4.70% leans toward the industry table to limit noise. The raw rate has a standard error of about 0.22 points; credibility trades a little bias for less variance.'],
    ['Are lower lapses good or bad news for Bluestem?', 'For level term, fewer late lapses are bad: the product is lapse-supported, because policies that stay reach the years when claims exceed the level premium. More early lapses are also bad, because acquisition costs are lost. Both moves cut profit here.'],
    ['Where does the 60% shock lapse come from, and how confident are you?', 'An industry post-level-term study banded by premium jump; ours is 2.6×. Bluestem has no year-20 experience, so it is the least certain assumption. Shows a sensitivity (for example 40% and 75%) and plans to monitor the first cohorts closely.'],
    ['What is anti-selective lapsation and how did you allow for it?', 'Healthy lives lapse at the jump because they can buy cheaper cover; persisters are worse risks. Using lapsers at 60% of table and conserving total deaths gives persisters at 160% of table, which turns the ART years from a profit into a loss.'],
    ['Should Sales get its price cut?', 'Not to $675. That price only earns the 5% target on the old lapse basis. The study basis with anti-selection needs about $707. A smaller cut could work, or a cut paired with a lower commission, but the committee should see the margin at each price.'],
    ['Why does premium mode matter?', 'Monthly bank-draft payers lapse more (8.6% vs 6.2%). The mode mix differs by duration, so part of the gap is a duration effect, but if new sales shift toward monthly, the overall lapse rate rises even if behavior doesn\'t change. A mode-specific study would fix this.'],
    ['How would a permanent product change this analysis?', 'A surrender pays out a cash value, so the lapse cost depends on cash value versus reserve and on unrecovered acquisition cost. Surrender charges protect early on; later the main risk is mass surrender when interest rates rise.'],
  ],

  context(st) {
    return `CASE: Bluestem Mutual Life (fictional), lapse study on its 20-year level term block (issue age 40, $250,000, premium $${PREMIUM}/yr priced with no lapses; ART to age 65 after year 20 at ${POST.artLoad} x S x q). Illustrative data, policy years 1-8: ${STUDY.map(c => `yr${c.t} E=${c.E} L=${c.L}`).join('; ')}. Current assumption (industry table): years 1-5 ${CUR.sel.join(', ')}, ultimate ${CUR.ult}, shock ${CUR.shock}. Full credibility 1,082 lapses, Z = sqrt(n/1082), blended A/E with complement 1. Industry PLT study: jump 2-4x -> 60% shock; lapsers at 60% of table mortality. Mortality and expenses as in The Mortality Table (50% first-year, 5% renewal, $200 issue, $40/yr, 5% interest). Sales proposes cutting to $${PROPOSED_CUT}.
Correct analysis: year-1 rate ${pct(D1.rate, 2)}, A/E ${D1.ae.toFixed(3)}; overall A/E ${TOTAL.ae.toFixed(3)}; ultimate (yrs 6-8) ${pct(U.rate, 2)}, Z ${U.z.toFixed(3)}, credibility-weighted ${pct(U.cred, 2)} (model ${pct(MODEL_U, 1)}); select ${SEL.map(c => pct(c.cred, 2)).join(', ')}; jump ${JUMP.toFixed(2)}x, shock ${pct(MODEL_SHOCK, 0)}; persister mortality ${fmt(100 * MODEL_MP)}%. PV profit at $${PREMIUM}: current basis ${m2(P_CUR.total)}, study ${m2(P_STUDY.total)}, with anti-selection ${m2(P_AS.total)}; premium for 5% margin ${m2(G_CUR)} (current) vs ${m2(G_AS)} (study + anti-selection).
STUDENT WORK: year-1 rate ${st.w1r || '?'}%, A/E ${st.w1a || '?'}; overall A/E ${st.ans?.w2 || '?'}; ultimate rate ${st.w3r || '?'}%, Z ${st.w3z || '?'}; credibility-weighted ultimate ${st.ans?.w4 || '?'}%; select rates ${['lpS1', 'lpS2', 'lpS3', 'lpS4', 'lpS5'].map(k => st[k] || '?').join(', ')}; jump ratio ${st.ans?.w7 || '?'}; persister mortality ${st.ans?.w9 || '?'}%; PV profit with anti-selection ${st.w10p || '?'}, premium for 5% margin ${st.w10g || '?'}; recommended ultimate lapse rate ${st.pick ? st.pick + '%' : 'not yet selected'}.`;
  },

  workbook: {
    inputs: ['E11:I19', 'G20', 'J11:J15', 'J19', 'B28:B29', 'B31'],
    cols: { A: 300, B: 110, C: 100, D: 120, E: 150, F: 150, G: 130, H: 150, I: 190, J: 170 },
    formats: { 'B8': 'int', 'B11:C20': 'int', 'D11:D19': 'pct1', 'E11:E20': 'pct2', 'F11:F20': 'dec1', 'G11:G20': 'dec3', 'H11:H19': 'dec3', 'I11:I19': 'pct2', 'J11:J19': 'pct1', 'B23:B24': 'money0', 'B25': 'dec6', 'B26': 'dec2', 'B27': 'money2', 'B28': 'dec3', 'B29:B30': 'pct0', 'B31': 'dec3' },
    checks: [
      { cell: 'E11', label: 'Year-1 lapse rate', answer: D1.rate, tol: 5e-6 },
      { cell: 'G11', label: 'Year-1 A/E', answer: D1.ae, tol: 5e-5 },
      { cell: 'G20', label: 'Overall A/E, years 1–8', answer: TOTAL.ae, tol: 5e-5 },
      { cell: 'E19', label: 'Ultimate rate, years 6–8', answer: U.rate, tol: 5e-6 },
      { cell: 'H19', label: 'Credibility Z, ultimate', answer: U.z, tol: 5e-5 },
      { cell: 'I19', label: 'Credibility-weighted ultimate', answer: U.cred, tol: 5e-6 },
      { cell: 'I13', label: 'Credibility-weighted year 3', answer: SEL[2].cred, tol: 5e-6 },
      { cell: 'B28', label: 'Premium jump ratio', answer: JUMP, tol: 5e-4 },
      { cell: 'B31', label: 'Persister mortality multiplier', answer: MODEL_MP, tol: 5e-4 },
    ],
    links: [
      { cell: 'E11', path: 'w1r', scale: 0.01 }, { cell: 'G11', path: 'w1a' }, { cell: 'G20', path: 'ans.w2' },
      { cell: 'E19', path: 'w3r', scale: 0.01 }, { cell: 'H19', path: 'w3z' }, { cell: 'I19', path: 'ans.w4', scale: 0.01 },
      { cell: 'J11', path: 'lpS1', scale: 0.01 }, { cell: 'J12', path: 'lpS2', scale: 0.01 }, { cell: 'J13', path: 'lpS3', scale: 0.01 },
      { cell: 'J14', path: 'lpS4', scale: 0.01 }, { cell: 'J15', path: 'lpS5', scale: 0.01 }, { cell: 'J19', path: 'lpU', scale: 0.01 },
      { cell: 'B28', path: 'ans.w7' }, { cell: 'B29', path: 'lpShock', scale: 0.01 }, { cell: 'B31', path: 'ans.w9', scale: 0.01 },
    ],
  },
  csv() {
    const r = [];
    r.push(['OpenActuary | Walking Away (Bluestem Mutual Life 20-year term lapse study) | illustrative data']);
    r.push(['HOW TO USE: yellow cells marked YOUR FORMULA / YOUR INPUT are blank. Fill row 11 of each column, then drag the fill handle down to row 19. The checks compare with the model answers.']);
    r.push(['STEP 1: Actual rate E = C/B. Expected lapses F = B*D. A/E G = C/F. Row 19 pools years 6-8 (its exposure and lapses are sums); fill the same formulas there. Total A/E in G20 = C20/F20.']);
    r.push(['STEP 2: Credibility Z in H = MIN(1,SQRT(C/$B$8)), using the number of lapses. Credibility-weighted rate I = D*(H*G+1-H).']);
    r.push(['STEP 3: In column J type the select rates (years 1-5) and ultimate (row 19) you recommend, e.g. rounded column I.']);
    r.push(['STEP 4: Shock lapse. B28 = B27/B23 (premium jump). Look up the shock in Exhibit 4 for B29. Stretch: B31 = (1-B29*B30)/(1-B29), the persister mortality multiplier.']);
    r.push([]);
    r.push(['Full-credibility standard (lapses)', FULL_CRED]);
    r.push([]);
    r.push(['Policy year', 'Exposure', 'Actual lapses', 'Current assumption', 'Actual rate (YOUR FORMULA = C/B)', 'Expected lapses (YOUR FORMULA = B*D)', 'A/E (YOUR FORMULA = C/F)', 'Credibility Z (YOUR FORMULA)', 'Credibility-weighted rate (YOUR FORMULA)', 'Your selected rate (YOUR INPUT)']);
    STUDY.forEach(c => r.push([c.t, c.E, c.L, curRate(c.t), '', '', '', '', '', '']));
    r.push(['Ultimate: years 6-8 pooled', '=SUM(B16:B18)', '=SUM(C16:C18)', CUR.ult, '', '', '', '', '', '']);
    r.push(['Total, years 1-8', '=SUM(B11:B18)', '=SUM(C11:C18)', '', '=C20/B20', '=SUM(F11:F18)', '']);
    r.push([]);
    r.push(['End of the level period']);
    r.push(['Level annual premium ($)', PREMIUM]);
    r.push(['Death benefit ($)', S]);
    r.push(['Table q60', QX[60]]);
    r.push(['ART loading on table mortality', POST.artLoad]);
    r.push(['First ART premium at age 60 = loading x S x q60', '=B26*B24*B25']);
    r.push(['Premium jump ratio (YOUR FORMULA = B27/B23)', '']);
    r.push(['Shock lapse from the industry study (YOUR INPUT)', '']);
    r.push(['Lapsers\' mortality, share of table', H]);
    r.push(['Persister mortality multiplier (YOUR FORMULA = (1-B29*B30)/(1-B29))', '']);
    return r;
  },
};
