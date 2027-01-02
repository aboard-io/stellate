// THE WALK: long random runs of the song's commands (their own gen, and WAYS below for those that need a name or an id), and what
// must hold after every step:
//   nothing throws, no op is refused, and the song is valid by its schema;
//   undo gives back exactly the song before and redo the song after, step by step, and again for the whole run at the end;
//   the song saved, loaded and saved again is the same;
//   a command that says it cannot run changes nothing;
//   nothing points at what is gone (loose), and what is moved, copied or removed takes what points at it along (aims);
//   undo and redo add nothing to the song, however often.
// A failure is made short: commands are left out for as long as it still happens.
//   node tests/command-walk.js [SONG|all] [SEED] [STEPS]     SONG: a name of songs() below; the seed is printed
//   ONLY=insert,track   commands of these families only      KEEP=1   go on after a failure (each kind is shown once)
// tests/commands/walk.js runs a short one, and holds what this found.
'use strict';
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', 'ui');

/** the same numbers for the same seed @param {number} seed */
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** @param {any} H the commands with no screen (tests/headless.js) */
module.exports = H => {
  const G = /** @type {any} */ (globalThis), M = H.M, C = G.S88C, O = G.S88Ops, S = G.S88Schema, Doc = G.S88Doc, E = G.S88Edits, A = G.S88App, U = H.U, Host = G.S88Host, State = G.S88State;
  const pick = (/** @type {any[]} */ l, /** @type {() => number} */ r) => l[Math.floor(r() * l.length)];
  const inserts = (/** @type {any} */ t) => A.inserts(t);

  // ===================================================================== what points at what
  const INS = /^INSERT (\d) (.+)$/, MAN = /^MANGLE (\d+) /;
  /** every place in the song that names another by its number or its name: { at, kind, to }, to: what it names, or null when that is not there
   * @param {any} s @returns {{ at: string, kind: string, to: any }[]} */
  const aims = s => {
    const out = /** @type {any[]} */ ([]), say = (/** @type {string} */ at, /** @type {string} */ kind, /** @type {any} */ to) => out.push({ at, kind, to: to ?? null });
    const track = (/** @type {string} */ at, /** @type {any} */ t) => { if (t >= 0) say(at, 'track', s.tracks[t]); };
    const design = (/** @type {string} */ at, /** @type {any} */ p) => { if (p >= 0) say(at, 'design', (s.micro || [])[p]); };
    const group = (/** @type {string} */ at, /** @type {any} */ g) => { if (g > 0) say(at, 'bus', (s.buses || [])[g - 1]); };
    const sends = (/** @type {string} */ at, /** @type {any} */ of) => (of?.sends || []).forEach((/** @type {number} */ v, /** @type {number} */ k) => { if (v > 0) say(`${at}.sends.${k}`, 'bus', (s.buses || [])[k]); });
    const chain = (/** @type {string} */ at, /** @type {any[]} */ l) => (l || []).forEach((x, k) => {
      if (!x || x.type === 'OFF') return;
      if (x.key >= 0) { track(`${at}.${k}.key`, x.key); const kit = s.tracks[x.key]?.kit; /* (a kit is kept while its track is of another kind, and so is what listens to its drums) */ if (x.keyPad >= 0 && s.tracks[x.key]) say(`${at}.${k}.keyPad`, 'pad', kit && kit[x.keyPad]); }
      if (x.type === 'USER') design(`${at}.${k}.prog`, x.prog);
    });
    const place = (/** @type {string} */ at, /** @type {any} */ of, /** @type {string} */ p) => { if (typeof p !== 'string' || p.startsWith('host:')) return; const ks = p.split('.').map(k => (/^\d+$/.test(k) ? +k : k)), up = ks.slice(0, ks[0] === 'inserts' || ks[0] === 'buses' || ks[0] === 'kit' || ks[0] === 'sounds' ? 2 : 1); if (up.length > 1) say(at, 'place', O.get(of, up)); };
    const sound = (/** @type {string} */ at, /** @type {any} */ p, /** @type {any} */ tr) => { if (!p) return;
      (p.mod || []).forEach((/** @type {any} */ r, /** @type {number} */ k) => { const m = INS.exec(String(r?.dst)); if (m) { const x = inserts(tr)[+m[1] - 1]; say(`${at}.mod.${k}`, 'insert', x && x.type !== 'OFF' ? x : null); } });
      (p.ops || []).forEach((/** @type {any} */ o, /** @type {number} */ k) => { if (o?.type === 'TABLE' && o.table) say(`${at}.ops.${k}.table`, 'table', G.S88D.tables?.some?.((/** @type {any} */ t) => t.name === o.table) ? o.table : (s.tables || []).find((/** @type {any} */ t) => t.name === o.table) || o.table); });
      (p.trackIn || []).forEach((/** @type {any} */ q, /** @type {number} */ k) => track(`${at}.trackIn.${k}`, q[0]));
    };
    const lanes = (/** @type {string} */ at, /** @type {any} */ q, /** @type {any} */ tr) => (q?.lanes || []).forEach((/** @type {any} */ l, /** @type {number} */ k) => { const m = INS.exec(l.dst), n = MAN.exec(l.dst); if (m) { const x = inserts(tr)[+m[1] - 1]; say(`${at}.lanes.${k}`, 'insert', x && x.type !== 'OFF' ? x : null); } if (n) say(`${at}.lanes.${k}`, 'mangle', (q.mangles || [])[+n[1]]); });
    s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
      const at = 'tracks.' + t;
      chain(at + '.inserts', inserts(tr)); track(at + '.wordsFrom', tr.wordsFrom); track(at + '.playsInto', tr.playsInto);
      group(at + '.out', tr.out); group(at + '.vca', tr.vca); sends(at, tr); (tr.kit || []).forEach((/** @type {any} */ p, /** @type {number} */ k) => sends(`${at}.kit.${k}.strip`, p?.strip)); (tr.auxOut || []).forEach((/** @type {number} */ g, /** @type {number} */ k) => group(`${at}.auxOut.${k}`, g));
      sound(at + '.patch', tr.patch, tr); (tr.kit || []).forEach((/** @type {any} */ p, /** @type {number} */ k) => { sound(`${at}.kit.${k}`, p, tr); chain(`${at}.kit.${k}.strip`, p?.strip?.inserts || (p?.strip?.insert ? [p.strip.insert] : [])); });
      (tr.sounds || []).forEach((/** @type {any} */ g, /** @type {number} */ k) => { sound(`${at}.sounds.${k}.patch`, g.patch, tr); (g.kit || []).forEach((/** @type {any} */ p, /** @type {number} */ j) => sound(`${at}.sounds.${k}.kit.${j}`, p, tr)); });
      Object.entries(tr.units || {}).forEach(([id, u]) => { sound(`${at}.units.${id}.patch`, u.patch, tr); (u.kit || []).forEach((/** @type {any} */ p, /** @type {number} */ j) => sound(`${at}.units.${id}.kit.${j}`, p, tr)); });
      Object.entries(tr.midiKnobs || {}).forEach(([cc, p]) => place(`${at}.midiKnobs.${cc}`, tr, /** @type {any} */ (p)));
      tr.patterns.forEach((/** @type {any} */ q, /** @type {number} */ p) => { E.musics(q).forEach((/** @type {any} */ { at: a, q: x }) => lanes([at, 'patterns', p, ...a].join('.'), x, tr)); Object.entries(q.units || {}).forEach(([id, u]) => { say(`${at}.patterns.${p}.units.${id}`, 'unit', (tr.units || {})[id]); lanes(`${at}.patterns.${p}.units.${id}`, u, tr); });
        (q.spans || []).forEach((/** @type {any} */ x, /** @type {number} */ k) => { if (x.src != null) say(`${at}.patterns.${p}.spans.${k}.src`, 'source', (q.srcs || [])[x.src]); }); });
      (tr.clips || []).forEach((/** @type {any} */ c, /** @type {number} */ k) => { if (c.comp) say(`${at}.clips.${k}.comp`, 'comp', (tr.comps || []).find((/** @type {any} */ x) => x.id === c.comp)); });
    });
    (s.buses || []).forEach((/** @type {any} */ g, /** @type {number} */ k) => { chain(`buses.${k}.inserts`, g.inserts); group(`buses.${k}.out`, g.out); sends(`buses.${k}`, g); });
    (s.loss || []).forEach((/** @type {any} */ x, /** @type {number} */ k) => chain(`loss.${k}.inserts`, x?.inserts));
    s.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ k) => (sc.pats || []).forEach((/** @type {number} */ p, /** @type {number} */ t) => { if (p >= 0) say(`scenes.${k}.pats.${t}`, 'pattern', s.tracks[t]?.patterns[p]); }));
    (s.zones || []).forEach((/** @type {any} */ z, /** @type {number} */ k) => track(`zones.${k}.t`, z.t));
    (s.loops || []).forEach((/** @type {any} */ z, /** @type {number} */ k) => track(`loops.${k}.track`, z.track));
    track('remix.target', s.remix?.target); track('tapeTable.from', s.tapeTable?.from);
    (s.drawings?.motion || []).forEach((/** @type {any} */ m, /** @type {number} */ k) => m && track(`drawings.motion.${k}.track`, m.track));
    (s.tables || []).forEach((/** @type {any} */ t, /** @type {number} */ k) => design(`tables.${k}.design`, t.design));
    Object.entries(s.midiKnobs || {}).forEach(([cc, p]) => place(`midiKnobs.${cc}`, s, /** @type {any} */ (p)));
    (s.automation || []).forEach((/** @type {any} */ l) => { const q = l.target || {}, at = `automation.${l.id}`;
      if (q.module === 'bus') say(at, 'bus', (s.buses || [])[q.k | 0]);
      else if (!q.module && q.track != null) { track(at, q.track); const tr = s.tracks[q.track]; if (tr && q.pad >= 0) say(at, 'pad', (tr.kit || [])[q.pad]); if (tr && String(q.param).startsWith('host:')) say(at, 'knob', G.S88Hosts.knob(s, q.track, q.param.slice(5))); } });
    return out;
  };
  /** what points at nothing @param {any} s @returns {string[]} */
  const loose = s => aims(s).filter(x => x.to === null || x.to === false).map(x => `${x.at.replace(/\d+/g, '#')} names no ${x.kind}`);

  // ===================================================================== songs to start from
  const file = (/** @type {string} */ n) => JSON.parse(fs.readFileSync(path.join(UI, 'songs', n + '.json'), 'utf8'));
  const names = () => JSON.parse(fs.readFileSync(path.join(UI, 'songs/index.json'), 'utf8')) && fs.readdirSync(path.join(UI, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5));
  const lane = (/** @type {string} */ id, /** @type {any} */ target) => ({ id, name: id.toUpperCase(), target, mode: 'override', on: 1, points: [{ bar: 0, val: 0.2, curve: 'linear' }, { bar: 4, val: 0.8, curve: 'linear' }] });
  const steps = (/** @type {string} */ dst, /** @type {number} */ n) => ({ dst, vals: Array.from({ length: n }, (_, k) => k * 7 % 100), play: 'LOOP', on: 1 });
  /** a song with one thing of each sort that names another */
  const wired = () => {
    const s = S.readSong(file('init')), ins = M.insert;
    while (s.tracks.length < 6) s.tracks.push(...S.readSong({ v: 5, tracks: [E.addTrack(s, { name: 'T' + s.tracks.length, mode: 0 })[0].items[0]] }).tracks);
    s.scenes.forEach((/** @type {{pats:number[]}} */ sc) => { while (sc.pats.length < s.tracks.length) sc.pats.push(0); });
    s.tracks.forEach((/** @type {any} */ t, /** @type {number} */ k) => { t.name = 'T' + k; while (t.patterns.length < 3) t.patterns.push(Object.assign(E.newPattern('P' + t.patterns.length, 16), { notes: [M.note({ s: t.patterns.length, n: 60 + k })] })); });
    // Legacy COMPRESSOR, FILTER, DRIVE and CRUSHER were retired for Labs (LIMITLAB, FILTERLAB, FUZZLAB, BEATLAB).
    s.buses = [0, 1, 2].map(k => ({ name: 'G' + k, level: 80, pan: 0, inserts: [ins({ type: 'LIMITLAB', key: k + 1 })] })); s.buses[0].out = 3;
    const drums = s.tracks.findIndex((/** @type {any} */ t) => t.mode === 3), T = s.tracks;
    T[1].inserts = [ins({ type: 'FILTERLAB' }), ins({ type: 'LIMITLAB', key: drums, keyPad: 1 }), ins({ type: 'FUZZLAB' })];
    T[1].patterns[0].lanes = [steps('INSERT 1 P1', T[1].patterns[0].len), steps('INSERT 2 KEY HP', T[1].patterns[0].len), steps('INSERT 3 MIX', T[1].patterns[0].len)];
    T[1].patch.mod = [{ src: 1, dst: 'INSERT 1 P2', amt: 30 }, { src: 2, dst: 'INSERT 2 KEY HP', amt: 20 }, { src: 1, dst: 'INSERT 3 P1', amt: 10 }];
    T[1].sounds = [{ name: 'OTHER', patch: Object.assign(O.clone(T[1].patch), { name: 'OTHER' }) }];
    T[1].midiKnobs = { 20: 'inserts.0.p.0', 21: 'inserts.2.mix', 22: 'level' }; s.midiKnobs = { 30: 'buses.1.level', 31: 'buses.2.pan', 32: 'master' };
    T[1].out = 1; T[2].out = 2; T[3].out = 3; T[2].vca = 2; T[4].wordsFrom = 2; T[5].wordsFrom = 1; T[2].playsInto = 4;
    s.remix = { target: 3 }; s.zones = [{ t: 1, lo: 0, hi: 59 }, { t: 3, lo: 60, hi: 127 }]; s.loops = [{ k: 0, media: 1, track: 2 }, { k: 1, media: 2, track: 4 }];
    s.automation = [lane('a1', { track: 1, param: 'cutoff' }), lane('a2', { track: 3, param: 'level' }), lane('a3', { track: drums, pad: 2, param: 'level' }), lane('a4', { track: 0, module: 'bus', param: 'bus_level', k: 1 }), lane('a5', { track: 0, module: 'bus', param: 'bus_pan', k: 2 }), lane('a6', { track: 0, module: 'master', param: 'master' })];
    return S.readSong(s);
  };
  /** @type {Record<string, () => any>} */
  const SONGS = {
    empty: () => S.readSong({ v: 5, name: 'EMPTY', tracks: [M.newTrack(0, { name: 'ONE', mode: 0, patch: M.patch({}) })] }),
    wired,
    // a kit whose drums have effects of their own, lanes over the song, and routes to the track's effects
    kit: () => { const s = S.readSong(file('band-jazz')), t = s.tracks.findIndex((/** @type {{mode: number}} */ x) => x.mode === 3), tr = s.tracks[t];
      // Legacy DRIVE, FILTER, COMPRESSOR and CRUSHER were retired for Labs.
      tr.kit.forEach((/** @type {any} */ p, /** @type {number} */ k) => { p.strip = Object.assign(M.PAD_STRIP_DEFAULTS(), { level: 90 + k, inserts: [M.insert({ type: ['FUZZLAB', 'FILTERLAB', 'LIMITLAB', 'BEATLAB'][k % 4], key: k % 4 === 2 ? (t + 1) % s.tracks.length : -1 })] }); p.mod = [{ src: 1, dst: 'INSERT ' + (1 + k % 2) + ' P1', amt: 20 }]; });
      tr.inserts = [M.insert({ type: 'FUZZLAB' }), M.insert({ type: 'FILTERLAB' })]; tr.patterns.forEach((/** @type {any} */ p) => { p.lanes = [steps('INSERT 2 P1', p.len), steps('LEVEL', p.len)]; });
      s.automation = ['level', 'pan', 'cutoff', 'decay', 'sendA'].map((param, k) => lane('a' + (k + 1), { track: t, pad: k, param })); return S.readSong(s); },
    // tracks of audio: clips, a comp, one of them turned and transposed
    audio: () => { const s = S.readSong(file('init')), clip = (/** @type {object} */ o) => ({ media: 1, at: 0, from: 0, len: 48000, loops: 1, gain: 0, ...o });
      s.tracks.push(Object.assign(O.clone(s.tracks[1]), { name: 'TAKES', mode: 4, clips: [clip({}), clip({ media: 2, at: 16, fadeIn: 500, fadeOut: 900 }), clip({ at: 32, rev: 1, pitch: 3, loops: 2 })] }), Object.assign(O.clone(s.tracks[1]), { name: 'COMPED', mode: 4, clips: [clip({ comp: 'c1', at: 4 }), clip({ media: 2, at: 40 })],
        comps: [{ id: 'c1', name: 'Comp', at: 4, len: 16, lanes: [{ media: 1, from: 0 }, { media: 2, from: 100 }], parts: [{ lane: 0, q: 0 }, { lane: 1, q: 8 }] }] }));
      s.scenes.forEach((/** @type {{pats:number[]}} */ sc) => { while (sc.pats.length < s.tracks.length) sc.pats.push(0); }); return S.readSong(s); },
    racks: () => { const s = S.readSong(file('six-in-a-room')); s.automation = [lane('a1', { track: 1, param: 'cutoff' })]; return S.readSong(s); },
  };
  for (const n of names()) if (!SONGS[n]) SONGS[n] = () => S.readSong(file(n));

  // ===================================================================== commands whose own gen gives nothing
  const auto = (/** @type {(l: any, r: () => number) => any} */ f) => (/** @type {any} */ c, /** @type {() => number} */ r) => { const l = pick(c.s.automation || [], r); return l ? { id: l.id, ...f(l, r) } : null; };
  const markerIn = (/** @type {any} */ c, /** @type {() => number} */ r) => pick(c.s.markers || [], r);
  /** @type {Record<string, (c: any, r: () => number) => any>} */
  const WAYS = {
    'auto.add': (c, r) => { const t = Math.floor(r() * c.s.tracks.length), tr = c.s.tracks[t], g = (c.s.buses || []).length; if (g && r() < 0.2) return { track: 0, module: 'bus', param: pick(['bus_level', 'bus_pan'], r), g: Math.floor(r() * g) }; return tr.mode === 3 && r() < 0.6 ? { track: t, pad: Math.floor(r() * M.padsOf(tr)), param: pick(['level', 'pan', 'cutoff', 'decay'], r) } : { track: t, param: pick(['cutoff', 'level', 'pan', 'res'], r) }; },
    'auto.remove': auto(() => ({})), 'auto.toggle': auto(() => ({})), 'auto.mode': auto(() => ({})), 'auto.clear': auto(() => ({})),
    'auto.point': auto((l, r) => ({ bar: Math.floor(r() * 16), val: r() })), 'auto.pointRemove': auto((l, r) => ({ index: Math.floor(r() * l.points.length) })),
    'auto.curve': auto((l, r) => ({ index: Math.floor(r() * l.points.length) })), 'auto.preset': auto((l, r) => ({ kind: pick(['RISE', 'FALL', 'WAVE'], r) })),
    'auto.points': auto((l, r) => ({ points: Array.from({ length: 1 + Math.floor(r() * 5) }, () => ({ bar: Math.floor(r() * 32), val: r() })) })),
    'track.move': (c, r) => c.s.tracks.length > 1 ? { from: Math.floor(r() * c.s.tracks.length), to: Math.floor(r() * c.s.tracks.length) } : null,
    'track.duplicate': (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), 'track.remove': (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }),
    'track.mode': (c, r) => ({ v: Math.floor(r() * 4) }),
    'midi.learn': (c, r) => { const t = Math.floor(r() * c.s.tracks.length), n = inserts(c.s.tracks[t]).length, g = (c.s.buses || []).length, k = r(), cc = Math.floor(r() * 120);
      return { cc, at: n && k < 0.4 ? `tracks.${t}.inserts.${Math.floor(r() * n)}.p.0` : g && k < 0.6 ? `buses.${Math.floor(r() * g)}.level` : `tracks.${t}.${pick(['level', 'pan'], r)}` }; },
    'marker.remove': (c, r) => { const m = markerIn(c, r); return m ? { id: m.id } : null; },
    'insert.remove': (c, r) => { const g = c.s.buses || [], t = Math.floor(r() * c.s.tracks.length), tr = c.s.tracks[t]; if (g.length && r() < 0.3) { const k = Math.floor(r() * g.length), n = (g[k].inserts || []).length; return n ? { g: k, slot: Math.floor(r() * n) } : null; }
      if (tr.mode === 3 && r() < 0.4) return { t, pad: Math.floor(r() * M.padsOf(tr)), slot: 0 }; const n = inserts(tr).length; return n ? { t, slot: Math.floor(r() * n), ...(r() < 0.3 ? { keep: true } : {}) } : null; },
  };
  // what is no part of the walk: it leaves the song (a file, a room of another page, a network), or it plays, and a song that plays changes by itself
  // (track.lyric, words.flow: a lyric is put on the notes when a song is read, so a song that has one is another when it has been: words.js)
  const AWAY = /^(track\.lyric$|words\.flow$|song\.(load|export|exportStop|init|put)|transport\.|disk\.|jam\.|feedback\.|file\.|go\.|spl\.|sdk\.|console\.|studio\.open$|course\.|undo|edit\.(undo|redo)|model\.|reference\.|design\.genre\.|playground\.route$|dj\.|table\.cube|midi\.(web|clock)|vid\.(render|social|photo|disk|cart|sing)|audio\.(record|import|input)|loop\.(rec|play|dub)|tapeTable\.(record|dub)|game\.)/;
  // what makes, moves, copies and takes away comes more often than one knob of hundreds
  const BIG = /^(track\.(add|dup|remove|move|mode|out|wordsFrom|playsInto)|insert\.(add|move|copy|remove|key|type)|group\.(add|remove|out)|pattern\.(new|dup|delete|len|double)|scene\.|section\.|cell\.|sound\.(keep|edit|remove|pad)|auto\.|lane\.(add|automate|remove|dst)|mod\.(add|init|dst|wire|remove)|mangle\.|design\.(new|remove|use)|table\.(new|copy|delete|use|rename)|clip\.|comp\.|marker\.|midi\.learn|zone\.|prog\.|sub\.|rack\.(cube|copy))/;

  // ===================================================================== one step, and what must hold
  const text = (/** @type {any} */ s) => JSON.stringify(s);
  const same = (/** @type {any} */ a, /** @type {any} */ b) => O.equal(a, b);
  const where = (/** @type {any} */ a, /** @type {any} */ b) => O.diff(a, b).slice(0, 3).map((/** @type {any} */ op) => `${op.op} ${op.path.join('.')} ${text(O.get(a, op.path))?.slice(0, 60)} > ${text(op.value ?? op.items)?.slice(0, 60)}`).join('; ');
  class Fault extends Error { /** @param {string} kind @param {string} why */ constructor(kind, why) { super(kind + ': ' + why); this.kind = kind; } }
  const start = (/** @type {any} */ song) => { H.reset(); Host.headless(); Doc.load(O.clone(song)); Doc.clearHistory(); U.track = 0; U.pad = 0; H.frames(1); H.errors.length = 0; C.argErrors.length = 0; C.writeErrors.length = 0; };
  const heard = (/** @type {string} */ id) => {
    const l = H.errors.splice(0).concat(C.argErrors.splice(0).map((/** @type {string} */ x) => 'argument ' + x), C.writeErrors.splice(0).map((/** @type {string} */ x) => 'writes ' + x));
    Doc.errors.length = 0;
    if (l.length) throw new Fault(id + (/refused/.test(l[0]) ? ' is refused' : ' complains'), l[0].slice(0, 400));
  };
  /** run one step { id, args, at, also: the same again with these, joined to it }: false when the command says it cannot @param {any} step @param {any} [o] */
  const run = (step, o = {}) => still(() => one(step, o));
  // (a song that plays is changed by its own lanes, in place (ui/os/app/automation.js, tick): they are held still)
  const still = async (/** @type {() => Promise<any>} */ f) => { const { tick } = A.auto; A.auto.tick = () => {}; try { return await f(); } finally { A.auto.tick = tick; } };
  /** a step, and then the rules (tests/rules), where who walks gives a judge: o.judge(what was done) says which it broke */
  const one = async (/** @type {any} */ step, /** @type {any} */ o = {}) => {
    const { id, args = {}, at } = step, c = C.get(id);
    if (!o.judge || !c || c.tries) return act(step, o);
    if (at) C.front(at);
    /* (what a console word answers is what it said) */ const ui = () => { const x = State.plain(); return { ...x, words: { ...x.words, answer: null } }; };
    const before = { song: M.song, ui: ui() }, was = text(args), can = C.when(id, args), got = /** @type {any[]} */ ([]); Host.said.length = 0; // (the host keeps the last hundred)
    const did = await act({ ...step, at: null }, { ...o, got }); if (!did) return did;
    const after = { song: M.song, ui: ui() }, said = Host.said.join(' ');
    // (a turn of a drag after the first is the same step again: what it was given is not what it did)
    const broken = o.judge({ command: id, args: step.also || args, can: can || 'no', ok: got[0] !== false, ...(got[0] === false && { why: said || C.whyNot(id, args) || undefined }), ...(said && { said }), gave: got[0], changed: !same(before, after), goes: !!C.engine.registry.commands.get(id)?.command.goes, outside: c.outside || '', passing: ['ui'], kept: text(args) === was, before, after }).filter((/** @type {any} */ b) => (!step.also || !/^(keeps-to-its-track|said-in-a-breath)$/.test(b.id)) && (!c.outside || b.id !== 'offered-is-done')); // (two turns may be of two tracks, and say it twice; a machine may say no late)
    if (broken.length) throw new Fault(id + ' breaks ' + broken[0].id, broken[0].why);
    return did;
  };
  const act = async (/** @type {any} */ step, /** @type {any} */ o = {}) => {
    const { id, args = {}, at } = step, c = C.get(id);
    if (id === 'UNDO' || id === 'REDO') { for (let k = 0; k < (args.n || 1); ++k) Doc[id === 'UNDO' ? 'undo' : 'redo'](); H.frames(1); heard(id); check(id, null); return true; }
    if (at) C.front(at);
    const before = M.song, was = text(before), n0 = Doc.history.length, top = Doc.history[n0 - 1], ops0 = top?.ops.at(-1), can = C.when(id, args), l0 = o.loose || loose(before), said = Host.said.length;
    let got;
    try { got = C.exec(id, O.clone(args), { confirmed: true, ...(step.also ? { merge: 'walk' } : {}) });
      if (got && typeof got.then === 'function') { let done = false; got.then((/** @type {any} */ x) => { got = x; done = true; }, (/** @type {any} */ e) => { if (c.outside && e instanceof Error && e.constructor === Error && e.message.split(' ').length > 2) { got = false; Host.say(e.message); } /* (what reaches outside says no in words, and the machine is not there) */ else H.errors.push('REJECTED ' + (e && e.stack || e)); done = true; }); await H.until(() => done, 3000, 6000); }
      if (step.also && got !== false && C.when(id, step.also)) C.exec(id, O.clone(step.also), { confirmed: true, merge: 'walk' }); // (a drag: both one step of undo)
    } catch (e) { throw new Fault(id + ' throws', String(e && /** @type {any} */ (e).stack || e).slice(0, 500)); }
    o.got?.push(got); if (M.transport?.playing) M.stop(); A.live?.clear(); /* (what was muted to play a clip alone comes back when it stops) */ Doc.sync(); heard(id);
    if (text(before) !== was) throw new Fault(id + ' writes in the song', where(JSON.parse(was), before));
    if (!can && !same(before, M.song)) throw new Fault(id + ' cannot, and does', where(before, M.song));
    if (same(before, M.song)) { if (can && got !== false && Host.said.length === said && o.silent) o.silent(step); return can; }
    check(id, l0, before, args);
    if (id === 'song.auditionEnd') return true; // (the song that was kept aside, and its own history with it)
    // there and back
    const after = M.song, n = Doc.history.length - 1 - Doc.history.lastIndexOf(top); // (counted from the step before: a full history lets its first go)
    if (n > 0) {
      for (let k = 0; k < n; ++k) Doc.undo();
      if (!same(M.song, before)) throw new Fault(id + ' is not undone', where(before, M.song));
      if (text(M.song).length !== was.length) throw new Fault(id + ' undone is another size', `${was.length} > ${text(M.song).length}`);
      for (let k = 0; k < n; ++k) Doc.redo();
      if (!same(M.song, after)) throw new Fault(id + ' is not done again', where(after, M.song));
      heard(id + ' undone');
    } else if (n0 < 200 && (Doc.history[n0 - 1] !== top || Doc.history[n0 - 1]?.ops.at(-1) === ops0) && O.diff(before, after).some((/** @type {any} */ op) => !(op.path[0] === 'curScene' || op.path[2] === 'cur'))) throw new Fault(id + ' leaves no undo step', where(before, after));
    return true;
  };
  const check = (/** @type {string} */ id, /** @type {string[] | null} */ was, /** @type {any} */ before, /** @type {any} */ args = {}) => {
    const s = M.song, bad = S.validate(s);
    if (bad.length) throw new Fault(id + ' leaves the song invalid', bad.slice(0, 3).join('; '));
    if (was && id !== 'mix.ab') { /* (the other mix has other inserts: what names those of this one waits for it to come back) */ const now = loose(s).filter(x => !was.includes(x) && !(/ insert$/.test(x) && (/^(lane|mod|lfo)\./.test(id) || (!/^(insert|track)\./.test(id) && was.some(y => / insert$/.test(y)))))); /* (a lane may be made for a slot before there is an insert in it, and a sound or a clip with such a one is copied with it) */ if (now.length) throw new Fault(id + ' leaves ' + now[0], [...new Set(now)].slice(0, 4).join('; ')); }
    if (before) carried(id, before, s, args);
    const again = S.readSong(JSON.parse(text(s)));
    if (!same(again, s)) throw new Fault(id + ' is not saved whole', where(s, again));
  };
  /** what was moved or taken away: every name still names what it did, or is gone. (Only where the step kept the things themselves: they are the same objects)
   * @param {string} id @param {any} before @param {any} after @param {any} args */
  const carried = (id, before, after, args) => {
    if (!/^(track\.(move|remove|dup)|group\.remove|insert\.(move|remove)|pattern\.(delete|dup)|design\.remove|scene\.delete)$/.test(id)) return;
    const key = (/** @type {any} */ x) => typeof x === 'object' && x ? (x.type ? x.type + text(x.p) : x.name) : x;
    const tally = (/** @type {any} */ s) => { const n = /** @type {Record<string, number>} */ ({}); for (const x of aims(s)) if (x.to) { const k = `${x.at.replace(/\.\d+/g, '').replace(/^tracks\.kit\.mod/, 'tracks.patch.mod')} ${x.kind} ${key(x.to)}`; n[k] = (n[k] || 0) + 1; } return n; };
    const a = tally(before), b = tally(after);
    if (id !== 'track.duplicate' && id !== 'pattern.duplicate') { for (const k in b) if (b[k] > (a[k] || 0)) throw new Fault(id + ' turns ' + k.split(' ').slice(0, 2).join(' ') + ' to another', k); }
    const away = id === 'insert.move' && args.toT != null && args.toT !== args.t; // (a sound that waits stays with its track, and its routes to an insert that went are freed)
    // Moving an insert from a drum kit to a non-drum track merges identical routes from multiple pads onto one patch (mix.js carryRefs).
    const collapsed = new Map();
    const left = away && before.tracks[args.t], moved = left && inserts(left)[args.slot], seen = new Set();
    // (and a kit that waits on a track that is no longer drums stays there, as its other sounds do)
    if (moved && left.mode !== 3) for (const pad of left.kit || []) for (const r of pad?.mod || []) if (String(r?.dst || '').startsWith(`INSERT ${args.slot + 1} `)) { const k = `tracks.patch.mod insert ${key(moved)}`; collapsed.set(k, (collapsed.get(k) || 0) + 1); }
    if (left && left.mode === 3 && before.tracks[args.toT]?.mode !== 3) {
      if (moved) {
        const k = `tracks.patch.mod insert ${key(moved)}`;
        for (const pad of before.tracks[args.t].kit || []) for (const r of pad?.mod || []) {
          const m = /^INSERT (\d+) (P\d+|MIX|KEY HP)$/.exec(String(r?.dst || ''));
          if (!m || +m[1] !== args.slot + 1) continue;
          const sig = text({ ...r, dst: m[2] });
          if (seen.has(sig)) collapsed.set(k, (collapsed.get(k) || 0) + 1); else seen.add(sig);
        }
      }
    }
    if (/\.(dup|move)$/.test(id)) for (const k in a) if (!(away && /^tracks\.(sounds|units)/.test(k)) && (b[k] || 0) < a[k] - (collapsed.get(k) || 0)) throw new Fault(id + ' loses ' + k.split(' ').slice(0, 2).join(' '), k);
  };

  // ===================================================================== the walk
  /** the commands it may take, the big ones more often @param {RegExp | null} only */
  const pool = only => { const all = C.all().filter((/** @type {any} */ c) => c.scope !== 'ui' && !c.screen && (process.env.AWAY ? !new RegExp(process.env.AWAY).test(c.id) : !AWAY.test(c.id)) && (!only || only.test(c.id)) && (c.gen || WAYS[c.id])).map((/** @type {any} */ c) => c.id), big = all.filter((/** @type {string} */ id) => BIG.test(id)); return { all, big: big.length ? big : all }; };
  /** a step chosen, or null @param {{ all: string[], big: string[] }} p @param {() => number} r */
  const next = (p, r) => {
    if (r() < 0.05) return { id: r() < 0.6 ? 'UNDO' : 'REDO', args: { n: 1 + Math.floor(r() * 4) } };
    const s = M.song, at = r() < 0.4 ? { track: Math.floor(r() * s.tracks.length), pad: Math.floor(r() * 8), op: Math.floor(r() * 4), section: Math.floor(r() * Math.max(1, s.sections.length)) } : undefined;
    if (at) C.front(at);
    const id = pick(r() < 0.5 ? p.big : p.all, r), c = C.ctx(), gen = WAYS[id] || C.get(id).gen;
    let args; try { args = gen(c, r); } catch (e) { return { id, bad: String(e && /** @type {any} */ (e).stack || e).slice(0, 300) }; }
    if (!args) { let need = C.get(id).needs?.(c, {}); /* (one command, or a list of them) */ if (Array.isArray(need?.[0])) [need] = need; return need ? { id: need[0], args: need[1] || {}, at } : null; }
    const more = r() < 0.12 ? gen(c, r) : null;
    return { id, args: O.clone(args), at, ...(more ? { also: O.clone(more) } : {}) };
  };
  /** STEPS random steps from a song. Returns { ran, faults: [{ kind, why, steps }] } @param {any} song @param {number} seed @param {number} count @param {any} [o] */
  const walk = (song, seed, count, o = {}) => still(async () => {
    const r = rng(seed), p = pool(o.only || null), done = /** @type {any[]} */ ([]), faults = /** @type {any[]} */ ([]), ids = new Set(); let ran = 0;
    start(song);
    const note = (/** @type {any} */ e, /** @type {any} */ step) => { const f = e instanceof Fault ? e : new Fault(step.id + ' breaks the walk', String(e && e.stack || e).slice(0, 400)); if (!faults.some(x => x.kind === f.kind)) faults.push({ kind: f.kind, why: f.message, song, steps: done.concat(step) }); };
    for (let k = 0; k < count; ++k) {
      const step = /** @type {any} */ (next(p, r)); if (!step || (o.skip && o.skip.test(step.id))) continue;
      if (step.bad) { note(new Fault(step.id + '\'s gen throws', step.bad), step); H.errors.length = 0; if (!o.keep) return { ran, faults, ids }; continue; }
      try { if (await run(step, o)) { ran++; ids.add(step.id); } done.push(step); if (k % 25 === 0) { H.frames(1); Doc.sync(); heard('a frame after ' + step.id); } }
      catch (e) {
        note(e, step); if (!o.keep) return { ran, faults, ids };
        // (from a song that is right again)
        const good = S.readSong(JSON.parse(text(S.validate(M.song).length || loose(M.song).length ? song : M.song))); start(good); done.length = 0; song = good;
        faults[faults.length - 1].from = faults[faults.length - 1].from || null;
      }
    }
    // all of it undone and done again, twice, and no larger for it
    // (which part and which patterns are in front moves with what is launched, and no undo takes it back)
    const bare = (/** @type {any} */ s) => ({ ...s, curScene: 0, tracks: s.tracks.map((/** @type {any} */ t) => ({ ...t, cur: 0 })) }), end = bare(M.song), size = text(end).length, n = Doc.history.length; let first = null;
    for (let turn = 0; turn < 2; ++turn) {
      let u = 0; while (Doc.canUndo()) { Doc.undo(); ++u; }
      if (first && !same(first, bare(M.song))) { note(new Fault('undo of it all', where(first, bare(M.song))), { id: 'UNDO', args: { n } }); break; }
      if (!turn && n < 200 && !done.some(x => /^(UNDO|REDO)$/.test(x.id)) && !same(S.readSong(O.clone(song)), M.song)) { const d = O.diff(song, M.song).filter((/** @type {{path:(string|number)[]}} */ op) => op.path[0] !== 'curScene' && op.path[2] !== 'cur'); if (d.length) note(new Fault('undo of it all is not the first song', where(song, M.song)), { id: 'UNDO', args: { n } }); }
      first = bare(M.song); while (u--) Doc.redo();
      const now = bare(M.song); if (!same(end, now) || text(now).length !== size) { note(new Fault('redo of it all', where(end, now) + ` ${size} > ${text(now).length}`), { id: 'REDO', args: { n } }); break; }
    }
    return { ran, faults, ids };
  });
  /** do these steps, from this song, end in that kind of fault? @param {any} song @param {any[]} steps @param {string} [kind] @param {any} [o] with what the walk had: the judge */
  const replay = async (song, steps, kind, o) => { start(song); for (const st of steps) try { await run(st, { judge: o?.judge }); } catch (e) { H.errors.length = 0; if (!kind || /** @type {any} */ (e).kind === kind) return /** @type {Error} */ (e).message; } return ''; };
  /** the shortest run of STEPS that still ends in it: halves, quarters, then one by one @param {any} song @param {any[]} steps @param {string} kind @param {any} [o] */
  const shorten = async (song, steps, kind, o) => {
    if (!await replay(song, steps, kind, o)) return null;
    for (let size = Math.ceil(steps.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) for (let i = 0; i < steps.length;) { const less = steps.slice(0, i).concat(steps.slice(i + size)); if (less.length < steps.length && less.length && await replay(song, less, kind, o)) steps = less; else i += size; }
    return steps;
  };
  return { SONGS, WAYS, aims, loose, walk, replay, shorten, start, run, Fault, rng };
};

if (require.main === module) (async () => {
  const H = require('./headless').boot(); await H.ready;
  const W = module.exports(H), [, , which = 'all', seed0, count = '300'] = process.argv, seed = seed0 && seed0 !== '-' ? +seed0 : Math.floor(Math.random() * 1e6);
  const list = which === 'all' ? Object.keys(W.SONGS) : which.split(','), re = (/** @type {string | undefined} */ v) => v ? new RegExp(`^(${v.split(',').join('|').replace(/\./g, '\\.')})(\\.|$)`) : null;
  const print = (/** @type {string} */ s) => process.stdout.write(s + '\n'), seen = new Set(), ids = new Set(), silent = /** @type {Record<string, any>} */ ({}); let ran = 0, bad = 0;
  print('seed ' + seed);
  // (RULES=1: every rule of a step too, tests/rules)
  const judge = process.env.RULES ? require('./rules')(H, W, await import('../ui/lib/command-graph/index.js')).judged : null;
  for (const name of list) {
    const song = W.SONGS[name](), t0 = Date.now(), out = await W.walk(song, seed, +count, { judge, keep: !!process.env.KEEP, only: re(process.env.ONLY), skip: re(process.env.SKIP), silent: (/** @type {any} */ s) => { silent[s.id] = s; } });
    ran += out.ran; out.ids.forEach(x => ids.add(x)); print(`${name}: ${out.ran} steps, ${out.faults.length} faults, ${Date.now() - t0} ms`);
    for (const f of out.faults) { if (seen.has(f.kind)) continue; seen.add(f.kind); bad++; print('  ' + f.why.replace(/\n/g, '\n    ')); const s = process.env.NOSHORT ? null : await W.shorten(f.song, f.steps, f.kind, { judge }); print(s ? s.map(x => '    ' + JSON.stringify(x)).join('\n') : `    (after ${f.steps.length} steps; not from the start alone) ` + JSON.stringify(f.steps[f.steps.length - 1])); }
  }
  if (process.env.IDS) print('ids ' + [...ids].join(' '));
  print(`${ran} steps of ${ids.size} commands on ${list.length} songs, ${bad} kinds of fault, seed ${seed}`);
  if (process.env.SILENT) print('said nothing and did nothing: ' + Object.values(silent).map(s => s.id + ' ' + JSON.stringify(s.args)).join('\n  '));
  process.exit(bad ? 1 : 0);
})().catch(e => { process.stdout.write('HARNESS ' + (e && e.stack || e) + '\n'); process.exit(2); });
