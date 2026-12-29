// STELLATE 88 core: RENDER KARAOKE (docs/STELLATE88.md 43.30): the song as a film file. The song is played off line by
// an engine of its own (M.offline, or the web backend's: the same engine, run a frame of sound at a time), the VSE-88
// is driven from that engine's status exactly as it is from the one you hear (the chip's driver, vid.step: its notes,
// cues, words, karaoke lines and levels), and each picture with its frame of sound goes to the host's encoder
// (S88Host.encoder: a browser's WebCodecs; none headless, and it says why). The file goes out through the host's
// download. No drawing here, and no browser: the plan (which samples each frame holds, where the bars fall) is pure.
// Defines A.render.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, C = window.S88C, A = window.S88App, E = window.S88Edits;
const vid = /** @type {any} */ (A.vid);
const R = /** @type {any} */ (A).render = /** @type {any} */ ({ job: null, last: null });
R.RATE = 48000;   // the film's sound: 48 kHz, as Opus has it
R.SCALE = 3;      // each of the chip's pixels 3 by 3 in the film (320 x 200 as 960 x 600)
R.TAIL = 3;       // seconds after the last bar, for the echoes to end

// ======================================================================= the plan (pure)
// A song of BARS bars (of 16 steps) at BPM (or along MAP, its tempo curve), as frames at FPS and samples at RATE, TAIL seconds of ring-out after it.
//   frames, songFrames     the film's pictures, and those the song itself takes
//   samples, stopAt        the film's samples, and the sample the song ends on (the engine is stopped there)
//   at(k)                  the first sample of frame k: frame k holds samples at(k) .. at(k + 1) - 1, no drift
//   ms                     the film's length
//   stepAt(k)              where the song is at frame k, in steps (a bar is 16)
//   frameOfBar(b)          the first frame that begins in bar b or after
R.plan = (/** @type {{ bpm: number, bars: number, fps: number, rate?: number, tail?: number, map?: TempoMap | null }} */ o) => {
  const fps = o.fps === 25 ? 25 : 30, rate = o.rate || R.RATE, bpm = Math.max(1, Math.min(1000, +o.bpm || 120)), bars = Math.max(0, Math.floor(+o.bars || 0));
  const map = o.map || null, barSecs = 240 / bpm, secs = map ? map.secs : bars * barSecs, tail = o.tail == null ? R.TAIL : Math.max(0, o.tail);
  const at = (/** @type {number} */ k) => Math.floor(k * rate / fps);
  const songFrames = Math.ceil(secs * fps - 1e-9), frames = songFrames + Math.round(tail * fps);
  return { fps, rate, bpm, bars, frames, songFrames, samples: at(frames), stopAt: Math.round(secs * rate), ms: frames * 1000 / fps, at,
    stepAt: (/** @type {number} */ k) => map ? map.step(k / fps) : k / fps / barSecs * 16, frameOfBar: (/** @type {number} */ b) => Math.ceil((map ? map.at(b * 16) : b * barSecs) * fps - 1e-9) };
};
R.size = (/** @type {Song} */ s) => vid.of(s).wide ? { w: 384, h: 216 } : { w: 320, h: 200 };
const clock = (/** @type {number} */ secs) => Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0');
const safe = (/** @type {unknown} */ s) => String(s || 'UNTITLED').replace(/[^A-Za-z0-9 _.-]/g, '').trim().slice(0, 40) || 'UNTITLED';

// what the page shows of it: '' with nothing to say, else the render's state or the last one's result
R.line = () => {
  const j = R.job;
  if (j) return j.state === 'RENDERING' ? 'BAR ' + (Math.min(j.plan.bars, Math.floor(j.plan.stepAt(j.k) / 16) + 1)) + ' OF ' + j.plan.bars + ', ' + Math.floor(j.k * 100 / Math.max(1, j.n)) + '%' : j.state;
  return R.last || '';
};
R.progress = () => R.job ? R.job.k / Math.max(1, R.job.n) : 0;

// the engine off line: the machine's own (M.offline: a port's, the tests'), else the web backend's
const offline = (/** @type {Song} */ song) => { const f = M.offline || window.S88Web?.offline; return f ? f(R.RATE,song) : null; };
// the engine's status put where the chip's driver reads it (M.status, the meters, the syllable sung), for one step
const as = (/** @type {any} */ st, /** @type {() => void} */ f) => {
  const keep = { status: M.status, meters: M.meters.slice(), speech: Object.assign({}, M.speechNow), vidMod: M.vidMod }, n = st.tracks || 8;
  try {
    M.status = st; M.vidMod = Array.isArray(st.vidMod) ? st.vidMod : null; // (MOD on the picture: the film's routes, as the engine heard them)
    M.meters.fill(0); for (let t = 0; t < n && t < M.meters.length; ++t) M.meters[t] = (st.meters || [])[t] || 0;
    if (st.speechNow) Object.assign(M.speechNow, st.speechNow);
    f();
  } finally { M.status = keep.status; M.meters.set(keep.meters); Object.assign(M.speechNow, keep.speech); M.vidMod = keep.vidMod; }
};
const refuse = (/** @type {string} */ why) => { R.job = null; R.last = 'NOT RENDERED: ' + why.toUpperCase(); Host.say('RENDER KARAOKE: ' + why); return null; };

// The render. Resolves to {name, bytes, frames, packets, ms} (the file handed over), or null (refused, stopped or
// failed: said, and kept in R.last).
R.start = async () => {
  if (R.job) return null;
  const yard = /** @type {any} */ (A).yardStand, wait = yard?.sure(); if (wait) { await wait; if (R.job) return null; }
  const own = A.audition.exportSong(), open = M.song, s = yard?.out(own) ?? own, bars = E.songBars(s);
  if (!vid.step || !vid.restart) return refuse('the VSE-88 is not on this screen');
  if (!bars) return refuse('the song has no sections to play. Lay it out on ARRANGE');
  const plan = R.plan({ bpm: s.bpm, bars, fps: vid.of(s).fps, map: M.tempoMap(s) }), size = R.size(s);
  const job = R.job = { state: 'STARTING', k: 0, n: plan.frames, plan, stop: false };
  /** @type {any} */ let enc = null, /** @type {any} */ eng = null, pump = null;
  try {
    enc = await Host.encoder({ w: size.w, h: size.h, fps: plan.fps, rate: plan.rate, scale: R.SCALE });
    if (!enc || enc.why) { const why = (enc && enc.why) || 'no film encoder here'; enc = null; return refuse(why); }
    if (!vid.ready()) { await vid.load(); if (!vid.ready()) return refuse('the VSE-88 is not in this build'); }
    eng = await Promise.resolve(offline(s)).catch(() => null);
    if (!eng) return refuse('this machine has no engine to play the song off line');
    if (job.stop) return refuse('stopped');
    if (vid.playing()) A.transport('STOP');
    // This engine has its own media store. Keep the song's IDs, including
    // shared first/latest passes, and install the bytes before loading loops.
    const {song,media} = await window.S88L.songWithMedia(M.songForEngine(s));
    if (job.stop) return refuse('stopped');
    if (open !== M.song) return refuse('the song changed while loading the audio');
    if (media.length !== window.S88L.mediaOf(song).length) return refuse('missing audio for the film');
    for (const m of media) for (const [meta,pcm] of M.mediaPuts(m)) {
      if (eng.call('audioPut',m.id,meta,pcm)!==m.id) return refuse('could not load '+m.name);
    }
    if (eng.call('setSong', JSON.stringify(song)) !== true) return refuse('the engine would not take the song');
    // (a second of silence first, thrown away: an engine new to a song glides to its tempo, and the first bar of a
    // film would be short or long by it; settled, every bar falls on the plan's sample)
    for (let i = 0; i * 128 < plan.rate; ++i) eng.process(128);
    eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', 0); eng.call('play');
    // the notes each channel's track plays, asked for before the first frame (the driver asks the engine, and waits)
    for (let turn = 0; turn < 8; ++turn) {
      /** @type {Promise<unknown>[]} */ const wait = [];
      s.tracks.forEach((tr, t) => { if ((tr.vid | 0) > 0) tr.patterns.forEach((_, p) => { if (!vid.notesOf(t, p)) wait.push(M.call ? Promise.resolve(M.call('render', t, p)).catch(() => null) : Promise.resolve()); }); });
      if (!wait.length) break;
      await Promise.all(wait); await Promise.resolve();
    }
    // the chip is this render's until it ends: the screen's own clock leaves it alone, and it starts anew
    pump = vid.pump; vid.pump = () => 0; vid.override = null; vid.restart();
    job.state = 'RENDERING';
    // (after the last bar the picture stays where the song left it, still moving, while the sound rings out)
    let done = 0, stopped = false, /** @type {any} */ held = null;
    for (let k = 0; k < plan.frames && !job.stop; ++k) {
      const st = eng.status(); if (!k && st.transport) st.transport.playing = true; // (PLAY is taken with the first block: the first picture is the song's too)
      if (!stopped) held = st;
      // A status packet can trail the sample cursor. Hold the final
      // picture through the tail, independently of the live transport.
      vid.exportStep=plan.stepAt(Math.min(k,plan.songFrames-1));
      try { as(stopped ? held : st, () => vid.step(1)); }
      finally { delete vid.exportStep; }
      const px = vid.rgba(); if (!px || px.length !== size.w * size.h * 4) throw new Error('the chip drew no picture');
      enc.frame(px, k);
      const end = plan.at(k + 1), n = end - done, L = new Float32Array(n), Rt = new Float32Array(n);
      while (done < end) {
        if (!stopped && done >= plan.stopAt) { eng.call('stop'); stopped = true; }
        const m = Math.min(128, end - done, stopped ? 128 : plan.stopAt - done), o = eng.process(m);
        L.set(o[0], n - (end - done)); Rt.set(o[1], n - (end - done)); done += m;
      }
      enc.audio(L, Rt);
      job.k = k + 1;
      await enc.ready();
    }
    if (job.stop) return refuse('stopped');
    job.state = 'WRITING THE FILE';
    const out = await enc.end(plan.ms); enc = null;
    const name = safe(s.name) + '.' + out.ext;
    R.job = null;
    if (!Host.download(name, out.bytes, out.mime)) { R.last = 'RENDERED, BUT THE FILE COULD NOT BE HANDED OVER'; Host.say('RENDER KARAOKE: the file could not be saved here'); return null; }
    R.last = name.toUpperCase() + ': ' + clock(plan.ms / 1000) + ', ' + out.frames + ' FRAMES, ' + M.bytesText(out.bytes.length);
    Host.say('Rendered ' + name + ': ' + clock(plan.ms / 1000) + ', ' + M.bytesText(out.bytes.length));
    return { name, bytes: out.bytes, mime: out.mime, frames: out.frames, packets: out.packets, ms: plan.ms };
  } catch (e) {
    return refuse('it stopped. ' + String(e && /** @type {any} */ (e).message || e));
  } finally {
    if (pump) { vid.pump = pump; vid.restart(); }
    if (enc && enc.close) enc.close();
    if (eng && eng.free) eng.free();
    if (R.job === job) R.job = null;
  }
};
R.stop = () => { if (R.job) R.job.stop = true; };

C.defs('vid', [
  // one button: it starts the render, and while one runs it stops it
  { id: 'vid.render', screen: 'The film is made by the browser', args: {}, label: () => R.job ? 'STOP THE RENDER' : 'RENDER KARAOKE', icon: () => R.job ? 'stop' : 'export',
    tip: () => R.job ? 'Stop the render. No file is made' : 'The song and its picture as a film file, from the first bar to the last',
    on: () => !!R.job, gen: () => ({}), run: () => { if (R.job) R.stop(); else R.start(); } },
]);
})();
