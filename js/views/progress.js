// My progress: everything saved in this browser, in one dashboard. Also export / import / reset.
import { esc, icon, pct, fmt, toast } from '../util.js';
import { ring, animateRings, lineChart, barChart } from '../ui/charts.js';
import { countUp, reveal } from '../ui/motion.js';
import { showModal, closeModal } from '../ui/modal.js';
import { CASES } from '../cases/registry.js';
import { loadState, progressOf, LINES } from '../cases/engine.js';
import { terms } from '../ui/glossary.js';
import * as store from '../progress.js';

export const title = 'My progress';

// Exam P topics and quiz subtopic labels come from the registry (data/exams.js).
import { loadExam, subtopicLabels, liveExams } from '../../data/exams.js';
import { loadAllTracks } from '../../data/skills/tracks.js';
import { clearRecordings } from '../ui/answer-capture.js';

export async function render(el) {
  const learn = store.load('learn', { done: {} });
  const quiz = store.load('quiz', { history: [], missed: {}, best: 0 });
  const practice = store.load('practice', { attempts: 0, correct: 0, streak: 0, bestStreak: 0, byTemplate: {} });
  const flash = store.load('flash', { known: {} });
  const interview = store.load('interview', { sessions: 0, practiced: {}, flagged: {} });
  const skills = store.load('skills', { done: {} });
  const tracks = (await loadAllTracks()).filter(Boolean);
  const skillRows = tracks.map(t => { const steps = t.lessons.flatMap(l => l.steps); return { t, n: steps.length, d: steps.filter(s => (skills.done || {})[s.id]).length }; });
  const EXS = liveExams(); const byExam = await Promise.all(EXS.map(e => loadExam(e.id)));
  const PT = byExam.flat(); const TOPICS = subtopicLabels(PT);
  const done = learn.done || {};
  const perTopic = PT.map(t => ({ t, n: t.steps.length, d: t.steps.filter(s => done[s.id]).length }));
  const total = perTopic.reduce((a, x) => a + x.n, 0);
  const lessonDone = perTopic.reduce((a, x) => a + x.d, 0);
  const cases = CASES.map(def => ({ def, p: progressOf(def, loadState(def)) }));
  const casesDone = cases.filter(c => c.p.locked).length;
  const hist = quiz.history || [];
  const lastQuiz = hist[hist.length - 1];
  const topicAgg = {};
  hist.forEach(h => Object.entries(h.byTopic || {}).forEach(([t, [r, n]]) => { topicAgg[t] = topicAgg[t] || [0, 0]; topicAgg[t][0] += r; topicAgg[t][1] += n; }));
  const nTerms = terms().length, known = Object.values(flash.known || {}).filter(Boolean).length;
  const resetBtn = (key, label) => `<button type="button" class="btn sm quiet dash-reset" data-reset="${esc(key)}" title="${esc(label)}" aria-label="${esc(label)}">${icon('refresh')} Reset</button>`;
  const anything = skillRows.some(x => x.d) || lessonDone || hist.length || practice.attempts || cases.some(c => c.p.started) || known || interview.sessions;

  el.innerHTML = `<div class="container">
    <header class="page-head"><div class="eyebrow">Saved in this browser</div><h1>My progress</h1>
      <p class="lede">Everything here lives on this device only. Export it to keep a backup or move to another computer.</p></header>
    ${!store.persistent() ? `<div class="callout warn" style="margin-bottom:20px"><b>Storage is blocked in this browser.</b> Your progress will be lost when you close the tab. Use Export to save a copy.</div>` : ''}
    ${!anything ? `<div class="lockbox" style="margin-bottom:24px"><h3>Nothing here yet</h3><p>Start the lesson, take a quiz or open a case, and your progress shows up here.</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/learn">Start Exam P</a><a class="btn ghost" href="#/cases">Open a case</a></div></div>` : ''}

    <div class="dash-kpis kpis">
      <div class="kpi hero"><div class="l">Lesson steps done</div><div class="v"><span data-count="${lessonDone}">${lessonDone}</span>${total ? `<span class="muted small"> / ${total}</span>` : ''}</div></div>
      <div class="kpi"><div class="l">Best quiz score</div><div class="v">${hist.length ? pct(quiz.best > 1 ? quiz.best / 100 : quiz.best, 0) : '—'}</div></div>
      <div class="kpi"><div class="l">Generator accuracy</div><div class="v">${practice.attempts ? pct(practice.correct / practice.attempts, 0) : '—'}</div></div>
      <div class="kpi"><div class="l">Cases completed</div><div class="v"><span data-count="${casesDone}">${casesDone}</span><span class="muted small"> / ${CASES.length}</span></div></div>
    </div>

    <div class="dash-grid">
      <section class="card dash-card" data-reveal>
        <div class="row between"><h3>${icon('book')} Exam lessons</h3><a class="btn sm quiet" href="#/learn">Open ${icon('arrow')}</a></div>
        ${EXS.map(ex => { const rows = perTopic.filter(x => x.t.examId === ex.id), d = rows.reduce((a, x) => a + x.d, 0);
          return `<div class="row between dash-sub"><span class="eyebrow">${esc(ex.name)}</span>${d ? resetBtn('lessons:' + ex.id, `Reset ${ex.name} lessons`) : ''}</div>
          <div class="dash-topics">${rows.map(({ t, n, d }) => `<a class="dash-topic" href="#/learn/${t.examId}/${t.id}">${ring(n ? d / n : 0, { size: 64, label: `${d}/${n}`, done: n && d >= n })}<span><b>${esc(t.short)}</b><span class="tiny muted">${d >= n ? 'Complete' : d ? 'In progress' : 'Not started'}</span></span></a>`).join('')}</div>`; }).join('')}
        <div class="flash-row"><span class="small"><b>${known}</b> of ${nTerms} glossary terms marked known</span><div class="bar"><i style="width:${nTerms ? Math.round(100 * known / nTerms) : 0}%"></i></div><a class="small" href="#/learn/glossary">Flashcards →</a>${known ? resetBtn('flash', 'Reset flashcards') : ''}</div>
      </section>

      <section class="card dash-card" data-reveal>
        <div class="row between"><h3>${icon('quiz')} Practice quiz</h3><span class="row dash-acts">${hist.length || Object.keys(quiz.missed || {}).length ? resetBtn('quiz', 'Reset quiz history') : ''}<a class="btn sm quiet" href="#/practice/quiz">Take a quiz ${icon('arrow')}</a></span></div>
        ${hist.length ? `<p class="small muted" style="margin:6px 0 0">${hist.length} attempt${hist.length > 1 ? 's' : ''} · last: ${lastQuiz.score}/${lastQuiz.total} · ${Object.keys(quiz.missed || {}).length} question${Object.keys(quiz.missed || {}).length === 1 ? '' : 's'} to review</p>
          ${hist.length > 1 ? lineChart([{ v: hist.slice(-12).map(h => h.total ? h.score / h.total : null), c: 'var(--chart-1)', area: true, w: 2.4 }], { x: hist.slice(-12).map((_, i) => '#' + (Math.max(0, hist.length - 12) + i + 1)), yfmt: v => Math.round(v * 100) + '%', min: 0, max: 1, aria: 'Quiz scores over time', h: 180, ticks: 4 }) : ''}
          ${Object.keys(topicAgg).length ? `<h4 style="margin:10px 0 4px">Accuracy by topic</h4>${barChart(Object.entries(topicAgg).map(([t, [r, n]]) => ({ l: TOPICS[t] || t, v: n ? r / n : 0, c: n && r / n >= 0.7 ? 'var(--chart-4)' : 'var(--chart-3)' })), { fmt: v => pct(v, 0), aria: 'Quiz accuracy by topic', labelW: 210 })}` : ''}`
          : `<p class="small muted">No quizzes yet. Ten questions takes about 20 minutes.</p>`}
      </section>

      <section class="card dash-card" data-reveal>
        <div class="row between"><h3>${icon('dice')} Problem generator</h3><span class="row dash-acts">${practice.attempts ? resetBtn('practice', 'Reset problem generator stats') : ''}<a class="btn sm quiet" href="#/practice">Practice ${icon('arrow')}</a></span></div>
        ${practice.attempts ? `<div class="mini-stats"><div><b>${fmt(practice.attempts)}</b><span>problems</span></div><div><b>${pct(practice.correct / practice.attempts, 0)}</b><span>correct</span></div><div><b>${practice.bestStreak || 0}</b><span>best streak</span></div></div>` : `<p class="small muted">Fresh problems every time, with worked solutions.</p>`}
      </section>

      <section class="card dash-card" data-reveal>
        <div class="row between"><h3>${icon('mic')} Interview coach</h3><span class="row dash-acts">${resetBtn('interview', 'Reset interview coach')}<a class="btn sm quiet" href="#/careers/interview">Practice ${icon('arrow')}</a></span></div>
        ${interview.sessions || Object.keys(interview.practiced || {}).length ? `<div class="mini-stats"><div><b>${interview.sessions || 0}</b><span>mock interviews</span></div><div><b>${Object.keys(interview.practiced || {}).length}</b><span>questions practiced</span></div><div><b>${Object.values(interview.flagged || {}).filter(Boolean).length}</b><span>flagged to redo</span></div></div>` : `<p class="small muted">Timed mock interviews with model answer outlines.</p>`}
      </section>
      <section class="card dash-card" data-reveal>
        <div class="row between"><h3>${icon('grid')} Technical skills</h3><a class="btn sm quiet" href="#/skills">Open ${icon('arrow')}</a></div>
        <div class="dash-topics">${skillRows.map(({ t, n, d }) => `<div class="dash-topic-wrap"><a class="dash-topic" href="#/skills">${ring(n ? d / n : 0, { size: 64, label: `${d}/${n}`, done: n && d >= n })}<span><b>${esc(t.name)}</b><span class="tiny muted">${d >= n ? 'Complete' : d ? 'In progress' : 'Not started'}</span></span></a>${trackTouched(skills, t) ? resetBtn('skills:' + t.id, `Reset ${t.name} lessons`) : ''}</div>`).join('')}</div>
      </section>
    </div>

    <h2 class="section-title">Cases</h2>
    <div class="dash-cases">${cases.map(({ def, p }) => `<div class="dash-case-wrap"><a class="dash-case card lift" href="#/cases/${def.id}/${p.locked ? 'debrief' : p.started ? 'work' : 'brief'}">
      ${ring(p.d / p.n, { size: 56, label: p.locked ? '✓' : `${p.d}/${p.n}`, done: p.locked, stroke: 8 })}
      <div><b>${esc(def.title)}</b><div class="small muted">${esc(LINES[def.line])} · ${esc(def.levelLabel)}</div><div class="small">${p.locked ? '<span class="pill ok">Answer locked</span>' : p.started ? '<span class="pill cur">In progress</span>' : '<span class="pill">Not started</span>'}</div></div></a>
      ${store.namespaces().includes('case:' + def.id) ? resetBtn('case:' + def.id, `Reset ${def.title}`) : ''}</div>`).join('')}</div>

    <section class="card data-card">
      <div><h3>Your data</h3><p class="small muted" style="margin:4px 0 0">Export a backup file, import one from another device, or clear everything on this device. To clear just one area, use the Reset button on its card above.</p></div>
      <div class="row"><button class="btn ghost" data-export-progress>${icon('download')} Export</button><button class="btn ghost" data-import-progress>${icon('upload')} Import</button><button class="btn quiet" data-reset-all style="color:var(--bad)">Reset everything</button></div>
    </section>
  </div>`;
  countUp(el); reveal(el); animateRings(el);

  if (el.dataset.bound) return; el.dataset.bound = '1';
  el.addEventListener('click', e => {
    const one = e.target.closest('[data-reset]');
    if (one) { e.preventDefault(); return confirmReset(el, one.dataset.reset); }
    if (!e.target.closest('[data-reset-all]')) return;
    showModal(`<h2>Reset everything?</h2><p>This clears all lessons, quizzes, practice stats, flashcards, interview notes and recordings, case work and skills work saved in this browser. Your theme setting is kept.</p><p class="small muted">This can't be undone. Export first if you might want it back (recordings are not included in exports).</p>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost" data-modal="export">${icon('download')} Export first</button><button class="btn ghost" data-modal="cancel">Cancel</button><button class="btn danger" data-modal="reset">Reset everything</button></div>`,
    async a => {
      if (a === 'export') document.querySelector('.site-footer [data-export-progress]')?.click();
      if (a === 'reset') { store.clearAll(); await clearRecordings(); closeModal(); toast('All progress was cleared.'); render(el); }
    });
  });
}

/* ---------- resetting one area ---------- */
const SKILL_KEYS = ['done', 'helped', 'sheets', 'sql', 'hint'];
function trackTouched(skills, t) { const ids = new Set(t.lessons.flatMap(l => l.steps.map(s => s.id))); return SKILL_KEYS.some(k => Object.keys(skills[k] || {}).some(id => ids.has(id))); }

/** What each reset key clears, in words, plus the function that clears it. */
async function resetPlan(key) {
  const [kind, id] = key.split(/:(.*)/);
  if (kind === 'lessons') {
    const ex = liveExams().find(e => e.id === id); const topics = await loadExam(id);
    const ids = new Set(topics.flatMap(t => t.steps.map(s => s.id))), tids = new Set(topics.map(t => t.id));
    return { title: `Reset ${ex.name} lessons?`, what: `This un-marks every completed ${ex.name} lesson step and forgets where you were in each ${ex.name} topic. Quiz and generator history are kept.`,
      run: () => store.update('learn', s => { s.done = Object.fromEntries(Object.entries(s.done || {}).filter(([k]) => !ids.has(k))); s.cur = Object.fromEntries(Object.entries(s.cur || {}).filter(([k]) => !tids.has(k))); if (id === 'p') delete s.current; }, { done: {}, cur: {} }) };
  }
  if (kind === 'quiz') return { title: 'Reset quiz history?', what: 'This deletes every quiz attempt, your best score and your list of missed questions to review, for both exams.', run: () => store.remove('quiz') };
  if (kind === 'practice') return { title: 'Reset problem generator stats?', what: 'This clears your attempts, accuracy, streaks and accuracy by problem type.', run: () => store.remove('practice') };
  if (kind === 'flash') return { title: 'Reset flashcards?', what: 'This un-marks every glossary term you marked as known, in every deck.', run: () => store.remove('flash') };
  if (kind === 'interview') return { title: 'Reset the interview coach?', what: 'This deletes your session count, practiced and flagged questions, your notes and transcripts, and every video or audio recording saved on this device.', run: async () => { store.remove('interview'); await clearRecordings(); } };
  if (kind === 'skills') {
    const t = (await loadAllTracks()).find(x => x && x.id === id); const ids = new Set(t.lessons.flatMap(l => l.steps.map(s => s.id)));
    return { title: `Reset ${t.name} lessons?`, what: `This un-marks every completed ${t.name} step and deletes your ${t.id === 'excel' ? 'spreadsheets' : t.id === 'sql' ? 'saved queries' : 'saved code'} and hints used in the ${t.name} track. Other tracks are kept.`,
      run: () => store.update('skills', s => { SKILL_KEYS.forEach(k => { s[k] = Object.fromEntries(Object.entries(s[k] || {}).filter(([sid]) => !ids.has(sid))); }); }, {}) };
  }
  if (kind === 'case') {
    const def = CASES.find(c => c.id === id);
    return { title: `Start "${def.title}" over?`, done: `"${def.title}" was reset.`, what: 'This clears the task answers and checks, hints used, your locked answer, your executive summary, Judge Q&A answers, the rubric checklist and your workbook edits for this case. Other cases are kept.', run: () => store.remove('case:' + id) };
  }
  return null;
}
async function confirmReset(el, key) {
  const plan = await resetPlan(key); if (!plan) return;
  showModal(`<h2>${esc(plan.title)}</h2><p>${esc(plan.what)}</p><p class="small muted">This can't be undone.</p>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost" data-modal="cancel">Cancel</button><button class="btn danger" data-modal="ok">Reset</button></div>`,
  async a => { if (a !== 'ok') return; await plan.run(); closeModal(); { const m = plan.title.replace(/^Reset (the )?/, '').replace(/\?$/, ''); toast(plan.done || m.charAt(0).toUpperCase() + m.slice(1) + ' reset.'); } render(el); });
}
