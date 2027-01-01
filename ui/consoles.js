// @ts-nocheck (read through ui/os/app/consoles.js, which has its types; this file has none, as ui/genre-dials.js)
// CONSOLES (docs/CONSOLES.md): how a kind of record is mixed, as data, worked out for one song. A console says where each
// kind of part stands, what is done to it, the rooms it is sent to, and what happens to the whole; ui/presets/consoles.json has
// them. plan(...) turns one into ops on a song: levels, places, tone, dynamics, sends, rooms, the master. Nothing is
// rendered: a part's loudness is SMART MIX's, worked from its notes (its report). No screen and no engine: the commands
// (ui/os/app/consoles.js), the tools and the tests use it. Defines window.S88Consoles.
(function (root) {
'use strict';
const M = root.S88 || {}, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const r1 = x => Math.round(x * 10) / 10, amp = db => Math.pow(10, db / 20), dB = x => 20 * Math.log10(Math.max(1e-6, x));

// ======================================================================= units to settings
const back = (f, v, lo = 0, hi = 127) => { for (let i = 0; i < 40; ++i) { const m = (lo + hi) / 2; if (f(m) < v) lo = m; else hi = m; } return r1((lo + hi) / 2); };
const gain = db => r1(db >= 0 ? 64 + clamp(db, 0, 15) / 15 * 63 : 64 + clamp(db, -15, 0) / 15 * 64);
/** {low: [dB, Hz], mid: [dB, Hz, Q], high: [dB, Hz], cut: Hz} as the strip's EQ */
function eqOf(q, had, lowest) {
  const e = Object.assign(M.EQ_DEFAULTS(), { cut: 0 });
  if (q.low) { e.low = gain(q.low[0]); e.lowF = back(M.eqLowHz, q.low[1]); }
  if (q.mid) { e.mid = gain(q.mid[0]); e.midF = back(M.eqMidHz, q.mid[1]); if (q.mid[2]) e.midQ = back(M.eqQ, q.mid[2]); }
  if (q.high) { e.high = gain(q.high[0]); e.highF = back(M.eqHighHz, q.high[1]); }
  // (a low cut never reaches into the notes the part plays: at most 0.7 of its lowest. One the song has already is kept)
  const cut = Math.min(q.cut || 0, lowest ? lowest * 0.7 : 1e9); if (cut >= 20) e.cut = back(M.eqCutHz, cut, 1);
  if (had && had.on !== 0 && had.cut > e.cut) e.cut = had.cut;
  return e;
}
const fresh = o => { const x = M.insert({ type: o.type }); if (o.p) o.p.forEach((v, i) => { if (v != null) x.p[i] = v; }); if (o.mix != null) x.mix = o.mix; if (o.mode != null) x.mode = o.mode; x.on = 1; return x; };
// Limitlab's attack is in ms and release in tens of ms.
const squeeze = (q, heard) => {
  const x = fresh({ type: 'LIMITLAB', mix: q.mix ?? 100 });
  x.p[9] = 200 / 7;
  x.p[0] = clamp((heard + (q.over ?? 3) + 60) / .6, 0, 100);
  x.p[1] = clamp(100 * Math.log(q.ratio) / Math.log(16), 0, 100);
  x.p[2] = q.attack ?? 10;
  x.p[3] = (q.release ?? 150) / 10;
  return x;
};
// A saved Verblab can carry its decay in the first control alone.
const secondsOf = s => s.seconds ?? (Number.isFinite(s.p?.[0]) ? .1*200**(s.p[0]/100) : 0);
function space({name, seconds, db, ...slot}) {
  return {slot, db};
}
// dB less of the hall on a singer of words: nearly twice as many were heard so (docs/SINGER.md, "In whole songs")
const WORDS_DRY = 8;
// a seat in a hall (metres: right of the microphone, and away from it): Barron's model of sound in a hall. How loud it is
// heard direct against a seat at `near`, the room's sound against that, and where it stands between left and right
function seat(hall, [x, y]) {
  const [mx, my, mz] = hall.mic || [0, 0, 3], r = Math.hypot(x - mx, y - my, mz - 1.2), near = hall.near || 6;
  const T = hall.seconds, room = 31200 * T / hall.volume * Math.exp(-0.04 * r / T), direct = 100 / (r * r);
  return { r, db: dB(near / r), wet: 10 * Math.log10(room / direct), pan: clamp(Math.round(Math.atan2(x - mx, y - my) / (Math.PI / 4) * 100), -100, 100) };
}

// ======================================================================= microphones (ui/presets/mics.json)
/** dB a microphone gains at a frequency this near to its source (metres), against far off: `lean` 1 a ribbon hears both sides, 0.5 a cardioid, 0 all round */
const near = (lean, m, f = 100) => { const k = 2 * Math.PI * f / 343 * m; return 10 * Math.log10(1 + lean * lean / (k * k)); };
/** a part's EQ as this microphone hears it: the two added, band by band, each at the frequency of the stronger */
function through(q, mic, m) {
  const o = Object.assign({}, q), a = Object.assign({}, mic.eq), up = mic.lean && m ? Math.min(6, near(mic.lean, m)) : 0;
  if (up >= 0.5) a.low = [(a.low ? a.low[0] : 0) + up, 150];
  for (const k of ['low', 'mid', 'high']) if (a[k]) { const b = o[k]; o[k] = b ? [b[0] + a[k][0], ...(Math.abs(b[0]) >= Math.abs(a[k][0]) ? b : a[k]).slice(1)] : a[k].slice(); o[k][0] = r1(clamp(o[k][0], -12, 12)); }
  if (a.cut) o.cut = Math.max(o.cut || 0, a.cut); return o;
}
const how = m => m < 1 ? Math.round(m * 100) + ' cm' : r1(m) + ' m';

// ======================================================================= what a track is
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = n => { const m = /^([A-G]#?)(-?\d+)$/.exec(n || ''); return m ? 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12) : 0; };
const PADS = [['kick', /KICK|\bBD\b|BASS ?DRUM|BOOM LOW/], ['snare', /SNARE|\bSD\b|CLAP|RIM|STICK|BRUSH/], ['hat', /HAT|\bHH\b|SHAKER|TAMB|MARACA/], ['cymbal', /CRASH|RIDE|CYMBAL|SPLASH|CHINA|GONG/], ['tom', /TOM|CONGA|BONGO|TIMP/]];
const padIs = n => (PADS.find(p => p[1].test(String(n || '').toUpperCase())) || ['other'])[0];
const nameOf = tr => [tr.patch && tr.mode !== 3 ? tr.patch.name : '', tr.sound || '', tr.name].join(' ').toLowerCase();
/** the name a sound's own loudness is kept under (the two who sing are one name in the Library, and not one voice) */
const layers = p => M.layers?.(p) || p?.ops || [];
const keyOf = tr => String(tr.sound || (tr.patch && tr.patch.name) || '').toLowerCase() + (layers(tr.patch).some(o => o && o.type === 'VOICE' && o.engine === 6) ? ', singer' : '');
// ui/presets/heard.json (tools/heard_lab.mjs measures it): what the notes do not say about how loud a part is, in dB.
const UNHEARD = { all: 0, roles: {}, sounds: {}, inserts: {}, lanes: 0, consoles: {}, out: null, genres: {} };
/** what is left over in a genre's own songs, whatever their seed: `parts` (a list for each sound, in the tracks' order), the
 * whole song's, and how far THE SINGER is to be over the band for her words to be followed @returns {{ parts: number[], whole: number, over: number }} */
const ofGenre = (h, song) => {
  const g = (h.genres || {})[(song.band || {}).genre] || {}, met = new Map();
  const parts = song.tracks.map(tr => { const k = keyOf(tr).replace(/, singer$/, ''), n = met.get(k) || 0; met.set(k, n + 1); return ((g.parts || {})[k] || [])[n] || 0; });
  return { parts, whole: g.whole || 0, over: g.over ?? OVER };
};
/** dB a part is heard above what SMART MIX works out from its notes: for its role, its sound, its effects and a level that moves */
const louder = (h, tr, role) => h.all + (h.roles[role] || 0) + (h.sounds[keyOf(tr)] || 0) + (ridesOf(tr).length ? h.lanes : 0)
  + (tr.inserts || []).reduce((a, q) => a + (q && q.on !== 0 ? (h.inserts[q.type] || 0) * (q.mix ?? 100) / 100 : 0), 0);
/** how loud the parts must come to, together, for the song to come out at `lufs`: the limiter holds back the more, the louder it is */
const into = (h, lufs, console) => { const o = h.out, over = o ? Math.exp(Math.max(0.1, o.top - lufs) / o.soft) - 1 : 0; return o ? o.from - o.soft * Math.log(over) - (h.consoles[console] || 0) : lufs; };
/** the drums a kit's patterns hit, and how hard: Map(pad: power) */
const hits = tr => { const by = new Map(); for (const p of tr.patterns || []) for (const n of p.notes || []) { const pad = n.n % tr.kit.length; by.set(pad, (by.get(pad) || 0) + (n.v ?? 100) ** 2); } return by; };
/** dB a kit loses to the levels of its own drums (SMART MIX's rule has them all at 100) @param tr a track @param {(pad: any, i: number) => number} level */
const strips = (tr, level) => { let all = 0, left = 0; for (const [i, w] of hits(tr)) { all += w; left += w * (level(tr.kit[i], i) / 100) ** 2; } return all && left ? 10 * Math.log10(left / all) : 0; };
/** is this the one who sings the words, by one of the new voices? */
const leads = tr => tr.mode !== 3 && layers(tr.patch).some(o => o && o.type === 'VOICE' && o.engine === 6 && !(o.choir > 1)) && !!(tr.lyric || (tr.patterns || []).some(p => (p.notes || []).some(n => n.w)));
/** dB she stands over all that is played under her, in a genre not met: the middle of 39 songs whose words SMART MIX had made clear */
const OVER = 5;
/** the console's part for a track: the first with a word of its sound's name or its own; else its role's (in capitals); else ANY's */
const partFor = (K, tr, role) => { const n = nameOf(tr), of = f => K.parts.find(p => p.for.some(f)); return of(w => w !== w.toUpperCase() && new RegExp('\\b' + w).test(n)) || of(w => w === role) || of(w => w === 'ANY') || { for: ['ANY'], level: -5 }; };
const guess = tr => tr.role && tr.role !== 'AUTO' ? tr.role : tr.mode === 3 ? 'DRUMS' : tr.mode === 1 && /bass/i.test(nameOf(tr)) ? 'BASS' : /sung|singer/.test(nameOf(tr)) ? 'VOICE' : /\bpad\b|string/.test(nameOf(tr)) ? 'PAD' : 'KEYS';

// ======================================================================= what a console may set, and what was there
const TRACK = ['level', 'rides', 'pan', 'width', 'dynamics', 'eq', 'sends', 'inserts', 'joins', 'strips'], SONG = ['buses', 'mix'];
const PLAIN = { level: 80, pan: 0, width: 100, dynamics: 100, sends: [], inserts: [], joins: [] };
// (rides: the LEVEL lanes drawn in its patterns, which play in place of the fader: they move with it, as SMART MIX moves them)
const ridesOf = tr => (tr.patterns || []).flatMap((p, pi) => (p && p.lanes || []).flatMap((l, li) => l.dst === 'LEVEL' && Array.isArray(l.vals) ? [[pi, li, l.vals]] : []));
const get = (tr, k) => k === 'rides' ? ridesOf(tr) : k === 'strips' ? tr.kit && tr.kit.map(p => (p && p.strip) || null) : tr[k];
const put = (tr, k, v) => {
  if (k === 'rides') { if (v && v.length) { tr.patterns = tr.patterns.slice(); for (const [pi, li, vals] of v) { const p = tr.patterns[pi]; if (p && p.lanes && p.lanes[li]) tr.patterns[pi] = Object.assign({}, p, { lanes: p.lanes.map((l, i) => i === li ? Object.assign({}, l, { vals: vals.slice() }) : l) }); } } return; }
  if (k !== 'strips') { if (v == null) { if (k in PLAIN) tr[k] = clone(PLAIN[k]); else delete tr[k]; } else tr[k] = clone(v); return; }
  if (tr.kit && v) tr.kit = tr.kit.map((p, i) => { if (!p || i >= v.length) return p; const q = Object.assign({}, p); if (v[i]) q.strip = clone(v[i]); else delete q.strip; return q; }); };
// ======================================================================= your habits: what you change after a console, learnt by role
const loud = tr => dB((tr.level ?? 80) / 100);
/** what this song's mix says about you: {ROLE: {level, room}} in dB, against its console alone. Only the balance: all of it louder says nothing */
function changes(song, roles) {
  const had = (song.console && song.console.habit) || {}, rows = song.tracks.flatMap((tr, i) => { const w = tr.mixWas && tr.mixWas.set; if (!w || w.level == null || !(tr.level > 0)) return [];
    const room = (w.sends || []).flatMap((v, k) => v >= 3 && (tr.sends || [])[k] >= 3 ? [dB(tr.sends[k] / v)] : []); return [{ role: roles[i] || guess(tr), level: loud(tr) - loud({ level: w.level }), room: room.length ? room.reduce((a, b) => a + b, 0) / room.length : 0 }]; });
  if (rows.length < 2) return null;
  const mid = rows.map(r => r.level).sort((a, b) => a - b)[(rows.length - 1) >> 1], out = {};
  for (const role of new Set(rows.map(r => r.role))) { const mine = rows.filter(r => r.role === role), av = f => mine.reduce((a, r) => a + f(r), 0) / mine.length, h = had[role] || {}; out[role] = { level: r1(clamp((h.level || 0) + av(r => r.level - mid), -12, 12)), room: r1(clamp((h.room || 0) + av(r => r.room), -12, 12)) }; }
  return out;
}
/** many songs' changes as one habit: the average, held back while there are few (two songs' worth of doubt) */
function habit(songs) {
  const out = {}; for (const role of new Set(songs.flatMap(Object.keys))) { const all = songs.filter(s => s[role]).map(s => s[role]), of = k => r1(clamp(all.reduce((a, r) => a + (+r[k] || 0), 0) / (all.length + 2), -8, 8)), h = { level: of('level'), room: of('room') }; if (Math.abs(h.level) >= 0.3 || Math.abs(h.room) >= 0.5) out[role] = h; }
  return Object.keys(out).length ? out : null;
}
/** a song with no console, for its microphones and its master alone */
const BARE = { name: '', bare: 1, parts: [{ for: ['ANY'], level: 0 }] };

/** the song as it was before its console. What you changed since is yours, and stays */
function before(song) {
  const s = Object.assign({}, song, { tracks: song.tracks.map(t => Object.assign({}, t)) }); delete s.console; delete s.mixWas;
  // (the buses and what is sent to them are one thing: buses you changed stay, with all that goes to them)
  const kept = song.mixWas && 'buses' in song.mixWas.set && !same(song.buses, song.mixWas.set.buses);
  const undo = (now, was, keys) => { for (const k of keys) if (k in was.set && !(kept && /^(sends|strips)$/.test(k)) && same(get(now, k), was.set[k])) put(now, k, was.was[k]); };
  if (song.mixWas) undo(s, song.mixWas, SONG);
  s.tracks.forEach((t, i) => { const w = song.tracks[i].mixWas; delete t.mixWas; if (!w) return; undo(t, w, TRACK);
    // (what a new song had was written down before its effects had places in the grid)
    if (t.inserts?.length) Object.assign(t, M.gridOf(t)); });
  return s;
}

// ======================================================================= the plan
const mixIn = (a, b, t) => { // part way from what was to what the console wants
  if (typeof b === 'number') return typeof a === 'number' ? r1(a + (b - a) * t) : b;
  if (Array.isArray(b)) return b.map((v, i) => mixIn(Array.isArray(a) ? a[i] : undefined, v, t));
  if (isObj(b)) return Object.fromEntries(Object.keys(b).map(k => [k, mixIn(a && a[k], b[k], t)]));
  return b;
};
const eqPart = (a, b, t) => { // (a band that did nothing takes the other's place at once; only its gain moves)
  const x = Object.assign(M.EQ_DEFAULTS(), { cut: 0 }, a && a.on !== 0 ? a : {}), o = Object.assign({}, b);
  for (const [g, ...f] of [['low', 'lowF'], ['mid', 'midF', 'midQ'], ['high', 'highF']]) { o[g] = r1(x[g] + (b[g] - x[g]) * t); for (const k of f) o[k] = x[g] === 64 ? b[k] : b[g] === 64 ? x[k] : r1(x[k] + (b[k] - x[k]) * t); }
  for (const f of ['mid2', 'mid2F', 'mid2Q', 'top']) if (o[f] == null && x[f] != null) o[f] = x[f]; // (a second bell and a high cut are the song's: no console sets them)
  o.cut = x.cut > 0 && b.cut > 0 ? r1(x.cut + (b.cut - x.cut) * t) : t >= 0.5 ? b.cut : x.cut; return o;
};
const OWNS = ['LIMITLAB', 'FUZZLAB'];
// The console can replace processors, but the score addresses automated
// devices by slot, independently of their cells in the effects grid.
function automatedInserts(tr, song, track) {
  const fixed = new Set();
  const pin = route => {
    const match = /^INSERT (\d+) /.exec(route?.dst);
    const device = match && tr.inserts?.[Number(match[1]) - 1];
    if (device && device.type !== 'OFF') fixed.add(device);
  };
  for (const p of tr.patterns || []) (p?.lanes || []).forEach(pin);
  (tr.patch?.mod || []).forEach(pin);
  // Arrangement lanes and performed genre edits also address slots. Moving a
  // processor here would leave its wet curve driving the wrong device.
  for (const {target} of song.automation || []) {
    if (target?.track !== track || target.module === 'bus' || target.module === 'master') continue;
    const match = /^insert:(\d+):/.exec(target.param);
    const device = match && tr.inserts?.[Number(match[1])];
    if (device && device.type !== 'OFF') fixed.add(device);
  }
  for (const call of song.band?.performed || []) {
    if (!call?.lab || call.t !== track || !call.command.startsWith('insert.')) continue;
    const device = tr.inserts?.[call.args.slot];
    if (device?.type === call.lab) fixed.add(device);
  }
  return fixed;
}
function keepSlots(previous, list, fixed) {
  if (!fixed.size) return list;
  const free = list.filter(device => !fixed.has(device));
  const slots = previous.slice(0, previous.findLastIndex(device => fixed.has(device)) + 1);
  return slots.map(device => fixed.has(device) ? device : free.shift() || M.insert()).concat(free);
}
const side = p => !p ? 'in the middle' : (Math.abs(p) >= 75 ? 'far ' : Math.abs(p) < 30 ? 'a little ' : '') + (p < 0 ? 'left' : 'right');
/**
 * a console on a song. song: what before() gave; rep: SMART MIX's report on it (none: roles guessed, levels by place alone);
 * heard: ui/presets/heard.json, how much louder each sound is than SMART MIX's rule says;
 * amount: 0 to 100. more: {mics: ui/presets/mics.json, era: one of ui/presets/masters.json, in place of the console's own master, habit}. -> { ops, rows: [{t, name, part, said: [words], why, want, place}], whole: [words] } (want: dB against the other parts; place: the same at this amount, for SMART MIX's ears, who find how far THE SINGER is over the band themselves). ops are for the song `now`
 */
function plan(now, song, K, amount, rep, heard, more) {
  const book = heard || UNHEARD, own = ofGenre(book, song);
  const { mics = [], era = null, habit: yours = null } = more || {}, micOf = (tr, p) => { const w = tr.mic || p.mic || (p.seat && K.hall && K.hall.heard) || (K.bare ? null : K.heard), m = w && mics.find(q => q.name === (Array.isArray(w) ? w[0] : w.name || w)); return m ? { m, near: Array.isArray(w) ? w[1] : w.near } : null; };
  const t = clamp(amount, 0, 100) / 100, rows = [], whole = [], by = (rep && rep.tracks) || [], at = i => by.find(r => r.t === i) || {};
  const spaces = (K.spaces || []).map(sp => Object.assign({ name: sp.name }, space(sp))), hall = K.hall && spaces.find(s => s.name === K.hall.space);
  // (one of THE SINGERS with words to be followed has less of the hall than her seat would give her)
  const worded = tr => !!M.singerOn(tr) && tr.patterns.some(q => q.notes.some(n => n.w));
  // each room is a bus: in the place of one of the song's that only sends go to, or after the last
  const Q = root.S88SendsToBuses || require('./os/doc/sends-to-buses.js'), were = song.buses || [], free = Q.returns(song), seats = spaces.map((_, k) => free[k] ?? were.length + k - free.length), many = Math.max(were.length, ...seats.map(k => k + 1));
  /** what a part or a drum sends: to the rooms, and to a bus that is not one as it did */
  const sent = (now, of, t) => { const to = Array.from({ length: many }, (_, i) => free.includes(i) || i >= were.length ? 0 : (now || [])[i] || 0); spaces.forEach((s, k) => { to[seats[k]] = of(s); }); return to.map((v, i) => mixIn((now || [])[i] || 0, v, t)); };
  const back = x => x.sit.wet + (K.hall.trim || 0) - (worded(x.tr) ? WORDS_DRY : 0), count = new Map(), next = song.tracks.map(tr => { const role = at(song.tracks.indexOf(tr)).role || guess(tr), p = partFor(K, tr, role), n = count.get(p) || 0; count.set(p, n + 1); return { tr, role, p, n, i: song.tracks.indexOf(tr), more: 0 }; });
  // the desk's tools for a part: what the song had of them goes as the console comes in, and the console's come in as it goes on.
  // Then how loud the part is with them on, and at a compressor (`dry`)
  const chain = x => {
    const { tr, p } = x, fixed = automatedInserts(tr, song, x.i), had = (tr.inserts || []).filter(q => q && q.type !== 'OFF'), keep = K.bare ? had : had.filter(q => fixed.has(q) || !OWNS.includes(q.type) || q.band === 'air' || (q.key != null && q.key >= 0)), said = [];
    x.fixed = fixed; x.keep = keep; x.olds = had.filter(q => !keep.includes(q)); x.room = Math.max(0, 3 - keep.length); x.mine = []; x.tools = said;
    // (a kit: the loudest drum it plays stays where the kit was asked for, and the others come down)
    const kit = tr.mode === 3 && tr.kit, its = kit && K.pads ? [...hits(tr).keys()].map(i => K.pads[padIs((kit[i] || {}).name)]).filter(Boolean) : [];
    x.front = its.length ? Math.max(...its.map(q => q.level || 0)) : 0;
    const drums = kit ? strips(tr, pad => { const q = pad && K.pads && K.pads[padIs(pad.name)]; return ((pad && pad.strip && pad.strip.level) ?? 100) * (q ? amp((q.level || 0) - x.front) : 1); }) : 0;
    const loud = l => x.rule + drums + own.parts[x.i] + louder(book, Object.assign({}, tr, { inserts: l }), x.role);
    x.dry = loud(keep) - dB((tr.level ?? 80) / 100);
    if (p.squeeze) { x.mine.push(squeeze(p.squeeze, x.dry)); said.push((p.squeeze.ratio >= 6 ? 'held hard, ' : 'held, ') + p.squeeze.ratio + ' to 1' + ((p.squeeze.mix ?? 100) < 100 ? ', mixed with itself' : '')); }
    for (const q of p.inserts || []) { x.mine.push(fresh(q)); if (q.say) said.push(q.say); }
    // A processor with its own automation already occupies that job.
    if (fixed.size) x.mine = x.mine.filter(q => !keep.some(device => fixed.has(device) && device.type === q.type));
    x.heard = loud(keep.concat(x.mine.slice(0, x.room)));
  };
  // where each part should stand, and how far its fader has to go. All of it then moves together, so that no fader is over 95
  for (const [i, x] of next.entries()) {
    const seats = x.p.seat && (Array.isArray(x.p.seat[0]) ? x.p.seat : [x.p.seat]); x.at0 = seats && seats[x.n % seats.length]; x.sit = K.hall && seats ? seat(K.hall, x.at0) : null;
    x.yours = (yours && !K.bare && yours[x.role]) || {}; x.want = (x.p.level || 0) + (x.sit ? x.sit.db : 0) + (x.yours.level || 0); x.rep = at(i); x.rule = x.rep.loudness ?? (dB((x.tr.level ?? 80) / 100) - 20); chain(x); x.sounds = x.rep.loudness != null || !by.length; x.up = K.bare ? 0 : x.want - x.heard;
    x.rides = ridesOf(x.tr); x.at = Math.max(x.tr.level ?? 80, ...x.rides.flatMap(l => l[2]).map(v => v / 1.27)); // (its highest: a lane's 127 is the fader's 100)
  }
  // THE SINGER has words to be followed, so where she starts goes by what is played under her, and not by the console. (SMART MIX's
  // ears find the rest: docs/SINGER.md, "In the mix")
  const sings = x => x.tr.mode !== 3 && layers(x.tr.patch).some(o => o && o.type === 'VOICE'), lead = K.bare ? null : next.find(x => x.sounds && !x.tr.mute && leads(x.tr)), under = next.filter(x => x.sounds && !sings(x));
  if (lead && under.length) { lead.want = 10 * Math.log10(under.reduce((a, x) => a + Math.pow(10, x.want / 10), 0)) + own.over + (lead.yours.level || 0); lead.up = lead.want - lead.heard; lead.more = own.over - OVER; }
  // (a seat far off is heard more by the room than direct: the room's return is raised to reach it)
  if (hall) { const most = Math.max(...next.filter(x => x.sit).map(back)), b = clamp(Math.ceil(most - hall.db + 2), 0, 24); hall.slot.boost = b; hall.db += b; }
  const live = next.filter(x => x.sounds), top = live.length ? Math.max(...live.map(x => x.up + dB(x.at / 100))) : 0, A = K.bare ? 0 : dB(0.95) - top;
  const ops = [], out = song.tracks.map(tr => Object.assign({}, tr));
  next.forEach((x, i) => {
    const { tr, p, mine, keep, olds, room } = x, said = [], set = {}, mic = micOf(tr, p), micSaid = mic && mic.m.name.toLowerCase() + (mic.near ? ' at ' + how(mic.near) : '');
    if (K.bare) { if (mic) { const e = eqOf(through({}, mic.m, mic.near), tr.eq, hz(x.rep.lowest)), h = tr.eq && tr.eq.on !== 0 ? tr.eq : null; if (h) for (const g of ['low', 'mid', 'high']) { if (h[g] !== 64) { e[g] = r1(clamp(h[g] + e[g] - 64, 0, 127)); e[g + 'F'] = h[g + 'F']; if (g === 'mid') e.midQ = h.midQ; } } put(out[i], 'eq', e); } rows.push({ t: i, want: null, at: [(tr.pan || 0) / 100, 0], name: tr.name, part: '', said: [micSaid || 'as it was'], mic, why: '' }); return; }
    if (x.sounds) { const db = x.up + A; if (x.rides.length) set.rides = x.rides.map(([a, b, vals]) => [a, b, vals.map(v => v < 0 ? v : Math.round(clamp(v * amp(db * t), 0, 127)))]); set.level = r1(clamp((tr.level ?? 80) * amp(db * t), 0, 100)); const m = x.want; said.push(m === 0 ? 'level with the front' : Math.abs(r1(m)) + ' dB ' + (m < 0 ? 'behind' : 'in front')); }
    const pan = p.pan != null ? (Array.isArray(p.pan) ? p.pan[x.n % p.pan.length] : p.pan) : x.sit ? x.sit.pan : 0;
    set.pan = Math.round((tr.pan || 0) + (pan - (tr.pan || 0)) * t); said.push(side(pan));
    if (p.width != null) set.width = Math.round((tr.width ?? 100) + (p.width - (tr.width ?? 100)) * t);
    if (p.dynamics != null || K.dynamics != null) { const d = p.dynamics ?? K.dynamics; set.dynamics = Math.round((tr.dynamics ?? 100) + (d - (tr.dynamics ?? 100)) * t); if (d !== 100) said.push('plays ' + (d > 100 ? 'louder and softer' : 'more evenly')); }
    const eq = eqOf(mic ? through(p.eq || {}, mic.m, mic.near) : p.eq || {}, tr.eq, hz(x.rep.lowest)); set.eq = eqPart(tr.eq, eq, t);
    for (const [k, w] of [['low', 'bottom'], ['mid', 'middle'], ['high', 'top']]) if (p.eq && p.eq[k] && Math.abs(p.eq[k][0]) >= 1.5) said.push((p.eq[k][0] > 0 ? 'more ' : 'less ') + w);
    said.push(...x.tools);
    if (t > 0) set.inserts = keep.concat(mine.slice(0, room).map(q => { const o = olds.find(z => z.type === q.type); return o ? Object.assign({}, q, { p: mixIn(o.p.slice(0, q.p.length), q.p, t), mix: r1(o.mix + (q.mix - o.mix) * t) }) : Object.assign({}, q, { mix: r1(q.mix * t) }); }), t < 0.5 ? olds.filter(z => !mine.some(q => q.type === z.type)).slice(0, Math.max(0, room - mine.length)) : []);
    if (set.inserts) Object.assign(set,M.gridOf(tr,keepSlots(tr.inserts,set.inserts,x.fixed)));
    // the rooms: how loud each comes back against the part itself (its own rooms and no others: a console is its rooms too)
    const wet = Object.assign({}, p.wet || {}); if (x.sit && hall) wet[hall.name] = back(x); if (x.yours.room) for (const k in wet) wet[k] += x.yours.room;
    const much = s => wet[s.name] == null ? 0 : r1(clamp(100 * amp(wet[s.name] - s.db), 0, 100));
    set.sends = sent(tr.sends, much, t);
    const heardIn = spaces.filter(s => much(s) > 0).map(s => s.name); if (x.sit) said.push('sits ' + Math.round(x.sit.r) + ' m from the microphone'); else said.push(heardIn.length ? 'in the ' + heardIn.join(' and the ') : 'dry');
    // a kit: each drum on a strip of its own
    if (tr.mode === 3 && tr.kit && K.pads) { let toms = 0;
      const S0 = () => ({ level: 100, pan: 0, sends: [], sendPre: [], inserts: [], eq: null });
      set.strips = tr.kit.map(pad => { if (!pad) return null; const kind = padIs(pad.name), q = K.pads[kind]; if (!q) return pad.strip || null; const a = Object.assign(S0(), pad.strip || {}), s = Object.assign({}, a), pn = Array.isArray(q.pan) ? q.pan[toms++ % q.pan.length] : q.pan || 0;
        s.level = r1(clamp(a.level * amp(((q.level || 0) - x.front) * t), 0, 127)); s.pan = Math.round(a.pan + (pn - a.pan) * t); if (q.eq) s.eq = eqPart(a.eq, eqOf(q.eq, a.eq, 0), t);
        s.sends = sent(a.sends, sp => q.wet && q.wet[sp.name] != null ? r1(clamp(100 * amp(q.wet[sp.name] - sp.db), 0, 100)) : 0, t);
        if (q.insert) { const n = fresh(q.insert); s.insert = Object.assign(n, { mix: r1(n.mix * t) }); } else if (t >= 0.5) s.insert = null; return s; }); said.push('each drum on its own'); }
    if (micSaid && !x.sit) said.push(micSaid);
    if (t === 0) for (const k in set) delete set[k];
    for (const k in set) put(out[i], k, set[k]);
    rows.push({ t: i, want: x.want, place: x.heard + x.up * t - x.more, at: x.sit ? x.at0 : [pan / 100, clamp(-(p.level || 0) / 12, 0, 1)], name: tr.name, part: p.is || x.role.toLowerCase(), said, mic, why: p.why || '' });
  });
  // the rooms themselves, and the whole mix
  const top0 = Object.assign({}, song), mx = era ? Object.assign({}, K.master, era.master) : K.master || {}, m0 = Object.assign(M.MIX_DEFAULTS(), song.mix || {});
  if (t > 0 && !(K.bare && !era)) {
    if (!K.bare) {
      top0.buses = Array.from({ length: many }, (_, i) => were[i]);
      spaces.forEach((s, k) => {
        const i = seats[k], was = were[i], x = M.insert(Q.effect(s.slot, s.slot.type)), had = was && (was.inserts || [])[0], same1 = had && had.type === x.type;
        if (same1) x.p = mixIn(had.p.slice(0, x.p.length), x.p, t);
        x.cell=0;
        top0.buses[i] = M.newBus(i, { name: s.name.charAt(0).toUpperCase() + s.name.slice(1), level: same1 ? r1(was.level + (s.slot.ret - was.level) * t) : s.slot.ret, inserts: [x], joins: [] });
      });
      // (the song's other rooms, which nothing is sent to now)
      if (t === 1) while (top0.buses.length && free.includes(top0.buses.length - 1) && !seats.includes(top0.buses.length - 1)) top0.buses.pop();
    }
    const m = Object.assign({}, m0), step = (k, v) => { if (v != null) m[k] = r1(m0[k] + (v - m0[k]) * t); };
    step('width', mx.width ?? 100); step('glue', mx.glue ?? 0); step('tape', mx.tape ?? 0); step('consoleDrive', mx.desk ?? 0); step('ceiling', mx.ceiling ?? -1); if (mx.monoHz) step('monoHz', mx.monoHz); m.consoleOn = 1; m.limiter = 1; if (mx.monoBass != null && t >= 0.5) m.monoBass = mx.monoBass;
    m.eq = eqPart(m0.eq, eqOf(mx.eq || {}, null, 0), t);
    // the loudness: what the parts come to together where they stand now, and what has to go into the master for the song to come out right
    if (mx.loudness != null && rep && rep.master && live.length) {
      const sum = 10 * Math.log10(live.reduce((a, x) => a + (x.rep.activity || 0.01) * Math.pow(10, (x.heard + x.up + A) / 10), 0));
      // (heard.json was learned with all of the hall on her: what was taken away is made up)
      const withHall = less => live.reduce((n, x) => n + (x.rep.activity || 0.01) * Math.pow(10, (x.heard + x.up + A) / 10) * (1 + (x.sit ? Math.pow(10, (back(x) + (less || !worded(x.tr) ? 0 : WORDS_DRY)) / 10) : 0)), 0);
      const lost = 10 * Math.log10(withHall(false) / withHall(true));
      m.gain = r1(clamp(m0.gain + (into(book, mx.loudness, K.name) - own.whole - sum + lost - m0.gain) * t, -24, 24));
    }
    top0.mix = m;
  }
  if (mx.width === 0) whole.push('one channel: everything in the middle'); else if (mx.width != null && mx.width !== 100) whole.push(mx.width < 100 ? 'a little narrower' : 'wider');
  for (const s of spaces) whole.push(s.name + (s.slot.type === 'VERBLAB' ? ', ' + r1(secondsOf(K.spaces.find(q => q.name === s.name))) + ' s' : '')); if (mx.glue) whole.push('held together a little'.replace('a little', mx.glue > 50 ? 'hard' : 'a little')); if (mx.tape) whole.push('on tape'); if (mx.desk > 25) whole.push('the desk pushed'); if (mx.loudness != null) whole.push('about ' + mx.loudness + ' LUFS');
  // the ops, against the song as it stands, each thing set kept beside what it was
  const memo = (now0, was0, new0, keys, path) => { const w = { was: {}, set: {} }; for (const k of keys) { const of = x => path.length ? get(x, k) ?? clone(PLAIN[k]) : get(x, k), v = of(new0), a = of(was0), n = of(now0); if (!same(v, a)) { w.was[k] = a === undefined ? null : clone(a); w.set[k] = clone(v ?? null); } if (!same(v, n)) { if (k === 'rides') for (const [pi, li, vals] of v) ops.push({ op: 'set', path: path.concat('patterns', pi, 'lanes', li, 'vals'), value: vals }); else if (k === 'strips') ops.push({ op: 'set', path: path.concat('kit'), value: new0.kit }); else ops.push({ op: 'set', path: path.concat(k), value: v }); } }
    const m = Object.keys(w.set).length ? w : undefined; if (!same(now0.mixWas, m)) ops.push({ op: 'set', path: path.concat('mixWas'), value: m }); };
  memo(now, song, top0, SONG, []); song.tracks.forEach((tr, i) => memo(now.tracks[i], tr, out[i], TRACK, ['tracks', i]));
  const mark = t > 0 && (K.name || era) ? Object.assign({ name: K.name || '', amount: Math.round(t * 100) }, era ? { era: era.name } : {}, yours && K.name ? { habit: yours } : {}) : undefined; if (!same(now.console, mark)) ops.push({ op: 'set', path: ['console'], value: mark });
  return { ops, rows, whole };
}
/** the console taken off: what it set goes back, what you changed since stays */
const off = (now, rep, heard, more) => plan(now, before(now), BARE, 100, rep, heard, Object.assign({}, more, { habit: null })).ops;
/** the console for a genre {name, folder, family, console}: the one it names, else the one that names it, else its folder's, else its family's */
const forGenre = (all, g) => (g.console && all.find(k => k.name === g.console)) || all.find(k => (k.genres || []).includes(g.name)) || all.find(k => (k.folders || []).includes(g.folder)) || all.find(k => (k.families || []).includes(g.family)) || null;
/** what is wrong with a console's data, in words (none: nothing) */
function wrong(K) {
  const e = [], names = (K.spaces || []).map(s => s.name), say = (ok, w) => { if (!ok) e.push(w); };
  say(typeof K.name === 'string' && K.name, 'it needs a name'); say(Array.isArray(K.parts) && K.parts.length, 'it needs parts'); say(names.length <= 3, 'a song has three spaces');
  for (const s of K.spaces || []) { say((M.FX_TYPES || []).includes(s.type), s.type + ' is not an effect'); say(s.type !== 'VERBLAB' || secondsOf(s) > 0, s.name + ' needs seconds'); }
  for (const p of (K.parts || []).concat(Object.values(K.pads || {}))) { for (const w in p.wet || {}) say(names.includes(w), w + ' is not one of its spaces'); for (const q of p.inserts || []) say((M.INSERT_TYPES || []).some(x => x.name === q.type), q.type + ' is not an insert'); if (p.squeeze) say(p.squeeze.ratio >= 1 && p.squeeze.ratio <= 20, 'a ratio is 1 to 20'); }
  if (K.parts) say(K.parts.some(p => p.for && p.for.includes('ANY')), 'one part has to be for ANY'); if (K.hall) say(names.includes(K.hall.space) && K.hall.volume > 0 && K.hall.seconds > 0, 'its hall needs a space, a volume and seconds');
  return e;
}
const api = { BARE, near, through, changes, habit, forGenre, plan, before, off, wrong, seat, space, padIs, partFor, keyOf, moves: tr => ridesOf(tr).length > 0, louder, strips, ofGenre, OVER };
root.S88Consoles = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
