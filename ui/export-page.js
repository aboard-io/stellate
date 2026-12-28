// EXPORT in the Studio (docs/machine/export.md): the dialog, the commands, and the song made ready to render. The sound
// is made by export-core.js in a worker (export-worker.js), with an engine of its own. Defines window.S88ExportPage.
//   open() close() isOpen()          the dialog (SONG, Export; the address over=export)
//   plan(song, o) -> job             what to render, without its takes and samples (pure)
//   run(o, {progress}) -> Promise    renders and hands the file to the browser; stop() gives up
//   ask(o, {progress})             the command song.export, for the dialog and the pages: { line, name?, error? }
//   command(words) -> {o} | {error}  the REPL's words as options
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const M = root.S88, KEEP = 's88.export.v1';
const DEFAULTS = { mix: true, stems: false, stemsThroughMaster: false, bext: false, midi: '', musicxml: '', split: false, format: '24', rate: 48000, range: 'song', tail: 10 };
const NONE = S88L10n.t('ui-export-page-choose-at-least-one-of-mix-notice'), WAYS = ['played', 'written'];
const num = (v, or) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : or);
const barsOf = sec => (sec.bars || 4) * (sec.repeat || 1);
/** a length in minutes and seconds, and in hours when it has them */
const length = s => { s = Math.round(s); const m = Math.floor(s / 60), two = n => String(n).padStart(2, '0'); return m < 60 ? m + ':' + two(s % 60) : Math.floor(m / 60) + ':' + two(m % 60) + ':' + two(s % 60); };
/** the longest that a WAV file can be at a rate and a depth, in seconds, where these are longer; else null */
const tooLong = (secs, o) => { const most = Math.floor(4e9 / (o.rate * 2 * ({ 16: 2, 24: 3 }[o.format] || 4))); return secs + (o.tail || 0) > most ? most : null; };
const songBars = s => (s.sections || []).reduce((a, x) => a + barsOf(x), 0);
const loopNow = () => { const u = root.S88SplHome && root.S88SplHome.ui; return u && u.loop ? { from: Math.floor(u.loop.start_bar), to: Math.max(Math.floor(u.loop.start_bar) + 1, Math.ceil(u.loop.end_bar)) } : null; };

/** the range asked for, in bars [from, to), or why there is none */
function rangeOf(s, o) {
  const all = songBars(s), secs = s.sections || [];
  if (!all) return { error: S88L10n.t('ui-export-page-the-song-has-no-sections-to-error') };
  let from = 0, to = all, name = '';
  if (o.range === 'loop') {
    const l = o.loop || loopNow();
    if (!l) return { error: S88L10n.t('ui-export-page-there-is-no-loop-set-one-error') };
    from = l.from; to = l.to; name = 'loop';
  } else if (o.range === 'bars') { from = num(o.from, 1) - 1; to = num(o.to, all); name = 'bars ' + (from + 1) + '-' + to; }
  else if (String(o.range).startsWith('section')) {
    const k = num(String(o.range).slice(8), 1) - 1;
    if (!secs[k]) return { error: S88L10n.t('ui-export-page-there-is-no-section-value-error', { value: String((k + 1)) }) };
    from = secs.slice(0, k).reduce((a, x) => a + barsOf(x), 0); to = from + barsOf(secs[k]); name = 'section ' + (k + 1);
  }
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > all || to <= from) return { error: S88L10n.t('ui-export-page-the-song-has-bars-1-to-error', { all: String(all) }) };
  return { from, to, name };
}

/** The Studio's automation, which the page applies as the song plays, as commands at their places: every quarter of a
 * sixteenth where a value changes. The song itself gets the values it starts with. tools: { eval, params, engineParam } */
function automation(s, from, to, tools) {
  const out = [];
  if (!tools) return out;
  for (const lane of s.automation || []) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target || String(lane.target.param).startsWith('host:')) continue; // (host: S88Hosts.automation)
    if (lane.target.module === 'master' && lane.target.param !== 'master') s.mix = Object.assign(M.MIX_DEFAULTS(), s.mix);
    const to1 = tools.goes(s, lane); if (!to1) continue; const { path = null, index = -1, lo, hi, half, writes = null } = to1;
    let was = null;
    for (let q = from * 64; q < to * 64; ++q) {
      const n = tools.eval(lane, q / 64);
      if (n == null) break;
      const v = Math.round((lo + n * (hi - lo)) * half) / half;
      if (v === was) continue;
      if (writes && was === null) for (const [at, value] of writes(v)) at.slice(0, -1).reduce((x, k) => x[k], s)[at.at(-1)] = value;
      else if (writes) out.push([q / 4, 'setValues', writes(v)]);
      else if (path && was === null) { let at = s, ok = true; for (const key of path.slice(0, -1)) { if (at[key] == null) { ok = false; break; } at = at[key]; } if (!ok) break; at[path[path.length - 1]] = v; }
      else if (path) out.push([q / 4, 'setValues', [[path, v]]]);
      else out.push([q / 4, 'ramp', index, v, 'SMOOTH']);
      was = v;
    }
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** the notes a SUB makes for itself, by track and section, for the MIDI as written */
const grown = (/** @type {any} */ s) => s.tracks.map((/** @type {any} */ tr, /** @type {number} */ t) => s.sections.map((/** @type {any} */ sec, /** @type {number} */ k) => { const sc = s.scenes.find((/** @type {any} */ x) => x.id === sec.scene), p = sc && tr.patterns && tr.patterns[sc.pats[t]]; return p && root.S88SubTypes ? root.S88SubTypes.grown(s, t, p, k) : null; }));

/** @returns {any} the job, or { error } */
function plan(source, o, tools = root.S88Automation) {
  const opts = Object.assign({}, DEFAULTS, o), r = rangeOf(source, opts);
  if (r.error) return r;
  if (!opts.mix && !opts.stems && !opts.midi && !opts.musicxml) return { error: NONE };
  if (!root.S88Export.FORMATS[opts.format]) return { error: S88L10n.t('ui-export-page-the-formats-are-16-24-and-error') };
  if (![44100, 48000, 96000].includes(opts.rate)) return { error: S88L10n.t('ui-export-page-the-rates-are-44-1-48-error') };
  // (lanes on the knobs of a track's instrument: the song as they leave it at the start, and what they send after)
  const hosted = M.hosts && tools ? M.hosts.automation(source, r.from, r.to, tools.eval) : { song: source, auto: [] };
  const song = JSON.parse(M.songForEngine ? M.songForEngine(hosted.song) : JSON.stringify(hosted.song)), map = M.tempoMap(song), steps = songBars(song) * 16;
  const times = Float64Array.from({ length: steps + 1 }, (_, i) => map ? i === steps ? map.secs : map.at(i) : i * 15 / (song.bpm || 120));
  const secs = times[r.to * 16] - times[r.from * 16], most = opts.mix || opts.stems ? tooLong(secs, opts) : null;
  if (most) return { error: S88L10n.t('ui-export-page-these-bars-last-value-a-wav-error', { value: String(length(secs)), value2: String(length(most)) }) };
  const m = song.meter || {}, den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  return { song, name: (song.name || 'Untitled') + (r.name ? ' ' + r.name : ''), rate: opts.rate, format: opts.format, bext: !!opts.bext, times, from: r.from * 16, to: r.to * 16, tail: opts.tail,
    mix: !!opts.mix, stems: !!opts.stems, stemsThroughMaster: !!opts.stemsThroughMaster, midi: opts.midi || '', musicxml: opts.musicxml || '', split: !!opts.split, meter: { num: Math.max(1, Math.min(32, Math.round(m.num) || 4)), den }, grown: (opts.midi || opts.musicxml) && song.tracks && song.sections ? grown(song) : null, auto: hosted.auto.concat(automation(song, r.from, r.to, tools)).sort((a, b) => a[0] - b[0]) };
}

/** SMART MIX with ears: the song played through an engine of its own, off the page, and what to change
 * @param {any} opts SMART MIX's (its genre's profile, its target) @returns {Promise<any>} { ops, report } */
async function listen(opts = {}, signal = undefined) {
  const { song: other, ...own } = opts, of = typeof other === 'string' ? JSON.parse(other) : other || M.song; // (a song the band has made and the screen has not taken yet)
  const job = { song: JSON.parse(M.songForEngine ? M.songForEngine(of) : JSON.stringify(of)), opts: own };
  return listenWorker({ smart: job }, signal);
}

async function listenWorker(request, signal = undefined, progress = undefined) {
  const job = request.job || request.smart;
  const [, roms] = await Promise.all([carry(job, signal), root.S88Web.exportRoms()]);
  if (signal?.aborted) return null;
  const w = new Worker('export-worker.js');
  let meter;
  try {
    return await new Promise((ok, no) => {
      const receive = ({ data }) => {
        if (typeof data.progress === 'number') progress?.(data.progress);
        else if (data.done) ok(data.done);
        else no(new Error(data.error));
      };
      function listenTo(worker) {
        worker.onmessage = receive;
        worker.onerror = e => no(new Error(e.message || msg('ref-worker')));
        worker.onmessageerror = () => no(new Error(msg('ref-worker')));
      }
      listenTo(w);
      signal?.addEventListener('abort', () => ok(null), { once: true });
      const transfer = [...new Set(job.parts?.map(x => x.data.buffer))];
      if (request.measure) {
        // Meter one block while WASM renders the next. No PCM crosses the UI.
        const { port1, port2 } = new MessageChannel();
        meter = new Worker('reference-meter-worker.js');
        listenTo(meter);
        meter.postMessage({ rate: job.rate, port: port1 }, [port1]);
        request.measure = port2;
        transfer.push(port2);
      }
      w.postMessage({ roms, ...request }, transfer);
    });
  } finally { w.terminate(); meter?.terminate(); }
}

const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
/** the takes the song plays and the samples of its own, from the engine and the page */
async function carry(job, signal = undefined) {
  if (M.tableSnapshot) await M.tableSnapshot(job.song); // (the Tape Table's tape as worn as it is now)
  const ids = new Set(), tape = job.song.tapeTable && job.song.tapeTable.tape;
  if (tape) for (const id of [tape.media, tape.worn]) if (id > 0) ids.add(id);
  for (const t of job.song.tracks) if (t.mode === 4) for (const c of t.clips || []) if (c.media > 0) ids.add(c.media);
  for (const x of job.song.cubes || []) if (x && x.media > 0) ids.add(x.media);
  for (const x of job.song.loops || []) if (x) for (const id of [x.media, x.firstMedia, x.latestMedia]) if (id > 0) ids.add(id);
  // Never ask the playing worklet to encode long takes as JSON for the meter.
  const binary = new Set();
  if (signal && root.S88Web.takePart && root.S88Takes) {
    await root.S88Takes.have(ids);
    job.parts = [];
    for (const id of ids) {
      const t = root.S88Takes.info(id);
      if (t?.kind !== 'AUDIO') continue;
      await root.S88Takes.read(id, (data, at) => {
        signal.throwIfAborted();
        job.parts.push({ id, data, meta: { name: t.name, rate: t.rate, bpm: t.bpm,
          pack: t.pack, more: +!!at, open: +(at + data.length / 2 < t.frames) } });
      });
      binary.add(id);
    }
  }
  const remaining = [...ids].filter(id => !binary.has(id));
  job.media = remaining.length && M.audioOut ? await M.audioOut(remaining) : [];
  const got = new Set(job.media.map(x => x.id)), lost = remaining.filter(id => !got.has(id));
  if (lost.length) throw new Error(S88L10n.t('ui-export-page-a-recording-this-song-plays-is-error', { value: String(lost.join(', ')) }));
  job.samples = (M.samples || []).filter(s => s && s.user && s.data).map(s => ({ name: s.name, rate: s.rate || 44100, pcm: b64(new Uint8Array(s.data.buffer, s.data.byteOffset, s.data.byteLength)),
    zone: s.group && !/^U[0-9]+$/.test(s.group) ? { group: s.group, root: s.root, lo: s.lo, hi: s.hi, vel: s.vel, rr: s.rr, tune: s.tune, loop: s.loop != null && s.loop >= 0 ? [s.loop, s.loopEnd] : null } : null }));
}

// Render in the export worker and carry back float samples in take-sized parts.
async function printTake(source,t,from,to) {
  const rate = M.sampleRate();
  const job = plan(source,{ range:'bars', from, to, format:'32f', tail:30,
    rate:[44100,48000,96000].includes(rate) ? rate : 48000 });
  if (job.error) throw new Error(job.error);
  job.printTrack = t;
  if (source.tracks[t].host && M.hosts) job.outputs = M.hosts.printOutputs(M.playFrozen(source),t);
  await carry(job);
  const roms = await root.S88Web.exportRoms(), w = new Worker('export-worker.js');
  try {
    const data = await new Promise((ok,no) => {
      w.onmessage = e => {
        if (e.data.error) no(new Error(e.data.error));
        if (e.data.done) ok(e.data.done);
      };
      w.onerror = e => no(new Error(e.message));
      w.postMessage({ roms, job });
    });
    if (M.song.tracks[t] == null) return false;
    const size = 65536 * 8;
    if (root.S88Takes) {
      await root.S88Takes.ready();
      const meta = { name:source.tracks[t].name, rate:job.rate, bpm:source.bpm };
      return await root.S88Takes.put(0,meta,data.size/8,async k =>
        new Float32Array(await data.slice(k*size,(k+1)*size).arrayBuffer()));
    }
    let id = 0;
    for (let i = 0; i < data.size; i += size) {
      const pcm = b64(new Uint8Array(await data.slice(i,i+size).arrayBuffer()));
      id = await M.call('audioPut',id,{ name:source.tracks[t].name, rate:job.rate,
        bpm:source.bpm, more:i ? 1 : 0, open:i+size < data.size ? 1 : 0 },pcm);
      if (!(id > 0)) return false;
    }
    await M.refreshTakes();
    return id;
  } finally { w.terminate(); }
}
if (root.S88App) {
  root.S88App.printTake = printTake;
  root.S88App.measureMix = (source, signal, progress) => {
    const job = plan(source, { format: '32f' });
    if (job.error) throw new Error(job.error);
    return listenWorker({ job, measure: true }, signal, progress);
  };
}

function save(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** the options whole: the mix when no file is named @param {any} o */
const fill = o => ({ ...DEFAULTS, ...o, mix: o.mix == null ? !o.stems && !o.midi && !o.musicxml && !projects(o).length : o.mix });
/** the projects for other programs that are asked for @param {any} o */
const projects = o => [o.als && exportAls, o.dawproject && exportDawProject, o.abl && exportMove].filter(Boolean), sounds = x => !!(x.mix || x.stems || x.midi || x.musicxml);
/** all that was asked for: the sound and the notes, then the projects. The last file made is given back, and all of them in `made` */
async function make(o, how) { const made = []; if (sounds(o)) { const r = await run(o, how); if (!r) return null; made.push(r); } for (const f of projects(o)) made.push(await f(o, how)); return { ...made[made.length - 1], made }; }
/** what is exported: the song without a room that is only looked at (ui/os/doc/store.js) */
const songOut = () => root.S88Doc.own();
/** why it could not be made, before any work */
const check = o => { const x = fill(o), r = rangeOf(songOut(), x); return r.error ? r : !sounds(x) && !projects(x).length ? { error: NONE } : !root.S88Export.FORMATS[x.format] ? { error: S88L10n.t('ui-export-page-the-formats-are-16-24-and-error') } : ![44100, 48000, 96000].includes(x.rate) ? { error: S88L10n.t('ui-export-page-the-rates-are-44-1-48-error') } : (x.midi && !WAYS.includes(x.midi)) || (x.musicxml && !WAYS.includes(x.musicxml)) ? { error: S88L10n.t('ui-export-page-the-notes-are-played-or-written-error') } : {}; };
let io = {};
/** the command song.export, with what the page wants told as it goes: { line, name?, error? } @param {any} o @param {any} [how] { progress } */
const ask = async (o, how) => { const no = busy ? S88L10n.t('ui-export-page-an-export-is-already-running-notice') : check(o).error; if (no) return { error: no, line: S88L10n.t('ui-export-page-not-exported-no-notice', { no: String(no) }) }; io = how || {}; try { return await root.S88C.exec('song.export', o); } finally { io = {}; } };
let busy = null; // { worker, stop }
const stop = () => { if (busy) busy.stop(); };
/** Renders and hands the file over. Resolves to what was made, or null when stopped; throws with the reason
 * @param {any} o @param {{progress?:(p:number)=>void, keep?:boolean}} [io] keep: the file is returned, not saved */
async function run(o, io = {}) {
  if (busy) throw new Error(S88L10n.t('ui-export-page-an-export-is-already-running-error'));
  const job = plan(songOut(), o);
  if (job.error) throw new Error(job.error);
  const sound = job.mix || job.stems || job.midi === 'played' || job.musicxml === 'played';
  if (sound && !(root.S88Web && root.S88Web.exportRoms)) throw new Error(S88L10n.t('ui-export-page-only-the-notes-as-written-can-error'));
  let given = false, worker = null, end = () => {};
  busy = { stop: () => { given = true; if (worker) worker.postMessage({ stop: true }); else end(); } };
  try {
    let done;
    if (!sound) {
      for (const f of ['gm-table', 'note-score', 'midi-file', 'musicxml']) if (!root[/** @type {any} */ ({ 'gm-table': 'S88GmTable', 'note-score': 'S88Score', 'midi-file': 'S88MidiFile', musicxml: 'S88MusicXml' })[f]]) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'os/doc/' + f + '.js'; s.onload = ok; s.onerror = () => no(new Error(S88L10n.t('ui-export-page-the-page-could-not-load-what-error'))); document.head.append(s); });
      const X = root.S88Export, name = X.safe(job.name), notes = X.noteFiles(job);
      done = X.packed({ name, files: [], stems: null, notes: notes.files, left: notes.left, seconds: job.times[job.to] - job.times[job.from], took: 0, rate: job.rate, format: job.format }, job);
    } else {
      await carry(job);
      const roms = await root.S88Web.exportRoms();
      if (given) return null;
      worker = new Worker('export-worker.js');
      done = await new Promise((ok, no) => {
        worker.onmessage = e => { const d = e.data; if (d.progress != null) { if (io.progress) io.progress(d.progress); } else if (d.done) ok(d.done); else if (d.stopped) ok(null); else no(new Error(d.error)); };
        worker.onerror = e => no(new Error(e.message || S88L10n.t('ui-export-page-the-export-stopped-error')));
        worker.postMessage({ roms, job });
      });
    }
    if (done && !io.keep) save(done.blob, done.name);
    return done;
  } finally { if (worker) worker.terminate(); busy = null; }
}
const size = b => b < 1e5 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const says = r => r ? r.name + ', ' + size(r.blob.size) + (r.took ? ', made in ' + r.took.toFixed(1) + ' s' : '') + (r.over ? '. ' + r.over + ' samples were past full scale: lower the master, or use 32-bit' : '') : S88L10n.t('ui-export-page-export-stopped-notice');

// ======================================================================= the words
const USAGE = 'export [mix] [stems] [midi | midi written] [musicxml | musicxml written] [split] [all] [16|24|32f] [44.1|48|96] [section <n> | loop | bars <a>-<b>] [tail <seconds>] | export stop';
/** @param {string[]} words */
function command(words) {
  const o = { ...DEFAULTS, mix: false }, w = words.map(x => String(x).toLowerCase());
  for (let i = 0; i < w.length; ++i) {
    const x = w[i], next = w[i + 1];
    if (x === 'mix' || x === 'wav') o.mix = true;
    else if (x === 'stems') o.stems = true;
    else if (x === 'midi') { o.midi = 'played'; if (next === 'written' || next === 'played') { o.midi = next; ++i; } }
    else if (x === 'musicxml') { o.musicxml = 'played'; if (WAYS.includes(next)) { o.musicxml = next; ++i; } }
    else if (x === 'split') o.split = true;
    else if (x === 'all') { o.mix = o.stems = true; o.midi = o.midi || 'played'; }
    else if (x === '16' || x === '24' || x === '32f' || x === '32') o.format = x === '32' ? '32f' : x;
    else if (x === '44.1' || x === '44100' || x === '48' || x === '48000' || x === '96' || x === '96000') o.rate = Number(x) < 1000 ? Number(x) * 1000 : Number(x);
    else if (x === 'loop') o.range = 'loop';
    else if (x === 'section' && num(next, 0) > 0) { o.range = 'section ' + next; ++i; }
    else if (x === 'bars' && /^\d+-\d+$/.test(next || '')) { o.range = 'bars'; [o.from, o.to] = next.split('-').map(Number); ++i; }
    else if (x === 'tail' && num(next, -1) >= 0) { o.tail = Math.min(60, Number(next)); ++i; }
    else return { error: S88L10n.t('ui-export-page-usage-usage-error', { USAGE: String(USAGE) }) };
  }
  if (!o.stems && !o.midi && !o.musicxml) o.mix = true;
  return { o };
}

// ======================================================================= the dialog
let dlg = null;
const isOpen = () => !!dlg;
function close() { if (dlg) { const d = dlg; dlg = null; stop(); d.close(); d.remove(); if (root.S88SplHome) root.S88SplHome.render(); } }
function open() {
  if (dlg) return;
  const s = songOut(), all = songBars(s), l = loopNow(), web = !!(root.S88Web && root.S88Web.exportRoms);
  let was = {}; try { was = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { /* none kept */ }
  const o = Object.assign({}, DEFAULTS, was, { range: 'song', from: 1, to: all });
  if (!web) Object.assign(o, { mix: false, stems: false, midi: 'written' });
  const d = dlg = document.createElement('dialog');
  d.className = 'studio-dialog sheet export-sheet'; d.setAttribute('aria-label', msg('export-page-export'));
  const pick = (name, label, list) => `<label>${label}<select name="${name}">${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
  d.innerHTML = `<form method="dialog"><header><h2>Export</h2><button type="button" class="btn" data-close>Close</button></header>
    <fieldset><legend>Files</legend>
      <label class="tick"><input type="checkbox" name="mix"> Mix</label>
      <label class="tick"><input type="checkbox" name="stems"> Stems</label>
      ${pick('midi', S88L10n.t('ui-export-page-midi-label'), [['', 'None'], ['played', S88L10n.t('ui-export-page-as-played-tip')], ['written', S88L10n.t('ui-export-page-as-written-tip')]])}
      <p class="note" data-midi></p></fieldset>
    <fieldset><legend>Range</legend>
      ${pick('range', S88L10n.t('ui-export-page-bars-label'), [['song', S88L10n.t('ui-export-page-whole-song-tip')], ...(l ? [['loop', 'Loop, bars ' + (l.from + 1) + ' to ' + l.to]] : []), ...(s.sections || []).map((x, k) => ['section ' + (k + 1), 'Section ' + (k + 1)]), ['bars', S88L10n.t('ui-export-page-from-and-to-tip')]])}
      <label data-bars>From<input type="number" name="from" min="1" max="${all}" step="1"></label>
      <label data-bars>To<input type="number" name="to" min="1" max="${all}" step="1"></label>
      ${pick('tail', S88L10n.t('ui-export-page-tail-label'), [['0', 'None'], ['10', S88L10n.t('ui-export-page-until-silent-10-s-at-most-tip')], ['30', S88L10n.t('ui-export-page-until-silent-30-s-at-most-tip')]])}</fieldset>
    <fieldset data-sound><legend>Sound</legend>
      ${pick('format', S88L10n.t('ui-export-page-bits-label'), [['16', '16, dithered'], ['24', '24'], ['32f', '32, floating point']])}
      ${pick('rate', S88L10n.t('ui-export-page-rate-label'), [['44100', '44.1 kHz'], ['48000', '48 kHz'], ['96000', '96 kHz']])}</fieldset>
    <footer><progress max="1" value="0" hidden aria-label="Export progress"></progress><output role="status"></output><button type="submit" class="btn primary" data-go>Export</button></footer></form>`;
  const f = d.querySelector('form'), q = x => d.querySelector(x), bar = q('progress'), out = q('output'), go = q('[data-go]'), E = f.elements;
  for (const k of ['mix', 'stems']) E[k].checked = !!o[k];
  for (const k of ['midi', 'range', 'tail', 'format', 'rate', 'from', 'to']) E[k].value = String(o[k]);
  const read = () => ({ mix: E.mix.checked, stems: E.stems.checked, midi: E.midi.value, range: E.range.value, from: num(E.from.value, 1), to: num(E.to.value, all), tail: Number(E.tail.value), format: E.format.value, rate: Number(E.rate.value) });
  const show = () => {
    const x = read(), sound = x.mix || x.stems;
    d.querySelectorAll('[data-bars]').forEach(n => { n.hidden = x.range !== 'bars'; });
    q('[data-midi]').textContent = x.midi === 'played' ? msg('export-page-arpeggios-chords-swing-and-chance-are') : x.midi === 'written' ? msg('export-page-the-notes-of-the-patterns-on') : x.stems ? msg('export-page-each-stem-is-after-its-fader') : '';
    if (!web) { E.mix.disabled = E.stems.disabled = true; E.midi.options[1].disabled = true; q('[data-midi]').textContent = msg('export-page-in-a-plugin-the-host-records'); }
    q('[data-sound]').disabled = !sound; E.tail.disabled = !sound;
    if (!busy) { const r = rangeOf(s, x); out.textContent = r.error || (sound || x.midi ? '' : S88L10n.t('ui-export-page-choose-at-least-one-of-mix-textContent')); go.disabled = !!out.textContent; }
  };
  f.oninput = show;
  f.onsubmit = async e => {
    e.preventDefault();
    if (busy) { root.S88C.exec('song.exportStop'); return; }
    const x = read(); try { localStorage.setItem(KEEP, JSON.stringify({ mix: x.mix, stems: x.stems, midi: x.midi, tail: x.tail, format: x.format, rate: x.rate })); } catch (err) { /* not kept */ }
    bar.hidden = false; bar.value = 0; go.textContent = msg('app-stop'); out.textContent = msg('export-page-loading');
    d.querySelectorAll('fieldset').forEach(n => { n.disabled = true; });
    const { line } = await ask(x, { progress: p => { bar.value = p; out.textContent = Math.floor(p * 100) + '%'; } });
    bar.hidden = true; go.textContent = msg('export-page-export'); d.querySelectorAll('fieldset').forEach(n => { n.disabled = false; });
    show(); out.textContent = line; go.disabled = false;
  };
  q('[data-close]').onclick = close;
  d.oncancel = e => { e.preventDefault(); close(); };
  d.addEventListener('keydown', e => e.stopPropagation()); // (the Studio's keys are not the dialog's)
  document.body.append(d); show(); d.showModal(); E.mix.focus();
  if (root.S88SplHome) root.S88SplHome.render();
}

// ======================================================================= DAW project interchange (lazy-loaded)
async function loadExportFiles(...files) {
  if (root.S88Rooms && typeof root.S88Rooms.need === 'function') return root.S88Rooms.need(...files);
  for (const f of files) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => no(new Error(S88L10n.t('ui-export-page-f-did-not-load-error', { f: String(f) }))); document.head.append(s); });
}
const rangeBars = o => { const r = rangeOf(songOut(), Object.assign({}, DEFAULTS, o || {})); if (r.error) throw new Error(r.error); return { from: r.from, to: r.to }; };
async function exportAls(o = {}, io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/export/donor.js', 'os/export/drumrack.js', 'os/export/fxrack.js', 'os/export/fxrack2.js', 'os/export/masterrack.js', 'os/export/live-devices.js', 'os/export/ring.js', 'os/export/als.js', 'os/export/s88-to-als.js');
  const res = await root.S88ToAls.exportAls(songOut(), { from: rb.from, to: rb.to, all: true });
  const blob = new Blob([res.bytes], { type: 'application/octet-stream' });
  if (!io.keep) save(blob, res.name);
  return { name: res.name, blob, left: res.left || [], tracks: res.tracks, clips: res.clips, sound: res.sound };
}
async function exportDawProject(o = {}, io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/export/zip.js', 'os/export/ring.js', 'os/export/dawproject.js');
  const res = await root.S88DawProject.exportProject(songOut(), { from: rb.from, to: rb.to });
  const blob = new Blob([res.bytes], { type: 'application/vnd.bitwig.dawproject' });
  if (!io.keep) save(blob, res.name);
  const left = (songOut().tracks || []).filter(t => t.mode === 4).map(t => (t.name || 'Audio') + ' audio track metadata exported');
  return { name: res.name, blob, left, entries: res.entries };
}
async function exportMove(o = {}, io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/export/move-donor.js', 'os/export/move.js');
  const res = await root.S88Move.exportAbl(songOut(), { from: rb.from, to: rb.to });
  const name = res.name + '.abl';
  const blob = new Blob([res.bytes], { type: 'application/json' });
  if (!io.keep) save(blob, name);
  return { name, blob, left: res.left || [] };
}

/** @type {any} */ (M).smartListen = listen; // (SMART MIX's ears, for the engine's calls: web-backend.js)
// song.export's hands: what it is asked for checked before it starts, and how it ended said when it has. { progress, keep } are run's
if (root.S88App) root.S88App.exporter = { stop, busy: () => !!busy, plan: o => { const p = busy ? { error: S88L10n.t('ui-export-page-an-export-is-already-running-error') } : check(o); return { error: p.error }; },
  run: o => make(fill(o), io).then(r => ({ ...r, line: r ? r.made.map(says).join('. ') : says(r) }), e => ({ error: e && e.message || String(e), line: S88L10n.t('ui-export-page-not-exported-value-notice', { value: String((e && e.message || e)) }) })).then(r => { root.S88Host.say(r.line); return r; }) };
root.S88ExportPage = { listen, open, close, isOpen, plan, length, tooLong, automation, ask, run, stop, says, command, USAGE };
})(window);
