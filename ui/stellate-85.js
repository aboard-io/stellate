// STELLATE 85: the 8-bit studio (docs/STELLATE-85.md). Four tracks, CHIP, FM, SPEECH and DRUMS, on an engine of their own
// (S88Web.engine), and four screens, one at a time: SONG, NOTES, SOUND and FILE. The sound and the piece are ui/stellate-85-voices.js; this is the
// page. The piece is kept in the open song (song.s85) through the song's own document, so it is saved with the song and
// undone with everything else. In a rack (ui/kit/classics/eightyfive.js) each stands on a page of its own: HOST.rack is what it is set to
// and what is done to it (ui/kit/rack-lab-face.js), the song's engine is what sounds, and the rack says when to look. HOST.set: laid out
// as the panel is, whatever the screen. Defines window.S88Stellate85 {mount, stop, runtime, make(): one more}.
'use strict';
(function (root) {
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const D = root.S88S85, HEX = D.HEX;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const copy = x => JSON.parse(JSON.stringify(x));
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], keyName = n => NAMES[n % 12] + (Math.floor(n / 12) - 1), black = n => [1, 3, 6, 8, 10].includes(n % 12);
const COLOR = ['#7CE5F2', '#F0E46A', '#FFA3B8', '#9DF08E'], VAR = ['var(--chip)', 'var(--fm)', 'var(--speech)', 'var(--drums)'];
const SCREEN = '#2A2A8C', ROW = '#30309A', DARKROW = '#27277F', LINE = '#5C5CC8', DIM = '#B9BBFF', WHITE = '#FFFFFF'; // (stellate-85.css has the same)
const VIEWS = [['song', 'SONG'], ['notes', 'NOTES'], ['sound', 'SOUND'], ['file', 'FILE']], DRUMS = 3;
const CHORDS = [['1 NOTE', [0]], ['OCTAVE', [0, 12]], ['FIFTH', [0, 7]], ['THIRD', [0, 4]], ['MINOR THIRD', [0, 3]], ['MAJOR', [0, 4, 7]], ['MINOR', [0, 3, 7]], ['SUS 4', [0, 5, 7]], ['DIMINISHED', [0, 3, 6]], ['MAJOR 7', [0, 4, 7, 11]], ['MINOR 7', [0, 3, 7, 10]], ['DOMINANT 7', [0, 4, 7, 10]]];
const PIANO = 'awsedftgyhujkolp;', PADS = 'asdfghjk'; // the typing keyboard, from C, or a pad a key
const DEMOS = [['launch-window', 'LAUNCH WINDOW'], ['four-tracks', 'FOUR TRACKS'], ['paper-robot', 'PAPER ROBOT'], ['staircase', 'STAIRCASE'], ['night-radio', 'NIGHT RADIO']];
const LOW = [48, 36, 48, 0], RULER = 18, LANE = 22;

function make() {
const S = { p: null, rack: null, had: null, t: 0, pat: 0, page: 0, low: LOW.slice(), view: 'song', len: 4, chord: 0, picked: new Set(), cur: { s: 0, n: 60 }, step: false, mode: 'SONG', place: 0, oct: [60, 48, 48, 0],
  run: null, busy: null, say: '', full: false, box: null, host: null, raf: 0, drag: null, clip: null, seen: '', dirty: true, held: new Map(), gone: 0, ring: 0, listening: false };
const doc = () => root.S88Doc, song = () => root.S88.song;
const pattern = () => S.p.pats[S.pat], notes = () => pattern().notes[S.t], T = () => D.TRACKS[S.t];
const label = n => S.t === DRUMS ? D.PADS[n] : keyName(n);
const id = q => q.s + ':' + q.n;
const say = (text, full = false) => { S.say = text; S.full = full; const el = S.box && S.box.querySelector('.s5-say'); if (el) el.textContent = text; };

// ============================================================================ the piece, in the song
/** the song's piece, if it holds one */
function read() { const raw = S.hosted ? S.hosted.state() : song() && song().s85, key = raw ? JSON.stringify(raw) : ''; if (key === S.seen) return false; S.seen = key; if (raw) S.p = D.clean(raw); settle(); return !!raw; }
function settle() { S.pat = clamp(S.pat, 0, S.p.pats.length - 1); S.place = clamp(S.place, 0, S.p.chain.length - 1); const have = new Set(notes().map(id)); S.picked.forEach(k => have.has(k) || S.picked.delete(k)); S.dirty = true; }
/** one edit, one step of undo. merge: a key that edits of one gesture share */
function change(label, edit, { merge, quiet } = {}) {
  const next = copy(S.p); if (edit(next) === false) return false;
  const p = D.clean(next), text = JSON.stringify(p); if (text === JSON.stringify(S.p) && S.seen) return false;
  S.p = p; S.seen = text;
  if (S.hosted) S.hosted.changed(copy(p), 'S85 ' + label, merge); else if (song() && doc()) doc().dispatch([root.S88Ops.set(['s85'], copy(p))], { label: S88L10n.t('ui-stellate-85-s85-label-label', { label: String(label) }), merge: merge ? 'S85 ' + merge : undefined });
  settle(); push(); if (!quiet) draw(); return true;
}
/** in a rack: the piece as the song has it now, and what its unit and its four tracks say (os/core/rack-lab.js, rack-tracks.js) */
function look85() {
  const st = S.rack.st(), M = root.S88, now = S.rack.now(), at = S.rack.tracks(), playing = !!(M.status && M.status.transport && M.status.transport.playing), was = S.run && S.run.playing;
  if (st !== S.had) { S.had = st; S.st = st; if (read()) { S.say = ''; draw(); } }
  const step = playing && at.length && M.playSteps ? M.playSteps[at[0]] : -1; let place = -1, k = step, pat = -1;
  if (step >= 0 && st.plays === 'SONG') { const starts = D.starts(S.p); while (place + 1 < starts.length && starts[place + 1] <= step) ++place; k = step - starts[place]; pat = S.p.chain[place]; } else if (step >= 0) { const tr = song().tracks[S.rack.track]; pat = ((tr && tr.cur) || 0) % S.p.pats.length; }
  if (!S.run) S.run = { rack: true, wave: new Float32Array(64) }; const r = S.run; r.playing = playing; r.status = { transport: { playing }, section: place, cur: [pat], playStep: [k], meters: now ? now.peaks : [0, 0, 0, 0] }; r.wave = now ? now.wave : null; S.mode = 'SONG';
  if (playing !== was) buttons(); const loud = !!now && now.peaks.some(v => v > 1e-4); if (playing || playing !== was || loud || S.rang || S.dirty) { S.dirty = false; S.rang = loud; paint(); lights(); }
}
const mine = list => !!(list && list.length && String(list[list.length - 1].label).startsWith('S85'));
function undo(again) { const d = doc(); if (!d || !mine(again ? d.future : d.history)) return; again ? d.redo() : d.undo(); } // (heard())
function heard() { // the song's document moved: undone, another song opened
  if (!S.box || !S.p || S.rack) return;
  const had = !!S.seen; if (read()) { push(); draw(); } else if (had && !S.seen) { S.p = S.first ? copy(S.first) : D.blank(); settle(); push(); draw(); }
}
/** a demo's script, run here: it leaves `piece` */
async function script(name) {
  const text = async path => { const r = await root.fetch(path); if (!r.ok) throw new Error(path); return r.text(); };
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await root.S88Spl.run(await text('spl/stellate-85/' + name + '.spl'), { song: () => ({}), here: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: n => text('spl/libraries/' + n + '.spl') }, sess);
  if (!r.ok) throw new Error(S88L10n.t('ui-stellate-85-line-line-error-error', { line: String(r.line), error: String(r.error) }));
  return D.clean(sess.vars.get('piece'));
}
async function demo(name) {
  try { const p = await script(name); S.pat = p.chain[0]; S.place = 0; S.page = 0; S.view = 'song'; S.picked.clear(); if (!change(S88L10n.t('ui-stellate-85-demo-label'), n => { Object.assign(n, p); }, { quiet: true })) push(); look(); draw(); say(msg('stellate-85-loaded', { name: p.name })); }
  catch (e) { root.S88Faults.error('', e); say(msg('stellate-85-that-demo-did-not-open')); }
}

// ============================================================================ the sound
const built = () => D.song(S.p, root.S88Edits, S.mode === 'SONG' ? null : S.pat);
let starting;
async function engine() {
  if (S.rack) return null; if (S.run) return S.run; if (S.busy) return S.busy;
  const box = S.box;
  starting = new AbortController();
  return S.busy = (async () => {
    let e = null;
    try {
      const run = { status: null, timer: 0, playing: false };
      e = await root.S88Web.engine({ signal: starting.signal, status: s => { run.status = s; S.dirty = true; }, failed: () => { if (S.run === run) { S.run = null; say(msg('stellate-85-the-sound-stopped-press-play-to')); buttons(); } } });
      if (S.box !== box) { e.dispose(); return null; }
      const ac = e.context, gain = ac.createGain(), scope = ac.createAnalyser(); scope.fftSize = 1024; e.node.connect(gain); gain.connect(scope); gain.connect(ac.destination);
      Object.assign(run, { engine: e, gain, ac, scope, wave: new Float32Array(1024) });
      if ((await e.call('setSong', JSON.stringify(built()))) !== true) throw new Error(S88L10n.t('ui-stellate-85-the-engine-refused-the-piece-error'));
      e.call('transport', { mode: 'SONG' }); if (S.box !== box) { e.dispose(); return null; }
      return S.run = run;
    } catch (x) { root.S88Faults.error('', x); if (e) e.dispose(); say(msg('stellate-85-the-sound-did-not-start')); return null; } finally { S.busy = null; }
  })();
}
/** the piece as it is now, to the engine */
function push() { const r = S.run; if (!r || S.rack || r.timer) return; r.timer = setTimeout(() => { r.timer = 0; if (S.run === r) r.engine.call('setSong', JSON.stringify(built())); }, 50); }
async function play(on = !(S.run && S.run.playing)) {
  if (S.rack) { root.S88C.exec(on ? 'transport.play' : 'transport.stop', {}); return; } // (the song's own: it plays with it)
  if (!on) { S.ring = performance.now() + 700; if (S.run) { S.run.playing = false; S.run.engine.call('stop'); } buttons(); return; }
  S.mode = S.view === 'notes' || S.view === 'sound' ? 'PATTERN' : 'SONG'; // PLAY plays what is on the screen
  if (S.host && S.host.stopPlayback) S.host.stopPlayback();
  const r = await engine(); if (!r) return;
  clearTimeout(r.timer); r.timer = 0; await r.engine.call('setSong', JSON.stringify(built()));
  r.engine.call('locate', S.mode === 'SONG' ? S.place : 0); r.engine.call('play'); r.playing = true; say(''); buttons();
}
function hush() {
  starting?.abort(); starting = null;
  const r = S.run; S.run = null;
  if (!r || r.rack) return;
  // Back removes this frame and its timers, but the worklet lives upstairs.
  clearTimeout(r.timer);
  r.engine.dispose();
  r.gain.disconnect();
}
const engineKey = (t, n) => t === DRUMS ? 36 + n : n;
/** key N of part T, down or up, on the track that is that part in a rack */
const hand = (t, n, on) => { const M = root.S88, i = S.rack.tracks()[t]; if (i == null) return; if (on && M.start) M.start(); M.call(on ? 'noteOn' : 'noteOff', i, engineKey(t, n), on ? 100 : 64); };
async function sound(n, t = S.t, ms = 220) { if (S.rack) { if (S.run && S.run.playing && ms) return; hand(t, n, true); if (ms) setTimeout(() => S.rack && hand(t, n, false), ms); return; } const r = await engine(); if (!r || (r.playing && ms)) return; S.ring = performance.now() + 1500; r.engine.call('noteOn', t, engineKey(t, n), 100); if (ms) setTimeout(() => r.engine.call('noteOff', t, engineKey(t, n), 64), ms); }
/** a sound just changed, heard once the engine has it */
const hear = pad => setTimeout(() => { if (S.box) sound(S.t === DRUMS ? pad || 0 : S.oct[S.t] + (S.t ? 0 : 12), S.t, 500); }, 90);
// a key held down, from the screen or the typing keyboard
function down(who, n) {
  if (S.held.has(who) || n < T().lo || n > T().hi) return;
  if (S.held.size >= T().voices) { say(msg('stellate-85-has-voices', { name: T().name, voices: T().voices })); return; }
  S.held.set(who, { n, t: S.t }); sound(n, S.t, 0); lit();
  if (S.step) enter(n);
}
function up(who) {
  const h = S.held.get(who); if (!h) return; S.held.delete(who); S.ring = performance.now() + 1500; if (S.rack) hand(h.t, h.n, false); else engine().then(r => r && r.engine.call('noteOff', h.t, engineKey(h.t, h.n), 64)); lit();
  if (S.step && !S.held.size) advance(1);
}
const release = () => [...S.held.keys()].forEach(up);
function lit() { if (S.box) S.box.querySelectorAll('.s5-keys button').forEach(b => b.classList.toggle('down', [...S.held.values()].some(h => h.n === +b.dataset.n))); }

// ============================================================================ the notes
const setNotes = (label, list, o) => change(label, p => { p.pats[S.pat].notes[S.t] = list; }, o);
const fresh = (s, n, l) => ({ s, n, l: S.t === DRUMS ? 1 : l });
const noRoom = () => say(msg('stellate-85-no-room', { name: T().name, voices: T().voices }));
/** list with these added, or null when the track has no room */
function joined(list, add) { const out = list.slice(); for (const q of add) { if (q.n < T().lo || q.n > T().hi || q.s < 0 || q.s + q.l > pattern().len || !D.room(S.t, out, q)) return null; out.push(q); } return out; }
const stamp = () => CHORDS[S.chord][1].slice(0, T().voices);
function add(s, n, l = S.t === DRUMS ? 1 : S.len) { const len = Math.min(l, pattern().len - s), list = joined(notes(), stamp().map(k => fresh(s, n + k, len))); if (!list) { noRoom(); return null; } return list; }
const picked = () => notes().filter(q => S.picked.has(id(q)));
function edit(label, f) { // the picked notes, each through f; refused whole when one does not fit
  const was = picked(); if (!was.length) return; const now = was.map(q => f({ ...q })), list = joined(notes().filter(q => !S.picked.has(id(q))), now); if (!list) return noRoom();
  S.picked = new Set(now.map(id)); setNotes(label, list);
}
const shift = (ds, dn) => edit(S88L10n.t('ui-stellate-85-move-label'), q => { q.s += ds; q.n += dn; return q; });
const stretch = by => S.t !== DRUMS && edit(S88L10n.t('ui-stellate-85-length-label'), q => { q.l = Math.max(1, q.l + by); return q; });
const loud = () => edit(S88L10n.t('ui-stellate-85-loud-label'), q => { if (q.a) delete q.a; else q.a = 1; return q; });
function remove() { if (!S.picked.size) return; const list = notes().filter(q => !S.picked.has(id(q))); S.picked.clear(); setNotes(S88L10n.t('ui-stellate-85-delete-label'), list); }
function copyNotes() { const list = picked(); if (!list.length) return say(msg('stellate-85-pick-some-notes-first')); const s = Math.min(...list.map(q => q.s)); S.clip = list.map(q => ({ ...q, s: q.s - s })); say(msg('stellate-85-notes-copied', { count: list.length })); draw(); }
function paste() { if (!S.clip) return; const add = S.clip.map(q => { const o = { ...q, s: q.s + S.cur.s }; if (S.t !== 2) delete o.w; if (S.t === DRUMS) o.l = 1; return o; }), list = joined(notes(), add); if (!list) return noRoom(); S.picked = new Set(add.map(id)); setNotes(S88L10n.t('ui-stellate-85-paste-label'), list); }
// step entry: keys go in at the cursor, together while they are held together
function enter(n) { const q = fresh(S.cur.s, n, Math.min(S.len, pattern().len - S.cur.s)), list = joined(notes().filter(x => !(x.s === q.s && x.n === n)), [q]); if (!list) return noRoom(); setNotes(S88L10n.t('ui-stellate-85-step-label'), list, { quiet: true }); }
function advance(by) { S.cur.s = (S.cur.s + by * S.len + pattern().len * 4) % pattern().len; show(); tell(); S.dirty = true; }
async function words(text) {
  const n = D.onsets(notes()).length; if (!n && text.trim()) return say(msg('stellate-85-put-in-some-notes-first-each'));
  let syl = D.tokens(text);
  if (!/\S-|-\s|[_/]/.test(text) && text.trim()) { try { const got = await root.S88.call('lyricSplit', text, 'EN'); if (Array.isArray(got) && got.length) syl = got.map(x => x.w); } catch (e) { root.S88Faults.error('the words', e); } } // (cut by the dictionary unless the writer has cut it)
  if (S.t !== 2) return; setNotes(S88L10n.t('ui-stellate-85-words-label'), D.setWords(notes(), syl));
  say(!syl.length ? msg('stellate-85-no-words-the-voice-sings-ah') : syl.length > n ? msg('stellate-85-words-too-long', { syllables: syl.length, notes: n, more: syl.length - n }) : '');
}

// ============================================================================ the editor's picture
const rows = () => S.t === DRUMS ? 8 : S.box.clientWidth < 520 ? 19 : S.set ? 22 : 24;
function geo() {
  const c = S.box && S.box.querySelector('.s5-roll'); if (!c) return null;
  const w = c.clientWidth, gut = S.t === DRUMS ? 66 : 38, len = pattern().len, room = w - gut, least = !S.set && root.matchMedia('(pointer: coarse)').matches ? 18 : 13;
  const cols = [64, 48, 32, 16].find(n => n <= len && len % n === 0 && room / n >= least) || 16, pages = len / cols; S.page = clamp(S.page, 0, pages - 1);
  const R = rows(), rh = S.t === DRUMS ? 32 : 15, sw = room / cols, low = S.low[S.t];
  return { c, w, gut, h: RULER + R * rh + (S.t === 2 ? LANE : 0), cols, pages, R, rh, sw, low, from: S.page * cols, x: s => gut + (s - S.page * cols) * sw, y: n => RULER + (low + R - 1 - n) * rh };
}
function paint() {
  const g = geo(); if (!g) return; const { c, w, h, gut, sw, rh, R } = g, k = Math.min(2, root.devicePixelRatio || 1);
  c.style.height = h + 'px'; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = SCREEN; x.fillRect(0, 0, w, h);
  const top = RULER, foot = RULER + R * rh, px = "11px 'S85 Pixel', monospace", live = [...S.held.values()].map(q => q.n);
  for (let i = 0; i < R; ++i) { const n = g.low + R - 1 - i, y = top + i * rh;
    x.fillStyle = (S.t === DRUMS ? n % 2 : black(n)) ? DARKROW : ROW; x.fillRect(gut, y, w - gut, rh - 1);
    if (S.t === DRUMS) { x.fillStyle = live.includes(n) ? WHITE : COLOR[S.t]; x.font = px; x.fillText(D.PADS[n], 4, y + 20); continue; }
    x.fillStyle = live.includes(n) ? COLOR[S.t] : black(n) ? '#1A1A5E' : DIM; x.fillRect(0, y, gut - 2, rh - 1);
    if (n % 12 === 0) { x.fillStyle = '#1A1A5E'; x.font = px; x.fillText(keyName(n), 4, y + 11); } }
  for (let i = 0; i <= g.cols; ++i) { const s = g.from + i; x.fillStyle = s % 16 === 0 ? DIM : s % 4 === 0 ? LINE : SCREEN; x.fillRect(Math.round(gut + i * sw) - 1, s % 4 ? top : 4, 1, foot - (s % 4 ? top : 4));
    if (i < g.cols && s % 4 === 0) { x.fillStyle = s % 16 ? DIM : WHITE; x.font = px; x.fillText(s % 16 ? (Math.floor(s / 16) + 1) + '.' + (s % 16 / 4 + 1) : msg('stellate-85-bar-number', { index: s / 16 + 1 }), gut + i * sw + 3, 13, 4 * sw - 5); } }
  x.save(); x.beginPath(); x.rect(gut, top, w - gut, h - top); x.clip();
  const block = (q, color, ghost) => { const X = Math.round(g.x(q.s)), Y = g.y(q.n), W = Math.max(4, Math.round(q.l * sw) - 2); if (X > w || X + W < gut || Y < top || Y >= foot) return;
    x.fillStyle = color;
    if (ghost) { x.globalAlpha = 0.55; x.fillRect(X, Y + rh - 6, W, 3); x.globalAlpha = 1; return; }
    if (S.t === DRUMS) { const d = q.a ? 3 : 9; x.fillRect(X, Y + d, W, rh - 1 - 2 * d); return; } // (a loud hit fills its box)
    x.fillRect(X, Y, W, rh - 1); if (q.a) { x.fillStyle = WHITE; x.fillRect(X, Y, W, 4); }
    if (S.picked.has(id(q))) { x.strokeStyle = '#FFFFFF'; x.lineWidth = 2; x.strokeRect(X + 1, Y + 1, W - 2, rh - 3); }
    x.fillStyle = SCREEN; x.fillRect(X + W - 3, Y + 4, 1, rh - 8); };
  D.TRACKS.forEach((_, t) => { if (t !== S.t && t !== DRUMS && S.t !== DRUMS) pattern().notes[t].forEach(q => block(q, COLOR[t], true)); });
  const shown = S.drag && S.drag.list || notes(); shown.forEach(q => block(q, COLOR[S.t]));
  if (S.t === 2) { x.fillStyle = DARKROW; x.fillRect(gut, foot, w - gut, LANE); x.font = "12px 'S85 Pixel', monospace"; const list = D.onsets(shown); list.forEach((o, i) => { const word = (o.notes.find(q => q.w) || {}).w || '-'; x.fillStyle = word === '-' ? DIM : COLOR[2]; const end = i + 1 < list.length ? list[i + 1].s : pattern().len; x.fillText(word, g.x(o.s) + 2, foot + 15, Math.max(8, (end - o.s) * sw - 4)); }); }
  if (S.drag && S.drag.box) { const b = S.drag.box; x.strokeStyle = '#FFFFFF'; x.lineWidth = 1; x.strokeRect(Math.min(b[0], b[2]) + 0.5, Math.min(b[1], b[3]) + 0.5, Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1])); }
  if (S.step || root.document.activeElement === c) { const X = g.x(S.cur.s); x.strokeStyle = WHITE; x.lineWidth = 2; if (S.step) x.strokeRect(X + 1, top + 1, S.len * sw - 2, foot - top - 2); if (root.document.activeElement === c) x.strokeRect(X + 1, g.y(S.cur.n), sw - 2, rh - 1); }
  const r = S.run, st = r && r.status; if (r && r.playing && st && st.transport.playing && st.cur[0] === S.pat) { x.fillStyle = WHITE; x.fillRect(Math.round(g.x(st.playStep[0])), top, 2, foot - top); }
  x.restore();
}
function lights() { // the meters, the scope, where the chain is
  const r = S.run, st = r && r.status, box = S.box;
  box.querySelectorAll('.s5-meter').forEach((m, t) => { const v = st && st.meters && (r.playing || S.held.size || performance.now() < S.ring) ? clamp(Math.ceil(16 * Math.sqrt(st.meters[t] || 0)), 0, 16) : 0; if (m.at !== v) { m.at = v; [...m.children].forEach((i, k) => i.classList.toggle('on', k < v)); } });
  const at = r && r.playing && st && S.mode === 'SONG' ? st.section : -1; box.querySelectorAll('.s5-place').forEach((b, i) => b.classList.toggle('now', i === at));
  const c = box.querySelector('.s5-scope'); if (!c || !c.clientWidth) return; const x = c.getContext('2d'); x.fillStyle = DARKROW; x.fillRect(0, 0, 64, 17); x.fillStyle = COLOR[S.t];
  if (r && r.rack && r.wave) { for (let i = 0; i < 64; ++i) x.fillRect(i, 8 - Math.round(clamp(r.wave[i] * 2, -1, 1) * 8), 1, 1); }
  else if (r && r.scope) { r.scope.getFloatTimeDomainData(r.wave); for (let i = 0; i < 64; ++i) x.fillRect(i, 8 - Math.round(clamp(r.wave[i * 12] * 2, -1, 1) * 8), 1, 1); } else x.fillRect(0, 8, 64, 1);
}
function frame() {
  S.raf = 0; if (!S.box || S.rack) return; if (!S.box.isConnected) { if (++S.gone > 30) return unmount(); } else S.gone = 0;
  S.raf = root.requestAnimationFrame(frame);
  if (S.box.isConnected) { const w = S.box.clientWidth; if (w !== S.width) { S.width = w; draw(); } if (S.dirty || (S.run && S.run.playing) || performance.now() < S.ring + 100) { S.dirty = false; paint(); lights(); } }
}
/** the rows that show the most of the track's notes */
function look() {
  if (!S.box || !S.p || S.t === DRUMS) return; const R = rows(), t = S.t, list = notes(); if (!list.length) return; let best = -1, low = S.low[t];
  const seen = at => list.filter(q => q.n >= at && q.n < at + R).length; if (seen(low) === list.length) return;
  for (let at = T().lo; at <= T().hi - R + 1; ++at) { const n = seen(at) + seen(at + 1) * 0.1 + seen(at - 1) * 0.1; if (n > best + 0.01) { best = n; low = at; } } S.low[t] = low;
}
/** the cursor brought into the picture */
function show() { const g = geo(); if (!g) return; const page = Math.floor(S.cur.s / g.cols); if (page !== S.page) { S.page = page; draw(); } if (S.cur.n < g.low) S.low[S.t] = S.cur.n; else if (S.cur.n > g.low + g.R - 1) S.low[S.t] = S.cur.n - g.R + 1; }
function tell() { const q = notes().find(x => x.n === S.cur.n && x.s <= S.cur.s && S.cur.s < x.s + x.l), el = S.box.querySelector('.s5-tell'); if (el) el.textContent = (q ? msg('stellate-85-cursor-on', { bar: Math.floor(S.cur.s / 16) + 1, step: S.cur.s % 16 + 1, note: label(S.cur.n), kind: S.t === DRUMS ? 'hit' : 'note', steps: q.l, loud: q.a ? 'yes' : 'no', sung: q.w ? 'yes' : 'no', word: q.w || '' }) : msg('stellate-85-cursor-empty', { bar: Math.floor(S.cur.s / 16) + 1, step: S.cur.s % 16 + 1, note: label(S.cur.n) })); }

// ============================================================================ the hand on it
function at(e) { const g = geo(), b = g.c.getBoundingClientRect(), k = b.width / g.c.offsetWidth || 1, x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k; return { g, x, y, s: clamp(g.from + Math.floor((x - g.gut) / g.sw), g.from, g.from + g.cols - 1), n: clamp(g.low + g.R - 1 - Math.floor((y - RULER) / g.rh), T().lo, T().hi) }; }
const under = p => notes().find(q => q.n === p.n && p.x >= p.g.x(q.s) && p.x < p.g.x(q.s + q.l));
const without = (list, p) => list.filter(q => !(q.n === p.n && p.x >= p.g.x(q.s) && p.x < p.g.x(q.s + q.l)));
function press(e) {
  const p = at(e); e.preventDefault(); p.g.c.focus({ preventScroll: true }); p.g.c.setPointerCapture(e.pointerId);
  if (p.x < p.g.gut) { S.drag = { kind: 'key' }; down('roll', p.n); return; }
  const q = under(p); S.cur = { s: p.s, n: p.n }; S.dirty = true;
  if (e.button === 2) { S.drag = { kind: 'erase', list: without(notes(), p) }; return; }
  if (e.shiftKey) { if (q) { S.picked.has(id(q)) ? S.picked.delete(id(q)) : S.picked.add(id(q)); return draw(); } S.picked.clear(); S.drag = { kind: 'box', box: [p.x, p.y, p.x, p.y] }; return; }
  if (S.t === DRUMS) { // a tap: a hit, then a loud one, then none. A drag puts one every so many steps
    S.picked.clear(); if (q) { const list = without(notes(), p); if (!q.a) { list.push({ ...q, a: 1 }); sound(p.n); } S.drag = { kind: 'tap', list }; return; }
    const list = add(p.s, p.n); if (list) { S.drag = { kind: 'paint', s: p.s, n: p.n, list }; sound(p.n); } return;
  }
  if (q) {
    if (!S.picked.has(id(q))) S.picked = new Set([id(q)]);
    const edge = p.g.x(q.s + q.l) - p.x; sound(q.n);
    S.drag = { kind: edge < Math.min(12, p.g.sw * q.l / 3) ? 'length' : 'move', s: p.s, n: p.n, was: picked(), rest: notes().filter(x => !S.picked.has(id(x))), list: notes() };
  } else { const list = add(p.s, p.n); S.picked.clear(); if (list) { const made = list.slice(notes().length); S.drag = { kind: 'length', fresh: true, s: p.s, n: p.n, was: made, rest: notes(), list, from: p.x }; S.picked = new Set(made.map(id)); sound(p.n); } }
}
function drag(e) {
  const d = S.drag; if (!d || d.kind === 'key' || d.kind === 'tap') return; const p = at(e); S.dirty = true;
  if (d.kind === 'erase') { d.list = without(d.list, p); return; }
  if (d.kind === 'paint') { for (let s = d.s + S.len; s <= p.s; s += S.len) d.list = joined(d.list, [{ s, n: d.n, l: 1 }]) || d.list; return; }
  if (d.kind === 'box') { d.box[2] = p.x; d.box[3] = p.y; const [a, b] = [Math.min(d.box[0], p.x), Math.max(d.box[0], p.x)], [t, u] = [Math.min(d.box[1], p.y), Math.max(d.box[1], p.y)]; S.picked = new Set(notes().filter(q => p.g.x(q.s + q.l) > a && p.g.x(q.s) < b && p.g.y(q.n) + p.g.rh > t && p.g.y(q.n) < u).map(id)); return; }
  if (d.fresh && Math.abs(p.x - d.from) < p.g.sw * 0.6) return; // (a tap keeps the length picked)
  const ds = p.s - d.s, dn = p.n - d.n; if (!ds && !dn && !d.moved) return;
  const now = d.was.map(q => d.kind === 'move' ? { ...q, s: q.s + ds, n: q.n + dn } : { ...q, l: d.fresh ? Math.max(1, ds + 1) : Math.max(1, q.l + ds) }), list = joined(d.rest, now);
  if (list) { if (d.kind === 'move' && dn !== (d.dn || 0)) sound(now[0].n, S.t, 120); d.dn = dn; d.moved = true; d.list = list; S.picked = new Set(now.map(id)); }
}
function drop(e) {
  const d = S.drag; S.drag = null; if (!d) return; S.dirty = true;
  if (d.kind === 'key') return up('roll');
  if (e.type === 'pointercancel') { settle(); return draw(); }
  if (d.kind === 'box') return draw();
  if (!setNotes(d.kind === 'erase' ? S88L10n.t('ui-stellate-85-delete-label') : d.kind === 'move' ? S88L10n.t('ui-stellate-85-move-label') : d.kind === 'length' && !d.fresh ? S88L10n.t('ui-stellate-85-length-label') : S88L10n.t('ui-stellate-85-note-label'), d.list)) draw();
}
function rollKeys(e) {
  const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], here = () => notes().find(q => q.n === S.cur.n && q.s <= S.cur.s && S.cur.s < q.s + q.l);
  const hold = () => { const q = here(); if (!S.picked.size && q) S.picked = new Set([id(q)]); };
  if (go) { if (e.shiftKey) { hold(); shift(...go); S.cur.s = clamp(S.cur.s + go[0], 0, pattern().len - 1); S.cur.n = clamp(S.cur.n + go[1], T().lo, T().hi); } else { S.picked.clear(); S.cur.s = clamp(S.cur.s + go[0], 0, pattern().len - 1); S.cur.n = clamp(S.cur.n + go[1], T().lo, T().hi); } show(); }
  else if (e.key === 'Enter') { const q = here(); if (q) { S.picked = new Set([id(q)]); remove(); } else { const list = add(S.cur.s, S.cur.n); if (list) { setNotes(S88L10n.t('ui-stellate-85-note-label'), list); sound(S.cur.n); } } }
  else if (e.key === 'Delete' || e.key === 'Backspace') { hold(); remove(); }
  else if (e.key === '[' || e.key === ']') { hold(); stretch(e.key === ']' ? 1 : -1); }
  else if (e.key === '!') { hold(); loud(); }
  else if (e.key === 'Escape') { S.picked.clear(); draw(); }
  else return false;
  tell(); S.dirty = true; return true;
}
// the typing keyboard, while the studio is open: before the Studio's own shortcuts, and never over a field being typed in
function keydown(e) {
  if (!S.box || !S.box.isConnected || e.altKey) return; const el = e.target, inside = S.box.contains(el); if (!inside && (S.rack || el !== root.document.body)) return;
  const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'range', key = e.key.toLowerCase(); let did = false;
  if (e.metaKey || e.ctrlKey) { if (!field) { did = true; if (S.rack && /^[zy]$/.test(key)) did = false; else if (key === 'z') undo(e.shiftKey); else if (key === 'y') undo(true); else if (key === 'a') { S.picked = new Set(notes().map(id)); draw(); } else if (key === 'c' && S.picked.size) copyNotes(); else if (key === 'v' && S.clip) paste(); else did = false; } }
  else if (field) return;
  else if (key === ' ' && !(inside && el.tagName === 'BUTTON')) { play(); did = true; }
  else if (el.classList.contains('s5-roll') && rollKeys(e)) did = true;
  else if ('1234'.includes(key)) { view(VIEWS[+key - 1][0]); did = true; }
  else if ((key === 'z' || key === 'x') && S.t !== DRUMS) { octave(key === 'x' ? 12 : -12); did = true; }
  else if (S.t === DRUMS ? PADS.includes(key) : PIANO.includes(key)) { if (!e.repeat) down('type ' + key, S.t === DRUMS ? PADS.indexOf(key) : S.oct[S.t] + PIANO.indexOf(key)); did = true; }
  if (did) { e.preventDefault(); e.stopImmediatePropagation(); }
}
const keyup = e => up('type ' + e.key.toLowerCase());
function octave(by) { release(); S.oct[S.t] = clamp(S.oct[S.t] + by, Math.ceil(T().lo / 12) * 12, Math.floor((T().hi - 12) / 12) * 12); draw(); }

// ============================================================================ the page
function el(parent, tag, cls, text, more) { const x = root.document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; for (const [k, v] of Object.entries(more || {})) x.setAttribute(k, v); if (parent) parent.append(x); return x; }
/** a button. key: what finds it again after a redraw */
function button(parent, text, key, act, { on, label, off, color, cls } = {}) { const b = el(parent, 'button', cls || '', text, { 'data-k': key }); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', !!on); if (label) { b.setAttribute('aria-label', label); b.title = label; } if (off) b.disabled = true; if (color) b.style.setProperty('--on', color); b.onclick = act; return b; }
function menu(parent, label, key, list, value, pick) { const s = el(parent, 'select', '', null, { 'aria-label': label, 'data-k': key }); list.forEach(([v, text]) => { const o = el(s, 'option', '', text); o.value = v; }); s.value = String(value); s.onchange = () => pick(s.value); return s; }
/** a control of sixteen places: the page's one range (ui/kit/plain.js), in this machine's own dress */
function sixteen(parent, label, key, value, read, set, color) {
  const r = root.S88Plain.range({ id: key, label, value, min: 0, max: 15, step: 1, color, bare: true, format: read, set, done() { if (S.rack) S.rack.done(); else if (doc()) doc().seal(); buttons(); } });
  r.classList.add('s5-sixteen'); parent.append(r); return r;
}
const view = v => { release(); S.view = v; S.step = false; draw(); };
const track = t => { release(); if (S.t !== t) S.cur.s = 0; S.t = t; S.picked.clear(); S.chord = 0; S.cur.n = clamp(S.cur.n, T().lo, T().hi); look(); };
const open = i => { S.pat = i; S.page = 0; S.cur.s = 0; S.picked.clear(); look(); push(); draw(); };
const meter = parent => { const m = el(parent, 'div', 's5-meter', null, { 'aria-hidden': 'true' }); for (let i = 0; i < 16; ++i) el(m, 'i'); };
function top(box) {
  const a = el(box, 'div', 's5-title'); el(a, 'b', '', msg('stellate-85-stellate-85')); el(a, 'span', 's5-push', S.p.name);
  if (!S.rack) { const b = el(a, 'label', 's5-lab'), n = el(b, 'input', 's5-bpm', null, { type: 'number', min: 40, max: 240, 'aria-label': msg('stellate-85-tempo-beats-a-minute'), 'data-k': 'bpm' }); n.value = S.p.bpm; n.onchange = () => { change(S88L10n.t('ui-stellate-85-tempo-label'), p => { p.bpm = n.value; }); n.value = S.p.bpm; }; b.append(msg('stellate-85-bpm')); } // (in a rack the tempo and the undo are the song's)
  const h = el(box, 'div', 's5-row s5-menu'); button(h, '', 'play', () => play(), { cls: 's5-play' });
  VIEWS.forEach(([v, text], i) => { const x = button(h, '', 'view-' + v, () => view(v), { on: S.view === v, label: text }); el(x, 'small', '', i + 1); x.append(text); });
  if (!S.rack) { button(h, 'UNDO', 'undo', () => undo()); button(h, 'REDO', 'redo', () => undo(true)); }
  el(box, 'div', 's5-say', S.say, { role: 'status' });
}
function buttons() { // what the transport and the document say now
  const box = S.box; if (!box) return; const p = box.querySelector('.s5-play'), on = !!(S.run && S.run.playing), d = doc(); if (!p) return; p.textContent = on ? msg('stellate-85-stop') : msg('stellate-85-play'); p.setAttribute('aria-pressed', on); S.dirty = true; if (S.rack) return;
  box.querySelector('[data-k=undo]').disabled = !mine(d && d.history); box.querySelector('[data-k=redo]').disabled = !mine(d && d.future); S.dirty = true;
}
/** a pattern's notes on one track, small */
function mini(c, t, pat, w, h) {
  c.width = w; c.height = h; const x = c.getContext('2d'), list = pat.notes[t]; x.fillStyle = COLOR[t]; if (!list.length) return;
  const lo = t === DRUMS ? 0 : Math.min(...list.map(q => q.n)), hi = t === DRUMS ? 7 : Math.max(...list.map(q => q.n), lo + 11), k = w / pat.len;
  list.forEach(q => x.fillRect(Math.round(q.s * k), Math.round((hi - q.n) / (hi - lo) * (h - 8)) + 2, Math.max(2, Math.round(q.l * k) - 1), 4));
}
function songView(box) {
  const p = S.p, g = el(box, 'div', 's5-song'), heads = el(g, 'div', 's5-heads'), lanes = el(g, 'div', 's5-lanes', null, { role: 'group', 'aria-label': msg('stellate-85-the-song-a-column-a-place') });
  D.TRACKS.forEach((q, t) => {
    const x = p.tracks[t], c = el(heads, 'section', 's5-head', null, { 'aria-label': msg('stellate-85-track-of', { name: q.name }) }); c.style.setProperty('--on', VAR[t]);
    const b = button(c, q.name, 'track-' + t, () => { track(t); view('notes'); }, { cls: 's5-name', label: msg('stellate-85-edit', { name: q.name, sound: D.soundName(t, x.code) || x.code }) }); b.removeAttribute('title');
    button(c, 'MUTE', 'mute-' + t, () => change(S88L10n.t('ui-stellate-85-mute-label'), z => { z.tracks[t].mute = x.mute ? 0 : 1; }), { on: x.mute, cls: 's5-mute', label: msg('stellate-85-mute', { name: q.name }) });
    sixteen(c, S88L10n.t('ui-stellate-85-name-volume-label', { name: String(q.name) }), 'vol-' + t, x.level, i => String(i), i => change(S88L10n.t('ui-stellate-85-volume-label'), z => { z.tracks[t].level = i; }, { merge: 'vol' + t, quiet: true }), VAR[t]); meter(c);
  });
  const wide = S.set ? clamp(700 / p.chain.reduce((n, i) => n + p.pats[i].len, 0), 1.5, 5.4) : 1.5; // (in a rack a short piece has all the room there is)
  p.chain.forEach((i, k) => {
    const pat = p.pats[i], c = el(lanes, 'div', 's5-col'), w = Math.max(S.set ? 50 : 44, Math.floor(pat.len * wide)); c.style.width = w + 'px';
    button(c, D.letter(i), 'place-' + k, () => { S.place = k; if (!S.rack && S.run && S.run.playing && S.mode === 'SONG') S.run.engine.call('locate', k); open(i); }, { on: k === S.place, cls: 's5-place', label: msg('stellate-85-place', { index: k + 1, pattern: D.letter(i) }) });
    D.TRACKS.forEach((q, t) => { const b = button(c, null, 'cell-' + k + '-' + t, () => { S.place = k; S.pat = i; S.page = 0; track(t); view('notes'); }, { cls: 's5-cell' + (p.tracks[t].mute ? ' off' : ''), label: msg('stellate-85-edit-in-place', { name: q.name, index: k + 1, pattern: D.letter(i), empty: pat.notes[t].length ? 'no' : 'yes' }) }); mini(el(b, 'canvas'), t, pat, w - 4, S.set ? 128 : 48); });
  });
  const row = el(box, 'div', 's5-row', null, { role: 'group', 'aria-label': msg('stellate-85-the-place-picked') }); el(row, 'span', 's5-lab', msg('stellate-85-place-plays', { index: S.place + 1 }));
  const now = p.chain[S.place], put = f => change(S88L10n.t('ui-stellate-85-chain-label'), x => f(x.chain, x));
  menu(row, S88L10n.t('ui-stellate-85-pattern-at-this-place-label'), 'place-pat', p.pats.map((_, i) => [i, D.letter(i)]).concat([['new', '+ EMPTY'], ['copy', '+ COPY OF ' + D.letter(now)]]), now, v => {
    if (v !== 'new' && v !== 'copy') { S.pat = +v; put(c => { c[S.place] = +v; }); return; }
    if (p.pats.length >= D.MAX_PATS) { say(msg('stellate-85-sixteen-patterns-is-the-most')); return draw(); }
    S.pat = p.pats.length; put((c, x) => { x.pats.push(v === 'new' ? D.blankPattern(p.pats[now].len) : copy(p.pats[now])); c[S.place] = p.pats.length; }); });
  button(row, 'ADD PLACE', 'place-add', () => { const k = S.place + 1; S.place = k; put(c => { c.splice(k, 0, now); }); }, { off: p.chain.length >= D.MAX_CHAIN, label: msg('stellate-85-add-a-place-after-this-one') });
  button(row, 'REMOVE', 'place-del', () => put(c => { c.splice(S.place, 1); }), { off: p.chain.length < 2, label: msg('stellate-85-take-this-place-out-of-the') });
  const swap = by => { const a = S.place, b = a + by; S.place = b; put(c => { [c[a], c[b]] = [c[b], c[a]]; }); };
  button(row, '◀', 'place-back', () => swap(-1), { off: !S.place, label: msg('stellate-85-move-this-place-earlier') }); button(row, '▶', 'place-on', () => swap(1), { off: S.place >= p.chain.length - 1, label: msg('stellate-85-move-this-place-later') });
}
function tabs(box) {
  const row = el(box, 'div', 's5-tabs', null, { role: 'group', 'aria-label': msg('stellate-85-track') });
  D.TRACKS.forEach((q, t) => { const c = el(row, 'div'); c.style.setProperty('--on', VAR[t]); button(c, q.name, 'track-' + t, () => { track(t); draw(); }, { on: t === S.t, color: VAR[t], label: q.name }); meter(c); });
}
function editor(box) {
  const color = VAR[S.t], drums = S.t === DRUMS, bar = el(box, 'div', 's5-row', null, { role: 'group', 'aria-label': msg('stellate-85-pattern-and-notes') });
  menu(bar, S88L10n.t('ui-stellate-85-pattern-label'), 'pat', S.p.pats.map((_, i) => [i, 'PATTERN ' + D.letter(i)]), S.pat, v => { const k = S.p.chain.indexOf(+v); if (k >= 0) S.place = k; open(+v); });
  menu(bar, S88L10n.t('ui-stellate-85-pattern-length-label'), 'pat-len', D.LENS.map(n => [n, n / 16 + (n === 16 ? ' BAR' : ' BARS')]), pattern().len, v => change(S88L10n.t('ui-stellate-85-length-label'), x => { x.pats[S.pat].len = +v; }));
  menu(bar, drums ? S88L10n.t('ui-stellate-85-steps-between-hits-label') : S88L10n.t('ui-stellate-85-note-length-label'), 'len', [1, 2, 3, 4, 6, 8, 12, 16, 32].map(n => [n, (drums ? 'EVERY ' : '') + (n === 1 ? (drums ? 'STEP' : '1 STEP') : n + ' STEPS')]), S.len, v => { S.len = +v; S.dirty = true; });
  if (!drums) {
    menu(bar, S88L10n.t('ui-stellate-85-chord-label'), 'chord', CHORDS.map(([n, k], i) => [i, n, k]).filter(([, , k]) => k.length <= T().voices).map(([i, n]) => [i, n]), S.chord, v => { S.chord = +v; });
    const off = !S.picked.size; button(bar, 'LOUD', 'loud', loud, { off, label: msg('stellate-85-make-the-picked-notes-loud-or') }); button(bar, 'DELETE', 'delete', remove, { off, label: msg('stellate-85-delete-the-picked-notes') });
  }
  const c = el(box, 'canvas', 's5-roll', null, { tabindex: 0, role: 'application', 'data-k': 'roll', 'aria-label': msg('stellate-85-roll', { name: T().name, pattern: D.letter(S.pat) }), 'aria-describedby': 's5-tell' });
  c.onpointerdown = press; c.onpointermove = drag; c.onpointerup = c.onpointercancel = drop; c.oncontextmenu = e => e.preventDefault(); c.onfocus = c.onblur = () => { S.dirty = true; };
  el(box, 'div', 's5-hide s5-tell', '', { id: 's5-tell', role: 'status' });
  if (S.t === 2) { const w = el(box, 'label', 's5-words'); el(w, 'span', 's5-lab', msg('stellate-85-words')); const i = el(w, 'input', '', null, { type: 'text', 'data-k': 'words', maxlength: 600, placeholder: msg('stellate-85-a-syllable-goes-to-each-note'), autocomplete: 'off', spellcheck: 'false' }); i.value = notes().some(q => q.w) ? D.line(notes()) : ''; i.onchange = () => words(i.value); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; }
  const g = geo(), nav = el(box, 'div', 's5-row');
  if (g.pages > 1) for (let i = 0; i < g.pages; ++i) button(nav, g.cols === 16 ? 'BAR ' + (i + 1) : 'BARS ' + (i * g.cols / 16 + 1) + '-' + ((i + 1) * g.cols / 16), 'page-' + i, () => { S.page = i; draw(); }, { on: i === S.page, color });
  const see = by => { S.low[S.t] = clamp(S.low[S.t] + by, T().lo, T().hi - g.R + 1); draw(); };
  if (!drums) { button(nav, 'LOWER', 'view-down', () => see(-12), { off: S.low[S.t] <= T().lo, label: msg('stellate-85-show-lower-notes') }); button(nav, 'HIGHER', 'view-up', () => see(12), { off: S.low[S.t] >= T().hi - g.R + 1, label: msg('stellate-85-show-higher-notes') }); }
  button(nav, 'STEP ENTRY', 'step', () => { S.step = !S.step; say(S.step ? msg('stellate-85-play-a-key-keys-held-together') : ''); draw(); }, { on: S.step, color });
  if (S.set && !drums) octaves(nav); if (S.step) { button(nav, 'BACK', 'step-back', () => advance(-1)); button(nav, 'REST', 'step-rest', () => advance(1)); }
}
function keys(box) {
  const drums = S.t === DRUMS, k = el(box, 'div', 's5-keys' + (drums ? ' s5-pads' : ''), null, { role: 'group', 'aria-label': drums ? msg('stellate-85-pads') : msg('stellate-85-keyboard') }); k.style.setProperty('--on', VAR[S.t]);
  const key = (n, cls, text) => { const b = el(k, 'button', cls, text, { 'aria-label': label(n), 'data-n': n, 'data-k': 'key-' + n }); b.type = 'button';
    b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); down('p' + e.pointerId, n); }; b.onpointerup = b.onpointercancel = e => up('p' + e.pointerId);
    b.onclick = e => { if (e.detail === 0) { down('click', n); setTimeout(() => up('click'), 250); } }; return b; }; // (from the keyboard or a screen reader)
  if (drums) { D.PADS.forEach((name, n) => key(n, '', name)); return; }
  const from = S.oct[S.t], to = Math.min(T().hi, from + (S.box.clientWidth < 520 ? 12 : 24)), { keys: laid } = root.S88Keybed.lay(from, to);
  for (const { n, black: dark, x, w } of laid) { const b = key(n, dark ? 'b' : 'w', n % 12 ? '' : keyName(n)); b.style.left = x * 100 + '%'; b.style.width = w * 100 + '%'; }
  if (!S.set) octaves(el(box, 'div', 's5-row'));
}
const octaves = row => { button(row, 'OCTAVE −', 'oct-down', () => octave(-12)); button(row, 'OCTAVE +', 'oct-up', () => octave(12)); };
function soundView(box) {
  const t = S.t, x = S.p.tracks[t], c = el(box, 'section', 's5-sound', null, { 'aria-label': msg('stellate-85-sound-of', { name: T().name }) }); c.style.setProperty('--on', VAR[t]);
  const use = (code, o) => change(S88L10n.t('ui-stellate-85-sound-label'), p => { p.tracks[t].code = code; }, o), list = D.SOUNDS[t], i = list.findIndex(q => q.code === x.code), row = el(c, 'div', 's5-row');
  const go = by => { use(list[(i + by + list.length + (i < 0 && by < 0 ? 1 : 0)) % list.length].code); hear(); };
  button(row, '◀', 'snd-back', () => go(-1), { label: msg('stellate-85-sound-before') }); menu(row, S88L10n.t('ui-stellate-85-name-sounds-label', { name: String(T().name) }), 'snd', (i < 0 ? [['', 'YOUR OWN']] : []).concat(list.map(q => [q.code, q.name])), i < 0 ? '' : x.code, v => { if (v) { use(v); hear(); } }); button(row, '▶', 'snd-on', () => go(1), { label: msg('stellate-85-next-sound') });
  const code = el(row, 'input', 's5-code', null, { type: 'text', maxlength: 9, 'aria-label': msg('stellate-85-the-sound-as-eight-digits'), 'data-k': 'code', spellcheck: 'false', autocomplete: 'off' }); code.value = x.code;
  code.onchange = () => { const v = code.value.toUpperCase().replace(/[^0-9A-F]/g, ''); if (D.isCode(v)) { use(v); hear(); } else { say(msg('stellate-85-a-sound-is-eight-digits-each')); code.value = S.p.tracks[t].code; } };
  const sc = el(row, 'canvas', 's5-scope', null, { 'aria-hidden': 'true' }); sc.width = 64; sc.height = 17;
  if (S.set && t !== DRUMS) octaves(row); const eight = el(c, 'div', 's5-digits');
  T().controls.forEach(([name, read], k) => { const v = D.digits(x.code)[k], d = el(eight, 'div', 's5-digit'); el(d, 'span', '', name); const b = el(d, 'b', '', HEX[v]), out = root.document.createElement('output'); out.textContent = read(v);
    sixteen(d, T().name + ' ' + name, 'digit-' + k, v, read, n => { b.textContent = HEX[n]; out.textContent = read(n); use(D.withDigit(S.p.tracks[t].code, k, n), { merge: 'digit' + t + k, quiet: true }); code.value = S.p.tracks[t].code; if (t === DRUMS) hear(k); }, VAR[t]); d.append(out); });
}
function fileView(box) {
  const l = el(box, 'label', 's5-words'); el(l, 'span', 's5-lab', msg('stellate-85-name')); const n = el(l, 'input', '', null, { type: 'text', maxlength: D.NAME_MAX, 'data-k': 'name' }); n.value = S.p.name; n.onchange = () => change(S88L10n.t('ui-stellate-85-name-label'), p => { p.name = n.value.trim() || 'NEW PIECE'; });
  if (S.rack) { const x = S.rack.st(), row = el(box, 'div', 's5-row'), pick = (key, says, choices) => { const l = el(row, 'label', 's5-lab', says); menu(l, says, key, choices, x[key], v => S.rack.set({ [key]: v })); };
    for (const m of S.rack.menu(x)) pick(m.key, msg(m.say).toUpperCase(), m.choices.map(([v, t]) => [v, t.toUpperCase()])); }
  const list = el(box, 'div', 's5-dir'), line = (text, about, key, act) => { const b = button(list, '', key, act); el(b, 'b', '', text); el(b, 'span', '', about); };
  line('NEW PIECE', S88L10n.t('ui-stellate-85-four-empty-tracks-about'), 'new', () => { S.pat = S.place = S.page = 0; S.view = 'song'; S.picked.clear(); change(S88L10n.t('ui-stellate-85-new-label'), p => { Object.assign(p, D.blank()); }); say(msg('stellate-85-a-new-piece-undo-brings-the')); });
  if (!S.hosted) { line('KEEP IN SONG', S88L10n.t('ui-stellate-85-add-the-four-tracks-to-your-about'), 'keep', keep); line('OPEN AS A NEW SONG', S88L10n.t('ui-stellate-85-the-whole-piece-as-ordinary-tracks-about'), 'open', asSong); }
  DEMOS.forEach(([file, name]) => line(name, S88L10n.t('ui-stellate-85-demo-about'), 'demo-' + file, () => demo(file)));
}
function keep() {
  const d = doc(), k = D.keep(S.p, song(), root.S88Ops, root.S88Edits, S.pat), n = song().tracks.length;
  if (k.error) return say(msg('stellate-85-new-song-needs-none', { error: k.error }));
  if (d.dispatch(k.ops, { label: S88L10n.t('ui-stellate-85-s85-keep-label') })) { say(msg('stellate-85-kept-as-tracks', { first: n + 1, last: n + 4, pattern: D.letter(S.pat) })); if (S.host && S.host.scheduleRender) S.host.scheduleRender(); if (S.host && S.host.changed) S.host.changed(-1); } else say(msg('stellate-85-the-song-did-not-take-them'));
  buttons();
}
function asSong() {
  play(false); const next = D.newSong(S.p, root.S88Edits); next.s85 = copy(S.p); S.seen = JSON.stringify(S.p);
  if (doc().load(next, { undoable: true, label: S88L10n.t('ui-stellate-85-s85-new-song-label') })) { say(msg('stellate-85-is-your-song', { name: S.p.name })); if (S.host && S.host.changed) S.host.changed(0); } else say(msg('stellate-85-the-song-did-not-open'));
  buttons();
}
function draw() {
  const box = S.box; if (!box || !S.p) return; const f = root.document.activeElement, key = f && box.contains(f) ? f.getAttribute('data-k') : null;
  box.textContent = ''; const wrap = el(box, 'div', 's5' + (S.set ? ' s5-set' : '')); S.dirty = true;
  const at = S.scroll || 0; top(wrap);
  if (S.view === 'song') songView(wrap); else if (S.view === 'file') fileView(wrap); else { tabs(wrap); (S.view === 'notes' ? editor : soundView)(wrap); keys(wrap); }
  const lanes = wrap.querySelector('.s5-lanes'); if (lanes) { lanes.scrollLeft = at; lanes.onscroll = () => { S.scroll = lanes.scrollLeft; }; }
  buttons(); lit(); paint(); lights();
  if (key) { const b = wrap.querySelector(`[data-k="${key}"]`); if (b) b.focus({ preventScroll: true }); }
}
async function mount(container, host) {
  if (host && host.rack) return stand(container, host); if (S.box) unmount(); S.hosted = (host && host.hosted) || null; if (S.hosted) S.p = null; // (a track's instrument, ui/track-studio.js: the piece is the song's at that track)
  S.box = container; S.host = host || null; S.gone = 0; S.width = container.clientWidth; S.say = ''; S.seen = '';
  if (!S.p) S.p = D.blank(); if (!S.listening && doc()) { doc().listeners.push(heard); S.listening = true; }
  listen(true);
  if (!read()) { if (!S.first) { try { S.first = await script('launch-window'); } catch (e) { root.S88Faults.error('', e); S.first = D.blank(); } } if (S.box !== container) return; if (!read()) { S.p = copy(S.first); S.pat = S.p.chain[1] || 0; settle(); } }
  look(); draw(); if (root.document.fonts) root.document.fonts.load("12px 'S85 Pixel'").then(() => { S.dirty = true; }, () => {});
  if (!S.raf) S.raf = root.requestAnimationFrame(frame);
}
/** on a rack, or the sheet of its settings over one. The same machine drawn again goes on as it was: the screen it shows, the pattern, the notes picked */
function stand(container, host) {
  if (S.box) { release(); listen(false); } const rack = S.rack = host.rack; S.set = !!host.set; S.box = container; S.host = host; S.drag = null; S.had = null; S.seen = '';
  S.hosted = { state: () => rack.st().piece, changed: (p, _label, merge) => { const s = rack.st(); s.piece = p; rack.push(s, !!merge); if (!merge) rack.done(); } }; // (two notes put in quickly are two steps)
  if (!S.p) S.p = D.blank(); listen(true); read(); look(); draw(); S.had = rack.st(); if (root.document.fonts) root.document.fonts.load("12px 'S85 Pixel'").then(() => { S.dirty = true; }, () => {});
}
function listen(on) { const f = on ? 'addEventListener' : 'removeEventListener'; root[f]('keydown', keydown, true); root[f]('keyup', keyup, true); root[f]('blur', release); }
function unmount() {
  if (S.listening) {
    const list = doc().listeners, i = list.indexOf(heard);
    if (i >= 0) list.splice(i, 1);
    S.listening = false;
  }
  release(); hush(); if (S.hosted) { S.hosted = null; S.p = null; S.seen = ''; } root.cancelAnimationFrame(S.raf); S.raf = 0; S.box = null; S.drag = null; S.rack = null; S.had = null; listen(false); }
return { mount, stop: unmount, runtime: S, script, see: () => { if (S.box && S.rack && S.p) look85(); } };
}
root.S88Stellate85 = Object.assign(make(), { DEMOS, make });
})(typeof window !== 'undefined' ? window : globalThis);
