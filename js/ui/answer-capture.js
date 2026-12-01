// Answer capture for the interview coach: speak (live speech-to-text into the notes box) and/or record
// yourself on video or audio for playback. Recordings stay on this device (IndexedDB); nothing is uploaded.
// Speech-to-text uses the browser's Web Speech API (Chrome and Edge send audio to their speech service;
// Safari may transcribe on the device). Firefox has no speech recognition, so that button explains instead.
//
//   const cap = mountCapture(host, { qid, textarea, onChange })  ->  { stop(): Promise<{ blob, kind } | null>, destroy() }
//   speakingStats(text, seconds)  ->  { words, wpm, fillers, topFillers }
//   saveRecording(qid, blob, kind) / getRecording(qid) / deleteRecording(qid)
import { esc, icon, toast } from '../util.js';

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const canTranscribe = () => !!SR;
export const canRecord = () => typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof MediaRecorder !== 'undefined';

/* ---------- tiny IndexedDB store (one recording per question) ---------- */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    try {
      const r = indexedDB.open('openactuary-media', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('rec');
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    } catch (e) { reject(e); }
  });
  return dbp;
}
async function tx(mode, fn) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('rec', mode); const out = fn(t.objectStore('rec')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); }
export async function saveRecording(qid, blob, kind) { try { await tx('readwrite', s => s.put({ blob, kind, at: Date.now() }, qid)); return true; } catch (e) { return false; } }
export async function getRecording(qid) { try { const d = await db(); return await new Promise(res => { const r = d.transaction('rec').objectStore('rec').get(qid); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
export async function deleteRecording(qid) { try { await tx('readwrite', s => s.delete(qid)); } catch (e) { } }
/** Delete every saved interview recording on this device. Resolves to how many were removed. */
export async function clearRecordings() {
  try { const d = await db(); const n = await new Promise(res => { const r = d.transaction('rec').objectStore('rec').count(); r.onsuccess = () => res(r.result); r.onerror = () => res(0); }); await tx('readwrite', s => s.clear()); return n; } catch (e) { return 0; }
}

/* ---------- speaking stats ---------- */
const FILLERS = ['um', 'uh', 'erm', 'like', 'you know', 'basically', 'actually', 'kind of', 'sort of', 'i mean', 'literally', 'so yeah'];
export function speakingStats(text, seconds) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  const words = t.trim() ? t.trim().split(' ').length : 0;
  const counts = FILLERS.map(f => [f, (t.match(new RegExp(' ' + f + ' ', 'g')) || []).length]).filter(([, n]) => n);
  const fillers = counts.reduce((s, [, n]) => s + n, 0);
  return { words, wpm: seconds > 5 ? Math.round(words / (seconds / 60)) : null, fillers, topFillers: counts.sort((a, b) => b[1] - a[1]).slice(0, 3) };
}

/* ---------- capture panel ---------- */
export function mountCapture(host, { qid, textarea, onChange } = {}) {
  let rec = null, recStream = null, chunks = [], recKind = null, recStart = 0, recTimer = null;
  let sr = null, listening = false, wantListen = false, interim = '';
  host.innerHTML = `
    <div class="cap" data-cap>
      <div class="row cap-btns">
        <button type="button" class="btn ghost sm" data-cap-act="speak" aria-pressed="false">${icon('mic')} <span>Speak your answer</span></button>
        <button type="button" class="btn ghost sm" data-cap-act="video" aria-pressed="false">${icon('play')} <span>Record video</span></button>
        <button type="button" class="btn quiet sm" data-cap-act="audio" aria-pressed="false">${icon('mic')} <span>Audio only</span></button>
      </div>
      <p class="tiny muted cap-status" data-cap-status aria-live="polite"></p>
      <div class="cap-interim tiny" data-cap-interim hidden></div>
      <video class="cap-preview" data-cap-preview muted playsinline hidden aria-label="Camera preview"></video>
      <p class="tiny muted cap-privacy">Recordings are saved only on this device and never uploaded. Speech-to-text uses your browser's built-in speech service; Chrome and Edge send the audio to that service to transcribe it.</p>
    </div>`;
  const $ = s => host.querySelector(s);
  const status = t => { const el = $('[data-cap-status]'); if (el) el.textContent = t; };
  const press = (act, on, label) => { const b = $(`[data-cap-act="${act}"]`); if (!b) return; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('rec-on', on); if (label) b.querySelector('span').textContent = label; };

  /* speech-to-text */
  function startListen() {
    if (!SR) { status('Speech-to-text is not available in this browser (try Chrome, Edge or Safari). You can still record yourself or type.'); return; }
    sr = new SR(); sr.continuous = true; sr.interimResults = true; sr.lang = 'en-US';
    sr.onresult = e => {
      interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) appendText(r[0].transcript.trim());
        else interim += r[0].transcript;
      }
      const box = $('[data-cap-interim]'); if (box) { box.hidden = !interim; box.textContent = interim; }
    };
    sr.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wantListen = false; status('Microphone access was blocked. Allow it in your browser\'s site settings to use speech-to-text.'); } };
    sr.onend = () => { listening = false; if (wantListen) { try { sr.start(); listening = true; } catch (e) { } } else { press('speak', false, 'Speak your answer'); const box = $('[data-cap-interim]'); if (box) box.hidden = true; } };
    try { sr.start(); listening = true; wantListen = true; press('speak', true, 'Stop transcribing'); status('Listening… your words appear in the notes box.'); } catch (e) { status('Could not start speech-to-text: ' + e.message); }
  }
  function stopListen() { wantListen = false; if (sr && listening) { try { sr.stop(); } catch (e) { } } press('speak', false, 'Speak your answer'); status(''); }
  function appendText(t) {
    if (!t || !textarea) return;
    const cur = textarea.value.replace(/\s+$/, '');
    textarea.value = (cur ? cur + (/[.!?]$/.test(cur) ? ' ' : '. ') : '') + t.charAt(0).toUpperCase() + t.slice(1);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    onChange && onChange(textarea.value);
  }

  /* recording */
  async function startRec(kind) {
    if (!canRecord()) { status('Recording is not supported in this browser.'); return; }
    try { recStream = await navigator.mediaDevices.getUserMedia(kind === 'video' ? { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: true } : { audio: true }); }
    catch (e) { status(e.name === 'NotAllowedError' ? 'Camera or microphone access was blocked. Allow it in your browser\'s site settings to record.' : 'Could not open the camera or microphone: ' + e.message); return; }
    const types = kind === 'video' ? ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
    const mime = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    chunks = []; recKind = kind;
    rec = new MediaRecorder(recStream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start(1000); recStart = Date.now();
    if (kind === 'video') { const v = $('[data-cap-preview]'); v.srcObject = recStream; v.hidden = false; v.play().catch(() => { }); }
    press(kind, true, 'Stop recording'); $(`[data-cap-act="${kind === 'video' ? 'audio' : 'video'}"]`).disabled = true;
    const tickRec = () => status(`● Recording ${kind} · ${Math.floor((Date.now() - recStart) / 1000)}s`);
    tickRec(); recTimer = setInterval(tickRec, 1000);
  }
  function stopRec() {
    return new Promise(resolve => {
      if (!rec || rec.state === 'inactive') { resolve(null); return; }
      rec.onstop = async () => {
        const blob = new Blob(chunks, { type: rec.mimeType || (recKind === 'video' ? 'video/webm' : 'audio/webm') });
        const kind = recKind; cleanupStream();
        if (qid && blob.size) { const ok = await saveRecording(qid, blob, kind); status(ok ? `Saved your ${kind} recording on this device. It plays back in the review.` : 'Recorded, but this browser would not save it; it plays back until you leave the page.'); }
        resolve(blob.size ? { blob, kind } : null);
      };
      try { rec.stop(); } catch (e) { cleanupStream(); resolve(null); }
    });
  }
  function cleanupStream() {
    clearInterval(recTimer); recTimer = null;
    if (recStream) recStream.getTracks().forEach(t => t.stop()); recStream = null;
    const v = $('[data-cap-preview]'); if (v) { v.srcObject = null; v.hidden = true; }
    ['video', 'audio'].forEach(k => { press(k, false, k === 'video' ? 'Record video' : 'Audio only'); const b = $(`[data-cap-act="${k}"]`); if (b) b.disabled = false; });
  }

  host.addEventListener('click', async e => {
    const b = e.target.closest('[data-cap-act]'); if (!b) return;
    const act = b.dataset.capAct;
    if (act === 'speak') return listening || wantListen ? stopListen() : startListen();
    if (rec && rec.state === 'recording') { await stopRec(); return; }
    startRec(act);
  });

  return {
    /** Stop everything; resolves to the new recording ({ blob, kind }) if one was being made. */
    async stop() { stopListen(); return stopRec(); },
    destroy() { stopListen(); if (rec && rec.state === 'recording') { try { rec.stop(); } catch (e) { } } cleanupStream(); host.innerHTML = ''; },
  };
}

/** Playback markup for a saved recording (caller revokes the object URL when done). */
export function playbackHtml(rec, url) {
  if (!rec) return '';
  const when = new Date(rec.at || Date.now()).toLocaleString();
  return `<div class="cap-play"><b class="small">${icon(rec.kind === 'video' ? 'play' : 'mic')} Your recording</b> <span class="tiny muted">${esc(when)}</span>
    ${rec.kind === 'video' ? `<video controls playsinline src="${url}"></video>` : `<audio controls src="${url}"></audio>`}</div>`;
}
