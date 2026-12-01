// Python in the browser for the Skills lessons: Pyodide 0.27.7 (CPython 3.12 + numpy + pandas) from jsDelivr,
// loaded only when a Python page opens (about 12 MB the first time, then cached by the browser).
// Code runs in a Web Worker so a runaway loop can be stopped without freezing the page.
//
//   const py = new PyRunner(FILES);                    // FILES: { 'claims.csv': '…' } written to the working dir
//   await py.run(code)                                 // { stdout, error, vars: [{ name, kind, html|text }] }
//   await py.check(code, solution, ['total'], { stdout }) // { ok, msg, stdout, error, vars }
export const PYODIDE_VERSION = '0.27.7';
const CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const PY_HELPERS = String.raw`
import sys, io, math, traceback, types
def __oa_exec(code):
    ns = {'__name__': '__main__'}
    buf = io.StringIO(); old = sys.stdout; sys.stdout = buf
    err = None
    try:
        exec(compile(code, '<your code>', 'exec'), ns)
    except BaseException as e:
        tb = traceback.extract_tb(e.__traceback__)
        mine = [f for f in tb if f.filename == '<your code>']
        line = (' (line %d)' % mine[-1].lineno) if mine else ''
        err = '%s%s: %s' % (type(e).__name__, line, e)
    finally:
        sys.stdout = old
    return ns, buf.getvalue(), err

def __oa_eq(a, b):
    import numpy as np, pandas as pd
    num = (int, float, np.integer, np.floating)
    try:
        if isinstance(b, pd.DataFrame):
            if not isinstance(a, pd.DataFrame): return False, 'should be a pandas DataFrame, but it is a %s' % type(a).__name__
            if a.shape != b.shape: return False, 'has shape %s; the task expects %s rows x %s columns' % (a.shape, b.shape[0], b.shape[1])
            pd.testing.assert_frame_equal(a, b, check_dtype=False, check_exact=False, rtol=1e-6, check_like=True, check_names=False)  # axis labels' names don't matter
            return True, ''
        if isinstance(b, pd.Series):
            if not isinstance(a, pd.Series): return False, 'should be a pandas Series, but it is a %s' % type(a).__name__
            if len(a) != len(b): return False, 'has %d values; the task expects %d' % (len(a), len(b))
            pd.testing.assert_series_equal(a, b, check_dtype=False, check_exact=False, rtol=1e-6, check_names=False)
            return True, ''
        if isinstance(b, np.ndarray):
            a2 = np.asarray(a)
            if a2.shape != b.shape: return False, 'has shape %s; the task expects %s' % (a2.shape, b.shape)
            return bool(np.allclose(a2.astype(float), b.astype(float), rtol=1e-6, atol=1e-9)), 'has the right shape but different values'
        if isinstance(b, (bool, np.bool_)):
            return bool(a) == bool(b) and isinstance(a, (bool, np.bool_)), 'should be True or False as the task describes'
        if isinstance(b, num):
            if isinstance(a, (bool, np.bool_)) or not isinstance(a, num): return False, 'should be a number, but it is a %s' % type(a).__name__
            return math.isclose(float(a), float(b), rel_tol=1e-6, abs_tol=1e-9), 'is %s, which is not what the task asks for' % (round(float(a), 6),)
        if isinstance(b, (list, tuple)):
            if not isinstance(a, (list, tuple)) or len(a) != len(b): return False, 'should be a list of %d items' % len(b)
            for i, (x, y) in enumerate(zip(a, b)):
                ok, m = __oa_eq(x, y)
                if not ok: return False, 'item %d %s' % (i, m)
            return True, ''
        if isinstance(b, dict):
            if not isinstance(a, dict) or set(a) != set(b): return False, 'should be a dict with keys %s' % sorted(map(str, b))
            for k in b:
                ok, m = __oa_eq(a[k], b[k])
                if not ok: return False, 'key %r %s' % (k, m)
            return True, ''
        return a == b, 'is %r, which is not what the task asks for' % (a,)
    except AssertionError as e:
        lines = [l for l in str(e).splitlines() if l.strip()][:3]
        return False, 'has the right shape but different contents: ' + ' '.join(lines)

def __oa_show(ns, names):
    import pandas as pd, numpy as np
    out = []
    for k, v in ns.items():
        if k.startswith('_') or isinstance(v, (types.ModuleType, types.FunctionType, type)): continue
        if names and k not in names and not isinstance(v, (pd.DataFrame, pd.Series)): continue
        if isinstance(v, pd.DataFrame): out.append({'name': k, 'kind': 'DataFrame %d x %d' % v.shape, 'html': v.head(20).to_html(border=0, float_format=lambda x: '%.6g' % x)})
        elif isinstance(v, pd.Series): out.append({'name': k, 'kind': 'Series (%d)' % len(v), 'html': v.head(20).to_frame().to_html(border=0, float_format=lambda x: '%.6g' % x)})
        else:
            t = repr(v)
            out.append({'name': k, 'kind': type(v).__name__, 'text': t if len(t) < 600 else t[:600] + ' …'})
    return out[-8:]

def __oa_run(code, names):
    ns, out, err = __oa_exec(code)
    return {'stdout': out, 'error': err, 'vars': __oa_show(ns, list(names))}

def __oa_check(code, solution, names, want_stdout):
    ref, rout, rerr = __oa_exec(solution)
    if rerr: return {'ok': False, 'msg': 'The reference solution failed: ' + rerr, 'stdout': '', 'error': None, 'vars': []}
    ns, out, err = __oa_exec(code)
    res = {'stdout': out, 'error': err, 'vars': __oa_show(ns, list(names))}
    if err:
        res.update(ok=False, msg='Your code stopped with an error, so it could not be checked.'); return res
    for n in names:
        if n not in ns:
            res.update(ok=False, msg='No variable named %s. Store your answer in a variable with exactly that name.' % n); return res
        ok, m = __oa_eq(ns[n], ref[n])
        if not ok:
            res.update(ok=False, msg='%s %s.' % (n, m)); return res
    if want_stdout and out.rstrip() != rout.rstrip():
        res.update(ok=False, msg='Your variables are right, but the printed output is different from what the task asks for.'); return res
    res.update(ok=True, msg='Correct: %s match%s the expected result.' % (', '.join(names) if names else 'the output', 'es' if len(names) == 1 else '')); return res
`;

const WORKER_SRC = `
importScripts('${CDN}pyodide.js');
let py = null, helpers = false;
const ready = (async () => {
  py = await loadPyodide({ indexURL: '${CDN}' });
  postMessage({ progress: 'Loading pandas…' });
  await py.loadPackage(['numpy', 'pandas']);
})();
onmessage = async e => {
  const { id, op, files, code, solution, names, wantStdout, helperSrc } = e.data;
  try {
    await ready;
    if (!helpers) { py.runPython(helperSrc); helpers = true; }
    if (op === 'init') {
      try { py.FS.mkdirTree('/home/pyodide/work'); } catch (x) { }
      for (const [name, text] of Object.entries(files || {})) py.FS.writeFile('/home/pyodide/work/' + name, text);
      py.runPython("import os; os.chdir('/home/pyodide/work')");
      postMessage({ id, ok: true }); return;
    }
    const fn = py.globals.get(op === 'check' ? '__oa_check' : '__oa_run');
    const r = op === 'check' ? fn(code, solution, py.toPy(names || []), !!wantStdout) : fn(code, py.toPy(names || []));
    const out = r.toJs({ dict_converter: Object.fromEntries }); r.destroy(); fn.destroy();
    postMessage({ id, ok: true, res: out });
  } catch (err) { postMessage({ id, ok: false, error: String((err && err.message) || err) }); }
};`;

export class PyRunner {
  constructor(files, { timeout = 20000, onProgress } = {}) { this.files = files; this.timeout = timeout; this.onProgress = onProgress; this.seq = 0; this.pending = new Map(); this._start(); }
  _start() {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    this.worker = new Worker(url); URL.revokeObjectURL(url);
    this.worker.onmessage = e => {
      if (e.data.progress) { this.onProgress && this.onProgress(e.data.progress); return; }
      const p = this.pending.get(e.data.id); if (!p) return; this.pending.delete(e.data.id); clearTimeout(p.t);
      e.data.ok ? p.resolve(e.data.res) : p.reject(new Error(e.data.error));
    };
    this.worker.onerror = e => { e.preventDefault(); const err = new Error('Python could not load. Check your internet connection: it is downloaded once from cdn.jsdelivr.net.'); this.pending.forEach(p => { clearTimeout(p.t); p.reject(err); }); this.pending.clear(); this.failed = err; };
    this.ready = this._send({ op: 'init', files: this.files }, 120000);
  }
  _send(msg, timeout) {
    if (this.failed) return Promise.reject(this.failed);
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this.pending.delete(id);
        if (msg.op === 'init') { reject(new Error('Python took too long to load. Check your connection and reload the page.')); return; }
        reject(new Error(`Your code ran for more than ${Math.round(timeout / 1000)} seconds and was stopped. Look for a loop that never ends. Python is restarting…`));
        this.worker.terminate(); this.pending.forEach(p => { clearTimeout(p.t); p.reject(new Error('Stopped.')); }); this.pending.clear(); this._start();
      }, timeout);
      this.pending.set(id, { resolve, reject, t });
      this.worker.postMessage({ id, helperSrc: PY_HELPERS, ...msg });
    });
  }
  async run(code, names = []) { await this.ready; return this._send({ op: 'run', code, names }, this.timeout); }
  async check(code, solution, names = [], { stdout = false } = {}) { await this.ready; return this._send({ op: 'check', code, solution, names, wantStdout: stdout }, this.timeout); }
  destroy() { this.worker.terminate(); this.pending.clear(); }
}
