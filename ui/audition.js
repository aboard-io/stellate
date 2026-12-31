// HEARING A THING WITHOUT TOUCHING THE SONG: an engine of its own, beside the song's. The library's sounds, a genre, a song and
// a document's cell are all heard through it (ui/browse.js, ui/doc-cells-plane.js). Defines S88Audition:
//   page, library               the page's two players
//   player()                    an engine that plays any song object: play(id, song, its own recordings, bar, gain), stop(), end(), data(), peak(),
//                               change(song): the same thing playing, with only what moved in it sent; ready(): the engine made, before it is
//                               asked to play. play's last argument, when(): asked just before the first note, { ms, bar? }: how long it waits still, and where it begins
//                               player({ memory }): one that takes no more than so many MB
//   sample(ops, phrase, more)   a short song of one track: OPS (song => ops) made on it, playing a phrase of the library's
//   furnish(e, song, sent)      an engine (S88Web.engine) given what a song's sounds need: samples, cards. takes(): its recordings
//   roles(kit)                  the numbers of a kit's kick, snare, closed hat and open hat
//   plain(song)                 the same song with nothing on its way out that depends on how loud it is
//   held(song, how)             a one-track song made into the plain song of one note that its sound is measured by
//                               (ui/alike-worker.js). how: { note } or { pad }
//   probe(ops, how)             the same of OPS
(function (root) {
'use strict';
const pause = ms => new Promise(r => setTimeout(r, ms));
/** let the sound out. A phone allows that when a finger is lifted, not when it is put down, so each gesture asks again */
const ASK = ['pointerup', 'touchend', 'click', 'keydown'];
function wake(ac) {
  if (ac.state !== 'suspended') return;
  const ask = () => { ac.resume().then(done, () => {}); }, done = () => {
    ASK.forEach(t => root.removeEventListener(t, ask, true));
    ac.removeEventListener('statechange', done);
  };
  ASK.forEach(t => root.addEventListener(t, ask, true));
  ac.addEventListener('statechange', done, { once: true });
  ask();
  return done;
}
/** whether a song plays recordings, which the engine is sent the first time one does */
const sampled = song => song.tracks.some(t => (t.patterns || []).some(p => p.notes.length) && JSON.stringify([t.patch, t.kit]).match(/"type":"(SAMPLE|VOICE|WIND|BRASS|SPLICE)"|"(sample|smp)":"[^"]|ddsp|neural/)) || (song.tracks || []).some(t => (t.clips || []).length);
/** what an engine of its own needs of the page's before it can play a song: the ROM of samples, the singer, the cards. SENT: what it has
 * had already. False: it is no longer wanted */
async function furnish(e, song, sent, wanted = () => true) {
  const M = root.S88, give = async (name, f) => { if (sent.has(name)) return true; sent.add(name); await f(); return wanted(); };
  if (sampled(song) && !await give('samples', () => e.samples())) return false;
  for (const [name, bit] of Object.entries(M.CARD_BITS)) if ((song.machine || {})[bit] && !sent.has(name)) { await e.card(name); sent.add(name); if (!wanted()) return false; }
  return true;
}
/** the recordings of the page's own that a song plays, put in it */
async function takes(e, song, sent, /** @type {TakeFile[]} */ media = [], wanted = () => true) {
  const M = root.S88, TK = root.S88Takes, own = new Set(media.map(m => m.id));
  const ids = TK ? [...TK.idsOf(song)].filter(q => !sent.has(q) && !own.has(q)) : [];
  const copy = async (/** @type {TakeFile} */ m) => {
    for (const [meta, pcm] of M.mediaPuts(m)) {
      if (!wanted()) return;
      if (typeof pcm !== 'string' || await e.call('audioPut', m.id, meta, pcm) !== m.id)
        throw Error(root.S88L10n.t('audition-could-not-load', { name: m.name }));
    }
  };
  for (const m of media) {
    sent.delete(m.id);
    await copy(m);
  }
  if (ids.length) await TK.have?.(ids);
  for (const id of ids) {
    if (!wanted()) return false;
    const t = TK.info?.(id);
    if (e.takePut && t && t.kind !== 'CUBE') {
      // A recording need not fit in a JSON reply or an array of base64 strings.
      await TK.read(id, async (/** @type {Float32Array} */ data, /** @type {number} */ at) => {
        if (!wanted()) return;
        const meta = { name:t.name, rate:t.rate, bpm:t.bpm || 0, more:+!!at,
          open:+(at + data.length/2 < t.frames), pack:+!!t.pack, mono:+!!t.mono };
        if (await e.takePut(id, meta, data) !== id) throw Error(root.S88L10n.t('audition-could-not-load', { name: t.name }));
      });
    } else {
      const [m] = await M.audioOut([id]);
      if (!m) throw Error(root.S88L10n.t('audition-missing-recording', { id }));
      await copy(m);
    }
    if (!wanted()) return false;
    sent.add(id);
  }
  return wanted();
}
function player(/** @type {{memory?:number}} */ of = {}) {
  const p = { sent: new Set(), engine: null, status: null, on: null, level: null, an: null, song: null, turn: 0 };
  let coming = null, visit = 0, asleep, silent = 0; // (silent: when what was heard last has faded)
  const make = async owner => {
    if (!root.S88Web) throw new Error(root.S88L10n.t('audition-one-engine')); // (the browser can start a second)
    const e = await root.S88Web.engine({
      memory: of.memory,
      status: s => {
        if (visit !== owner) return;
        p.status = s;
        if (s.left?.length) root.S88.onLeft?.(s.left);
      },
      failed: () => { if (visit === owner) p.end(); }
    });
    // Closing can beat startup, even with another play already on its way.
    if (visit !== owner) { e.dispose(); return null; }
    const ac = e.context, split = ac.createChannelSplitter(2);
    p.level = ac.createGain(); p.level.gain.value = 0; p.an = [0, 1, 2].map(() => { const a = ac.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0.7; return a; });
    e.node.connect(p.level); p.level.connect(ac.destination); p.level.connect(p.an[0]); p.level.connect(split); split.connect(p.an[1], 0); split.connect(p.an[2], 1); p.engine = e; return e;
  };
  const start = () => {
    if (p.engine) return p.engine;
    const owner = visit;
    return coming ||= make(owner).finally(() => { if (visit === owner) coming = null; });
  };
  const fade = v => { if (p.level) p.level.gain.setTargetAtTime(v, p.engine.context.currentTime, 0.02); };
  /** play a song from its start (or bar `at`), or (the same thing playing) go on with it changed */
  p.play = async (id, song, /** @type {TakeFile[]} */ media = [], at = 0, gain = 1, when = null) => {
    const mine = ++p.turn, e = await start(); if (mine !== p.turn) return false;
    asleep?.(); asleep = wake(e.context);
    const go = p.on === id; if (!go) { if (p.on) { fade(0); silent = performance.now() + 60; } p.on = id; }
    if (!await furnish(e, song, p.sent, () => mine === p.turn)) return false;
    if (!go) {
      const rest = silent - performance.now();
      if (rest > 0) await pause(rest);
      if (mine !== p.turn) return false;
      await e.call('stop');
      if (mine !== p.turn) return false;
    }
    // (the recordings it plays: this engine has none of the song's own)
    // (media: recordings that came with the song, and are no one else's: their numbers may be another recording's here)
    try {
      if (!await takes(e, song, p.sent, media, () => mine === p.turn)) return false;
    } catch (error) {
      if (mine !== p.turn) return false;
      p.on = null;
      throw error;
    }
    const text = root.S88.songForEngine ? root.S88.songForEngine(song) : JSON.stringify(song);
    const ok = await e.call('setSong', text, +!go); if (mine !== p.turn) return false;
    if (ok !== true) { p.on = null; return false; } p.song = song;
    await e.settled();
    if (mine !== p.turn) return false;
    const loc = typeof at === 'number' && at > 0 ? { bar: at } : at || 0;
    if (!go) {
      await e.call('transport', { mode: 'SONG', rec: false, metro: false });
      if (mine !== p.turn) return false;
      await e.call('locate', loc);
      if (mine !== p.turn) return false;
      if (when) {
        // (what it plays is there first, so that nothing is waited for after the beat)
        const { ms, bar } = await when(), then = performance.now() + ms;
        if (mine !== p.turn) return false;
        if (bar != null) await e.call('locate', { bar });
        await pause(Math.max(0, then - performance.now()));
        if (mine !== p.turn) return false;
      }
      await e.call('play');
      if (e.context.state === 'suspended') await e.context.resume();
      if (mine !== p.turn) return false;
    }
    fade(0.9 * gain);
    return true;
  };
  /** what is playing goes on, changed: only the values that moved are sent, so that no note is struck again */
  p.change = async song => {
    if (!p.on || !p.engine || !p.song) return false;
    const M = root.S88, text = s => M.songForEngine(s), was = JSON.parse(text(p.song)), is = JSON.parse(text(song));
    const edits = M.editsBetween && M.editsBetween(was, is), e = p.engine;
    if (edits && !edits.length) return true;
    const taken = edits ? await e.call('setValues', edits) : await e.call('setSong', JSON.stringify(is), 0);
    if (taken !== true) return false;
    p.song = song;
    return true;
  };
  p.ready = async () => !!await start();
  p.stop = async () => { ++p.turn; if (p.on) silent = performance.now() + 80; p.on = null; if (!p.engine) return; fade(0); const e = p.engine, t = p.turn; await pause(80); if (t === p.turn && e === p.engine) await e.call('stop'); };
  p.end = () => {
    ++visit; ++p.turn; coming = null;
    asleep?.(); asleep = null;
    p.engine?.dispose();
    p.on = p.song = p.status = p.engine = p.level = p.an = null;
    p.sent.clear();
  };
  p.data = () => { if (!p.an) return null; const n = 2048, get = a => { const b = new Float32Array(n); a.getFloatTimeDomainData(b); return b; }, bins = new Uint8Array(1024); p.an[0].getByteFrequencyData(bins); return { mono: get(p.an[0]), l: get(p.an[1]), r: get(p.an[2]), bins, sampleRate: p.engine ? p.engine.context.sampleRate : 48000 }; };
  p.peak = () => (p.an ? Math.max(...p.data().mono.map(Math.abs)) : 0);
  return p;
}

/** a phrase of drums names its pads by letter: the first pad of KIT whose name fits, as a function of the letter */
function padAt(kit) {
  const pads = kit.map(p => String(p.name || '').toUpperCase());
  const PAD = { K: /KICK|BASS DR|^BD|BOOM/, S: /SNARE|CLAP|^SD|RIM/, H: /HAT|HH|SHAK/, O: /OPEN|CRASH|RIDE|CYM/ }, at = k => { const i = pads.findIndex(n => PAD[k] && PAD[k].test(n) && !(k === 'H' && /OPEN/.test(n))); return i < 0 ? Math.min({ K: 0, S: 1, H: 2, O: 3 }[k] || 0, Math.max(0, pads.length - 1)) : i; };
  return at;
}
/** a song of one track that plays PHRASE (S88Library.phrase): two bars, and room for what rings after them */
function sample(ops, phrase, { drums = false, bpm = 110 } = {}) {
  const M = root.S88, O = root.S88Ops; let s = root.S88Schema.readSong(M.initSong(1)); s.bpm = bpm; s.master = 85;
  if (drums) s = O.apply(s, O.set(['tracks', 0, 'mode'], 3));
  s = O.applyAll(s, ops(s)); const tr = s.tracks[0], at = padAt(tr.kit || []);
  const notes = tr.mode === 4 ? [] : phrase.notes && tr.mode !== 3 ? phrase.notes : Object.entries(phrase.drums || { K: 'x.....x.x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }).flatMap(([k, line]) => [0, 16].flatMap(o => [...line].flatMap((c, i) => (c === 'x' ? [[i + o, at(k), 1, 104]] : []))));
  const p = tr.patterns[0]; p.len = 32; p.notes = notes.map(([t, n, d, v]) => ({ s: t, n, l: d, v, p: 100, c: 0, r: 1, o: 0 }));
  return s;
}
// A single line for hearing a pitch change. Leave a breath between
// notes so the release of one vowel never covers the next attack.
function sung(insert) {
  const M = root.S88;
  const s = sample(() => [], { notes: [
    [0, 57, 6, 91], [7, 60, 5, 86], [13, 64, 7, 92], [21, 62, 4, 85], [26, 60, 5, 84]
  ] }, { bpm: 120 });
  const t = s.tracks[0];
  t.mode = 1;
  const words = ['Warm', 'sun', 'on', 'my', 'face'];
  t.patterns[0].notes.forEach((note, i) => { note.w = words[i]; });
  t.patch = M.patch({ filter: 0, cut: 127, speech: { rate: 100, size: 100, vib: 6, glide: 0 },
    ops: [{ type: 'VOICE', ...M.singerRest(), phrasing: 20, cons: 65, singRing: 36,
      scoop: 0, overshoot: 0, scatter: 0, legato: 0, breath: 14, singFine: -22,
      env: { a: 8, d: 0, s: 100, r: 45 } }] });
  if (insert) t.inserts = [insert];
  return s;
}
function plain(song) {
  song.mix = { ...song.mix, monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 };
  song.machine = { ...song.machine, dac: 'CLEAN' };
  song.id = 'alike'; // (else a new one each time, and a sound that has not changed would look as if it had)
  return song;
}
const HELD = 10; // (steps at 120: the 1.25 seconds of ui/alike-worker.js)
function held(song, { note = 60, pad = -1 } = {}) {
  const p = song.tracks[0].patterns[0];
  song.bpm = 120;
  p.len = 32;
  p.notes = [root.S88.note({ s: 0, n: pad >= 0 ? pad : note, l: HELD, v: 100 })];
  return plain(song);
}
const probe = (ops, how = {}) => held(sample(ops, { notes: [[0, 60, HELD, 100]] }, { drums: how.pad >= 0 }), how);
// The page has two players: the library's takes no more memory than an engine begins with, whatever it is asked to play. One of them
// plays at a time, and the other's engine is let go first.
const pair = {};
function shared(name, of) {
  if (pair[name]) return pair[name];
  const p = pair[name] = player(of), { play, ready } = p, alone = () => { for (const q of Object.values(pair)) if (q !== p && (q.engine || q.on)) q.end(); };
  if (name === 'page') {
    const stop = p.stop;
    p.stop = async () => {
      const done = stop(), turn = p.turn;
      await done;
      setTimeout(() => { if (turn === p.turn && !p.on) p.end(); }, 500);
    };
  }
  p.play = (...a) => { alone(); return play(...a); };
  p.ready = () => { alone(); return ready(); };
  return p;
}
root.S88Audition = { player, sample, sung, sampled, furnish, takes, plain, held, probe, roles: kit => ['K', 'S', 'H', 'O'].map(padAt(kit)), /** the page's own, made the first time it is used */ get page() { return shared('page'); },
  /** and the library's */ get library() { return shared('library', { memory: 64 }); } };
})(window);
