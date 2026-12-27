// What every script under ui/spl makes, so that a change to the language or to the scripts can be shown to change
// nothing: the song it leaves, the values it names, what it says and the line it fails on, each as a fingerprint.
//   node tools/spl-made.mjs                 compare with the last record (tests/fixtures/spl-made.json)
//   node tools/spl-made.mjs songs/ racks/   those whose path has one of these
//   node tools/spl-made.mjs --write         keep what they make now as the record
//   node tools/spl-made.mjs --whole DIR     write everything in full too, one file each, to look at a difference
// Each script runs from an empty song in a machine set back to how it starts, so the order they run in tells nothing.
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), SPL = join(ROOT, 'ui/spl');
const KEPT = join(ROOT, 'tests/fixtures/spl-made.json');
const ME = fileURLToPath(import.meta.url);

/** every script, by its path under ui/spl without its ending; a library is run by the scripts that use it */
export function scripts(dir = '') {
  return readdirSync(join(SPL, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(f => {
    const p = dir ? dir + '/' + f.name : f.name;
    if (f.isDirectory()) return p === 'libraries' || p === 'tests' ? [] : scripts(p);
    return p.endsWith('.spl') && !p.endsWith('.test.spl') ? [p.slice(0, -4)] : [];
  });
}

const sum = text => createHash('sha1').update(text).digest('hex').slice(0, 12);
/** a value as text, the same for the same value: a function is only said to be one */
function plain(x, seen = new Set()) {
  if (typeof x === 'function') return '"(function)"';
  if (x === null || typeof x !== 'object') return typeof x === 'number' && !Number.isFinite(x) ? '"' + x + '"' : JSON.stringify(x) ?? 'null';
  if (seen.has(x)) return '"(itself)"';
  seen.add(x);
  const t = Array.isArray(x) ? '[' + x.map(v => plain(v, seen)).join(',') + ']'
    : '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + plain(x[k], seen)).join(',') + '}';
  seen.delete(x);
  return t;
}

async function hand() {
  const require = createRequire(import.meta.url);
  const H = require('../tests/headless.js').boot();
  await H.ready;
  const { S88C: C, S88App: A, S88Spl: P, S88Doc: Doc } = globalThis.window;
  process.on('message', async ({ path, whole }) => {
    H.reset();
    C.exec('song.init', {}, { confirmed: true });
    H.frames(1);
    const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88, strict: true };
    // (nobody undoes it, and keeping the steps of a rack's thousand commands takes half the time)
    const host = { ...A.splHost, file: path, exec: (id, a) => A.splHost.exec(id, a, { history: false }) };
    let r;
    Doc.begin();
    try { r = await P.run(readFileSync(join(SPL, path + '.spl'), 'utf8'), host, sess); }
    catch (e) { r = { ok: false, error: 'BROKE: ' + (e?.stack || e), line: 0, out: [], cmds: 0 }; }
    finally { Doc.end(); }
    H.frames(1);
    const vars = Object.fromEntries([...sess.vars].filter(([, v]) => typeof v !== 'function'));
    const song = plain(H.M.song), values = plain(vars), said = r.out.join('\n');
    const got = { song: sum(song), values: sum(values), said: sum(said), commands: r.cmds };
    if (!r.ok) got.fails = r.line + ': ' + String(r.error).slice(0, 200);
    process.send({ path, got, whole: whole ? { song: H.M.song, values: JSON.parse(values), said: r.out } : null });
  });
  process.on('disconnect', () => process.exit(0));
  process.send({ ready: true });
}

async function main(argv) {
  const at = argv.indexOf('--whole'), dir = at < 0 ? '' : argv[at + 1];
  const words = argv.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
  const todo = scripts().filter(p => !words.length || words.some(w => (p + '.spl').includes(w)));
  if (!todo.length) { console.error('No script has ' + words.join(' or ') + ' in its path.'); return 2; }
  const made = {}, all = todo.length, t0 = Date.now();
  // (the biggest first, so that the last hand is not left with a long one)
  const size = Object.fromEntries(todo.map(p => [p, readFileSync(join(SPL, p + '.spl')).length]));
  todo.sort((a, b) => size[a] - size[b]);
  await Promise.all(Array.from({ length: Math.min(cpus().length, all) }, () => new Promise((done, no) => {
    const h = fork(ME, ['--hand'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    /** @type {string | undefined} */ let busy, timer;
    const next = () => {
      clearTimeout(timer);
      busy = todo.pop();
      if (!busy) { h.disconnect(); done(); return; }
      timer = setTimeout(() => { h.kill('SIGKILL'); no(Error(busy + ' did not come back in a minute')); }, 60000);
      h.send({ path: busy, whole: !!dir });
    };
    h.on('message', m => {
      if (m.path) {
        made[m.path] = m.got;
        if (m.whole) { const to = join(dir, m.path + '.json'); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, JSON.stringify(m.whole, null, 1)); }
      }
      next();
    });
    h.on('exit', code => { if (busy) no(Error(busy + ': the machine stopped (' + code + ')')); });
  })));
  const secs = Math.round((Date.now() - t0) / 1000);
  if (argv.includes('--write')) {
    let was = {};
    try { was = JSON.parse(readFileSync(KEPT, 'utf8')); } catch { /* the first record */ }
    const now = words.length ? { ...was, ...made } : made;
    writeFileSync(KEPT, '{\n' + Object.keys(now).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(now[k])).join(',\n') + '\n}\n');
    console.log('kept what ' + all + ' scripts make, ' + Object.values(made).filter(x => x.fails).length + ' of them failing, in ' + secs + ' s');
    return 0;
  }
  const kept = JSON.parse(readFileSync(KEPT, 'utf8'));
  let bad = 0;
  for (const p of Object.keys(made).sort()) {
    const a = kept[p], b = made[p];
    // (how many commands it took may change: what they made may not)
    const parts = !a ? ['new'] : ['song', 'values', 'said'].filter(k => a[k] !== b[k]);
    if (a && (a.fails || '') !== (b.fails || '')) parts.push('fails: ' + (b.fails || 'no longer'));
    if (parts.length) { bad++; console.log(p + ': ' + parts.join(', ')); }
  }
  if (!words.length) for (const p of Object.keys(kept)) if (!made[p]) { bad++; console.log(p + ': gone'); }
  console.log(all - bad + ' of ' + all + ' scripts make what they made, in ' + secs + ' s');
  return bad ? 1 : 0;
}

if (process.argv.includes('--hand')) hand();
else if (process.argv[1] === ME) main(process.argv.slice(2)).then(code => process.exit(code), e => { console.error(String(e.message || e)); process.exit(2); });
