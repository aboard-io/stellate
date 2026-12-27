// S88App.fork (docs/FORK.md): a dinner fork as an ordinary sound, and the scale that suits a sound as an ordinary tuning.
// The listening is ui/os/app/fork-ear.js, which measures any sound. Of a fork itself all is known, so a script needs no engine
// for its scale. The room and a script use the same commands. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C } = window;
const W = /** @type {any} */ (window), msg = W.S88L10n.t, Ear = W.S88ForkEar;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const icon = 'fork', TINES = ['tine1', 'tine2', 'tine3', 'tine4'], MAP = 60;

// ---------------------------------------------------------------- the fork
// A tine is a bar held at one end: twice as short is four times as high. One of 50 mm sounds an octave above
// the key that is played: a fork is small.
// A long tine rings longest. A gentle tap leaves the short ones nearly still.
const LENGTH = 50;
const PLAIN = ['OSC', 'TABLE']; // (a song keeps a plain wave as a table of it)
const SETTINGS = { tine1: [36, 70, 60], tine2: [36, 70, 50], tine3: [36, 70, 44], tine4: [36, 70, 37], ring: [.2, 8, 3], hard: [0, 100, 70] };
// <spl forks> made by tools/content.mjs from ui/spl/rooms/forks.spl: change it there
const PRESETS = {
  dinner: {  },
  salad: { tine1: 63, tine2: 53, tine3: 47.5, tine4: 40, ring: 1.6 },
  carving: { tine1: 70, tine2: 57.15, tine3: 49.5, tine4: 40.41, ring: 6, hard: 55 },
  bent: { tine1: 66, tine2: 55, tine3: 49, tine4: 38.5, ring: 2.4, hard: 85 },
  toy: { tine1: 68, tine2: 56, tine3: 49.5, tine4: 41, ring: 0.6, hard: 95 },
};
// </spl>
const centsOf = mm => 2400 * Math.log2(LENGTH / mm);
const levelOf = (k, hard) => Math.round((110 - k * 13 * (1 - hard / 100) - k * 3) * 100) / 100;
function patch(set) {
  const ops = TINES.map((key, k) => {
    const mm = set[key], d = clamp(set.ring * 1000 * (mm / LENGTH) ** 2, 40, 30000);
    return M.op({ type: 'OSC', wave: 0, ratio: 5, fine: Math.round(centsOf(mm) * 100) / 100, unison: 1, detune: 0, vel: 40 + 12 * k,
      level: levelOf(k, set.hard), pan: 0, env: { a: 1, d: Math.round(d), s: 0, r: Math.round(clamp(d * .3, 60, 2500)) } });
  });
  return M.patch({ name: 'FORK', algo: 11, cut: 127, res: 0, fenv: 0, keytrack: 0, slop: 0, width: 0, level: 96, ops });
}
function settings(p) {
  if (p?.name !== 'FORK' || p.ops?.length !== 4 || p.ops.some(o => !PLAIN.includes(o.type) || !o.env)) return null;
  const mm = p.ops.map(o => Math.round(LENGTH / 2 ** (o.fine / 2400) * 100) / 100);
  return { ...Object.fromEntries(TINES.map((k, i) => [k, mm[i]])),
    ring: Math.round(p.ops[1].env.d / (mm[1] / LENGTH) ** 2 / 10) / 100,
    hard: clamp(Math.round(100 - 100 * (101 - p.ops[3].level) / 39), 0, 100) };
}
const forks = s => s.tracks.flatMap((tr, t) => tr.mode < 3 && settings(tr.patch) ? [t] : []);
const find = (c, a) => a.t != null ? forks(c.s).includes(a.t) ? a.t : -1 : forks(c.s).includes(c.t) ? c.t : forks(c.s)[0] ?? -1;
/** its four tones, SECS after the tap, as strong as the ear has them */
function tones(set, secs = 0, key = MAP) {
  const hz = 880 * 2 ** ((key - 69) / 12);
  return TINES.map((name, k) => {
    const f = hz * 2 ** (centsOf(set[name]) / 1200), fall = set.ring * (set[name] / LENGTH) ** 2;
    // (an envelope of the engine is 60 dB down at the end of its time)
    return { f, fall, a: (levelOf(k, set.hard) / 127) ** 2 * 10 ** (-3 * secs / fall) * Ear.weigh(f) };
  });
}
/** those that can be told from silence, against the strongest */
function partials(set, secs, key) {
  const list = tones(set, secs, key), top = Math.max(...list.map(p => p.a));
  return list.map(p => ({ f: p.f, a: p.a / top })).filter(p => p.a > .008);
}
// (what is listened to: the tap at its middle, and the ring once the tap is over but before it has died)
const PARTS = { tap: () => .09, ring: set => Math.min(.9, set.ring * .35) };
const found = (set, part = 'ring') => Ear.notes(Ear.curve(partials(set, PARTS[part](set))));

// ---------------------------------------------------------------- the tuning
/** a scale as the program's own tuning, from middle C. What is measured to a cent is not written finer than that */
const tuning = (cents, period = 1200, name = 'FORK', root = MAP) =>
  ({ name: String(name).toUpperCase().slice(0, 24), scale: [...new Set(cents.map(c => Math.round(c)))].concat(Math.round(period)), root });
const own = t => !!t && /^FORK\b/.test(t.name);
function scaleOf(c, a) {
  if (a.cents) return { cents: a.cents, period: a.period ?? 1200 };
  const t = find(c, a);
  return t < 0 ? null : Ear.scale(found(settings(c.s.tracks[t].patch), a.part), { weak: a.weak });
}
function scaleError(c, a) {
  if (a.part != null && !Object.hasOwn(PARTS, a.part)) return msg('fork-bad-part');
  if (a.where != null && !['song', 'track'].includes(a.where)) return msg('fork-bad-where');
  const q = scaleOf(c, a);
  if (!q) return msg('fork-missing');
  const { cents, period } = q;
  if (!(period >= 100 && period <= 4800) || !Array.isArray(cents) || cents.length > 64) return msg('fork-bad-scale');
  if (cents.some((v, i) => !(Number.isFinite(v) && v >= 1 && v < period - .5 && (!i || Math.round(v) > Math.round(cents[i - 1]))))) return msg('fork-bad-scale');
  if (!cents.length) return msg('fork-no-scale');
  if (a.where !== 'track') return '';
  const tr = c.s.tracks[a.t ?? c.t];
  return !tr ? msg('fork-no-track') : tr.mode > 2 ? msg('fork-no-keys') : '';
}

// ---------------------------------------------------------------- a new fork, or the one there is
function put(s, t, set) {
  const sound = patch(set), scale = Ear.scale(found(set));
  if (t >= 0) {
    const ops = [O.set(['tracks', t, 'patch'], sound)];
    // (its keys follow its tines, unless somebody has put another tuning there)
    if (own(s.tracks[t].tuning)) ops.push(O.set(['tracks', t, 'tuning'], scale.cents.length ? tuning(scale.cents, scale.period) : null));
    return ops;
  }
  const names = s.tracks.map(tr => tr.name);
  let k = 1;
  while (names.includes('FORK' + (k > 1 ? ' ' + k : ''))) k++;
  const add = E.addTrack(s, { name: 'FORK' + (k > 1 ? ' ' + k : ''), mode: 0, level: 80 }), tr = /** @type {any} */ (add[0]).items[0];
  tr.patch = sound;
  tr.tuning = scale.cents.length ? tuning(scale.cents, scale.period) : null;
  return add;
}
const full = (c, a) => (a.fresh || find(c, a) < 0) && c.s.tracks.length >= A.maxTracks() ? msg('fork-full') : '';
function setError(c, a) {
  if (find(c, a) < 0) return msg('fork-missing');
  if (!Object.hasOwn(SETTINGS, a.key)) return msg('fork-bad-key', { keys: Object.keys(SETTINGS).join(', ') });
  const [low, high] = SETTINGS[a.key];
  return Number.isFinite(a.value) && a.value >= low && a.value <= high ? '' : msg('fork-bad-value', { low, high });
}

// ---------------------------------------------------------------- notes in a pattern, wherever its keys are
/** the key and the bend that give CENTS above middle C on a track: its own tuning's key where there is one */
function keyFor(s, tr, cents) {
  const want = MAP + cents / 100;
  let best = null;
  for (let n = 0; n < 128; n++) {
    const p = window.S88TuningLine.placeOf(s, tr, n);
    if (p != null && (!best || Math.abs(p - want) < Math.abs(best.off))) best = { n, off: want - p };
  }
  if (best) best.off = Math.round((best.off) * 100) / 100;
  return best;
}
function chordError(c, a) {
  if (!Array.isArray(a.cents) || !a.cents.length || a.cents.length > 12 || a.cents.some(v => !(v >= -2400 && v <= 4800))) return msg('fork-bad-scale');
  const list = a.to ?? [c.t];
  if (!Array.isArray(list) || !list.length || list.some(t => !c.s.tracks[t])) return msg('fork-no-track');
  return list.some(t => c.s.tracks[t].mode > 2) ? msg('fork-no-keys') : '';
}

const writes = ['tracks', 'scenes.*.pats'], keys = Object.keys(PRESETS);
C.defs('fork', [
  { id: 'fork.use', args: { preset: 'str?', t: 'int?', fresh: 'bool?' }, writes, icon,
    label: () => msg('fork-use'), tip: () => msg('fork-use-tip'),
    when: (c, a) => (a.preset == null || Object.hasOwn(PRESETS, a.preset)) && !full(c, a),
    whyNot: (c, a) => a.preset != null && !Object.hasOwn(PRESETS, a.preset) ? msg('fork-bad-preset', { list: keys.join(', ') }) : full(c, a),
    gen: (c, r) => ({ preset: keys[Math.floor(r() * keys.length)] }),
    run(c, a) {
      const t = a.fresh ? -1 : find(c, a);
      if (t >= 0 && !a.preset) return [];
      return put(c.s, t, { ...start(), ...PRESETS[a.preset] });
    } },
  { id: 'fork.set', args: { key: 'str', value: 'num', t: 'int?' }, writes, icon,
    needs: c => forks(c.s).length ? null : ['fork.use', {}],
    label: () => msg('fork-set'), tip: () => msg('fork-set-tip'),
    when: (c, a) => !setError(c, a), whyNot: setError, gen: (c, r) => ({ key: 'tine1', value: 40 + Math.floor(r() * 30) }),
    run(c, a) {
      const t = find(c, a);
      return put(c.s, t, { ...settings(c.s.tracks[t].patch), [a.key]: a.value });
    } },
  { id: 'fork.scale', args: { cents: 'list?', period: 'num?', where: 'str?', t: 'int?', part: 'str?', weak: 'bool?', name: 'str?' }, writes: ['tuning', 'tracks.*.tuning'], icon: 'fork',
    needs: c => forks(c.s).length ? null : ['fork.use', {}],
    label: () => msg('fork-scale'), tip: () => msg('fork-scale-tip'),
    when: (c, a) => !scaleError(c, a), whyNot: scaleError, gen: () => ({ cents: [316, 386, 498, 702, 884] }),
    run(c, a) {
      const { cents, period } = scaleOf(c, a), t = tuning(cents, period, a.name ? 'FORK ' + a.name : 'FORK');
      return [O.set(a.where === 'track' ? ['tracks', a.t ?? c.t, 'tuning'] : ['tuning'], t)];
    } },
  { id: 'fork.chord', args: { cents: 'list', to: 'list?', l: 'num?' }, writes: ['tracks.*.patterns'], icon: 'chord',
    label: () => msg('fork-chord'), tip: () => msg('fork-chord-tip'),
    when: (c, a) => !chordError(c, a), whyNot: chordError, gen: () => ({ cents: [0, 498, 884] }),
    run: (c, a) => (a.to ?? [c.t]).flatMap(t => {
      const tr = c.s.tracks[t], p = t === c.t ? c.p : tr.cur ?? 0, pat = tr.patterns[p], l = a.l ?? pat.len;
      const added = a.cents.map(v => keyFor(c.s, tr, v)).filter(Boolean)
        .map(({ n, off }) => M.note({ s: 0, n, l, v: 90, ...(Math.abs(off) >= .01 ? { x: { b: [0, off] } } : {}) }));
      const kept = pat.notes.filter(q => q.s !== 0 || !added.some(z => z.n === q.n));
      return [O.set(['tracks', t, 'patterns', p, 'notes'], added.concat(kept))];
    }) },
]);
function start() { return Object.fromEntries(Object.entries(SETTINGS).map(([k, v]) => [k, v[2]])); }

Object.assign(A, { fork: { SETTINGS, TINES, PRESETS, PARTS, LENGTH, start, patch, settings, tones, partials, found, forks, tuning, keyFor, centsOf } });
})();
