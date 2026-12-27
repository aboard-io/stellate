// THE FACE OF MORTAR (docs/MORTAR.md): one hit as it comes in and as it goes out, and under it the low note. Its attack, its rest,
// the note's height and its end are held where they are drawn, in blue. The settings stand below, in the order that the sound flows.
//
//   S88Mortar.shape(face)   the picture (ui/kit/fx-shapes.js, SHAPES)
//   S88Mortar.board(o)      every setting, a part at a time side by side (ui/kit/fx-face.js)
//   S88Mortar.hit(v)        what the settings make of one hit, by the rule of src/stellate88/Mortar.cpp (tests/mortar.test.mjs)
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = v => (Math.round(v * 10) / 10).toString();
const db = v => 20 * Math.log10(Math.max(1e-6, v)), msg = (id, args) => root.S88L10n.t(id, args), gain = d => Math.pow(10, d / 20);
const draw = (cls, d) => `<path class="${cls}" d="${d}"/>`, line = pts => pts.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('');
const IDS = ['KIND', 'DRIVE', 'ATTACK', 'SUSTAIN', 'CRUNCH', 'DAMP', 'UNDER', 'NOTE', 'KEY', 'RING', 'GLUE', 'THRESHOLD', 'OUTPUT'];

// ---- one hit, half a millisecond at a time
const DT = 0.0005, STEPS = 2400, LOUDEST = 0.5; // (its front stands at -6 dBFS)
const came = t => (t < 0.001 ? t / 0.001 : 0.55 * Math.exp(-(t - 0.001) / 0.016) + 0.45 * Math.exp(-(t - 0.001) / 0.12));
// the three curves, and what comes out of one as loud as it went in: LOUD is how loud drums are how often (Mortar.cpp, evened)
const LOUD = [0.033, 0.086, 0.138, 0.188, 0.234, 0.283, 0.340, 0.407, 0.487, 0.581, 0.688, 0.823, 1.000, 1.257, 1.683, 2.894], USUAL = 0.064;
const CURVES = [[x => x / Math.sqrt(1 + x * x), 0.35, 1], [Math.tanh, 0, 1.2], [x => clamp(x, -1, 1), 0, 2]];
function driven(kind, db) {
  const [f, lean, into] = CURVES[kind], g = gain(db) * into, rest = f(lean), bent = x => (Math.abs(f(x * g + lean) - rest) + Math.abs(f(lean - x * g) - rest)) / 2;
  let was = 0, now = 0; for (const l of LOUD) { const x = l * USUAL; was += x * x; now += (((f(x * g + lean) - rest) ** 2 + (f(lean - x * g) - rest) ** 2) / 2); }
  const even = Math.sqrt(was / now), wet = Math.min(1, db / 3); return a => a * (1 - wet) + bent(a) * even * wet;
}
/** V: the settings in their units, by id. Gives { in, out }, each against the loudest of what came in */
function hit(v) {
  const out = new Float32Array(STEPS), drive = driven(v.KIND, v.DRIVE);
  const fall = 1 - Math.exp(-DT / 0.018), slow = 1 - Math.exp(-DT / 0.4), up = 1 - Math.exp(-DT / 0.027), back = 1 - Math.exp(-DT / 0.14), eases = 1 - Math.exp(-DT / 0.009), wide = 0.032 / DT;
  const down = o => (o < -4 ? 0 : o > 4 ? -0.6 * o : -0.6 * (o + 4) * (o + 4) / 16);
  let e1 = 0, e2 = 0, e3 = 0, mid = 0, top = 0, gr = 0; const anew = 1 - Math.exp(-DT / 0.002);
  for (let i = 0; i < STEPS; ++i) {
    const a = came(i * DT) * LOUDEST, eps = 3e-4;
    // (the most of the last 32 ms, smoothed on its way down: after its front a hit only falls, so that is how loud it was then)
    top = i > wide && came((i - wide) * DT) * LOUDEST > a ? came((i - wide) * DT) * LOUDEST : Math.max(a, i > wide ? 0 : top); if (a > e1) e1 = mid = a; mid += (top - mid) * eases; e1 += (mid - e1) * eases;
    e2 = e1 > e2 ? e2 + (e1 - e2) * fall : e1; e3 = Math.max(e1, e3 * (1 - slow));
    const rises = Math.log((e1 + eps) / (e2 + eps)); e3 += (e1 - e3) * clamp((rises - 0.5) / 0.7, 0, 1) * anew; // (a new hit is what the rest is measured by)
    const tail = clamp(db((e3 + eps) / (e1 + eps)), 0, 25);
    const punch = v.ATTACK * (1 - Math.exp(-Math.max(0, rises) / 0.7)) + v.SUSTAIN / 25 * tail;
    let y = drive(a) * gain(punch);
    if (v.GLUE) { const want = down(db(y) - v.THRESHOLD); gr += (want - gr) * (want < gr ? up : back); y *= gain(gr - Math.max(-6, down(-18 - v.THRESHOLD))); }
    out[i] = y * gain(v.OUTPUT) / LOUDEST;
  }
  return out;
}
/** how high the low note stands, S seconds after it began: 60 dB down at its end */
const rings = (s, ring) => (s < 0 ? 0 : Math.pow(10, -3 * s / ring));

/** the note that sounds: its own, or the song's key where it stands nearest to that (Mortar.cpp, settle) */
function sounding(note, key) { note = Math.floor(note + 0.5); if (key < 0) return note; let d = (((key - note) % 12) + 12) % 12; if (d > 6) d -= 12; return note + d; }

/** a setting's value in words: Note says what sounds too, where the song's key moves it */
function says(q, v, text, at, key) {
  if (q.id !== 'NOTE' || at('KEY') < 50) return text;
  const note = Math.round(root.S88FxShapes.real(q, v)), heard = sounding(note, key); return heard === note ? text : text + ' \u2192 ' + root.S88.noteName(heard);
}

function shape(face) {
  const { sheet, small } = face, X = root.S88FxShapes, q = id => sheet.params.find(x => x.id === id);
  const values = (p = face.p()) => Object.fromEntries(IDS.map(id => [id, X.real(q(id), p[q(id).k] ?? q(id).def)]));
  const sounds = v => sounding(v.NOTE, v.KEY > 0 ? face.key().root : -1);
  const LONG = 4, SOON = 0.03, WOKEN = 0.02, LOW = -36, HIGH = 11, FULL = 1.5; // the axes: seconds, more room for what comes soon; when the note begins; dB; the note against the kick
  const far = Math.log(1 + LONG / SOON), at01 = t => Math.log(1 + Math.max(0, t) / SOON) / far, time = u => SOON * (Math.exp(clamp(u, 0, 1) * far) - 1);
  let W = 1, up = 1, under = 1;
  const handles = small ? [] : [...sheet.picture.handles, { k: q('RING').k, role: 'across' }].map(n => ({ k: n.k, role: n.role, id: sheet.params[n.k].id }));
  for (const n of handles) n.drag = (dx, dy, v) => {
    const s = sheet.params[n.k], r = X.real(s, v);
    if (n.id === 'RING') return X.knobAt(s, Math.max(0.04, time(at01(r + WOKEN) + dx / W) - WOKEN));
    if (n.id === 'UNDER') return X.knobAt(s, r + dy / under * FULL * 100);
    return X.knobAt(s, r - dy / up * (HIGH - LOW));
  };
  // ---- what is heard: from the start of a hit on
  const STEP = 64 / ((root.S88?.sampleRate?.() || 0) || 48000);
  let now = null, heard = null, slow = -90, top = -60, clock = -1e9, taken = 0;
  const done = () => { if (now && now.in.length * STEP > 0.05) heard = now; now = null; };
  // (what is drawn is a hit that is over, whole; it stands until the next is. A quieter one ends it, and its note goes on alone)
  function hear(kind, d) {
    if (kind === 'gain') { for (const g of d.gr) taken = Math.min(g, taken * 0.997); return; }
    if (kind !== 'level') return;
    if (d.at < clock - 0.5) now = heard = null; clock = d.at;
    for (let i = 0; i < d.in.length; ++i) {
      const v = d.in[i];
      if (v > slow + 8 && v > -70 && (!now || now.in.length * STEP > 0.05)) { if (v > top - 14) { done(); now = { in: [], out: [], key: [], end: 0, top }; } else if (now && !now.end) now.end = now.in.length; }
      slow = v > slow ? slow + (v - slow) * 0.06 : Math.max(-90, slow - 0.12); top = Math.max(v, top - 0.004, -60);
      if (!now) continue;
      now.top = top; now.in.push(v); now.out.push(d.out[i]); now.key.push(d.key ? d.key[i] : -200);
      if (now.in.length * STEP >= LONG) done();
    }
  }
  let key = '', shaped = null;
  function look(w, ht, word) {
    const left = small ? 4 : 44, right = small ? 4 : 16, head = small ? 4 : 12, foot = small ? 4 : 24, v = values();
    const H = ht - head - foot, base = head + H * 0.66; W = w - left - right; up = base - head; under = H * 0.34 - 4;
    const px = t => left + at01(t) * W, py = d => base - clamp((d - LOW) / (HIGH - LOW), 0, 1) * up, ty = a => base + clamp(a / FULL, 0, 1) * under;
    const k = JSON.stringify(v); if (k !== key) { key = k; shaped = hit(v); }
    const N = Math.max(60, Math.round(W / 2)), ts = Array.from({ length: N + 1 }, (_, i) => time(i / N)), of = t => shaped[Math.min(STEPS - 1, Math.round(t / DT))], late = t => t >= STEPS * DT;
    const grey = ts.map(t => [px(t), py(db(came(t)))]), made = ts.map(t => [px(t), late(t) ? base : py(db(of(t)))]), out = [], at = {};
    const shut = pts => line(pts) + `L${f1(left + W)} ${f1(base)}L${left} ${f1(base)}Z`;
    if (!small) for (const [t, name] of [[0.01, '10 ms'], [0.1, '100 ms'], [1, '1 s']]) out.push(draw('fs-grid', `M${f1(px(t))} ${head}V${f1(ht - foot)}`), `<text x="${f1(px(t))}" y="${ht - 7}" text-anchor="middle">${name}</text>`);
    // how high: against the loudest of what came in, and the note against the kick
    if (!small) for (const [y, name] of [[py(0), '0 dB'], [py(-12), '\u221212'], [py(-24), '\u221224'], [ty(1), '100%']]) out.push(draw('fs-grid', `M${left} ${f1(y)}H${f1(left + W)}`), `<text class="mo-high" x="${left - 6}" y="${f1(y + 4)}" text-anchor="end">${name}</text>`);
    // the note: a lobe for each half of a turn, while there is room to draw one
    const note = sounds(v), hz = 440 * Math.pow(2, (note - 69) / 12), level = v.UNDER / 100, tone = t => { const a = level * rings(t - WOKEN, v.RING), wide = W / far / (t + SOON) / (2 * hz); const drawn = clamp((wide - 3) / 6, 0, 1); return ty(a * (1 - drawn * (1 - Math.abs(Math.sin(2 * Math.PI * hz * t))))); };
    const fine = Array.from({ length: Math.round(W * 2) + 1 }, (_, i) => time(i / (W * 2))), low = level > 0 && fine.map(t => [px(t), tone(t)]);
    const live = (word === 'live' || word === 'test') && heard;
    if (live) {
      const cols = Array.from({ length: Math.round(W) + 1 }, () => null), last = heard.end || heard.in.length;
      for (let i = 0; i < heard.in.length; ++i) { const c = Math.round(at01(i * STEP) * W), z = cols[c] ||= [-200, -200, -200]; if (i < last) { z[0] = Math.max(z[0], heard.in[i]); z[1] = Math.max(z[1], heard.out[i]); } z[2] = Math.max(z[2], heard.key[i]); }
      // (soon after a hit a point is wider than a column: the line goes straight to the next)
      const pts = []; cols.forEach((z, c) => { if (z) pts.push([left + c, z]); });
      const of1 = j => pts.filter(([, z]) => z[j] > -199).map(([x, z]) => [x, py(z[j] - heard.top)]), lobes = pts.map(([x, z]) => [x, ty(gain(z[2] - heard.top))]), shape = z => (z.length ? line(z) + `V${f1(base)}H${f1(z[0][0])}Z` : ''), ends = left + at01(last * STEP) * W, m = face.id.replace(/\W/g, '-') + '-fades';
      // (it goes out of sight where the next hit came, and is not cut off)
      out.push(`<defs><linearGradient id="${m}g" gradientUnits="userSpaceOnUse" x1="${f1(ends - 36)}" x2="${f1(ends)}" y1="0" y2="0"><stop stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="${f1(w)}" height="${f1(ht)}"><rect width="${f1(w)}" height="${f1(ht)}" fill="url(#${m}g)"/></mask></defs>`);
      out.push(`<g mask="url(#${m})">`, draw('fs-came', shape(of1(0))), draw('fs-in', line(of1(0))), draw('fs-does', shape(of1(1))), draw('fs-out', line(of1(1))), '</g>');
      if (lobes.some(z => z[1] > base + 1)) out.push(draw('fs-does strong', shape(lobes)), draw('fs-out thin', line(lobes)));
      // the settings' own hit, faint: the points stand on it
      out.push(draw('mo-own', line(made))); if (low) out.push(draw('mo-own', line(ts.map(t => [px(t), ty(level * rings(t - WOKEN, v.RING))]))));
    } else {
      out.push(draw('fs-came', shut(grey)), draw('fs-in', line(grey)), draw('fs-does', shut(made)), draw('fs-out', line(made)));
      if (low) out.push(draw('fs-does strong', shut(low)), draw('fs-out thin', line(low)));
    }
    if (!small) { // which line is which, and how much the glue takes
      const x = left + W - 118, row = i => head + 8 + i * 18, name = (i, id) => `<text x="${f1(x + 30)}" y="${f1(row(i) + 5)}">${msg(id)}</text>`;
      out.push(draw('fs-in', `M${f1(x)} ${f1(row(0))}h22`), name(0, 'mortar-in'), draw('fs-out', `M${f1(x)} ${f1(row(1))}h22`), name(1, 'mortar-out'));
      // (the note as it sounds: in the song's key it is not always the one that was asked for)
      if (level > 0) out.push(draw('fs-does strong', `M${f1(x)} ${f1(row(v.GLUE ? 3 : 2) - 4)}h22v8h-22Z`), `<text class="mo-note" x="${f1(x + 30)}" y="${f1(row(v.GLUE ? 3 : 2) + 5)}">${root.S88.noteName(note)}</text>`);
      if (v.GLUE) { const g = live ? clamp(-taken / 12, 0, 1) : 0; out.push(`<rect class="mo-takes" x="${f1(x - 26)}" y="${f1(row(2) - 4)}" width="48" height="8" rx="2"/>`, `<rect class="mo-took" x="${f1(x + 22 - 48 * g)}" y="${f1(row(2) - 4)}" width="${f1(48 * g)}" height="8" rx="2"/>`, name(2, 'mortar-glue')); if (live) out.push(`<text class="mo-less" x="${f1(left + W)}" y="${f1(row(2) + 5)}" text-anchor="end">${(taken < -0.05 ? '\u2212' : '') + Math.abs(taken).toFixed(1)} dB</text>`); }
    }
    out.push(draw('fs-floor', `M${left} ${f1(base)}H${f1(left + W)}`));
    // (where Sustain is held: at 0.12 s, sooner where that would be over the end of the note)
    const at22 = level > 0 && Math.abs(px(v.RING + WOKEN) - px(0.12)) < 48 && base - py(db(of(0.12))) < 48 ? 0.05 : 0.12;
    for (const n of handles) {
      if (n.id === 'ATTACK') at[n.role + n.k] = [px(0.0045), py(db(of(0.0045)))];
      if (n.id === 'SUSTAIN') at[n.role + n.k] = [px(at22), Math.min(base - 10, py(db(of(at22))))];
      if (n.id === 'UNDER') at[n.role + n.k] = [px(0.028), ty(level * rings(0.028 - WOKEN, v.RING))];
      if (n.id === 'RING' && level > 0) at[n.role + n.k] = [px(v.RING + WOKEN), base]; // (where the note ends)
    }
    // (a short note's end stands a finger away from where its height is held)
    { const [a, b] = ['UNDER', 'RING'].map(id => { const n = handles.find(z => z.id === id); return n && at[n.role + n.k]; }); if (a && b && b[0] - a[0] < 46 && Math.abs(b[1] - a[1]) < 46) b[0] = a[0] + 46; }
    // each is named where it is held, on the side with room
    for (const n of handles) { const p = at[n.role + n.k]; if (p) { const end = p[0] > left + W - 90; out.push(`<text class="mo-name" x="${f1(p[0] + (end ? -15 : 15))}" y="${f1(p[1] + 5)}"${end ? ' text-anchor="end"' : ''}>${sheet.params[n.k].label}</text>`); } }
    return { html: out.join(''), at, text: '', word: live ? word : 'settings' };
  }
  return { handles, hear, look, kinds: ['level', 'gain'], reset() { now = heard = null; clock = -1e9; slow = -90; top = -60; taken = 0; } };
}

function board({ sheet, h, control, shown }) {
  const groups = []; for (const q of sheet.params) { const label = GROUP[q.id], g = groups.find(z => z.label === label) || (groups.push({ label, knobs: [] }), groups[groups.length - 1]); g.knobs.push(q.k); }
  groups[groups.length - 1].knobs.push('mix');
  const glue = groups.find(g => g.knobs.includes(sheet.params.find(q => q.id === 'GLUE').k));
  const add = e => { shown.push(e); return e; };
  return h('div', { class: 'mo-parts' }, groups.map(g => h('section', { class: g === glue ? 'mo-glue' : '', 'aria-label': words(sheet, g) }, h('h3', null, words(sheet, g)), h('div', { class: 'mo-set' }, g.knobs.map(k => add(control(k)))))) );
}
// (which part a setting is in: the file's own groups, whose names it gives)
const GROUP = { KIND: 0, DRIVE: 0, ATTACK: 1, SUSTAIN: 1, CRUNCH: 2, DAMP: 2, UNDER: 3, NOTE: 3, KEY: 3, RING: 3, GLUE: 4, THRESHOLD: 4, OUTPUT: 5 };
const words = (sheet, g) => { const own = sheet.groups.find(z => z.knobs.some(k => g.knobs.includes(k))); return own ? own.label : ''; };

root.S88Mortar = { shape, says, board, hit, sounding, rings, came, DT };
if (typeof module !== 'undefined') module.exports = root.S88Mortar;
})(typeof window !== 'undefined' ? window : globalThis);
