(() => {
'use strict';
// STELLATE 88: THE DJ DECKS. Two decks and a mixer, as a DJ has them: each deck a song of the machine's (a genre's
// band, or the song you are writing) rendered to sound by an engine of its own, off line (S88Web.offline, as RENDER
// KARAOKE plays a song), then played by the browser (Web Audio): PLAY, CUE, PITCH (+-8 %, the record's speed: the
// tempo and the key move together, as on a turntable), NUDGE (a push or a drag on the platter: a moment faster or
// slower), a three-band EQ with kills (HI, MID, LOW), a channel fader, and the CROSSFADER between them. The engine's
// own transport is not used: the decks play beside it. Each deck knows its tempo and where its beats fall (the render
// starts on the song's first beat), so the screen draws the beats and the training reads how close two decks are.
// A deck goes round (its song loops), so a record never runs out while you practise.
// Without an engine off line (a test, a port without one) a deck loads silent and keeps time all the same.
// No drawing here.
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88, Host = window.S88Host;
const E = window.S88Edits;
const RATE = 48000, MAX_BARS = 64, PEAKS = 600, FINE = 32; // (FINE peaks a beat: the close view)
const EQ_MIN = -26, EQ_MAX = 6;

/** @typedef {{ state: string, name: string, genre: string, bpm: number, secs: number, progress: number, playing: boolean,
 *   pos0: number, t0: number, pitch: number, push: number, cue: number, eq: { hi: number, mid: number, low: number }, vol: number,
 *   buf: AudioBuffer | null, peaks: Float32Array, fine: Float32Array, src: AudioBufferSourceNode | null,
 *   nodes: { low: BiquadFilterNode, mid: BiquadFilterNode, hi: BiquadFilterNode, vol: GainNode, xf: GainNode } | null, job: number }} Deck */
/** @returns {Deck} */
const fresh = () => ({ state: 'EMPTY', name: '', genre: '', bpm: 120, secs: 0, progress: 0, playing: false, pos0: 0, t0: 0, pitch: 0, push: 0, cue: 0,
  eq: { hi: 0, mid: 0, low: 0 }, vol: 80, buf: null, peaks: new Float32Array(0), fine: new Float32Array(0), src: null, nodes: null, job: 0 });
const D = { decks: [fresh(), fresh()], xf: 0, xfFrom: -1, xfBeats: 0, clock: /** @type {(() => number) | null} */ (null) };

// ---- time: the audio's clock where there is one, else the page's (a test's own)
const ctx = () => { const c = window.S88Web && window.S88Web.context ? window.S88Web.context() : null; return c && c.state === 'running' ? c : null; };
const now = () => D.clock ? D.clock() : (ctx() ? /** @type {AudioContext} */ (ctx()).currentTime : performance.now() / 1000);
/** the record's speed: the pitch, and a push of the nudge @param {Deck} d */
const speed = d => (1 + d.pitch / 100) * (1 + d.push);
/** where a deck is, in seconds of its song @param {Deck} d */
const pos = d => { if (!d.playing || !d.secs) return d.pos0; const p = d.pos0 + (now() - d.t0) * speed(d); return ((p % d.secs) + d.secs) % d.secs; }; // (a deck goes round: the record never runs out under you)
/** the deck's position kept as it is now (before its speed changes) @param {Deck} d */
const anchor = d => { d.pos0 = pos(d); d.t0 = now(); };
/** its beat, from the song's first, and its tempo as it plays @param {Deck} d */
const beat = d => pos(d) * d.bpm / 60;
const tempo = (/** @type {Deck} */ d) => d.bpm * (1 + d.pitch / 100);

// ---- sound: a chain a deck, made once (EQ, its fader, its side of the crossfader), a source a play
/** @param {Deck} d @param {number} k */
const chain = (d, k) => {
  const c = ctx(); if (!c) return null;
  if (d.nodes) return d.nodes;
  const low = c.createBiquadFilter(), mid = c.createBiquadFilter(), hi = c.createBiquadFilter(), vol = c.createGain(), xf = c.createGain();
  low.type = 'lowshelf'; low.frequency.value = 250; mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.7; hi.type = 'highshelf'; hi.frequency.value = 3500;
  low.connect(mid); mid.connect(hi); hi.connect(vol); vol.connect(xf); xf.connect(c.destination);
  d.nodes = { low, mid, hi, vol, xf }; levels(k); return d.nodes;
};
/** the EQ, the fader and the crossfader, as the numbers say @param {number} k */
const levels = k => {
  const d = D.decks[k], n = d.nodes; if (!n) return;
  n.low.gain.value = d.eq.low; n.mid.gain.value = d.eq.mid; n.hi.gain.value = d.eq.hi;
  n.vol.gain.value = Math.pow(d.vol / 100, 2);
  const x = D.xf / 100; n.xf.gain.value = k === 0 ? Math.cos(x * Math.PI / 2) : Math.sin(x * Math.PI / 2); // (equal power: the middle as loud as either side)
};
/** @param {Deck} d @param {number} k */
const startSound = (d, k) => {
  const c = ctx(), n = chain(d, k); if (!c || !n || !d.buf) return;
  const s = c.createBufferSource(); s.buffer = d.buf; s.loop = true; s.playbackRate.value = speed(d); s.connect(n.low); s.start(0, Math.min(d.pos0, Math.max(0, d.secs - 0.001)));
  d.src = s;
};
const stopSound = (/** @type {Deck} */ d) => { if (d.src) { try { d.src.stop(); } catch (e) { /* already */ } d.src.disconnect(); d.src = null; } };
const rateSound = (/** @type {Deck} */ d) => { const c = ctx(); if (d.src && c) d.src.playbackRate.setValueAtTime(speed(d), c.currentTime); };

// ---- the decks' acts
/** the song starts: the decks give way to it */
let song = false;
const giveWay = () => {
  const on = A.playing(), began = on && !song; song = on;
  if (began) { stop(0); stop(1); }
  if (!D.decks.some(d => d.playing)) M.statusTo.delete(giveWay);
};
/** @param {number} k */
const play = k => { const d = D.decks[k]; if (d.state !== 'READY' || d.playing) return; if (!M.statusTo.has(giveWay)) { song = A.playing(); M.statusTo.add(giveWay); } d.t0 = now(); d.playing = true; startSound(d, k); };
/** @param {number} k */
const stop = k => { const d = D.decks[k]; if (!d.playing) return; anchor(d); d.playing = false; stopSound(d); };
/** to a place in the song, playing or not @param {number} k @param {number} secs */
const seek = (k, secs) => { const d = D.decks[k], was = d.playing; if (was) stop(k); d.pos0 = d.secs ? ((secs % d.secs) + d.secs) % d.secs : 0; if (was) play(k); };
/** @param {number} k @param {number} pct */
const setPitch = (k, pct) => { const d = D.decks[k]; anchor(d); d.pitch = Math.round(Math.max(-8, Math.min(8, pct)) * 100) / 100; rateSound(d); };
/** a push on the platter: a quarter second 8 % faster (or slower), then back @param {number} k @param {number} dir */
const nudge = (k, dir) => {
  const d = D.decks[k]; if (!d.playing) { seek(k, d.pos0 + dir * 0.02); return; } // (stopped: the record moved by hand, a little)
  anchor(d); d.push = dir > 0 ? 0.08 : -0.08; rateSound(d);
  const end = () => { anchor(d); d.push = 0; rateSound(d); };
  if (D.clock) { d.pos0 += dir * 0.25 * 0.08 * (1 + d.pitch / 100); d.push = 0; return; } // (a test's clock: the push at once)
  setTimeout(end, 250);
};
/** @param {number} x 0 all A .. 100 all B */
const setXf = x => {
  const was = D.xf; D.xf = Math.max(0, Math.min(100, x)); levels(0); levels(1);
  // (the journey across: from where it left A's side to where it reached B's, in beats of the deck playing)
  if (was <= 10 && D.xf > 10) { D.xfFrom = now(); D.xfBeats = 0; }
  if (D.xf <= 10) { D.xfFrom = -1; D.xfBeats = 0; }
  if (D.xf >= 90 && was < 90 && D.xfFrom >= 0) D.xfBeats = (now() - D.xfFrom) * tempo(D.decks[0]) / 60;
};

// ---- loading: a song rendered to sound, a little at a time (the page keeps drawing), its peaks for the screen
/** a genre's band song, or one of the machine's songs by its file, or the song you are writing ('') @param {string} genre @param {number} seed @param {string} file */
/** a song you kept, by its name */
A.keptSong = async name => { const L = /** @type {any} */ (window).S88L, b = await L.api('loadSong', name), s = b && await L.songFromPNG(Uint8Array.from(atob(b), ch => ch.charCodeAt(0))); if (!s) throw new Error(name + ' has no song in it'); return typeof s === 'string' ? JSON.parse(s) : s; };
const songFor = async (genre, seed, file) => { if (file.startsWith('kept:')) return window.S88Schema.readSong(await A.keptSong(file.slice(5))); if (genre) return A.bandMake(genre, seed); if (!file) return JSON.parse(JSON.stringify(window.S88Doc.own()));
  const s = await window.S88L.fetchJSON('songs/' + file); if (!s) throw Error('no song ' + file); return window.S88Schema.readSong(JSON.parse(JSON.stringify(s))); };
// Keep the selections, not 64 bars of stereo, between visits.
const records = new Map();
/** @param {number} k @param {string} genre @param {number} [seed] @param {string} [file] @param {string} [name] the file's song, before it is here */
const load = async (k, genre, seed = 1, file = '', name = '') => {
  stop(k); const d = D.decks[k], job = ++d.job;
  records.set(k, { genre, seed, file, name });
  let eng;
  Object.assign(d, { state: 'LOADING', progress: 0, name: genre || name || (file ? file.replace(/\.json$/, '').replace(/-/g, ' ').toUpperCase() : String(M.song.name || 'THIS SONG')), genre, pitch: 0, push: 0, pos0: 0, cue: 0, buf: null });
  try {
    const song = await songFor(genre, seed, file); if (d.job !== job) return;
    const bars = Math.max(1, Math.min(MAX_BARS, E.songBars(song) || 16)), bpm = +song.bpm || 120, secs = bars * 240 / bpm, n = Math.round(secs * RATE);
    Object.assign(d, { bpm, secs });
    const off = M.offline || (window.S88Web && window.S88Web.offline);
    eng = off ? await Promise.resolve(off(RATE,song)).catch(() => null) : null;
    if (d.job !== job) return;
    if (!eng) { Object.assign(d, { state: 'READY', progress: 1, peaks: new Float32Array(PEAKS), fine: new Float32Array(Math.ceil(secs * bpm / 60 * FINE)) }); return; } // (silent, in time)
    let theSong = song;
    if (!genre) { const sm = await window.S88L.songWithMedia(file ? M.songForEngine(song) : M.songForEngine()); if (d.job !== job) return; theSong = sm.song; for (const m of sm.media) for (const [meta, pcm] of M.mediaPuts(m)) eng.call('audioPut', m.id, meta, pcm); }
    theSong = Object.assign({}, theSong, { tempo: [], swell: 0 }); // (a deck's beats are even: its pitch and the beat match count on one tempo)
    if (eng.call('setSong', JSON.stringify(theSong), 1) !== true) throw Error('the engine would not take the song');
    for (let i = 0; i * 128 < RATE; ++i) eng.process(128); // (a second to settle on its tempo, thrown away)
    eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', 0); eng.call('play');
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let done = 0; done < n;) {
      const stopAt = Math.min(n, done + RATE / 4);
      while (done < stopAt) { const m = Math.min(128, stopAt - done), o = eng.process(m); L.set(o[0].subarray(0, m), done); R.set(o[1].subarray(0, m), done); done += m; }
      d.progress = done / n;
      await new Promise(res => setTimeout(res, 0)); if (d.job !== job) return;
    }
    eng.call('stop');
    // Once copied to the AudioBuffer the channels are only needed for peaks.
    if (typeof AudioBuffer !== 'undefined') { const b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }); b.copyToChannel(L, 0); b.copyToChannel(R, 1); d.buf = b; }
    d.peaks = peaksOf(L, R, PEAKS); d.fine = peaksOf(L, R, Math.ceil(secs * bpm / 60 * FINE));
    d.state = 'READY';
  } catch (e) { if (d.job === job) { d.state = 'EMPTY'; Host.say('THE DECK COULD NOT LOAD: ' + String(/** @type {Error} */ (e).message || e).toUpperCase()); } }
  finally { eng?.free?.(); }
};
/** @param {Float32Array} L @param {Float32Array} R @param {number} n */
const peaksOf = (L, R, n) => {
  const out = new Float32Array(n), per = L.length / n;
  for (let i = 0; i < n; ++i) { let m = 0; const a = Math.floor(i * per), b = Math.min(L.length, Math.floor((i + 1) * per)); for (let j = a; j < b; j += 4) { const v = Math.max(Math.abs(L[j]), Math.abs(R[j])); if (v > m) m = v; } out[i] = m; }
  return out;
};

// ---- THE BLEND's move (docs/HIG.md 13): a path through the mixer's place (CROSSFADE, BASS, HIGHS, each 0..127 from A
// to B), made by a gesture (REC on the cube, dj.blendPath) or WANDER (dj.blendWander: a DJ's blend over to the other
// side, the bass swapped on the way), walked once through when made and again by PLAY MOVE. The decks', not the song's
const BL = { path: /** @type {CubePath | null} */ (null), walk: /** @type {any} */ (null), last: 0 };
C.engine.hold('dj blend', { get: () => ({ ...BL }), put: (/** @type {any} */ v) => { Object.assign(BL, v); }, passing: true });
/** a band handed from A to B, 0 (A's alone) .. 100 (B's alone), both at 50 @param {'hi' | 'low'} band @param {number} v */
const handTo = (band, v) => { const f = Math.max(0, Math.min(100, v)) / 100;
  D.decks[0].eq[band] = f <= 0.5 ? 0 : Math.round(EQ_MIN * (f - 0.5) * 2); D.decks[1].eq[band] = f >= 0.5 ? 0 : Math.round(EQ_MIN * (0.5 - f) * 2); levels(0); levels(1); };
/** the band's hand-over, 0..100, read back @param {'hi' | 'low'} band */
const handOf = band => { const a = D.decks[0].eq[band], b = D.decks[1].eq[band]; return b < 0 && b <= a ? 50 * (1 - b / EQ_MIN) : a < 0 ? 50 + 50 * (a / EQ_MIN) : 50; };
/** the mixer at a place of THE BLEND @param {number[]} p */
const blendSet = p => { setXf(p[0] / 127 * 100); handTo('low', p[1] / 127 * 100); handTo('hi', p[2] / 127 * 100); };
const blendNow = () => [D.xf, handOf('low'), handOf('hi')].map(v => Math.round(v / 100 * 127));
/** the move's tempo: the deck playing, else A's */
const blendBpm = () => tempo(D.decks[D.decks[0].playing || !D.decks[1].playing ? 0 : 1]) || 120;
const blendStart = () => { BL.walk = BL.path && M.pathStart ? M.pathStart(/** @type {any} */ (BL.path)) : null; BL.last = -1; };
// ---- what the screen and the training read
A.dj = {
  /** THE BLEND's move: its path, where its walk is (null: still), the mixer's place now */
  blend: () => ({ path: BL.path, at: BL.walk ? BL.walk.at.slice() : null, now: blendNow() }),
  /** the move walked on to the page's time (ms), the mixer set where it is; at its end it stops @param {number} ms */
  blendTick: ms => { const w = BL.walk; if (!w || !BL.path) return; if (BL.last < 0) { BL.last = ms; blendSet(w.at); return; }
    M.pathStep(w, /** @type {any} */ (BL.path), false, Math.max(0, Math.min(200, ms - BL.last)), blendBpm()); BL.last = ms; blendSet(w.at); if (w.hold) BL.walk = null; },
  /** a deck as the screen draws it @param {number} k */
  deck: k => { const d = D.decks[k]; return { state: d.state, name: d.name, genre: d.genre, progress: d.progress, playing: d.playing, pos: pos(d), secs: d.secs, beat: beat(d), bpm: d.bpm,
    tempo: tempo(d), pitch: d.pitch, cue: d.cue, eq: Object.assign({}, d.eq), vol: d.vol, peaks: d.peaks, fine: d.fine, fineRate: FINE }; },
  xf: () => D.xf,
  /** how far deck B is from deck A: tempo (B's less A's), the beat (-0.5 .. 0.5: B behind is negative) and the bar (in beats, -2 .. 2) */
  apart: () => {
    const a = D.decks[0], b = D.decks[1], ba = beat(a), bb = beat(b), wrap = (/** @type {number} */ x, /** @type {number} */ m) => ((x % m) + m * 1.5) % m - m / 2;
    return { tempo: tempo(b) - tempo(a), beat: wrap(bb - ba, 1), bar: wrap(bb - ba, 4), ms: wrap(bb - ba, 1) * 60000 / Math.max(1, tempo(a)) };
  },
  /** the crossfader's last journey to B, in beats (0: not yet) */
  xfBeats: () => D.xfBeats,
  /** set a deck's state at once (a lesson's setting out: what the step starts from) @param {number} k @param {any} o */
  set: (k, o) => {
    const d = D.decks[k];
    if (o.pitch != null) setPitch(k, +o.pitch);
    if (o.match) setPitch(k, (tempo(D.decks[1 - k]) / d.bpm - 1) * 100);
    if (o.at != null) seek(k, +o.at * 60 / d.bpm); // (o.at: a beat)
    if (o.with != null) { const other = D.decks[1 - k]; seek(k, (beat(other) + +o.with) * 60 / d.bpm); } // (o.with: beats from the other deck's)
    if (o.eq) Object.assign(d.eq, o.eq);
    if (o.vol != null) d.vol = +o.vol;
    if (o.playing === true) play(k); else if (o.playing === false) stop(k);
    levels(k);
  },
  setXf: (/** @type {number} */ x) => setXf(x),
  release() {
    BL.walk = null;
    D.decks.forEach((d, k) => {
      stop(k);
      if (d.nodes) for (const n of Object.values(d.nodes)) n.disconnect();
      // The render checks its ticket after every yield.
      Object.assign(d, { job: d.job + 1, state: 'EMPTY', progress: 0, nodes: null,
        buf: null, peaks: new Float32Array(), fine: new Float32Array() });
    });
  },
  reopen() {
    for (const [k, r] of records) {
      const d = D.decks[k];
      if (d.state !== 'EMPTY') continue;
      const { pos0, pitch, cue } = d;
      void load(k, r.genre, r.seed, r.file, r.name);
      Object.assign(d, { pos0, pitch, cue });
    }
  },
  load,
  ready: () => D.decks.every(d => d.state === 'READY'),
  /** a clock of the test's own (null: the audio's) @param {(() => number) | null} f */
  useClock: f => { D.decks.forEach(anchor); D.clock = f; D.decks.forEach(d => { d.t0 = now(); }); },
  /** the genres a deck can load: dance music, four to the bar, 110 to 140 */
  genres: () => /** @type {any[]} */ (A.band.genres()).filter(g => g.meter === '44' && g.plan === 'DANCE' && g.bpm >= 110 && g.bpm <= 140).map(g => g.name),
  EQ_MIN, EQ_MAX,
};

// ---- the commands
const isDeck = (/** @type {any} */ a) => a.deck === 0 || a.deck === 1, isReady = (/** @type {any} */ a) => isDeck(a) && D.decks[a.deck].state === 'READY';
const deckOk = (/** @type {unknown} */ c, /** @type {any} */ a) => isDeck(a);
const ready = (/** @type {unknown} */ c, /** @type {any} */ a) => isReady(a);
const why = (/** @type {unknown} */ c, /** @type {any} */ a) => !isDeck(a) ? 'There are two decks, A and B' : D.decks[a.deck].state === 'LOADING' ? 'The song of this deck is still loading' : 'Load a song on this deck first';
const AB = (/** @type {any} */ a) => 'AB'[a.deck] || '';
C.defs('global', [ // (global: the DJ page runs them, and so does the DJ training, on STUDIOS)
  { id: 'dj.load', outside: 'it renders a record, which takes a while', args: { deck: 'int', genre: 'str' }, label: 'LOAD', icon: 'open', tip: (c, a) => 'Load ' + (a.genre || 'this song') + ' on deck ' + AB(a), when: deckOk, whyNot: why, gen: (c, r) => ({ deck: Math.floor(r() * 2), genre: 'HOUSE' }),
    run: (c, a) => { load(a.deck, String(a.genre || '')); } },
  { id: 'dj.song', outside: 'it renders a record, which takes a while', args: { deck: 'int', file: 'str', name: 'str?' }, label: 'LOAD A SONG', short: 'SONG', icon: 'open', tip: (c, a) => 'Load the song ' + String(a.name || a.file || '').replace(/\.json$/, '') + ' on deck ' + AB(a),
    when: (c, a) => isDeck(a) && /^[\w-]+\.json$/.test(String(a.file || '')), whyNot: (c, a) => isDeck(a) ? 'Name a song of the library: river.json' : 'There are two decks, A and B', gen: (c, r) => ({ deck: Math.floor(r() * 2), file: 'river.json' }),
    run: (c, a) => { load(a.deck, '', 1, String(a.file), String(a.name || '')); } },
  { id: 'dj.kept', outside: 'it reads a file', args: { deck: 'int', name: 'str' }, label: 'LOAD YOUR SONG', short: 'YOURS', icon: 'open', tip: (c, a) => 'Load ' + a.name + ', a song you kept, on deck ' + AB(a), when: (c, a) => isDeck(a) && !!a.name, whyNot: (c, a) => isDeck(a) ? 'Name a song you kept' : 'There are two decks, A and B', gen: (c, r) => ({ deck: Math.floor(r() * 2), name: 'NONE' }),
    run: (c, a) => { load(a.deck, '', 1, 'kept:' + a.name, String(a.name)); } },
  { id: 'dj.play', args: { deck: 'int' }, label: (c, a) => D.decks[a.deck] && D.decks[a.deck].playing ? 'STOP' : 'PLAY', icon: 'play', on: (c, a) => !!D.decks[a.deck] && D.decks[a.deck].playing,
    tip: (c, a) => 'Play or stop deck ' + AB(a), when: ready, whyNot: why, gen: (c, r) => ({ deck: Math.floor(r() * 2) }),
    run: (c, a) => {
      const sounding = D.decks.some(d => d.playing);
      if (A.roomStop() && sounding) return;
      if (D.decks[a.deck].playing) stop(a.deck); else play(a.deck);
    } },
  { id: 'dj.cue', args: { deck: 'int' }, label: 'CUE', icon: 'jump', tip: (c, a) => 'Deck ' + AB(a) + ' back to its cue and stopped, or its cue set here when stopped', when: ready, whyNot: why, gen: (c, r) => ({ deck: Math.floor(r() * 2) }),
    run: (c, a) => { const d = D.decks[a.deck]; if (d.playing) { stop(a.deck); d.pos0 = d.cue; } else d.cue = d.pos0; } },
  { id: 'dj.seek', args: { deck: 'int', at: 'num' }, label: 'TO HERE', icon: 'right', tip: 'Move the deck to this place in its song', when: ready, whyNot: why, gen: (c, r) => ({ deck: 0, at: r() }),
    run: (c, a) => { seek(a.deck, Math.max(0, Math.min(1, +a.at)) * D.decks[a.deck].secs); } },
  { id: 'dj.pitch', args: { deck: 'int', value: 'num' }, label: 'PITCH', noIcon: 'a bar', tip: (c, a) => 'Deck ' + AB(a) + "'s speed: its tempo and key, as a turntable's pitch fader", when: ready, whyNot: why, gen: (c, r) => ({ deck: 0, value: r() * 16 - 8 }),
    run: (c, a) => { setPitch(a.deck, +a.value); } },
  { id: 'dj.nudge', args: { deck: 'int', dir: 'int' }, label: (c, a) => a.dir > 0 ? 'NUDGE AHEAD' : 'NUDGE BACK', icon: (c, a) => a.dir > 0 ? 'right' : 'left', tip: (c, a) => 'Push deck ' + AB(a) + (a.dir > 0 ? ' a little ahead' : ' a little back'),
    when: (c, a) => isReady(a) && (a.dir === 1 || a.dir === -1), whyNot: why, gen: (c, r) => ({ deck: 1, dir: r() < 0.5 ? -1 : 1 }), run: (c, a) => { nudge(a.deck, a.dir); } },
  { id: 'dj.sync', args: { deck: 'int' }, label: 'SYNC', icon: 'link', tip: (c, a) => "Deck " + AB(a) + "'s tempo to the other deck's", when: (c, a) => isReady(a) && D.decks[1 - a.deck].state === 'READY', whyNot: why, gen: () => ({ deck: 1 }),
    run: (c, a) => { setPitch(a.deck, (tempo(D.decks[1 - a.deck]) / D.decks[a.deck].bpm - 1) * 100); } },
  { id: 'dj.eq', args: { deck: 'int', band: 'str', value: 'num' }, label: (c, a) => String(a.band || 'EQ').toUpperCase(), noIcon: 'a bar', tip: (c, a) => 'Deck ' + AB(a) + "'s " + a.band + ' (all the way down: gone)',
    when: (c, a) => isDeck(a) && ['hi', 'mid', 'low'].includes(a.band), whyNot: () => 'HI, MID or LOW', gen: (c, r) => ({ deck: 0, band: 'low', value: -10 }),
    run: (c, a) => { const d = D.decks[a.deck]; d.eq[/** @type {'hi' | 'mid' | 'low'} */ (a.band)] = Math.max(EQ_MIN, Math.min(EQ_MAX, +a.value)); levels(a.deck); } },
  { id: 'dj.fader', args: { deck: 'int', value: 'num' }, label: 'FADER', noIcon: 'a bar', tip: (c, a) => 'Deck ' + AB(a) + "'s fader", when: deckOk, whyNot: why, gen: (c, r) => ({ deck: 0, value: 80 }),
    run: (c, a) => { D.decks[a.deck].vol = Math.max(0, Math.min(100, +a.value)); levels(a.deck); } },
  { id: 'dj.xfade', args: { value: 'num' }, label: 'CROSSFADER', noIcon: 'a bar', tip: 'Between deck A on the left and deck B on the right', gen: (c, r) => ({ value: r() * 100 }),
    run: (c, a) => { setXf(+a.value); } },
  { id: 'dj.blendPath', args: { places: 'list' }, label: 'A MOVE OF THE BLEND', short: 'REC', icon: 'rec', when: (c, a) => Array.isArray(a.places) && a.places.length >= 2, whyNot: () => 'Move the point first: what it did is the move',
    tip: 'The gesture on THE BLEND becomes its move, played now and with PLAY MOVE', gen: (c, r) => ({ places: [{ x: 0, y: 0, z: 0, t: 0 }, { x: 64, y: 32, z: 64, t: 800 }, { x: 127, y: 127, z: 127, t: 2000 }] }),
    run: (c, a) => { let tt = 0; const g = /** @type {any[]} */ (a.places).filter(q => q && typeof q === 'object').map((q, i) => { const t = q.t != null ? +q.t : tt + (i ? +q.time || 0 : 0), d = i ? Math.max(20, t - tt) : 0; tt = t;
        return { x: Math.round(+q.x || 0), y: Math.round(+q.y || 0), z: Math.round(+q.z || 0), time: d }; });
      if (g.length < 2) return; BL.path = { places: g, loop: -1, rel: -1 }; blendStart(); } },
  { id: 'dj.blendWander', args: { seed: 'int?' }, label: 'A BLEND OVER', short: 'WANDER', icon: 'loop', tip: 'A move to the other deck, crossfade, then bass, then highs, a bar a step',
    gen: (c, r) => ({ seed: 1 + Math.floor(r() * 999) }),
    run: (c, a) => { let sd = (a.seed | 0) || 1 + Math.floor(C.dice() * 999); const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      const p0 = blendNow(), to = p0[0] < 64 ? 127 : 0, lerp = (/** @type {number} */ v, /** @type {number} */ f) => Math.round(v + (to - v) * f), bar = 4 * 60000 / blendBpm();
      const f1 = 0.25 + rnd() * 0.2, f2 = 0.55 + rnd() * 0.25;
      BL.path = { places: [{ x: p0[0], y: p0[1], z: p0[2], time: 0 }, { x: lerp(p0[0], f1), y: p0[1], z: lerp(p0[2], 0.5), time: bar }, { x: lerp(p0[0], f2), y: to, z: lerp(p0[2], 0.5 + rnd() * 0.3), time: bar }, { x: to, y: to, z: to, time: bar }], loop: -1, rel: -1 };
      blendStart(); } },
  { id: 'dj.blendGo', args: {}, label: () => BL.walk ? 'STOP THE MOVE' : 'PLAY THE MOVE', short: () => BL.walk ? 'STOP' : 'PLAY MOVE', icon: () => BL.walk ? 'stop' : 'play', on: () => !!BL.walk, when: () => !!BL.path,
    whyNot: () => 'Make a move first: REC and a drag of the point, or WANDER', tip: 'THE BLEND\'s move, played through from its start (or stopped where it is)', gen: () => ({}),
    run: () => { if (BL.walk) BL.walk = null; else blendStart(); } },
]);
// ---- reached from STUDIOS (a tile, DJ DECKS), and silent once you leave: the decks stop when another page opens
A.pageStudios = (A.pageStudios || []).concat([{ id: 'dj-decks', page: 'dj', title: 'DJ DECKS', about: 'Two decks and a mixer. Load any two songs, match their beats, and mix from one to the other.', icon: 'clipSpin' }]);
const go = Host.go;
Host.go = (/** @type {string} */ k, /** @type {any[]} */ ...rest) => { const r = /** @type {any} */ (A.room && A.room()); if (k !== 'dj' && !(k === 'studios' && r && r.surface === 'dj')) { stop(0); stop(1); } return /** @type {any} */ (go)(k, ...rest); };

// ======================================================================= DJ TRAINING: the room surface "dj"
// A lesson on the same decks, one control at a time (the words: ui/spl/libraries/room.spl). A step
// names the controls it shows (`controls`: "play0", "play1", "nudge1", "pitch1", "low0", "low1", "xf"), how the decks
// stand when it starts (`set`: acts), and what done is (`check: {dj: [...]}`):
//   ["playing", k]      deck k is playing            ["one", tol]     B's bar within TOL beats of A's (dropped on the one)
//   ["beat", tol]       both playing, beats within TOL of each other   ["tempo", tol]   tempos within TOL BPM
//   ["low", k, lo, hi]  deck k's LOW between LO and HI                 ["xf", beats]    the crossfader gone to B, taking BEATS or more
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const T = { pending: false, records: ['', ''] };
const rstep = () => /** @type {any} */ (A.roomStep && A.roomStep());
/** one act of a step's setting out, or of a room's start @param {any} x */
const setAct = x => {
  if (x.do === 'deck') { A.dj.set(x.deck | 0, x); return true; }
  if (x.do === 'xf') { D.xf = Math.max(0, Math.min(100, +x.value || 0)); D.xfFrom = -1; D.xfBeats = 0; levels(0); levels(1); return true; }
  return false;
};
const setOut = () => { const st = rstep(); if (!st || !A.dj.ready()) return; T.pending = false; for (const x of st.set || []) setAct(x); };
/** @param {any[]} c one condition */
const cond = c => {
  const a = D.decks[0], b = D.decks[1], ap = A.dj.apart();
  switch (c[0]) {
    case 'playing': return D.decks[c[1] | 0].playing;
    case 'one': return a.playing && b.playing && Math.abs(ap.bar) <= +c[1];
    case 'beat': return a.playing && b.playing && Math.abs(ap.beat) <= +c[1];
    case 'tempo': return Math.abs(ap.tempo) <= +c[1];
    case 'low': { const v = D.decks[c[1] | 0].eq.low; return v >= +c[2] && v <= +c[3]; }
    case 'xf': return D.xf >= 90 && D.xfBeats >= +c[1];
  }
  return false;
};
/** what to do next: the first thing not yet so, in words @param {any[]} c */
const hintOf = c => {
  const a = D.decks[0], b = D.decks[1], ap = A.dj.apart();
  switch (c[0]) {
    case 'playing': return 'PRESS PLAY ON DECK ' + 'AB'[c[1] | 0];
    case 'one': return !b.playing ? "PRESS PLAY AS A'S BRIGHT LINE REACHES THE MIDDLE" : 'B CAME IN ' + (ap.bar < 0 ? 'LATE' : 'EARLY') + ': BACK TO THE START, AND AGAIN';
    case 'beat': return !a.playing || !b.playing ? 'BOTH DECKS PLAYING FIRST' : ap.beat < 0 ? 'B IS BEHIND: NUDGE IT AHEAD' : 'B IS AHEAD: NUDGE IT BACK';
    case 'tempo': return 'B IS ' + Math.abs(ap.tempo).toFixed(1) + ' BPM ' + (ap.tempo > 0 ? 'FASTER: PITCH DOWN' : 'SLOWER: PITCH UP');
    case 'low': return (c[1] | 0) === 0 ? "TAKE A'S LOW ALL THE WAY DOWN" : "BRING B'S LOW UP TO THE MIDDLE";
    case 'xf': { const going = D.xfFrom >= 0 && D.xf < 90 ? (now() - D.xfFrom) * tempo(a) / 60 : 0;
      return D.xf >= 90 ? 'TOO FAST: ' + Math.round(D.xfBeats) + ' BEATS. BACK TO A, THEN SLOWER' : going ? Math.floor(going) + ' BEATS: KEEP GOING' + (going >= +c[1] ? ', ALL THE WAY TO B' : ', SLOWLY') : 'SLIDE THE CROSSFADER TO B, SLOWLY: ' + c[1] + ' BEATS OR MORE'; }
  }
  return '';
};
/** the room as the screen draws it: the records loading, the step's controls, and what to do next */
A.roomDj = () => {
  if (T.pending) setOut();
  const st = rstep(), conds = /** @type {any[][]} */ ((st && st.check && st.check.dj) || []), first = conds.find(c => !cond(c));
  return { ready: A.dj.ready(), progress: D.decks.map(d => d.state === 'READY' ? 1 : d.progress), controls: /** @type {string[]} */ ((st && st.controls) || []), ok: !first, hint: first ? hintOf(first) : '✓ THAT IS IT' };
};

// ---- SHOW ME: the step done once, slowly, by the room
const say = (/** @type {string} */ t) => { U.room.said = t; };
const glide = async (/** @type {(v: number) => void} */ set, /** @type {number} */ from, /** @type {number} */ to, n = 14, ms = 150) => { for (let i = 1; i <= n; ++i) { set(from + (to - from) * i / n); await wait(ms); } };
const shows = /** @type {Record<string, () => Promise<void>>} */ ({
  play: async () => { say('Press PLAY: the record starts.'); play(0); await wait(2500); },
  drop: async () => {
    say("Watch deck A's bright lines: each is the start of a bar. Wait for one...");
    stop(1); D.decks[1].pos0 = 0;
    for (let i = 0; i < 300; ++i) { const f = (beat(D.decks[0]) % 4) / 4; if (f > 0.9) break; await wait(15); } // (near the end of A's bar)
    for (let i = 0; i < 60; ++i) { const f = (beat(D.decks[0]) % 4) / 4; if (f < 0.5) break; await wait(8); }
    play(1); say('...and PLAY. Both bars start together: on the one.'); await wait(3500);
  },
  tempo: async () => { say("B is the faster record: its lines slide past A's. Slow it with the PITCH until the tempos read the same."); const b = D.decks[1]; await glide(v => setPitch(1, v), b.pitch, (tempo(D.decks[0]) / b.bpm - 1) * 100); await wait(1500); },
  nudge: async () => {
    say('Same tempo, but B is not on the beat. A nudge pushes it a little. Again, until the lines meet.');
    for (let i = 0; i < 16; ++i) { const ap = A.dj.apart(); if (Math.abs(ap.beat) < 0.03) break; nudge(1, ap.beat < 0 ? 1 : -1); await wait(420); }
    await wait(1500);
  },
  bass: async () => { say("Two basslines at once is mud. A's LOW goes down as B's comes up: one bass at a time."); await glide(v => { D.decks[0].eq.low = v; D.decks[1].eq.low = EQ_MIN - v; levels(0); levels(1); }, 0, EQ_MIN, 16, 180); D.decks[1].eq.low = 0; levels(1); await wait(1500); },
  cross: async () => { say('The crossfader, from A to B, slowly: eight beats or more. The room never hears a join.'); await glide(v => setXf(v), 0, 100, 24, 60000 / tempo(D.decks[0]) * 12 / 24); await wait(1200); },
  match: async () => { await shows.tempo(); await shows.nudge(); },
  mix: async () => { await shows.tempo(); await shows.drop(); await shows.nudge(); await shows.bass(); await shows.cross(); },
});

A.roomKinds.dj = {
  async open(room) {
    if (A.playing()) C.exec('transport.stop');
    T.records = [String((room.records || [])[0] || 'HOUSE'), String((room.records || [])[1] || 'ACID HOUSE')];
    T.records.forEach((g, k) => { if (D.decks[k].genre !== g || D.decks[k].state === 'EMPTY') load(k, g, 1); else { stop(k); setPitch(k, 0); D.decks[k].pos0 = 0; } }); // (not waited for: the room shows them loading)
    T.pending = true; U.room.track = 0;
  },
  step() { T.pending = true; setOut(); },
  keep() {
    D.decks.forEach(anchor);
    const at = now(), { pending } = T, { xf, xfFrom, xfBeats } = D;
    const was = D.decks.map(({ playing, pos0, pitch, cue, eq, vol }) =>
      ({ playing, pos0, pitch, cue, eq: { ...eq }, vol }));
    return () => {
      T.pending = pending;
      Object.assign(D, { xf, xfBeats, xfFrom: xfFrom < 0 ? -1 : xfFrom + now() - at });
      was.forEach((d, k) => {
        stop(k);
        Object.assign(D.decks[k], d, { push: 0, playing: false });
        levels(k);
        if (d.playing) play(k);
      });
    };
  },
  stop() { stop(0); stop(1); },
  close() { A.dj.release(); },
  loop() { /* (the decks are the music here, and your hands start them) */ },
  met(c) { return c.dj ? A.dj.ready() && !T.pending && /** @type {any[][]} */ (c.dj).every(cond) : undefined; },
  score(c) { const l = /** @type {any[][]} */ (c.dj || []); return !c.dj ? undefined : l.length > 1 && A.dj.ready() ? A.roomCount(l.filter(cond).length, l.length, 'DONE') : null; }, // (one thing to do: the line under the beats says it)
  async act(x) {
    if (x.do === 'deck' || x.do === 'xf') { if (A.dj.ready()) setAct(x); return true; }
    if (x.do !== 'djshow') return false;
    for (let i = 0; i < 400 && !A.dj.ready(); ++i) await wait(100); // (the records still loading)
    const f = shows[String(x.what)]; if (f) await f();
    return true;
  },
};
})();
