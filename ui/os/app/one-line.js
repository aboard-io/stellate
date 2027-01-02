// STELLATE 88 core: A SONG IN ONE LINE (docs/ONE-LINE.md), the command song.line and the sounds a part's name stands for. The line
// is read by os/music/one-line.js. Here its parts become tracks, its sections scenes, its curves automation. No drawing.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, O = window.S88Ops, H = window.S88Chords, Lib = window.S88Library, OL = window.S88OneLine;
/** @typedef {{ preset?: string, kit?: string, low?: number, gate?: number, mono?: number, level?: number, pan?: number, echo?: number, room?: number, fold?: number, swing?: number, cut?: number, res?: number }} Sound */
/** what a part's name stands for: a sound of the library, the lowest note its 0 can be, and how it sits among the others. The first letters are enough; where they fit two, the first here */
// <spl sounds> made by tools/content.mjs from ui/spl/starts/sounds.spl: change it there
/** @type {Record<string, Sound>} */
const SOUNDS = {
  drums: { kit: 'Club kit' },
  bass: { preset: 'Ladder bass', low: 28, gate: 80, mono: 1 },
  lead: { preset: 'Saw lead', low: 60, gate: 85, mono: 1, level: 66, echo: 25, room: 15 },
  keys: { preset: 'Tine piano, model', low: 55, gate: 90, level: 72, room: 15 },
  pad: { preset: 'Soft saw pad', low: 55, fold: 1, level: 62, room: 35 },
  acid: { preset: 'Acid bass', low: 31, gate: 55, mono: 1, level: 78, echo: 12 },
  sub: { preset: 'Sub bass', low: 28, gate: 90, mono: 1, level: 84 },
  reese: { preset: 'Reese bass', low: 28, gate: 95, mono: 1 },
  stab: { preset: 'Rave chord stab', low: 55, gate: 40, level: 64, echo: 35, room: 20 },
  pluck: { preset: 'Synth pluck', low: 60, gate: 60, level: 70, echo: 25, room: 15 },
  organ: { preset: 'Drawbar organ, model', low: 55, gate: 90, level: 66, room: 15 },
  skank: { preset: 'Drawbar organ, model', low: 55, gate: 40, fold: 1, level: 68, echo: 40, room: 15 },
  piano: { preset: 'Grand piano, model', low: 60, level: 78, room: 15 },
  comp: { preset: 'Grand piano, model', low: 55, gate: 60, fold: 1, level: 70, room: 15 },
  harpsichord: { preset: 'Harpsichord, model', low: 60, gate: 92, level: 74, room: 20 },
  guitar: { preset: 'Nylon guitar, model', low: 52, level: 76, room: 15 },
  harp: { preset: 'Harp, model', low: 55, level: 76, room: 30 },
  cello: { preset: 'Cello, model', low: 36, gate: 92, level: 76, pan: 20, room: 25 },
  viola: { preset: 'Violin, model', low: 50, gate: 95, level: 72, pan: 10, room: 25 },
  tune: { preset: 'Flute, model', low: 60, gate: 92, level: 74, room: 25 },
  violin: { preset: 'Violin, model', low: 60, gate: 95, level: 72, pan: -15, room: 25 },
  flute: { preset: 'Flute, model', low: 67, gate: 92, level: 74, room: 30 },
  oboe: { preset: 'Oboe, model', low: 60, gate: 92, level: 70, room: 25 },
  clarinet: { preset: 'Clarinet, model', low: 55, gate: 92, level: 72, room: 25 },
  horn: { preset: 'French horn, model', low: 48, gate: 92, level: 72, room: 30 },
  trumpet: { preset: 'Muted trumpet, model', low: 58, gate: 88, level: 68, room: 25 },
  sax: { preset: 'Tenor sax, model', low: 50, gate: 88, level: 72, room: 20 },
  choir: { preset: 'Choir aahs, model', low: 55, level: 70, room: 40 },
  voice: { preset: 'Choir aahs, model', low: 60, level: 70, room: 35 },
  strings: { preset: 'String ensemble, model', low: 55, level: 68, room: 30 },
  upright: { preset: 'Upright bass, model', low: 28, gate: 92, mono: 1, level: 82 },
  bells: { preset: 'Tubular bells, model', low: 60, level: 66, room: 40 },
  music: { preset: 'Music box, model', low: 72, level: 74, room: 30 },
  kalimba: { preset: 'Kalimba, model', low: 60, level: 78, echo: 15, room: 20 },
  marimba: { preset: 'Marimba, model', low: 55, level: 80, room: 20 },
  vibes: { preset: 'Vibraphone, model', low: 55, level: 74, room: 25 },
  gong: { preset: 'Gong ageng, model', low: 36, level: 82, room: 30 },
  saron: { preset: 'Saron, model', low: 60, level: 74, room: 25 },
  kenong: { preset: 'Kenong, model', low: 60, level: 74, pan: 20, room: 25 },
  drone: { preset: 'Swelling string drone', low: 36, level: 72, room: 45 },
  tanpura: { preset: 'Tanpura, synth', low: 48, level: 76, room: 25 },
  sitar: { preset: 'Sitar, model', low: 48, level: 76, room: 20 },
  koto: { preset: 'Koto, model', low: 55, level: 78, room: 25 },
  breaks: { kit: 'Acoustic kit, sampled', level: 84 },
  jazz: { kit: 'Jazz kit, sampled', swing: 62 },
  brushes: { kit: 'Brush kit, sampled', swing: 62 },
  lofi: { kit: 'Lo-fi kit, sampled', swing: 57 },
  boom: { kit: 'Boom machine kit' },
  electro: { kit: 'Electro kit' },
  rock: { kit: 'Power kit, sampled' },
  hands: { kit: 'Hand drum kit, sampled' },
  tabla: { kit: 'Tabla kit, model' },
  samba: { kit: 'Samba kit, model', swing: 54 },
  gamelan: { kit: 'Gamelan kit, model' },
};
// </spl>
const list = (/** @type {string} */ kind) => L.loadPresets(kind) || [], fail = (/** @type {string} */ why, /** @type {string} */ word) => { const e = /** @type {any} */ (new Error(why)); e.word = word; return e; };
/** a part's name as a sound: one of these, else one of the library's by its name or by the words in it @param {string} name @returns {Sound & { rec: any, name: string }} */
const sound = name => {
  const q = name.toLowerCase().replace(/\s*\d+$/, ''), own = Object.keys(SOUNDS).find(k => k === q) || Object.keys(SOUNDS).find(k => k.startsWith(q)) || Object.keys(SOUNDS).find(k => q === k + 's' || q === k.replace(/s$/, ''));
  const of = own ? SOUNDS[own] : null, rec = of && (of.kit ? Lib.named(list('kits'), of.kit) : Lib.named(list('patches'), /** @type {string} */ (of.preset)));
  if (of && rec) return { ...of, rec, name: /** @type {string} */ (own) };
  const ws = q.split(/[\s,-]+/).filter(Boolean), has = (/** @type {any} */ x) => ws.every(w => x.name.toLowerCase().includes(w)), kit = Lib.named(list('kits'), name) || (/kit|drum/.test(q) && list('kits').find(has));
  const patch = kit ? null : Lib.named(list('patches'), name) || list('patches').filter(has).sort((/** @type {any} */ a, /** @type {any} */ b) => a.name.length - b.name.length)[0];
  if (kit) return { kit: kit.name, rec: kit, name: kit.name };
  if (patch) { const c = String(patch.cat || '') + ' ' + patch.name, low = /bass/i.test(c); return { preset: patch.name, rec: patch, name: patch.name, low: low ? 28 : /pad|string|choir|chord|organ/i.test(c) ? 55 : 60, ...(low ? { mono: 1, gate: 90 } : {}), level: low ? 80 : 72, room: low ? 0 : 20 }; }
  throw fail('No sound is called "' + name + '". Some that are: ' + near(q).join(', ') + '.', name);
};
/** the names most like one that is not there @param {string} q */
const near = q => { const pairs = (/** @type {string} */ s) => new Set([...s].slice(1).map((c, i) => s[i] + c)), a = pairs(q); const all = Object.keys(SOUNDS), like = all.map(k => ({ k, n: [...pairs(k)].filter(x => a.has(x)).length + (k[0] === q[0] ? 0.5 : 0) })).sort((x, y) => y.n - x.n).filter(x => x.n > 0.5).slice(0, 3).map(x => x.k); return [...new Set(like.concat('drums', 'bass', 'acid', 'piano', 'violin', 'pad'))].slice(0, 6); };

// A line can specify signed degrees in its name. Keep those octaves only
// where the degree still agrees with the actual chord at the barline.
function harmonyOf(pr,s,at,bars,bar) {
  const steps=/^-?\d+( -?\d+)*$/.test(pr.name) ? pr.name.split(' ').map(Number) : null;
  if (!pr.chords.length || !steps && pr.name?.[0]!=='<') return null;
  const scale=M.scaleSteps(OL.CHORDS[s.scale]||s.scale);
  return Array.from({length:bars},(_,i)=>{
    const c=window.S88Lock.chordAt(s,(at+i)*bar).symbol;
    const pc=H.rootPc(c,s), nm=window.S88Phrase.name(pc,s.key,s.scale).replace(/-?\d/,'');
    if (steps) {
      const d=scale.indexOf((pc-s.key+12)%12);
      const by=steps[i%steps.length];
      if ((by%scale.length+scale.length)%scale.length===d) return {by,name:String(by)};
    }
    const tones=steps || c.deg || OL.CHORDS[s.scale] || scale.length!==7 ? null : M.chordTones(c.q);
    return OL.chordOn(pc,nm[0],tones,s.key,s.scale,nm);
  });
}
/** the open song, for a part written alone: its sections and its harmony @param {any} song */
const open = song => {
  const {s,why}=window.S88SectionCut.divide(song);
  if (why) throw fail(why,'');
  const m = s.meter || { num: 4, den: 4 }, bar = m.num * 16 / m.den, n = M.scaleSteps(s.scale).length; let at = 0;
  const insts = s.sections.map((x,k) => {
    const i = s.scenes.findIndex(q => q.id === x.scene), sc = s.scenes[i] || {}, nm = String(sc.name || '');
    const bars = Math.max(1, Math.round(x.bars * 16 / bar)), pr = s.progs?.find(p => p.id === sc.prog) || s.progs?.[0];
    const row = { name: nm, q: /^[A-H]$/i.test(nm) ? nm.toUpperCase().charCodeAt(0) - 65 : i, still: /^[a-h]$/.test(nm), tail: nm === 'END', bars, at, harmony: pr ? harmonyOf(pr,s,at,bars,bar) : null, k };
    at += bars;
    return row;
  });
  return { source:s, key: s.key || 0, scale: s.scale, num: m.num, den: m.den, bar, insts, degrees: n };
};
/** a line read against the library, and against the open song where it is parts alone @param {string} text */
const read = text => OL.read(text, { scales: M.SCALE_NAMES, sound, get song() { return open(M.song); } });
const explain = (/** @type {string} */ text) => OL.explain(text, { scales: M.SCALE_NAMES, sound, get song() { return open(M.song); } });
const ready = () => Promise.all(['patches', 'kits'].map(k => L.presetsReady(k)));

const PARAM = /** @type {Record<string, { param: string, k?: number }>} */ ({ cut: { param: 'cutoff' }, res: { param: 'res' }, drive: { param: 'drive' }, vol: { param: 'level' }, pan: { param: 'pan' }, echo: { param: 'send' }, room: { param: 'send' } });
/** how loud a part is beside the tune, of its own level */
const BESIDE = /** @type {Record<string, number>} */ ({ tune: 1.25, under: 0.5, bass: 0.7, octave: 0.4 });
/** the bus with an echo or a room, made when the song has none @param {any} s @param {'echo' | 'room'} k @returns {number} */
const busFor = (s, k) => {
  const at = s.buses.findIndex((/** @type {any} */ b) => window.S88SendsToBuses.kindOf(b) === (k === 'echo' ? 'echo' : 'space')); if (at >= 0) return at;
  if (s.buses.length >= M.MAX_BUSES) throw fail('The song has as many buses as it can hold, and none with ' + (k === 'echo' ? 'an echo' : 'a room') + '. Leave ' + k + ' out, or take a bus away.', k);
  const type = k === 'echo' ? 'DELAYLAB' : 'VERBLAB';
  s.buses = s.buses.concat([Object.assign(A.busWith(s, { type }), { level: k === 'echo' ? 60 : 70 })]);
  return s.buses.length - 1;
};
const COLOURS = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'TEAL', 'SKY', 'PURPLE', 'PINK'];
const title = (/** @type {string} */ t) => t[0].toUpperCase() + t.slice(1);
/** the harmony as a row of chords, so that the song shows it @param {any[]} h @param {any} cx */
const chordsOf = (h, cx) => { const pcs = M.scaleSteps(OL.CHORDS[cx.scale] || cx.scale), n = pcs.length, pc = (/** @type {number} */ d) => (pcs[((d % n) + n) % n] + cx.key) % 12, beats = cx.num * 4 / cx.den;
  return h.map(c => { const d = c.by; if (c.alt || c.q) { const root = (pcs[((d % n) + n) % n] + (c.alt ? c.alt[d % 7] : 0) + cx.key + 12) % 12, at = (/** @type {number} */ k) => (pcs[(d + k) % 7] + c.alt[(d + k) % 7] + cx.key - root + 24) % 12, q = c.q || (at(2) === 3 ? at(4) === 6 ? 'DIM' : 'MIN' : at(4) === 8 ? 'AUG' : 'MAJ'); return c.alt ? { root: H.ROOTS[root], q, beats } : { deg: H.DEGREES[d % 7], q, beats }; }
    const root = c.semi != null ? (cx.key + c.semi) % 12 : pc(d), third = (pc(d + 2) - root + 12) % 12, fifth = (pc(d + 4) - root + 12) % 12, minor = pcs.includes(3) && !pcs.includes(4), q = n !== 7 ? (minor ? 'MIN' : 'MAJ') : fifth === 6 ? 'DIM' : fifth === 8 ? 'AUG' : third === 3 ? 'MIN' : 'MAJ'; return n === 7 ? { deg: H.DEGREES[((d % 7) + 7) % 7], q, beats } : { root: H.ROOTS[root], q, beats }; }); };
/** what was read, as a song: a new one, or the open one with these parts in it @param {any} r @param {string} name @returns {any} */
const build = (r, name) => {
  const cx = r.cx, whole = !!r.head, B = cx.bar, s = /** @type {any} */ (O.clone(whole ? A.INIT.song() : cx.source)), blank = O.clone(A.INIT.song().tracks[1]);
  let rows = /** @type {{ base: any, bars: number, pats: number[] }[]} */ ([]);
  if (whole) {
    Object.assign(s, { name, bpm: r.head.bpm || 120, key: cx.key, scale: cx.scale, swing: r.head.swing || Math.max(50, ...r.tracks.map((/** @type {any} */ t) => t.sound.swing || 0)), tracks: [], automation: [], progs: [], curScene: 0 });
    if (cx.num !== 4 || cx.den !== 4) s.meter = { num: cx.num, den: cx.den };
    rows = r.sections.map((/** @type {any} */ x) => ({ base: { name: x.name, prog: x.harmony ? OL.harmonyText(x.harmony).replace(/^(.{23}).{2,}$/, '$1…') : '' }, bars: x.bars, pats: [] }));
    for (const h of new Set(rows.map(x => x.base.prog))) s.progs.push({ id: 'p' + (s.progs.length + 1), name: h || '0', chords: chordsOf(h ? r.head.harmony : [{ by: 0 }], cx) });
    rows.forEach(x => { x.base.prog = s.progs.find((/** @type {any} */ p) => p.name === (x.base.prog || '0')).id; });
  } else {
    rows = r.sections.map((/** @type {any} */ x, /** @type {number} */ k) => {
      const sc = s.scenes.find((/** @type {any} */ q) => q.id === s.sections[k].scene);
      return { base: sc, bars: x.bars, pats: sc.pats.slice() };
    });
  }
  for (const t of r.tracks) {
    const nm = title(t.name).slice(0, 24), old = whole ? -1 : s.tracks.findIndex((/** @type {any} */ x) => x.name.toLowerCase() === nm.toLowerCase()), i = old < 0 ? s.tracks.length : old, S = t.sound, sets = t.sets, get = (/** @type {string} */ k, /** @type {number} */ d) => sets[k] ? sets[k][0] : d;
    s.buses = s.buses || []; const sends = /** @type {number[]} */ ([]), into = /** @type {Record<string, number>} */ ({}); for (const k of /** @type {('echo' | 'room')[]} */ (['echo', 'room'])) if (sets[k] || S[k]) { into[k] = busFor(s, k); while (sends.length <= into[k]) sends.push(0); sends[into[k]] = get(k, S[k] || 0); }
    const level = sets.vol || sets.plain ? get('vol', S.level || 80) : Math.min(100, Math.round((S.level || 80) * (BESIDE[t.role] || 1)));
    if (i >= 32) throw fail('A song has 32 tracks at most.', '');
    const tr = O.clone(blank), patterns = /** @type {any[]} */ ([]), ids = new Map();
    Object.assign(tr, { name: nm, color: whole || old < 0 ? COLOURS[i % 8] : s.tracks[i].color, midiCh: i % 16 + 1, follow: 'OFF', mode: S.kit ? 3 : t.poly ? 0 : S.mono ? 1 : 0, level, pan: get('pan', t.voices > 1 ? Math.round((t.voice / (t.voices - 1) - 0.5) * 70) : S.pan || 0), sends });
    if (S.kit) { tr.kit = S.rec.kit.slice(0, M.MAX_PADS).map((/** @type {any} */ p, /** @type {number} */ k) => M.patch(Object.assign({ note: 36 + k }, O.clone(p)))); while (tr.kit.length < M.MIN_PADS) tr.kit.push(Object.assign(A.INIT.patch(), { name: 'PAD ' + (tr.kit.length + 1), note: 36 + tr.kit.length })); }
    else { tr.patch = L.patchFrom(S.rec); for (const k of ['cut', 'res', 'drive']) if (sets[k]) { tr.patch[k] = sets[k][0]; } }
    rows.forEach((row, k) => {
      const sec = t.secs[k]; while (row.pats.length < i) row.pats.push(-1); if (!sec.notes.length) { row.pats[i] = -1; return; }
      const long = row.bars * B, len = OL.loop(sec.notes, long, B), notes = sec.notes.filter((/** @type {any} */ n) => n.s < len).map((/** @type {any} */ n) => ({ s: n.s, n: n.n, l: n.l, v: n.v, ...(n.g ? { g: 1 } : {}), ...(n.a ? { a: 1 } : {}) })), id = JSON.stringify([len, notes]);
      if (!ids.has(id)) { ids.set(id, patterns.length); patterns.push(Object.assign(O.clone(blank.patterns[0]), { name: String.fromCharCode(65 + patterns.length % 26) + (patterns.length > 25 ? Math.floor(patterns.length / 26) : ''), len, notes })); }
      row.pats[i] = ids.get(id);
    });
    if (patterns.length > 64) throw fail('The ' + t.name + ' never comes round: more than 64 patterns. A shorter form, or a formula with a % in it.', t.name);
    tr.patterns = patterns.length ? patterns : [O.clone(blank.patterns[0])]; s.tracks[i] = tr;
    s.automation = (s.automation || []).filter((/** @type {any} */ a) => old < 0 || a.target.track !== i);
    const bars = rows.reduce((a, x) => a + x.bars, 0) * B / 16;
    const lane = (/** @type {string} */ k, /** @type {number[][]} */ points) => { const ids2 = new Set(s.automation.map((/** @type {any} */ a) => a.id)); let n = 1; while (ids2.has('a' + n)) ++n; s.automation.push({ id: 'a' + n, name: (nm + ' ' + k).toUpperCase().slice(0, 24), target: { track: i, label: k.toUpperCase(), ...PARAM[k], ...(into[k] != null ? { k: into[k] } : {}) }, mode: 'override', on: 1, points: points.map(([bar, val]) => ({ bar: +bar.toFixed(2), val, curve: 'linear' })) }); };
    for (const [k, v] of Object.entries(sets)) if (v.length > 1 && PARAM[k] && !(t.role === 'octave' && k === 'vol')) lane(k, v.map((x, j) => [bars * j / (v.length - 1), k === 'pan' ? (x + 100) / 200 : x / 100]));
    if (t.ride) lane('vol', t.ride.map((/** @type {number[]} */ [bar, x]) => [bar * B / 16, +(x * level / 100).toFixed(3)]));
  }
  // the scenes: a section that plays the same as another is the same scene
  const scenes = /** @type {any[]} */ ([]), by = new Map(), used = new Set(), sections = /** @type {any[]} */ ([]), old = whole ? [] : s.scenes;
  rows.forEach((row, k) => {
    while (row.pats.length < s.tracks.length) row.pats.push(-1); const id = JSON.stringify([row.base.id || row.base.name, row.base.prog, row.pats]);
    if (!by.has(id)) { let own = row.base.id && !used.has(row.base.id) ? row.base.id : ''; for (let n = 1; !own; ++n) if (!used.has('s' + n) && !old.some((/** @type {any} */ x) => x.id === 's' + n)) own = 's' + n; used.add(own); by.set(id, own); scenes.push(Object.assign({}, row.base, { id: own, color: row.base.color || M.COLORS[scenes.length % 8], pats: row.pats })); }
    sections.push(Object.assign({}, whole ? {} : s.sections[k], { scene: by.get(id), bars: row.bars * B / 16 })); delete sections[k].repeat;
  });
  for (const x of old) if (!used.has(x.id)) { const p = x.pats.slice(); while (p.length < s.tracks.length) p.push(-1); scenes.push(Object.assign({}, x, { pats: p })); }
  if (scenes.length > 64) throw fail('That is more than 64 different sections: a delayed voice makes each one new. A shorter form.', '');
  // (sections that follow each other alike in an open song stay as they were)
  s.scenes = scenes; s.sections = sections; return s;
};
/** what a line made, for whoever shows it: each part, its notes over the whole song @param {any} r */
const made = r => ({ hint: r.hint || '', bars: r.bars, bar: r.cx.bar, sections: r.sections.map((/** @type {any} */ x) => ({ name: x.name, at: x.at, bars: x.bars })), parts: r.tracks.map((/** @type {any} */ t) => ({ name: title(t.name), text: t.voice ? '' : t.all + ':' + t.text, sound: t.sound.rec.name, drum: !!t.sound.kit, notes: t.secs.flatMap((/** @type {any} */ x, /** @type {number} */ k) => x.notes.map((/** @type {any} */ n) => ({ s: n.s + r.sections[k].at * r.cx.bar, n: n.n, l: n.l, a: n.a || 0 }))) })) });
/** a line put in the song, one Undo; playing, it takes over at the next bar. It throws what is wrong, or gives what it made @param {string} text @param {string} [name] */
const put = async (text, name) => {
  await ready(); const r = read(text); if (!r.ok) throw fail(r.error, r.word);
  if (!r.tracks.length) { const h = r.head, s = O.clone(M.song); if (h.scale) Object.assign(s, { key: h.key, scale: h.scale }); if (h.bpm) s.bpm = h.bpm; if (h.swing) s.swing = h.swing; if (h.num) s.meter = { num: h.num, den: h.den }; if (!A.replaceSong(s, 'ONE LINE', false)) throw fail(A.songNo, ''); return null; }
  const s = build(r, name || [...new Set(r.tracks.map((/** @type {any} */ t) => title(t.name.replace(/ \d+$/, ''))))].slice(0, 3).join(', ')); if (!A.replaceSong(s, 'ONE LINE')) throw fail(A.songNo, '');
  return made(r);
};
/** is this for here: a part or two, or a song's words and then its parts? */
const is = (/** @type {string} */ text) => { const ps = OL.pieces(String(text).trim()); if (!ps.length) return false; if (OL.partOf(ps[0])) return true; if (ps.length > 1 && OL.partOf(ps[1])) return true; try { const h = OL.head(ps[0], M.SCALE_NAMES); return !!h && h.n > 1 && h.scale !== undefined; } catch (e) { return false; } };
A.oneLine = { SOUNDS, sound, read, explain, explained: OL.explained, build, put, is, ready, made };
C.defs('files', [
  { id: 'song.lineExplain', words: ['explain line', 'one line explain'], args: { text: 'str' }, label: 'EXPLAIN ONE-LINE SONG', short: 'EXPLAIN LINE', icon: 'help', tip: 'Expand every piece of a one-line song and explain what each token does',
    whyNot: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => typeof a.text === 'string' && is(a.text) ? '' : 'Write a one-line song to explain',
    when: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => typeof a.text === 'string' && is(a.text),
    run: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => {
      const ex = explain(String(a.text || '')), text = OL.explained(ex);
      // (the whole of it where there is a console to read it in, and else its first lines)
      if (!A.consoleList?.(text)) window.S88Host.say(text);
      return ex;
    },
    gen: () => ({ text: 'Am 126; bass: a c d x8; drums: k8 h2' }) },
  { id: 'song.line', outside: 'it waits for a song to be made', words: ['one line', 'short song', 'acid', 'minuet'], args: { text: 'str', name: 'str?' }, label: 'SONG IN ONE LINE', short: 'ONE LINE', icon: 'newdoc', tip: 'A whole song written in one line (~240–300 chars) or a quick part for the open song: Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c2 d e g a] cut20..85 stay / f1 f2 e1 g2 a1 c2 e1 xDB; pad:[0,2,4]x8 room15..55; stab:.|[0,2,4]x(3,16) echo0..60..15; drums:k8 c08 h2 %8s000F / k8 c08 hA',
    whyNot: (c, a) => a.text && is(a.text) ? '' : 'Write a key and a tempo, then parts: Am 126; bass: a c d x8; drums: k8 h2', when: (c, a) => !!a.text && is(a.text),
    next: () => [{ command: 'transport.play', args: {}, why: 'Hear the one-line song' }, { command: 'mix.smart', args: {}, why: 'Balance levels and EQ across the generated parts' }],
    gen: () => ({ text: 'Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c2 d e g a] cut20..85 stay / f1 f2 e1 g2 a1 c2 e1 xDB; pad:[0,2,4]x8 room15..55; stab:.|[0,2,4]x(3,16) echo0..60..15 / [0,2,4]x(5,16); drums:k8 c08 h2 %8s000F / k8 c08 hA %4s000B' }), run: (c, a) => put(a.text, a.name) },
]);
})();
