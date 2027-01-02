// THE CONSOLE'S WORDS FOR NOTES: write, up, inv, euclid, cloud, slide, sub, drums, mangle and their like, each a command of its own
// (word.up { text: '2' }). They work on the part the console is in (repl-desk.js), and give back what they change, one step of undo.
(function () {
'use strict';
const A = window.S88App, M = window.S88, O = window.S88Ops, E = window.S88Edits, PH = window.S88Phrase, U = window.S88State.U, W = U.words;
const { KEY_NAMES, SCALE_NAMES, keyIdx, clamp } = A.replNames;
/** a kit's first eight pads, by name */
const PADS = ['kick', 'snare', 'clap', 'hat', 'open', 'tom', 'rim', 'bell'];

/** the words' work at one desk: each says its answer there, and puts there what it changes @param {ReplDesk} desk */
const phrase = desk => {
  const { song, write, push, setLinks, hear, trackIdx, where, scaleOf, noteLen, wholeSteps, cleanNotes, about, isPatternSharedOutsideSection, applyScopedEdit, readScopedNotes, writeNotes, formatScope, formatPat, editScopedPatterns, reshape } = desk;
  const { style, unit, gate } = W;

  function applyPhrase(expr, append) {
    const w = where();
    if (!w) { push('err', 'No active track. Try: in d s 1'); return; }
    const opts = { key: w.s.key || 0, scale: scaleOf(w.s), mode: style === 'intervals' ? /** @type {const} */ ('interval') : undefined };
    if (unit) opts.unit = unit;
    const r = style === 'tracker' ? PH.readTracker(expr) : PH.read(expr, opts);
    if (r.steps > 256) { push('err', 'That is ' + r.steps + ' steps. A pattern holds 256 at most.'); return; }
    if (gate < 100) r.notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
    let cut = false;
    if (!r.notes.length) { push('err', 'No notes parsed from: ' + expr); return; }
    const res = applyScopedEdit(w, ctx => {
      const barSteps = ctx.barSteps || 16;
      cut = !!(unit && ctx.isMeasureScoped && !append && r.steps > ctx.stepHi - ctx.stepLo);
      if (append) {
        const old = ctx.inside.slice();
        if (ctx.isMeasureScoped) {
          const end = old.reduce((m, x) => Math.max(m, (x.s || 0) + (x.l || 1)), ctx.stepLo);
          const start = end > ctx.stepLo ? end : ctx.stepLo;
          const added = r.notes.map(x => ({ s: x.s + start, n: x.n, l: x.l, v: 100 }));
          return { notes: old.concat(added), len: ctx.workLen, clipLen: true };
        }
        const end = old.reduce((m, x) => Math.max(m, (x.s || 0) + (x.l || 1)), 0);
        const barStart = Math.ceil(end / barSteps) * barSteps;
        const next = old.concat(r.notes.map(x => ({ s: x.s + barStart, n: x.n, l: x.l, v: 100 })));
        const maxEnd = next.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
        return { notes: next, len: Math.min(256, Math.max(ctx.workLen, Math.ceil(maxEnd / barSteps) * barSteps)) };
      }
      if (ctx.isMeasureScoped) {
        return { notes: r.notes.map(x => ({ s: x.s + ctx.stepLo, n: x.n, l: x.l, v: 100 })), len: ctx.workLen, clipLen: true };
      }
      const next = r.notes.map(x => ({ s: x.s, n: x.n, l: x.l, v: 100 }));
      const maxEnd = next.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
      return { notes: next, len: Math.min(256, Math.max(ctx.workLen, Math.ceil(maxEnd / barSteps) * barSteps)) };
    });
    if (!res.ok) { push('err', res.error); return; }
    hear(w.ti, r.notes);
    push('out', (append ? 'Appended ' : 'Wrote ') + r.notes.length + ' notes to ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + (r.notes[0] && r.warn && r.warn.length ? ' (' + r.warn + ')' : ''));
    if (cut) push('out', 'The line is longer than these measures: what runs past them is left out.');
    if ((w.tr.mode === 1 || w.tr.mode === 2) && r.notes.some((x, i) => r.notes.some((y, j) => j > i && y.s === x.s))) push('out', 'This track is MONO: of notes struck together, one is heard. To hear the chord: poly');
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UP 2', 'up 2'], ['UNDO', 'undo']]);
  }

  function applyTransform(kind, arg) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    const res = applyScopedEdit(w, ctx => {
      if (!ctx.inside.length) return { error: 'No notes in active scope.' };
      const old = ctx.inside.map(x => Object.assign({}, x, { s: x.s | 0, n: x.n | 0, l: x.l || 1, v: x.v != null ? x.v : 100 }));
      const winLen = Math.max(1, ctx.stepHi - ctx.stepLo);
      let next = old;
      if (kind === 'up' || kind === 'down' || kind === 'oct') {
        const semi = kind === 'oct' ? (Number(arg || 1) * 12) : (kind === 'down' ? -Number(arg || 1) : Number(arg || 1));
        next = old.map(x => Object.assign({}, x, { n: clamp(x.n + semi, 0, 127) }));
      } else if (kind === 'step') {
        const by = Number(arg || 1);
        next = old.map(x => Object.assign({}, x, { n: clamp(PH.stepBy(x.n, by, w.s.key || 0, scaleOf(w.s)), 0, 127) }));
      } else if (kind === 'rev') {
        next = old.map(x => Object.assign({}, x, {
          s: ctx.stepLo + Math.max(0, winLen - (x.s - ctx.stepLo) - x.l),
        })).sort((a, b) => a.s - b.s || a.n - b.n);
      } else if (kind === 'inv') {
        const pivot = old[0].n;
        next = old.map(x => Object.assign({}, x, { n: clamp(pivot * 2 - x.n, 0, 127) }));
      } else if (kind === 'harm') {
        const by = Number(arg || 2);
        const added = old.map(x => Object.assign({}, x, {
          n: clamp((PH.stepBy(x.n, by, w.s.key || 0, scaleOf(w.s))), 0, 127),
        }));
        next = old.concat(added);
      }
      return { notes: next, len: ctx.workLen };
    });
    if (!res.ok) { push('err', res.error); return; }
    hear(w.ti, res.notes);
    push('out', kind.toUpperCase() + ' applied to ' + formatScope(w) + ' (' + res.count + ' notes' + (res.forked ? ', isolated' : '') + ').');
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UNDO', 'undo']]);
  }

  // ---- slides, accents, the cutoff lane and SUBs: what the notes of a phrase do not say

  // steps as typed: 3 7 10-11 (or 3,7), from 0 as rows numbers them. null: not steps
  function parseSteps(toks) {
    const out = new Set();
    for (const t of toks.join(' ').split(/[\s,]+/).filter(Boolean)) {
      const m = t.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return null;
      const a = Number(m[1]), b = m[2] != null ? Number(m[2]) : a;
      if (b < a || b > 255) return null;
      for (let i = a; i <= b; i++) out.add(i);
    }
    return out;
  }

  function markNotes(cmd, args) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const flag = cmd === 'slide' ? 'g' : 'a', plural = cmd + 's';
    if (cmd === 'slide' && w.drum) { push('err', 'Drums do not slide. Try: accent 0 4 8 12'); return; }
    const list = notes => { const at = [...new Set(notes.filter(x => x[flag]).map(x => x.s))]; return at.length ? plural + ' on ' + at.join(' ') : 'no ' + plural; };
    if (!args.length) {
      const sc = readScopedNotes(w);
      if (sc.error) push('err', sc.error); else push('out', formatScope(w) + ': ' + list(sc.notes) + '.');
      return;
    }
    const off = /^off$/i.test(args[0]);
    const all = off ? args.length === 1 : args.length === 1 && /^all$/i.test(args[0]);
    const steps = all ? null : parseSteps(off ? args.slice(1) : args);
    if (!all && !steps) { push('err', 'Usage: ' + cmd + ' 3 7 10-11 · ' + cmd + ' all · ' + cmd + ' off [steps]'); return; }
    // (the steps run on through every section the scope covers, as they do in rows)
    let base = 0;
    const hit = new Set(), after = [];
    const res = applyScopedEdit(w, ctx => {
      const shift = base - ctx.stepLo;
      base += ctx.stepHi - ctx.stepLo;
      const notes = ctx.inside.map(x => {
        const at = x.s + shift, on = !steps || steps.has(at);
        if (on) hit.add(at);
        const next = on ? Object.assign({}, x, { [flag]: off ? 0 : 1 }) : x;
        after.push(Object.assign({}, next, { s: at }));
        return next;
      });
      return { notes, len: ctx.workLen };
    });
    if (!res.ok) { push('err', res.error); return; }
    const missed = steps ? [...steps].filter(x => !hit.has(x)) : [];
    push(hit.size ? 'out' : 'err', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + list(after) + '.' + (missed.length ? ' No note on ' + missed.join(' ') + '.' : ''));
    if (cmd === 'slide' && !off && hit.size && w.tr.mode !== 1) push('out', 'This track is POLY: slides are meant for a MONO track and may not be heard. To change it: mono');
    setLinks([['ROWS', 'rows'], ['UNDO', 'undo']]);
  }

  function cutoffCmd(args) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const find = pat => (pat.lanes || []).findIndex(l => l.dst === 'CUTOFF');
    if (!args.length) {
      const l = (w.pat.lanes || [])[find(w.pat)];
      push('out', formatScope(w) + ': ' + (l ? 'cutoff ' + l.vals.map(v => v < 0 ? '.' : v).join(' ') : 'no cutoff lane. Try: cutoff 20 110'));
      return;
    }
    const off = args.length === 1 && /^off$/i.test(args[0]);
    const pts = off ? [] : args.map(Number);
    if (!off && pts.some(v => !Number.isFinite(v) || v < 0 || v > 127)) { push('err', 'Usage: cutoff <0..127> · cutoff 20 110 · cutoff 20 110 40 · cutoff off'); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi, base, total) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi], j = find(pat), old = j >= 0 ? pat.lanes[j] : null;
      if (off && !old) return [];
      if (!old && (pat.lanes || []).length >= 32) return { error: 'This pattern already has 32 lanes.' };
      const vals = Array.from({ length: pat.len }, (_, i) => old ? old.vals[i % old.vals.length] : -1);
      for (let i = lo; i < hi; i++) {
        if (off) { vals[i] = -1; continue; }
        const x = total > 1 ? (base + i - lo) / (total - 1) * (pts.length - 1) : 0, k = Math.min(Math.floor(x), pts.length - 1);
        vals[i] = Math.round(pts[k] + ((pts[k + 1] ?? pts[k]) - pts[k]) * (x - k));
      }
      if (vals.every(v => v < 0)) return [O.remove(at.concat('lanes'), j)];
      const lane = { dst: 'CUTOFF', vals, play: 'LOOP', on: 1 };
      return old ? [O.set(at.concat('lanes', j), lane)] : pat.lanes ? [O.insert(at.concat('lanes'), pat.lanes.length, lane)] : [O.set(at.concat('lanes'), [lane])];
    });
    if (!res.ok) { push('err', res.error); return; }
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': cutoff ' + (off ? 'off' : pts.join(' → ') + ' over ' + res.total + ' steps') + '.');
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']]);
  }

  // the words of a line sorted under the option each follows: c3-c4 hits 4 8 -> { '': ['c3-c4'], hits: ['4', '8'] }
  function readOptions(args, names) {
    const out = { '': [] };
    let at = '';
    for (const t of args.map(x => x.toLowerCase())) {
      if (names.includes(t)) { if (out[t]) return { error: t + ' is written twice.' }; at = t; out[t] = []; } else out[at].push(t);
    }
    const bare = names.find(n => out[n] && !out[n].length);
    return bare ? { error: bare + ' needs a number after it.' } : out;
  }
  // numbers, each a value or a low-high range: [[lo, hi], ...]; null where one is not, or is out of bounds
  function readRanges(toks, lo, hi, one) {
    const out = [];
    for (const t of toks) {
      let r = one(t);
      if (r == null || !(r >= 0)) { const m = t.match(/^(.*[^-])-([^-].*)$/), a = m && one(m[1]), b = m && one(m[2]); r = m && a >= 0 && b >= 0 ? [a, b] : null; } else r = [r, r];
      if (!r || r.some(v => !(v >= lo && v <= hi))) return null;
      out.push(r);
    }
    return out;
  }
  const plainNum = t => /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : -1;
  const lenNum = t => { const m = /^1\/(1|2|4|8|16|32)$/.exec(t); return m ? 16 / Number(m[1]) : plainNum(t); };
  const WEIGHTS = ['low', 'mid', 'high', 'even'];
  function cloudCmd(args) {
    const usage = 'Usage: cloud c3-c4 c5-c6 hits 4 12 vel 40 110 hold 1 4 low · cloud again';
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    let seed = 1;
    if (args.length === 1 && /^again$/i.test(args[0])) {
      if (!W.cloud) { push('err', 'No cloud to draw again yet. Try: cloud c3-c5 hits 8'); return; }
      args = W.cloud.args; seed = W.cloud.seed + 1;
    }
    const flags = args.map(x => x.toLowerCase()), weight = flags.filter(t => WEIGHTS.includes(t)).map(t => t.toUpperCase()), free = flags.includes('chromatic');
    const o = readOptions(flags.filter(t => !WEIGHTS.includes(t) && t !== 'chromatic'), ['hits', 'vel', 'hold', 'bars', 'seed']);
    if (o.error) { push('err', o.error); return; }
    const last = w.drum ? M.padsOf(w.tr) - 1 : 127, padNum = t => /^\d+$/.test(t) ? Number(t) : padWords(w).indexOf(t);
    const pitch = o[''].length ? readRanges(o[''], 0, last, w.drum ? padNum : parseKey) : [w.drum ? [0, last] : [48, 72]];
    if (!pitch) { push('err', w.drum ? 'On drums the range is pads: cloud kick-hat (' + padWords(w).join(' ') + ')' : usage); return; }
    const ask = (name, dflt, lo, hi, one, say) => { const r = o[name] ? readRanges(o[name], lo, hi, one) : dflt; if (!r) push('err', name + ' is ' + say + '.'); return r; };
    const most = Math.max(1, Math.floor(w.barSteps / (unit || 1))), some = Math.min(8, most); // (one a place, a place a step or a unit)
    const hits = ask('hits', [[some, some]], 0, most, plainNum, 'notes a bar, 0 to ' + most + ', e.g. hits ' + Math.ceil(most / 4) + ' ' + most); if (!hits) return;
    const vel = ask('vel', [[80, 110]], 1, 127, plainNum, '1 to 127, or a range, e.g. vel 40-60 90-110'); if (!vel) return;
    const hold = ask('hold', [[unit || 2, unit || 2]], 0.05, 256, lenNum, 'steps or 1/8, or a range, e.g. hold 1 4'); if (!hold) return;
    if (hits.some(r => r[0] !== r[1])) { push('err', 'hits takes single numbers: hits 4 12 goes from 4 a bar to 12'); return; }
    const whole = (name, hi) => o[name].length === 1 && /^\d+$/.test(o[name][0]) && Number(o[name][0]) <= hi ? Number(o[name][0]) : -1;
    if (o.seed && (seed = whole('seed', 999999)) < 0) { push('err', 'seed is one whole number, 0 to 999999.'); return; }
    let len = 0;
    if (o.bars) {
      const longest = Math.floor(256 / w.barSteps), n = whole('bars', longest);
      if (w.measures) { push('err', 'The measures you are in say how long it is. Leave out bars.'); return; }
      if (n < 1) { push('err', 'bars is 1 to ' + longest + '.'); return; }
      len = n * w.barSteps;
    }
    const res = reshape(w, (_, steps) => {
      const notes = PH.cloud({ steps, bar: w.barSteps, grid: unit || 1, seed, hits: hits.map(r => r[0]), pitch, vel, hold, weight, key: w.s.key || 0, scale: free || w.drum ? null : scaleOf(w.s) });
      if (gate < 100) notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
      return notes.length ? { notes } : { error: 'No hits, no notes. Try: hits 4 12' };
    }, len);
    if (!res.ok) { push('err', res.error); return; }
    // (kept without its seed: `again` gives the next)
    const at = flags.indexOf('seed');
    W.cloud = { args: at < 0 ? flags : flags.filter((_, i) => i !== at && i !== at + 1), seed };
    hear(w.ti, res.made.notes);
    push('out', 'Cloud on ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + res.count + ' notes over ' + res.total + ' steps, seed ' + seed + '.');
    setLinks([['AGAIN', 'cloud again'], ['PLAY', 'play'], ['SHOW', 'show'], ['UNDO', 'undo']]);
  }
  function rampCmd(cmd, args) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    if (cmd === 'pitch' && w.drum) { push('err', 'Drums keep their pads. Try: vel 40 110'); return; }
    const text = x => cmd === 'vel' ? String(x.v != null ? x.v : 100) : cmd === 'hold' ? String(noteLen(x.l)) : PH.name(x.n, w.s.key || 0, scaleOf(w.s));
    const say = ns => ns.slice(0, 32).map(text).join(' ') + (ns.length > 32 ? ' ...' : '');
    if (!args.length) {
      const sc = readScopedNotes(w);
      if (sc.error) push('err', sc.error); else push('out', formatScope(w) + ': ' + (sc.notes.length ? cmd + ' ' + say(sc.notes) : 'no notes') + '.');
      return;
    }
    const toks = args.map(x => x.toLowerCase()), curve = toks.includes('slow') ? 3 : toks.includes('fast') ? -3 : 0, free = cmd === 'pitch' && toks.includes('chromatic');
    const vals = toks.filter(t => t !== 'slow' && t !== 'fast' && !(free && t === 'chromatic')).map(cmd === 'pitch' ? parseKey : cmd === 'hold' ? lenNum : plainNum);
    const [lo, hi] = { vel: [1, 127], pitch: [0, 127], hold: [0.05, 256] }[cmd];
    if (!vals.length || vals.some(v => !(v >= lo && v <= hi))) { push('err', 'Usage: ' + { vel: 'vel 40 110 · vel 40 110 60 · vel 40 110 slow (1 to 127)', pitch: 'pitch c3 c5 · pitch c3 c5 g4 · pitch c3 c5 fast · pitch c3 c5 chromatic', hold: 'hold 0.5 4 · hold 1/16 1/4 · hold 4 1 slow (in steps)' }[cmd]); return; }
    const res = reshape(w, ns => ns.length ? { notes: PH.ramp(/** @type {any} */ (ns), cmd, vals, { curve, key: w.s.key || 0, scale: free ? null : scaleOf(w.s) }) } : { error: 'No notes in active scope.' });
    if (!res.ok) { push('err', res.error); return; }
    if (cmd !== 'vel') hear(w.ti, res.made.notes); // (what is heard here is all as loud: play tells)
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + cmd + ' ' + say(res.made.notes) + '.');
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']]);
  }
  function cascadeCmd(args) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    const o = readOptions(args, ['step', 'up', 'every', 'fade', 'on']);
    if (o.error) { push('err', o.error); return; }
    const count = o[''].length === 1 && /^\d+$/.test(o[''][0]) ? Number(o[''][0]) : 0;
    if (count < 1 || count > PH.CASCADE_MAX) { push('err', 'Usage: cascade 4 step 2 every 3 fade 20 · cascade 6 step 2 -1 every 3 2 1 on 0 8 (1 to ' + PH.CASCADE_MAX + ' notes)'); return; }
    if (w.drum && (o.step || o.up)) { push('err', 'Drums keep their pads. Try: cascade 4 every 3 fade 20'); return; }
    const list = (name, lo, hi, what) => {
      if (!o[name]) return [];
      const l = o[name].map(t => /^[+-]?\d+$/.test(t) ? Number(t) : NaN);
      if (l.some(v => !(v >= lo && v <= hi))) { push('err', name + ' is ' + what + ', ' + lo + ' to ' + hi + '.'); return null; }
      return l;
    };
    const step = list('step', -14, 14, 'steps of the scale'), up = step && list('up', -24, 24, 'semitones'), every = up && list('every', 1, 64, 'steps later'), fade = every && list('fade', -50, 95, '% softer each time');
    if (!fade) return;
    if (fade.length > 1) { push('err', 'fade is one number.'); return; }
    const on = o.on ? parseSteps(o.on) : null;
    if (o.on && !on) { push('err', 'on takes steps, as rows shows them: on 0 8'); return; }
    const res = reshape(w, (ns, end) => {
      if (!ns.length) return { error: 'No notes in active scope.' };
      const r = PH.cascade(/** @type {any} */ (ns), { count, end, step: step.length || up.length || w.drum ? step : [1], up, every, fade: fade.length ? fade[0] : 20, on, key: w.s.key || 0, scale: scaleOf(w.s) });
      return r.added ? r : { error: on && !ns.some(x => on.has(x.s)) ? 'No note on ' + [...on].join(' ') + '.' : r.full ? 'This pattern is full.' : 'Nothing to add: what it sets off falls past the end, off the keyboard or on notes already there.' };
    });
    if (!res.ok) { push('err', res.error); return; }
    hear(w.ti, res.made.notes);
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + res.made.added + ' notes added' + (res.made.past ? '; ' + res.made.past + ' past the end left out' : '') + (res.made.full ? '; stopped, the pattern is full' : '') + '.');
    setLinks([['PLAY', 'play'], ['SHOW', 'show'], ['UNDO', 'undo']]);
  }

  const VAR_LETTER = i => String.fromCharCode(65 + i);
  function parseKey(t) {
    if (/^\d+$/.test(t)) return Number(t);
    const m = String(t).toLowerCase().match(/^([a-g])([#b]?)(-?\d+)$/);
    if (!m) return -1;
    return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  }
  // a variant from a phrase: the phrase fills the SUB's steps, however many bars it is written in
  function readVariant(text, u, s) {
    if (!text.trim()) return { error: 'An empty variant: write ~ for silence.' };
    const opts = { key: s.key || 0, scale: scaleOf(s), mode: style === 'intervals' ? /** @type {const} */ ('interval') : undefined };
    const r = style === 'tracker' ? PH.readTracker(text) : PH.read(text, opts);
    if (r.ok === false) return { error: 'Could not read "' + text.trim() + '": ' + r.error };
    const span = style === 'tracker' ? u.len : (r.steps || 16), k = u.len / span, seen = new Set(), notes = [];
    for (const x of r.notes) {
      if (x.n < u.lo || x.n > u.hi) return { error: '"' + text.trim() + '" has a note outside the rows of this SUB (' + rowsText(u) + ').' };
      const at = Math.round(x.s * k), id = at + ':' + x.n;
      if (at >= u.len || seen.has(id)) continue;
      seen.add(id);
      notes.push({ s: at, n: x.n - u.lo, l: clamp(Math.round((x.s + x.l) * k) - at, 1, u.len - at), v: 100 });
    }
    return { notes };
  }
  function rowsText(u) {
    const nm = n => PH.name(n, song().key, song().scale);
    return nm(u.lo) + ' to ' + nm(u.hi);
  }
  function subText(u, i) {
    const top = u.hi >= 127 || (u.lo === 0 && u.hi === 7);
    return 'SUB ' + (i + 1) + ': steps ' + u.s + '-' + (u.s + u.len - 1) + (u.lo === 0 && top ? '' : ', ' + rowsText(u)) + ' · '
      + (E.subType(u) === 'LIFE' ? lifeText(u) : u.vars.map((v, k) => VAR_LETTER(k) + (v.rep > 1 ? '×' + v.rep : '') + (k === (u.sel || 0) ? '*' : '')).join(' ') + (E.subType(u) === 'LINKS' ? ' · LINKS' : ''));
  }
  // a LIFE SUB: life conway glider every 2
  const LF = () => window.S88SubLife;
  /** @type {Record<string, 'seed' | 'fill' | 'every' | 'step' | 'most' | 'v'>} */
  const LIFE_NUM = { seed: 'seed', fill: 'fill', every: 'every', step: 'step', most: 'most', vel: 'v' };
  /** @type {readonly ('wrap' | 'join' | 'flat' | 'fresh')[]} */
  const LIFE_ON = ['wrap', 'join', 'flat', 'fresh'];
  function lifeText(u) {
    const l = LF().of(u), d = LF().DEFAULTS;
    return 'LIFE ' + window.S88Automata.nameOf(l.rule) + (window.S88Automata.nameOf(l.rule) === l.rule ? '' : ' (' + l.rule + ')') + ' · ' + (l.cells ? l.cells.length + ' cells drawn' : 'seed ' + l.seed + ', fill ' + l.fill)
      + Object.entries(LIFE_NUM).filter(([k, prop]) => !/seed|fill/.test(k) && l[prop] !== d[prop]).map(([k, prop]) => ' · ' + k + ' ' + l[prop]).join('') + LIFE_ON.filter(k => l[k] !== d[k]).map(k => ' · ' + k + (l[k] ? ' on' : ' off')).join('') + (l.keys === d.keys ? '' : ' · keys ' + l.keys.toLowerCase()) + (l.end === d.end ? '' : ' · end ' + l.end.toLowerCase());
  }
  /** the words after life, as sub.life's arguments: a rule, a first picture, then settings */
  function readLife(words) {
    const a = {}, rest = [];
    for (let i = 0; i < words.length; ++i) {
      const k = words[i].toLowerCase(), v = (words[i + 1] || '').toLowerCase();
      if (LIFE_NUM[k] && /^\d+$/.test(v)) { a[LIFE_NUM[k]] = Number(v); ++i; } else if (LIFE_ON.includes(k) && /^(on|off)$/.test(v)) { a[k] = v === 'on' ? 1 : 0; ++i; } else if (k === 'end' && LF().ENDS.includes(v.toUpperCase())) { a.end = v.toUpperCase(); ++i; } else if (k === 'keys' && LF().KEYS.includes(v.toUpperCase())) { a.keys = v.toUpperCase(); ++i; } else rest.push(words[i]);
    }
    for (let i = rest.length; i >= 0; --i) {
      const rule = rest.slice(0, i).join(' '), shape = rest.slice(i).join(' ');
      if ((!rule || LF().ruleOf(rule)) && (!shape || LF().isShape(shape))) return Object.assign(a, rule ? { rule } : {}, shape ? { shape } : {});
    }
    return { error: 'No rule or shape "' + rest.join(' ') + '". Try: life conway glider, life b36/s23 random seed 7, life rule 30' };
  }
  /** E.setLife from those words */
  function lifeOps(d, w, pi, k, words) { const a = readLife(words), u = d.tracks[w.ti].patterns[pi].subs[k]; return a.error ? a : E.setLife(d, w.ti, pi, k, LF().asked(d, w.drum, u, a, d.tracks[w.ti])); }

  // the shown variant's note a word names: c4, or c4@8 for the one on step 8 (a pad by its number)
  function subNote(word, u, pat, drum) {
    const m = String(word).match(/^([a-g][#b]?-?\d+|\d+)(?:@(\d+))?$/i), key = m ? /^\d+$/.test(m[1]) ? Number(m[1]) : parseKey(m[1]) : -1;
    if (key < 0) return { error: '"' + word + '" is not a note. Write ' + (drum ? 'a pad, as in 0, or 0@8 for the one on step 8.' : 'one like c4, or c4@8 for the one on step 8.') };
    const n = pat.notes.filter(x => E.subInside(u, x) && x.n === key && (m[2] == null || x.s === Number(m[2]))).sort((a, b) => a.s - b.s)[0];
    return n ? { at: [n.s, n.n] } : { error: 'No ' + word + ' in the variant in the grid.' };
  }
  // sub 1 play c4 > e4: a line. sub 1 random c4 e4 g4 x2: a group. sub 1 free e4: neither
  function subRule(d, w, pi, k, u, verb, words) {
    const pat = d.tracks[w.ti].patterns[pi], find = t => subNote(t, u, pat, w.drum);
    if (verb === 'play' || verb === 'stop') {
      const [a, b] = words.join(' ').split('>').map(x => x.trim()), rests = /^!/.test(a || '');
      if (!a || !b) return { error: 'Usage: sub ' + (k + 1) + ' ' + verb + ' c4 > e4, or ' + verb + ' !c4 > e4 for when c4 does not play' };
      const x = find(a.replace(/^!\s*/, '')), y = find(b); if (x.error || y.error) return x.error ? x : y;
      return E.setLine(d, w.ti, pi, k, /** @type {any} */ (x.at), /** @type {any} */ (y.at), { when: rests ? 'RESTS' : 'PLAYS', then: verb.toUpperCase() });
    }
    const times = /^x(\d+)$/i.exec(words[words.length - 1] || ''), list = (times ? words.slice(0, -1) : words).map(find), bad = list.find(x => x.error);
    if (bad || !list.length) return bad || { error: 'Usage: sub ' + (k + 1) + ' ' + verb + ' c4 e4 g4' + (verb === 'free' ? '' : ', and x2 at the end to play two each time') };
    if (verb === 'free') {
      let s = d; const ops = [], go = o => { ops.push(...o); s = O.applyAll(s, o); };
      for (const x of list) { const n = pat.notes.find(q => q.s === x.at[0] && q.n === x.at[1]); go(E.clearLines(s, w.ti, pi, k, x.at)); if (n.group) go(E.setGroup(s, w.ti, pi, k, n.group, { notes: E.subGroups(s.tracks[w.ti].patterns[pi], k).find(g => g.g === n.group).notes.filter(q => q.s !== n.s || q.n !== n.n).map(q => [q.s, q.n]) })); }
      return ops;
    }
    const one = pat.notes.find(q => q.s === list[0].at[0] && q.n === list[0].at[1]), g = (one && one.group) || E.freeGroup(pat, k);
    return g ? E.setGroup(d, w.ti, pi, k, g, { how: verb === 'turn' ? 'IN TURN' : verb.toUpperCase(), n: times ? Number(times[1]) : 1, notes: list.map(x => x.at) }) : { error: 'A SUB has up to 8 groups.' };
  }
  function ruleText(pat, k) {
    const nm = n => rowsText({ lo: n.n, hi: n.n }).split(' to ')[0] + '@' + n.s;
    return E.subLines(pat, k).map(l => l.then.toLowerCase() + ' ' + (l.when === 'RESTS' ? '!' : '') + nm(l.from) + ' > ' + nm(l.to))
      .concat(E.subGroups(pat, k).map(g => (g.how === 'IN TURN' ? 'turn' : g.how.toLowerCase()) + ' ' + g.notes.map(nm).join(' ') + (g.n > 1 ? ' x' + g.n : '')));
  }

  function subCmd(rest) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const usage = 'Usage: sub 12-15 = c5 g4 / ~ · sub 1 add e5 d5 · sub 1 dup · sub 1 b · sub 1 rep b 3 · sub 1 del b · sub 1 keep · sub 1 play c4 > e4 · sub 1 stop c4 > e4 · sub 1 random c4 e4 g4 · sub 1 turn c4 e4 g4 · sub 0-15 c4-c6 life conway glider · sub 1 life rule 30 every 2 · sub 1 type notes';
    const patAt = (d, pi) => d.tracks[w.ti].patterns[pi];
    const list = pi => {
      const subs = (patAt(song(), pi) || {}).subs || [];
      if (!subs.length) push('out', formatScope(w) + ': no SUBs. Try: sub 12-15 = c5 g4 / ~');
      subs.forEach((u, i) => push('out', subText(u, i)));
      if (subs.length) push('out', '(* is the variant in the grid, the one = and the other words edit)');
    };
    if (!rest) { list(w.pi); return; }
    const eq = rest.indexOf('='), all = (eq < 0 ? rest : rest.slice(0, eq)).trim().split(/\s+/), at = all.findIndex(x => /^life$/i.test(x)), head = at < 0 ? all : all.slice(0, at), life = at < 0 ? null : all.slice(at + 1);
    const span = head[0].match(/^(\d+)-(\d+)$/);
    let edit;
    if (span) {
      const a = Number(span[1]), b = Number(span[2]);
      const last = w.drum ? M.padsOf(w.tr) - 1 : 127;
      let lo = 0, hi = last;
      if (head[1]) {
        const m = head[1].match(/^([a-g][#b]?-?\d+|\d+)-([a-g][#b]?-?\d+|\d+)$/i);
        lo = m ? parseKey(m[1]) : -1; hi = m ? parseKey(m[2]) : -1;
        if (lo < 0 || hi < lo || hi > last) { push('err', 'The rows are low-high, e.g. sub 12-15 c4-c5 = ...' + (w.drum ? ' (drum pads: 0-' + last + ')' : '')); return; }
      }
      if (b < a || head.length > 2 || (life && eq >= 0)) { push('err', usage); return; }
      const texts = eq < 0 ? [] : rest.slice(eq + 1).split('/');
      if (texts.length > E.VAR_MAX - 1) { push('err', 'A SUB holds ' + E.VAR_MAX + ' variants at most.'); return; }
      edit = (d, pi, from, to, base, total) => {
        if (total !== to - from) return { error: 'These measures cross sections. Choose one: in ' + (w.ti + 1) + ' s 1' };
        const pat = patAt(d, pi), u = { s: from + a, len: b - a + 1, lo, hi, sel: 0, vars: [{ rep: 1, notes: [] }] };
        if (from + b >= to) return { error: 'Steps here run 0 to ' + (to - from - 1) + '.' };
        if ((pat.subs || []).length >= E.SUB_MAX) return { error: 'All eight SUBs are in use.' };
        if (!E.subFits(pat, u)) return { error: 'That covers part of another SUB. Type sub to see them.' };
        for (const t of texts) {
          const v = readVariant(t, u, w.s);
          if (v.error) return v;
          u.vars.push({ rep: 1, notes: v.notes });
        }
        const at = ['tracks', w.ti, 'patterns', pi, 'subs'], made = pat.subs ? [O.insert(at, pat.subs.length, u)] : [O.set(at, [u])];
        if (!life) return made;
        const ops = lifeOps(O.applyAll(d, made), w, pi, (pat.subs || []).length, life); return Array.isArray(ops) ? made.concat(ops) : ops;
      };
    } else {
      const k = /^\d+$/.test(head[0]) ? Number(head[0]) - 1 : -1, verb = (head[1] || '').toLowerCase();
      const letter = t => /^[a-p]$/i.test(t || '') ? t.toLowerCase().charCodeAt(0) - 97 : -1;
      if (k < 0 || eq >= 0) { push('err', usage); return; }
      edit = (d, pi) => {
        const u = (patAt(d, pi).subs || [])[k];
        if (!u) return { error: 'No SUB ' + (k + 1) + ' here. Type sub to see them.' };
        const need = v => !u.vars[v] ? { error: 'SUB ' + (k + 1) + ' has variants A to ' + VAR_LETTER(u.vars.length - 1) + '.' } : null;
        if (life) return head.length === 1 ? lifeOps(d, w, pi, k, life) : { error: usage };
        if (!verb) return [];
        if (verb === 'type') { const id = (head[2] || '').toUpperCase(), ids = window.S88SubTypes.ids; return ids.includes(id) ? E.setSubType(d, w.ti, pi, k, id) : { error: 'A SUB is ' + ids.join(', ') + ', as in sub ' + (k + 1) + ' type life' }; }
        if (verb === 'keep' && E.subType(u) === 'LIFE') return E.dissolveSub(d, w.ti, pi, k, Math.max(0, Number(head[2] || 1) - 1) * LF().of(u).every);
        if (E.subType(u) === 'LIFE') return { error: 'SUB ' + (k + 1) + ' is LIFE: it has no variants. sub ' + (k + 1) + ' type notes gives them back.' };
        if ((verb === 'add' || verb === 'dup') && u.vars.length >= E.VAR_MAX) return { error: 'A SUB holds ' + E.VAR_MAX + ' variants at most.' };
        if (verb === 'add') {
          const v = readVariant(rest.replace(/^\S+\s+\S+\s*/, ''), u, w.s);
          return v.error ? v : [O.insert(['tracks', w.ti, 'patterns', pi, 'subs', k, 'vars'], u.vars.length, { rep: 1, notes: v.notes })];
        }
        if (verb === 'dup' && head.length === 2) return E.addVariant(d, w.ti, pi, k, true);
        if (verb === 'keep' && head.length === 2) return E.dissolveSub(d, w.ti, pi, k);
        if (/^(play|stop|random|turn|shuffle|free)$/.test(verb)) return subRule(d, w, pi, k, u, verb, head.slice(2));
        if (verb === 'rep') {
          const v = letter(head[2]), n = Number(head[3]);
          if (v < 0 || !Number.isInteger(n) || n < 1 || n > E.REP_MAX) return { error: 'Usage: sub ' + (k + 1) + ' rep b <1..' + E.REP_MAX + '>' };
          return need(v) || E.setRepeat(d, w.ti, pi, k, v, n);
        }
        if (verb === 'del') {
          const v = letter(head[2]);
          if (v < 0) return { error: 'Usage: sub ' + (k + 1) + ' del b (or sub ' + (k + 1) + ' keep: the variant in the grid stays as plain notes)' };
          return need(v) || (u.vars.length < 2 ? { error: 'The last variant stays. To remove the SUB: sub ' + (k + 1) + ' keep' } : E.removeVariant(d, w.ti, pi, k, v));
        }
        const v = head.length === 2 ? letter(verb) : -1;
        return v < 0 ? { error: usage } : need(v) || E.showVariant(d, w.ti, pi, k, v);
      };
      // (looking at one changes nothing: no copy of a shared pattern is made)
      if (!verb && !life) {
        const u = (w.pat.subs || [])[k];
        push(u ? 'out' : 'err', u ? subText(u, k) : 'No SUB ' + (k + 1) + ' here.');
        if (u) ruleText(w.pat, k).forEach(t => push('out', '  ' + t));
        return;
      }
    }
    const res = editScopedPatterns(w, edit);
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    list(res.plan[0].pi);
    setLinks([['PLAY', 'play'], ['SUBS', 'sub'], ['UNDO', 'undo']]);
  }

  // ---- drum rows: kick x...x... snare ....x... (a row shorter than the pattern plays again until it fills it)
  /** a kit's pads by name: the eight words, and pad9 to pad16 in a larger kit */
  const padWords = w => Array.from({ length: M.padsOf(w && w.tr) }, (_, k) => PADS[k] || 'pad' + (k + 1));
  const padOf = (t, w) => { const q = String(t).toLowerCase(); return padWords(w).findIndex((x, k) => x === q || (k < 8 && x[0] === q)); };
  /** @param {any} w @param {number[]} [only] the rows that were just written */
  function showDrums(w, only) {
    const sc = readScopedNotes(w);
    if (sc.error) { push('err', sc.error); return; }
    const used = [...new Set(sc.notes.map(x => M.padOf(w.tr, x.n)))].sort((a, b) => a - b);
    if (!used.length) { push('out', formatScope(w) + ': no hits. Try: drums kick x... snare ....x... hat x.x.'); return; }
    const steps = w.measures ? sc.steps : (w.pat ? w.pat.len : sc.steps);
    const words = padWords(w);
    for (const pad of used) {
      if (only && !only.includes(pad)) continue;
      const row = Array(steps).fill('.');
      sc.notes.forEach(x => { if (M.padOf(w.tr, x.n) === pad && x.s < steps) row[x.s] = (x.v || 100) > 110 ? 'X' : 'x'; });
      push('out', words[pad].padEnd(6) + row.join('').replace(/(.{16})(?=.)/g, '$1|'));
    }
  }
  function drumsCmd(args) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    if (!w.drum) { push('err', 'This is not a drum track. Go to one first: in drums, or make one: track add drums'); return; }
    if (!args.length) { showDrums(w); return; }
    const rows = new Map(), words = padWords(w);
    let pad = -1;
    for (const t of args) {
      if (/^[xX.|-]+$/.test(t) && pad >= 0) { rows.set(pad, (rows.get(pad) || '') + t.replace(/\|/g, '')); continue; }
      pad = padOf(t, w);
      if (pad < 0 || rows.has(pad)) { push('err', pad < 0 ? 'No pad "' + t + '". The pads: ' + (words.length > 12 ? words.slice(0, 12).join(' ') + ' and ' + (words.length - 12) + ' more: drums shows them' : words.join(' ')) : words[pad] + ' is written twice.'); return; }
      rows.set(pad, '');
    }
    const empty = [...rows].find(([, r]) => !r);
    if (empty) { push('err', words[empty[0]] + ' needs a row after it, e.g. ' + words[empty[0]] + ' x...x...'); return; }
    const longest = Math.max(...[...rows.values()].map(r => r.length));
    if (longest > 256) { push('err', 'A row holds 256 steps at most.'); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi];
      const end = w.measures ? hi : Math.max(hi, longest);
      const kept = pat.notes.filter(x => x.s < lo || x.s >= end || !rows.has(M.padOf(w.tr, x.n))), made = [];
      for (const [k, r] of rows) for (let i = lo; i < end; i++) { const c = r[(i - lo) % r.length]; if (c === 'x' || c === 'X') made.push({ s: i, n: k, l: 1, v: c === 'X' ? 120 : 100 }); }
      const ops = end > pat.len ? E.setPatternLength(d, w.ti, pi, end) : [];
      return ops.concat([O.set(at.concat('notes'), cleanNotes(kept.concat(made)))]);
    });
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    showDrums(where(), [...rows.keys()]);
    setLinks([['HEAR', 'hear'], ['PLAY', 'play'], ['UNDO', 'undo']]);
  }

  // ---- mangles: a pattern's generators and rewriters, their settings by name
  const mangleDef = type => (M.MANGLES || []).find(m => m.name === type);
  const manglesHere = w => (M.MANGLES || []).filter(m => m.name !== 'USER' && m.modes.includes(w.tr.mode === 2 ? 1 : w.tr.mode));
  function mangleText(m, i) {
    const d = mangleDef(m.type);
    const ps = d ? d.params.map(q => { const v = (m.p || {})[q.id] ?? q.def; return q.id + ' ' + (q.list ? String(q.list[v] ?? v) : v); }) : [];
    if (d && d.text) ps.push('text ' + (m.p || {}).text);
    return (i + 1) + ': ' + m.type + (m.on === 0 ? ' (off)' : '') + ' · ' + ps.join(', ');
  }
  // settings as typed: seed 7 density 80 (or seed=7); a choice by its name, which may be two words (1/8 dot)
  function readSettings(d, toks) {
    const p = {}, words = toks.join(' ').replace(/\s*=\s*/g, ' ').split(/\s+/).filter(Boolean);
    const known = t => d.params.find(q => q.id.toLowerCase() === t.toLowerCase());
    for (let i = 0; i < words.length;) {
      const word = words[i++];
      if (d.text && word.toLowerCase() === 'text') { p.text = words.slice(i).join(' '); if (!p.text) return { error: 'text needs something after it.' }; break; }
      const q = known(word);
      if (!q) return { error: d.name + ' has no "' + word + '". Its settings: ' + d.params.map(x => x.id).concat(d.text ? ['text'] : []).join(' ') };
      const val = [];
      while (i < words.length && !(val.length && (known(words[i]) || (d.text && words[i].toLowerCase() === 'text')))) val.push(words[i++]);
      const v = val.join(' ');
      const n = q.list ? q.list.findIndex(x => String(x).toUpperCase() === v.toUpperCase()) : Number(v);
      if (q.list ? n < 0 : (!v || !Number.isInteger(n) || n < q.min || n > q.max)) return { error: q.id + ' is ' + (q.list ? 'one of ' + q.list.join(', ') : 'a whole number, ' + q.min + ' to ' + q.max) + '.' };
      p[q.id] = n;
    }
    return { p };
  }
  function mangleCmd(args) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const list = pat => {
      const ms = (pat && pat.mangles) || [];
      ms.forEach((m, i) => push('out', mangleText(m, i)));
      if (!ms.length) push('out', formatScope(w) + ': no mangles.');
    };
    if (!args.length) { list(w.pat); push('out', 'To add: ' + manglesHere(w).map(m => m.name.toLowerCase()).join(' ')); return; }
    if (w.measures) { push('err', 'A mangle works on a whole pattern. Leave the measures first: out'); return; }
    const k = /^\d+$/.test(args[0]) ? Number(args[0]) - 1 : -1;
    let edit;
    if (k >= 0) {
      const rest = args.slice(1), verb = rest.length === 1 ? rest[0].toLowerCase() : '';
      if (!rest.length) { const m = (w.pat.mangles || [])[k]; push(m ? 'out' : 'err', m ? mangleText(m, k) : 'No mangle ' + (k + 1) + ' here.'); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], m = (d.tracks[w.ti].patterns[pi].mangles || [])[k];
        if (!m) return { error: 'No mangle ' + (k + 1) + ' here. Type mangle to see them.' };
        if (verb === 'del') return E.removeMangle(d, w.ti, pi, k);
        if (verb === 'on' || verb === 'off') return [O.set(at.concat(k, 'on'), verb === 'on' ? 1 : 0)];
        const def = mangleDef(m.type), r = def ? readSettings(def, rest) : { error: 'Unknown mangle.' };
        return r.error ? r : [O.set(at.concat(k, 'p'), Object.assign({}, m.p, r.p))];
      };
    } else {
      const def = mangleDef(args[0].toUpperCase());
      if (!def || !manglesHere(w).includes(def)) { push('err', (def ? def.name + ' does not work on this kind of track' : 'No mangle "' + args[0] + '"') + '. Here: ' + manglesHere(w).map(m => m.name.toLowerCase()).join(' ')); return; }
      const r = readSettings(def, args.slice(1));
      if (r.error) { push('err', r.error); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], ms = d.tracks[w.ti].patterns[pi].mangles;
        if (ms && ms.length >= 16) return { error: 'A pattern holds 16 mangles at most.' };
        const m = M.mangle(def.name, { p: r.p }, w.drum);
        return [ms ? O.insert(at, ms.length, m) : O.set(at, [m])];
      };
    }
    const res = editScopedPatterns(w, edit);
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    list(song().tracks[w.ti].patterns[res.plan[0].pi]);
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']]);
  }

  function euclidSteps(hits, steps) {
    const n = clamp(Math.round(steps), 1, 64);
    const k = clamp(Math.round(hits), 0, n);
    if (k === 0) return [];
    const out = [];
    for (let i = 0; i < n; i++) {
      if (Math.floor((i * k) / n) !== Math.floor(((i - 1) * k) / n) || i === 0) {
        if (out.length < k) out.push(i);
      }
    }
    return out;
  }

  function len(args) {
    const w = where();
    if (!w || !w.pat) {
      push('err', 'No active pattern.');
      return;
    }
    if (!args.length || args[0] === 'show') {
      push('out', 'Pattern length: ' + Math.max(1, w.pat.len || 16) + ' steps.');
      return about({ kind: 'phrase', track: w.ti });
    }
    const nLen = Math.round(Number(args[0]));
    if (!Number.isFinite(nLen) || nLen < 1 || nLen > 256) {
      push('err', 'Usage: len <1..256>');
      return about({ kind: 'phrase', track: w.ti });
    }
    /** @type {Op[]} */ const ops = [];
    let d = w.s;
    let targetPi = w.pi;
    let forked = false;
    if (w.sec != null && isPatternSharedOutsideSection(d, w.sec, w.ti, targetPi)) {
      const forkOps = E.copyCell(d, w.sec, w.ti);
      if (forkOps.length) {
        d = O.applyAll(d, forkOps);
        ops.push(...forkOps);
        const scAfter = E.sceneOf(d, w.sec);
        targetPi = scAfter ? scAfter.pats[w.ti] : targetPi;
        forked = true;
      }
    }
    const lenOps = E.setPatternLength(d, w.ti, targetPi, nLen);
    ops.push(...lenOps);
    write(ops);
    push('out', 'Pattern length set to ' + nLen + ' steps' + (forked ? ' (isolated)' : '') + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  function euclid(args) {
    const w = where();
    const hits = Number(args[0]);
    const winSpan = (w && w.measures && w.barSteps)
      ? Math.min(64, (w.measures.to - w.measures.from + 1) * w.barSteps)
      : 16;
    const steps = args[1] != null ? Number(args[1]) : winSpan;
    if (!w || !Number.isFinite(hits) || !Number.isFinite(steps)) {
      push('err', 'Usage: euclid <hits> [steps=16] [pitch]');
      return;
    }
    const nSteps = clamp(Math.round(steps), 1, 64);
    const nHits = clamp(Math.round(hits), 0, nSteps);
    const defaultPitch = w.drum ? 36 : (60 + ((w.s.key || 0) % 12));
    const pitch = args[2] != null && Number.isFinite(Number(args[2])) ? clamp(Math.round(Number(args[2])), 0, 127) : defaultPitch;
    const idxList = euclidSteps(nHits, nSteps);
    const notes = idxList.map(st => ({ s: st, n: pitch, l: 1, v: st === 0 ? 114 : 96 }));
    const res = applyScopedEdit(w, ctx => ({
      notes: ctx.isMeasureScoped ? notes.map(x => Object.assign({}, x, { s: x.s + ctx.stepLo })) : notes,
      len: ctx.isMeasureScoped ? ctx.workLen : Math.max(ctx.workLen, nSteps),
      clipLen: ctx.isMeasureScoped,
    }));
    if (!res.ok) { push('err', res.error); return; }
    if (notes.length) hear(w.ti, notes.slice(0, 8));
    const mask = Array.from({ length: Math.min(nSteps, 32) }, (_, i) => idxList.includes(i) ? 'X' : '.').join('');
    push('out', 'Euclid(' + nHits + ', ' + nSteps + ') on ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + mask);
    return about({ kind: 'phrase', track: w.ti });
  }

  function styleWord(args) {
    const s = (args[0] || '').toLowerCase();
    if (s === 'notes' || s === 'intervals' || s === 'tracker') { W.style = s; push('out', 'Style: ' + s.toUpperCase()); }
    else push('out', 'Current style: ' + style.toUpperCase() + ' (use: notes | intervals | tracker)');
    return about({ kind: 'phrase', track: trackIdx() });
  }

  function unitWord(args) {
    const t = (args[0] || '').toLowerCase(), m = /^1\/(1|2|4|8|16)$/.exec(t);
    if (t && !m && t !== 'off') { push('err', 'Usage: unit 1/1, 1/2, 1/4, 1/8 or 1/16, or unit off'); return; }
    if (t) W.unit = m ? 16 / Number(m[1]) : 0;
    push('out', W.unit ? 'Each note you write is 1/' + 16 / W.unit + ' long: c2*16 plays 16 of them, @2 makes one twice as long, | goes to the next bar.' + (style === 'tracker' ? ' (The tracker style keeps a step a word.)' : '')
      : 'No unit: a bar is shared evenly by what you write in it. To set one: unit 1/8');
  }

  function gateWord(args) {
    const g = args.length ? Number(String(args[0]).replace(/%$/, '')) : gate;
    if (!Number.isInteger(g) || g < 5 || g > 100) { push('err', 'Usage: gate 5..100 (100: a note sounds for its whole length)'); return; }
    W.gate = g;
    push('out', 'Each note you write sounds for ' + (g === 100 ? 'its whole length.' : g + '% of its length. Notes already written stay as they are.'));
  }

  function show() {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    const sc = readScopedNotes(w);
    if (sc.error) { push('err', sc.error); return; }
    const txt = formatPat(w);
    push('out', formatScope(w) + ' (' + style + '): ' + txt);
    return about({ kind: 'phrase', track: w.ti }, w.drum ? null : ('= ' + txt));
  }

  function rows() {
    const w = where();
    if (!w || !PH) { push('err', 'No active pattern.'); return; }
    const sc = readScopedNotes(w);
    if (sc.error) { push('err', sc.error); return; }
    PH.rows(/** @type {any} */ (wholeSteps(sc.notes)), { key: w.s.key || 0, from: 0, steps: Math.max(16, sc.steps || 16) }).forEach(r => push('out', r));
    return about({ kind: 'phrase', track: w.ti });
  }

  function hearIt() {
    const w = where();
    if (!w) { push('err', 'Nothing to hear.'); return; }
    const sc = readScopedNotes(w);
    if (sc.error || !(sc.notes || []).length) { push('err', sc.error || 'Nothing to hear.'); return; }
    hear(w.ti, sc.notes);
    push('out', 'Auditioning ' + formatScope(w) + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  function abc(restStr) {
    const w = where();
    if (!w || !window.S88Abc) { push('err', 'ABC engine unavailable.'); return; }
    if (!restStr) {
      const sc = readScopedNotes(w);
      if (sc.error) { push('err', sc.error); return; }
      const scopedPat = { name: (sc.pat && sc.pat.name) || 'A', len: sc.steps, notes: sc.notes };
      const out = window.S88Abc.patternToAbc(scopedPat, { title: formatScope(w), key: w.s.key || 0, minor: /MIN/i.test(w.s.scale || ''), bpm: w.s.bpm || 120 });
      out.split('\n').forEach(l => push('out', l));
    } else {
      const parsed = window.S88Abc.abcToPattern(restStr.includes('K:') ? restStr : ('X:1\nM:4/4\nL:1/16\nK:' + KEY_NAMES[w.s.key || 0] + '\n' + restStr));
      if (!parsed || !parsed.notes || !parsed.notes.length) { push('err', 'Could not parse ABC notes.'); return; }
      if (!writeNotes(w, parsed.notes)) { push('err', 'Could not import ABC into active scope.'); return; }
      push('out', 'Imported ' + parsed.notes.length + ' notes from ABC into ' + formatScope(w) + '.');
    }
    return about({ kind: 'phrase', track: w.ti });
  }

  function copy() {
    const w = where();
    if (!w) { push('err', 'No pattern.'); return; }
    const sc = readScopedNotes(w);
    if (sc.error) { push('err', sc.error); return; }
    W.clip = (sc.notes || []).map(x => Object.assign({}, x));
    push('out', 'Copied ' + W.clip.length + ' notes from ' + formatScope(w) + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  function paste() {
    const w = where();
    if (!w || !W.clip) { push('err', 'Nothing in clipboard.'); return; }
    if (!writeNotes(w, W.clip)) { push('err', 'Could not paste into active scope.'); return; }
    push('out', 'Pasted ' + W.clip.length + ' notes into ' + formatScope(w) + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  function del() {
    const w = where();
    if (!w) { push('err', 'No pattern.'); return; }
    const res = applyScopedEdit(w, ctx => ({ notes: [], len: ctx.workLen }));
    if (!res.ok) { push('err', res.error); return; }
    push('out', 'Cleared ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  function add(args) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    if (!args[0] || !Number.isFinite(Number(args[0]))) { push('err', 'Say which note, 0 to 127: add 60'); return; }
    const midi = clamp(Number(args[0]), 0, 127);
    const res = applyScopedEdit(w, ctx => {
      const span = Math.max(1, ctx.stepHi - ctx.stepLo);
      const next = ctx.inside.slice();
      next.push({ s: ctx.stepLo + (next.length % span), n: midi, l: 2, v: 100 });
      return { notes: next, len: ctx.workLen };
    });
    if (!res.ok) { push('err', res.error); return; }
    hear(w.ti, [{ s: 0, n: midi, l: 2, v: 95 }]);
    push('out', 'Added MIDI ' + midi + ' to ' + formatScope(w) + '.');
    return about({ kind: 'phrase', track: w.ti });
  }

  /** any scale, by its name or its notes, as changes @param {string} text @returns {Op[] | null} */
  const scaleRead = text => {
    const up = text.trim().toUpperCase();
    if (SCALE_NAMES.includes(up)) return [O.set(['scale'], up)];
    const r = window.S88Scale.read(text, song());
    if (!r || r.error) return null;
    const x = { name: r.name, steps: r.steps.map(v => v * 100), period: 1200 }, X = window.S88World;
    return [O.set(['scale'], X.nearest(/** @type {any} */ (x), M.SCALES)), ...(r.steps.some(v => v % 1) ? [O.set(['tuning'], X.tuning(/** @type {any} */ (x)))] : [])];
  };

  function keyWord(args) {
    const idx = keyIdx(args[0]);
    if (idx < 0) { push('err', 'Usage: key <C..B> [scale]'); return about({ kind: 'harmony' }); }
    const ops = [O.set(['key'], idx)];
    const sc = args.slice(1).join(' ').toUpperCase();
    const any = sc && scaleRead(args.slice(1).join(' '));
    if (any) ops.push(...any);
    else if (sc) { push('err', 'No such scale: ' + args.slice(1).join(' ')); return about({ kind: 'harmony' }); }
    write(ops);
    push('out', 'Key set to ' + KEY_NAMES[idx] + (sc ? ' ' + sc : '') + '.');
    return about({ kind: 'harmony' });
  }

  function scaleWord(restStr) {
    const sc = restStr.toUpperCase();
    const any = scaleRead(restStr);
    if (!any) { push('err', window.S88Scale.read(restStr, song()).error); return about({ kind: 'harmony' }); }
    write(any);
    push('out', 'Scale set to ' + sc + '.');
    return about({ kind: 'harmony' });
  }

  return { applyPhrase, applyTransform, markNotes, cutoffCmd, cloudCmd, rampCmd, cascadeCmd, subCmd, subText, drumsCmd, padWords, mangleCmd, mangleDef, manglesHere, len, euclid, styleWord, unitWord, gateWord, show, rows, hearIt, abc, copy, paste, del, add, keyWord, scaleWord };
};
A.replPhrase = phrase;

A.replWords(phrase, [
  { word: 'write', cat: 'COMPOSE', syntax: 'write <phrase>', example: 'write c4 e g b', about: 'phrase', does: (n, text) => n.applyPhrase(text, false) },
  { word: 'append', cat: 'COMPOSE', syntax: 'append <phrase>', example: 'append a4 g4 e4 c4', about: 'phrase', does: (n, text) => n.applyPhrase(text, true) },
  { word: 'up', cat: 'COMPOSE', syntax: 'up <semitones>', example: 'up 2', about: 'phrase', does: (n, _, args) => n.applyTransform('up', args[0]) },
  { word: 'down', cat: 'COMPOSE', syntax: 'down <semitones>', example: 'down 2', about: 'phrase', does: (n, _, args) => n.applyTransform('down', args[0]) },
  { word: 'oct', cat: 'COMPOSE', syntax: 'oct <octaves>', example: 'oct 1', about: 'phrase', does: (n, _, args) => n.applyTransform('oct', args[0]) },
  { word: 'step', cat: 'COMPOSE', syntax: 'step <degrees>', example: 'step 2', about: 'phrase', does: (n, _, args) => n.applyTransform('step', args[0]) },
  { word: 'inv', cat: 'COMPOSE', syntax: 'inv', example: 'inv', about: 'phrase', does: (n, _, args) => n.applyTransform('inv', args[0]) },
  { word: 'rev', cat: 'COMPOSE', syntax: 'rev', example: 'rev', about: 'phrase', does: (n, _, args) => n.applyTransform('rev', args[0]) },
  { word: 'harm', cat: 'COMPOSE', syntax: 'harm [degrees]', example: 'harm 2', about: 'phrase', does: (n, _, args) => n.applyTransform('harm', args[0]) },
  { word: 'add', cat: 'COMPOSE', syntax: 'add <midi 0..127>', example: 'add 60', about: 'phrase', does: (n, _, args) => n.add(args) },
  { word: 'del', cat: 'COMPOSE', syntax: 'del', example: 'del', about: 'phrase', does: n => n.del() },
  { word: 'copy', cat: 'COMPOSE', syntax: 'copy', example: 'copy', about: 'phrase', does: n => n.copy() },
  { word: 'paste', cat: 'COMPOSE', syntax: 'paste', example: 'paste', about: 'phrase', does: n => n.paste() },
  { word: 'abc', cat: 'COMPOSE', syntax: 'abc [ABC notes]', example: 'abc CDEF | G2E2', about: 'phrase', does: (n, text) => n.abc(text) },
  { word: 'len', cat: 'COMPOSE', syntax: 'len [1..256]', example: 'len 19', about: 'phrase', does: (n, _, args) => n.len(args) },
  { word: 'euclid', cat: 'COMPOSE', syntax: 'euclid <hits> [steps=16] [pitch]', example: 'euclid 5 16', about: 'phrase', does: (n, _, args) => n.euclid(args) },
  { word: 'cloud', cat: 'COMPOSE', syntax: 'cloud [low-high ...] [hits n ...] [vel n ...] [hold n ...] [low|mid|high|even] [bars n] [seed n] [chromatic] | cloud again', example: 'cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low', about: 'phrase', does: (n, _, args) => n.cloudCmd(args) },
  { word: 'vel', cat: 'COMPOSE', syntax: 'vel [1..127 ...] [slow|fast]', example: 'vel 40 110', about: 'phrase', does: (n, _, args) => n.rampCmd('vel', args) },
  { word: 'pitch', cat: 'COMPOSE', syntax: 'pitch [note ...] [slow|fast] [chromatic]', example: 'pitch c3 c5', about: 'phrase', does: (n, _, args) => n.rampCmd('pitch', args) },
  { word: 'hold', cat: 'COMPOSE', syntax: 'hold [steps ...] [slow|fast]', example: 'hold 0.5 4', about: 'phrase', does: (n, _, args) => n.rampCmd('hold', args) },
  { word: 'cascade', cat: 'COMPOSE', syntax: 'cascade <1..32> [step n ...] [up n ...] [every n ...] [fade %] [on steps]', example: 'cascade 4 step 2 every 3 fade 20', about: 'phrase', does: (n, _, args) => n.cascadeCmd(args) },
  { word: 'slide', cat: 'COMPOSE', syntax: 'slide [steps] | slide off [steps]', example: 'slide 3 7 10-11', about: 'phrase', does: (n, _, args) => n.markNotes('slide', args) },
  { word: 'accent', cat: 'COMPOSE', syntax: 'accent [steps] | accent off [steps]', example: 'accent 0 6 12', about: 'phrase', does: (n, _, args) => n.markNotes('accent', args) },
  { word: 'cutoff', cat: 'SOUND', syntax: 'cutoff [0..127 ...] | cutoff off', example: 'cutoff 20 110', about: 'phrase', does: (n, _, args) => n.cutoffCmd(args) },
  { word: 'sub', cat: 'COMPOSE', syntax: 'sub <from-to> [low-high] = <phrase> / <phrase> | sub <from-to> [low-high] life <rule> <shape> | sub <n> <a..p|add|dup|rep|del|keep|type|life>', example: 'sub 12-15 = c5 g4 / ~', about: 'phrase', does: (n, text) => n.subCmd(text) },
  { word: 'drums', cat: 'COMPOSE', syntax: 'drums [kick x... snare ....x... hat x.x.]', example: 'drums kick x... snare ....x... hat x.x.', about: 'phrase', does: (n, _, args) => n.drumsCmd(args) },
  { word: 'mangle', cat: 'COMPOSE', syntax: 'mangle [name] [setting value ...] | mangle <n> <setting value ...|on|off|del>', example: 'mangle acid seed 7 density 80', about: 'phrase', does: (n, _, args) => n.mangleCmd(args) },
  { word: 'show', cat: 'COMPOSE', syntax: 'show', example: 'show', about: 'phrase', does: n => n.show() },
  { word: 'rows', cat: 'COMPOSE', syntax: 'rows', example: 'rows', about: 'phrase', does: n => n.rows() },
  { word: 'hear', cat: 'COMPOSE', syntax: 'hear', example: 'hear', about: 'phrase', does: n => n.hearIt() },
  { word: 'style', cat: 'COMPOSE', syntax: 'style <notes|intervals|tracker>', example: 'style intervals', about: 'phrase', does: (n, _, args) => n.styleWord(args) },
  { word: 'unit', cat: 'COMPOSE', syntax: 'unit [1/1|1/2|1/4|1/8|1/16|off]', example: 'unit 1/8', does: (n, _, args) => n.unitWord(args) },
  { word: 'gate', cat: 'COMPOSE', syntax: 'gate [5..100]', example: 'gate 50', does: (n, _, args) => n.gateWord(args) },
  { word: 'key', cat: 'SESSION', syntax: 'key <C..B> [scale]', example: 'key A MINOR', about: 'harmony', does: (n, _, args) => n.keyWord(args) },
  { word: 'scale', cat: 'SESSION', syntax: 'scale <SCALE>', example: 'scale DORIAN', about: 'harmony', does: (n, text) => n.scaleWord(text) },
]);
})();
