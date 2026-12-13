// The factory's presets from their scripts (docs/STELLATE88.md 54, step 6): each kind's presets are SPL,
// ui/spl/presets/KIND/*.spl, in the words of ui/spl/libraries/presets.spl (a preset written as what differs from its kind's
// default). Here each script is run (the language alone: no screen, no commands) and what it leaves in its list
// `presets` is written as data, ui/presets/KIND.json, which the screen and the engine's tools load. The loudness trims
// come from tools/levels.json (build/s88level presets --write measures them) and are put on here.
//   node tools/presets.js                  every kind, in ui/spl/presets/index.json's order: write ui/presets/*.json
//   node tools/presets.js --check          the same, written nowhere: fails unless each equals its file to the byte
//   node tools/presets.js KIND [NAME]      one kind's presets (or one preset) printed as data
//   node tools/presets.js --port --force   the other way, once (done 2026-12-12): ui/presets/*.json as scripts and the
//                                         index, every script written again (what was typed in them is lost: hence --force)
// S88_PRESETS_SPL and S88_PRESETS_OUT move the scripts' folder and the files' (tests/presets.test.mjs, on a copy).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui');
const DIR = process.env.S88_PRESETS_SPL || path.join(UI, 'spl', 'presets'), OUT = process.env.S88_PRESETS_OUT || path.join(UI, 'presets');
// each kind: the word that makes one, and how its presets are grouped into files (by a field, or one file)
const KINDS = {
  patches: { word: 'patch', group: p => p.cat }, kits: { word: 'kit', group: k => k.cat }, fx: { word: 'fx' }, inserts: { word: 'insert' },
  chains: { word: 'chain' }, mangles: { word: 'mangles' }, grooves: { word: 'groove' }, ops: { word: 'op' },
};
const slug = s => String(s).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-');
// the file as it has always been written: one preset a line
const text = list => JSON.stringify(list).replace(/\},\{"name"/g, '},\n{"name"');

// ---------------------------------------------------------------- SPL, headless
const ctx = vm.createContext({ window: {}, console });
vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/spl.js'), 'utf8'), ctx);
const Spl = ctx.window.S88Spl;
const host = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '',
  lib: n => { const f = path.join(UI, 'spl', 'libraries', n + '.spl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; } };
/** a script run; its top-level names @param {string} src @param {string} where */
async function runSpl(src, where) {
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await Spl.run(src, host, sess);
  if (!r.ok) throw new Error(where + ':' + r.line + ': ' + r.error);
  return { vars: sess.vars, steps: r.steps };
}

// ---------------------------------------------------------------- scripts to data
async function build(only) {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), out = {};
  for (const kind of Object.keys(KINDS)) {
    if (only && kind !== only) continue;
    const list = []; out[kind] = list;
    for (const f of index[kind]) {
      const file = path.join(DIR, kind, f + '.spl'), where = path.relative(ROOT, file);
      const { vars } = await runSpl(fs.readFileSync(file, 'utf8'), where);
      const got = vars.get('presets'); if (!Array.isArray(got)) throw new Error(where + ': no list called presets');
      for (const p of got) { if (!p || typeof p.name !== 'string') throw new Error(where + ': a preset without a name'); list.push(JSON.parse(JSON.stringify(p))); }
    }
    const seen = new Set(); for (const p of list) { if (seen.has(p.name)) throw new Error(kind + ': ' + p.name + ' twice'); seen.add(p.name); }
  }
  if (out.patches) {
    if (out.patches[0].name !== 'INIT') throw new Error('patches: INIT goes first');
    // a route's amount is -100..100, and names its destination
    for (const p of out.patches) for (const m of p.patch.mod) { if (Math.abs(m.amt) > 100) throw new Error(p.name + ': a route amount of ' + m.amt); if (typeof m.dst !== 'string') throw new Error(p.name + ': a route with a numeric dst'); }
  }
  // MXA-88: each preset's loudness trim (tools/levels.json)
  const ML = require('./mix_levels.js');
  if (out.patches) ML.applyPresetLevels('patches', out.patches);
  if (out.kits) ML.applyPresetLevels('kits', out.kits);
  if (out.inserts) ML.applyPresetLevels('inserts', out.inserts); // (spec 74: the library inserts' trims)
  return out;
}

// ---------------------------------------------------------------- data to scripts (the port)
const SAME = Symbol('same'), isMap = x => x != null && typeof x === 'object' && !Array.isArray(x);
const deq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// what J says that T (its kind's default) does not: fill(T, diff(T, J)) is J (its fields in T's order)
function diff(T, J, at) {
  if (isMap(T) && isMap(J)) {
    const g = {};
    for (const k of Object.keys(T)) if (!(k in J)) throw new Error(at + '.' + k + ': the default has it and the preset not');
    for (const k of Object.keys(J)) { if (!(k in T)) { g[k] = J[k]; continue; } const d = diff(T[k], J[k], at + '.' + k); if (d !== SAME) g[k] = d; }
    return Object.keys(g).length ? g : SAME;
  }
  if (Array.isArray(T) && Array.isArray(J) && J.every(isMap) && T.every(isMap) && J.length) {
    if (J.length < T.length) throw new Error(at + ': shorter than its default');
    const g = J.map((v, i) => { if (i >= T.length) return v; const d = diff(T[i], v, at + '[' + i + ']'); return d === SAME ? {} : d; });
    while (g.length && g.length <= T.length && deq(g[g.length - 1], {})) g.pop();
    return g.length ? g : SAME;
  }
  return deq(T, J) ? SAME : J;
}
// an expression written as is
class Raw { constructor(s) { this.s = s; } }
const key = k => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !Spl.KEYWORDS.includes(k) ? k : JSON.stringify(k);
const inline = v => v instanceof Raw ? v.s : v === null ? 'none' : typeof v === 'string' ? JSON.stringify(v) : typeof v !== 'object' ? String(v)
  : Array.isArray(v) ? '[' + v.map(inline).join(', ') + ']' : '{' + Object.keys(v).map(k => key(k) + ': ' + inline(v[k])).join(', ') + '}';
const WIDTH = 118;
function pretty(v, ind) {
  const one = inline(v), pad = ' '.repeat(ind + 2);
  if (ind + one.length <= WIDTH || v instanceof Raw || v === null || typeof v !== 'object') return one;
  if (Array.isArray(v)) {
    const small = x => x === null || typeof x !== 'object' || (Array.isArray(x) && x.every(y => y === null || typeof y !== 'object') && inline(x).length <= 24);
    if (v.every(small)) { // (numbers, words and short lists of them: as many a line as fit)
      const lines = ['']; for (const x of v.map(inline)) { const l = lines[lines.length - 1]; if (l && pad.length + l.length + x.length + 2 > WIDTH) lines.push(''); lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + x + ','; }
      return '[\n' + lines.map(l => pad + l).join('\n') + '\n' + ' '.repeat(ind) + ']';
    }
    return '[\n' + v.map(x => pad + pretty(x, ind + 2) + ',').join('\n') + '\n' + ' '.repeat(ind) + ']';
  }
  // a map: short fields together on a line, a long one on its own
  const lines = []; let cur = '';
  for (const k of Object.keys(v)) {
    const f = key(k) + ': ' + inline(v[k]);
    const many = Array.isArray(v[k]) && v[k].some(x => isMap(x) || x instanceof Raw); // (a list of maps: a line of its own)
    if (pad.length + f.length + 1 > WIDTH || many) { if (cur) lines.push(cur); cur = ''; lines.push(key(k) + ': ' + pretty(v[k], ind + 2) + ','); continue; }
    if (cur && pad.length + cur.length + f.length + 2 > WIDTH) { lines.push(cur); cur = ''; }
    cur += (cur ? ' ' : '') + f + ',';
  }
  if (cur) lines.push(cur);
  return '{\n' + lines.map(l => pad + l).join('\n') + '\n' + ' '.repeat(ind) + '}';
}
// the kinds' own shorthands, where they read better than the data: an insert's steps as a pattern, a groove's drums
// as lanes and its bass as [step, note, length, glide, accent]
const pattern = n => Array.from({ length: 16 }, (_, i) => n & (1 << i) ? 'x' : '.').join('');
async function evalSpl(expr) { return (await runSpl('use "presets"\nlet v = ' + expr, 'port')).vars.get('v'); }
async function shorthand(kind, J, g) {
  if (kind === 'inserts' && g.insert && 'steps' in g.insert && g.insert.steps >= 0 && g.insert.steps < 65536 && g.insert.steps === Math.floor(g.insert.steps))
    g.insert.steps = new Raw('steps("' + pattern(g.insert.steps) + '")');
  if (kind === 'grooves') {
    const L = {}; for (const n of J.drums.notes) { const c = 'KSCHOTRB'[n.n]; L[c] = L[c] || '.'.repeat(16).split(''); L[c][n.s] = n.a ? 'X' : 'x'; }
    const lanes = {}; for (const c of 'KSCHOTRB') if (L[c]) lanes[c] = L[c].join('');
    if (g.drums && deq(await evalSpl('lanes(' + inline(lanes) + ')'), J.drums.notes)) g.drums.notes = new Raw('lanes(' + inline(lanes) + ')');
    const spec = J.bass.notes.map(n => { const x = [n.s, n.n - 36, n.l, n.g ? 1 : 0, n.a ? 1 : 0]; while (x.length > 2 && !x[x.length - 1]) x.pop(); if (x.length === 2 && n.l !== 1) x.push(n.l); return x; });
    if (g.bass && deq(await evalSpl('bass_line(' + inline(spec) + ')'), J.bass.notes)) g.bass.notes = new Raw('bass_line(' + inline(spec) + ')');
  }
  return g;
}
async function port() {
  const LEVELS = JSON.parse(fs.readFileSync(path.join(__dirname, 'levels.json'), 'utf8')), index = {};
  for (const [kind, K] of Object.entries(KINDS)) {
    const list = JSON.parse(fs.readFileSync(path.join(OUT, kind + '.json'), 'utf8')), files = new Map();
    for (const J of list) {
      // (the trims are tools/levels.json's, put on as the file is written)
      const lv = (LEVELS[kind] || {})[J.name];
      if (lv != null) { delete J.level; if (J.patch) delete J.patch.gain; if (J.kit) J.kit.forEach(p => { delete p.gain; }); }
      const seed = { name: J.name }; if (kind === 'mangles') seed.mangles = J.mangles.map(() => ({}));
      const T = await evalSpl(K.word + '(' + inline(seed) + ')');
      let g = diff(T, J, J.name); if (g === SAME) g = {};
      g = Object.assign({ name: J.name }, g);
      g = await shorthand(kind, J, g);
      const f = K.group ? slug(K.group(J)) : kind;
      if (!files.has(f)) files.set(f, []);
      files.get(f).push('push(presets, ' + K.word + '(' + pretty(g, 0) + '))\n');
    }
    fs.mkdirSync(path.join(DIR, kind), { recursive: true });
    for (const f of fs.readdirSync(path.join(DIR, kind))) fs.unlinkSync(path.join(DIR, kind, f));
    for (const [f, blocks] of files) {
      const head = '# ' + kind.toUpperCase() + (K.group ? ': ' + f.toUpperCase().replace(/-/g, ' ') : '') + ' (' + blocks.length + '), each written as what differs from ' + K.word + '()\'s default\n'
        + '# (ui/spl/libraries/presets.spl). Made into ui/presets/' + kind + '.json by node tools/presets.js\nuse "presets"\nlet presets = []\n\n';
      fs.writeFileSync(path.join(DIR, kind, f + '.spl'), head + blocks.join('\n'));
    }
    index[kind] = [...files.keys()];
    process.stderr.write(kind + ': ' + list.length + ' presets in ' + files.size + ' scripts\n');
  }
  fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify(index, null, 1) + '\n');
}

(async () => {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  if (argv.includes('--port')) {
    if (fs.existsSync(path.join(DIR, 'index.json')) && !argv.includes('--force')) throw new Error('the scripts are the source now: --port --force writes them all again from ui/presets');
    await port(); process.exit(0);
  }
  const t0 = Date.now();
  if (rest[0]) {
    if (!KINDS[rest[0]]) throw new Error('no kind ' + rest[0] + ' (' + Object.keys(KINDS).join(', ') + ')');
    const list = (await build(rest[0]))[rest[0]], one = rest[1] ? list.find(p => p.name === rest[1].toUpperCase()) : null;
    if (rest[1] && !one) throw new Error('no ' + rest[0] + ' preset ' + rest[1]);
    process.stdout.write(JSON.stringify(one || list, null, 1) + '\n'); process.exit(0);
  }
  const out = await build(), bad = [];
  for (const [kind, list] of Object.entries(out)) {
    const t = text(list), f = path.join(OUT, kind + '.json'), had = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (t === had) continue;
    if (argv.includes('--check')) {
      const a = t.split('\n'), b = had.split('\n'), i = a.findIndex((l, k) => l !== b[k]);
      bad.push('ui/presets/' + kind + '.json is not what its scripts make: line ' + (i + 1) + '\n  scripts: ' + String(a[i]).slice(0, 120) + '\n  file:    ' + String(b[i]).slice(0, 120));
    } else { fs.writeFileSync(f, t); bad.push('wrote ui/presets/' + kind + '.json'); }
  }
  const n = Object.values(out).reduce((s, l) => s + l.length, 0);
  if (argv.includes('--check')) {
    if (bad.length) { process.stderr.write(bad.join('\n') + '\n'); process.exit(1); }
    process.stderr.write(n + ' presets from their scripts equal ui/presets (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
  }
  process.stderr.write((bad.length ? bad.join('\n') + '\n' : 'ui/presets is as the scripts make it\n') + n + ' presets (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
})().catch(e => { process.stderr.write(String(e && e.message || e) + '\n'); process.exit(2); });
