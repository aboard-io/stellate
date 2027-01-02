// EXPORT in the Studio (docs/machine/export.md): the dialog, the commands, and the song made ready to render. The sound
// is made by export-core.js in a worker (export-worker.js), with an engine of its own. Defines window.S88ExportPage.
//   open() close() isOpen()          the dialog (SONG, Export; the address over=export)
//   plan(song, o) -> job             await for MIDI and score jobs, which load the pitch readers
//   run(o, {progress}) -> Promise    renders and hands the file to the browser; stop() gives up
//   ask(o, {progress})             the command song.export, for the dialog and the pages: { line, name?, error? }
//   command(words) -> {o} | {error}  the REPL's words as options
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const M = root.S88, KEEP = 's88.export.v1';
const DEFAULTS = { mix: true, stems: false, stemsThroughMaster: false, bext: false, midi: '', musicxml: '', mxl: false, split: false, format: '24', rate: 48000, range: 'song', tail: 10 };
const NONE = 'Choose at least one of mix, stems, MIDI and MusicXML.', WAYS = ['played', 'written'], XML_WAYS = ['played', 'written', 'mxl'];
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
  if (M.txPlayed) s = M.txPlayed(s);
  const all = songBars(s), secs = s.sections || [];
  if (!all) return { error: 'The song has no sections to play.' };
  let from = 0, to = all, name = '';
  if (o.range === 'loop') {
    const l = o.loop || loopNow();
    if (!l) return { error: 'There is no loop. Set one on the timeline first.' };
    from = l.from; to = l.to; name = 'loop';
  } else if (o.range === 'bars') { from = num(o.from, 1) - 1; to = num(o.to, all); name = 'bars ' + (from + 1) + '-' + to; }
  else if (String(o.range).startsWith('section')) {
    const k = num(String(o.range).slice(8), 1) - 1;
    if (!secs[k]) return { error: 'There is no section ' + (k + 1) + '.' };
    from = secs.slice(0, k).reduce((a, x) => a + barsOf(x), 0); to = from + barsOf(secs[k]); name = 'section ' + (k + 1);
  }
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > all || to <= from) return { error: 'The song has bars 1 to ' + all + '.' };
  return { from, to, name };
}

/** @returns {any} the job, or { error } */
function plan(source, o, tools = root.S88Automation) {
  return o?.midi || o?.musicxml || o?.mxl ? notePlan(source,o,tools) : prepare(source,o,tools);
}
async function notePlan(source,o,tools) {
  await root.S88Later?.sure();
  for (const [name,file] of [['S88TuningLine','music/tuning-line'],['S88Octave','music/octave'],
    ['S88Lock','doc/lock'],['S88Heard','doc/heard']]) {
    if (root[name]) continue;
    if (typeof document==='undefined') return {error:'Missing pitch reader '+name};
    await loadExportFiles('os/'+file+'.js');
    if (!root[name]) return {error:'Missing pitch reader '+name};
  }
  return prepare(source,o,tools);
}
function prepare(source,o,tools) {
  const opts = Object.assign({}, DEFAULTS, o), r = rangeOf(source, opts);
  if (r.error) return r;
  if (!opts.mix && !opts.stems && !opts.midi && !opts.musicxml && !opts.mxl) return { error: NONE };
  if (!root.S88Export.FORMATS[opts.format]) return { error: 'The formats are 16, 24 and 32f.' };
  if (![44100, 48000, 96000].includes(opts.rate)) return { error: 'The rates are 44.1, 48 and 96 kHz.' };
  // (lanes on the knobs of a track's instrument: the song as they leave it at the start, and what they send after)
  const hosted = M.hosts && tools ? M.hosts.automation(source, r.from, r.to, tools.place) : { song: source, auto: [] };
  const song = JSON.parse(M.songForEngine ? M.songForEngine(hosted.song) : JSON.stringify(hosted.song)), map = M.tempoMap(song), steps = songBars(song) * 16;
  const times = Float64Array.from({ length: steps + 1 }, (_, i) => map ? i === steps ? map.secs : map.at(i) : i * 15 / (song.bpm || 120));
  const secs = times[r.to * 16] - times[r.from * 16], most = opts.mix || opts.stems ? tooLong(secs, opts) : null;
  if (most) return { error: 'These bars last ' + length(secs) + '. A WAV file holds ' + length(most) + ' at this rate and depth. Choose fewer bars, or a faster tempo.' };
  const m = song.meter || {}, den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  // Phonemes are for the engine. Keep the section choices for the score
  // reader used by both MIDI and MusicXML, including in the worker.
  /** @type {Song} */
  const written = hosted.song;
  const singing = (opts.midi || opts.musicxml || opts.mxl) ? written.sections.map((_, k) =>
    written.tracks.map((_, t) => M.vowelAt(written, t, k))) : undefined;
  const wantWritten = opts.musicxml === 'written' || opts.musicxml === 'mxl' || !!opts.mxl;
  // The engine copy omits the page. Keep its bar map and the stroke
  // boundaries for engraving separately from the audio render.
  const ink=wantWritten && hosted.song.tracks.map(tr=>tr.chalk ?
    tr.patterns.map(p=>p.chalk?.strokes) : null);
  const scoreMeta = (opts.musicxml || opts.mxl) && hosted.song.score ? JSON.parse(JSON.stringify(hosted.song.score)) : undefined;
  return { song, ...(singing && singing.some(row => row.some(v => v !== 'WORDS')) ? { singing } : {}), name: (song.name || 'Untitled') + (r.name ? ' ' + r.name : ''), rate: opts.rate, format: opts.format, bext: !!opts.bext, times, from: r.from * 16, to: r.to * 16, tail: opts.tail,
    mix: !!opts.mix, stems: !!opts.stems, stemsThroughMaster: !!opts.stemsThroughMaster, midi: opts.midi || '', musicxml: opts.musicxml || '', mxl: !!opts.mxl, split: !!opts.split, ...(scoreMeta ? { scoreMeta } : {}), ...(ink && ink.some(Boolean) ? {ink:JSON.parse(JSON.stringify(ink))} : {}), meter: { num: Math.max(1, Math.min(32, Math.round(m.num) || 4)), den }, grown: (opts.midi || opts.musicxml || opts.mxl) && song.tracks && song.sections ? root.S88SubTypes?.bySection(song) : null,
    heard: (opts.midi || opts.musicxml || opts.mxl) && song.tracks && song.sections ? root.S88Heard.table(song) : null, auto: hosted.auto };
}

/** SMART MIX with ears: the song played through an engine of its own, off the page, and what to change
 * @param {any} opts SMART MIX's (its genre's profile, its target) @returns {Promise<any>} { ops, report } */
async function listen(opts = {}, signal = undefined) {
  if (!root.S88Web) return null; // (a script in node has no engine to hear it with: the levels are by the notes)
  const { song: other, ...own } = opts, of = typeof other === 'string' ? JSON.parse(other) : other || M.song; // (a song the band has made and the screen has not taken yet)
  const job = { song: JSON.parse(M.songForEngine ? M.songForEngine(of) : JSON.stringify(of)), opts: own };
  return listenWorker({ smart: job }, signal);
}

async function listenWorker(request, signal = undefined, progress = undefined) {
  const job = request.job || request.smart;
  const [, roms] = await Promise.all([carry(job, signal), root.S88Web.exportRoms(job.song)]);
  await root.S88Later?.sure();
  if (signal?.aborted) return null;
  if (!root.S88Web?.engineTag) throw Error('Reload Studio');
  const w = new Worker('export-worker.js' + root.S88Web.engineTag);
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
        // Either send each block to a scope, or meter in a second worker.
        const { port1, port2 } = new MessageChannel();
        if (typeof request.measure === 'function') {
          const block = request.measure;
          meter = { terminate: () => port1.close() };
          port1.onmessage = e => e.data ? block(...e.data) : ok(true);
        } else {
          meter = new Worker('reference-meter-worker.js');
          listenTo(meter);
          meter.postMessage({ rate: job.rate, port: port1 }, [port1]);
        }
        request.measure = port2;
        transfer.push(port2);
      }
      w.postMessage({ roms, ...request }, transfer);
    });
  } finally { w.terminate(); meter?.terminate(); }
}

const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
/** the takes the song plays and the samples of its own, from the engine and the page */
async function carry(job, signal = undefined, progress = undefined) {
  if (M.tableSnapshot) await M.tableSnapshot(job.song); // (the Tape Table's tape as worn as it is now)
  const ids = new Set(), tape = job.song.tapeTable && job.song.tapeTable.tape;
  if (tape) for (const id of [tape.media, tape.worn]) if (id > 0) ids.add(id);
  for (const t of job.song.tracks) if (t.mode === 4) for (const c of t.clips || []) if (c.media > 0) ids.add(c.media);
  for (const x of job.song.cubes || []) if (x && x.media > 0) ids.add(x.media);
  for (const x of job.song.loops || []) if (x) for (const id of [x.media, x.firstMedia, x.latestMedia]) if (id > 0) ids.add(id);
  // Never ask the playing worklet to encode long takes as JSON for the meter.
  const binary = new Set();
  if (signal && root.S88Web?.takePart && root.S88Takes) {
    await root.S88Takes.have(ids);
    const total=[...ids].reduce((n,id)=>n+(root.S88Takes.info(id)?.frames||0),0);
    let frames=0;
    job.parts = [];
    for (const id of ids) {
      signal.throwIfAborted();
      const t = root.S88Takes.info(id);
      if (t?.kind !== 'AUDIO') continue;
      if (t.away) {
        const {name, rate, bpm, pack, frames: length} = t;
        job.parts.push({id, data:new Float32Array(), meta:{away:1, name, rate, bpm, pack, frames:length}});
        binary.add(id);
        frames += length;
        continue;
      }
      await root.S88Takes.read(id, (data, at) => {
        signal.throwIfAborted();
        frames+=data.length/2;
        if(total) progress?.(Math.min(1,frames/total));
        job.parts.push({ id, data, meta: { name: t.name, rate: t.rate, bpm: t.bpm,
          pack: t.pack, mono: t.mono, more: +!!at, open: +(at + data.length / 2 < t.frames) } });
      });
      binary.add(id);
    }
  }
  const remaining = [...ids].filter(id => !binary.has(id));
  job.media = remaining.length && M.audioOut ? await M.audioOut(remaining) : [];
  const got = new Set(job.media.map(x => x.id)), lost = remaining.filter(id => !got.has(id));
  if (lost.length) throw new Error('A recording this song plays is not here (take ' + lost.join(', ') + ').');
  job.samples = (M.samples || []).filter(s => s && s.user && s.data).map(s => ({ name: s.name, rate: s.rate || 44100, channels:s.right?2:1, wrap:s.loop===0,
    ...(s.right ? {frames:s.data.length, stereo:stereoParts(s)} :
      {pcm:b64(new Uint8Array(s.data.buffer,s.data.byteOffset,s.data.byteLength))}),
    zone: s.group && !/^U[0-9]+$/.test(s.group) ? { group: s.group, root: s.root, lo: s.lo, hi: s.hi, vel: s.vel, rr: s.rr, tune: s.tune, loop: s.loop != null && s.loop >= 0 ? [s.loop, s.loopEnd] : null } : null }));
}

// Sampler stores signed 16-bit PCM. Pass the worker the stored levels,
// without normalizing the sample a second time.
const sampleBlock = 32768;
/** @param {Sample} s */
function stereoParts(s) {
  /** @type {string[]} */
  const parts=[];
  if(!s.data || !s.right) return parts;
  for(let at=0;at<s.data.length;at+=sampleBlock) {
    const out=new Int16Array(2*Math.min(sampleBlock,s.data.length-at));
    for(let j=0;j<out.length/2;j++) {
      out[j*2]=Math.round(32767*(s.data[at+j]??0));
      out[j*2+1]=Math.round(32767*(s.right[at+j]??0));
    }
    parts.push(b64(new Uint8Array(out.buffer)));
  }
  return parts;
}

// One peak for the two channels, as in Bank::addSample. Read the Blob
// twice so even a long print needs only one block of float PCM here.
/** @param {Blob} data @param {{ rate: number; name: string; wrap?: boolean }} job @param {AbortSignal} signal @param {(p: number) => void} progress */
async function toSampler(data,job,signal,progress) {
  const frames=data.size/8, block=sampleBlock*8;
  let peak=0;
  for(let i=0;i<data.size;i+=block) {
    signal.throwIfAborted();
    const x=new Float32Array(await data.slice(i,i+block).arrayBuffer());
    for(const v of x) peak=Math.max(peak,Math.abs(v));
  }
  const sample=await M.putStereo(frames,job.rate,job.name,!!job.wrap,async (at,n)=>{
    const x=new Float32Array(await data.slice(at*8,(at+n)*8).arrayBuffer());
    progress(.94+.06*(at+n)/frames);
    return Int16Array.from(x,v=>Math.sign(v)*Math.round(Math.abs(v)/(peak||1)*.95*32767));
  },signal);
  return {sample};
}

// Common transport for a file or a take. The node host supplies the
// same worker entry point in-process.
/** @param {{ song: Song; parts?: { data: Float32Array }[]; printDelay?: number }} job @param {{ progress?: (p: number) => void }} io @param {{ signal: AbortSignal }} handle */
async function renderJob(job, io, handle) {
  await root.S88Later?.sure();
  const signal=handle.signal;
  if(signal.aborted) return null;
  const report=io.progress;
  try { await carry(job,signal,(/** @type {number} */ p)=>report?.(.05*p)); }
  catch(e) { if(signal.aborted) return null; throw e; }
  if(signal.aborted) return null;
  io={...io,progress:(/** @type {number} */ p)=>report?.(.05+.95*p)};
  if (root.S88App?.renderOffline) return root.S88App.renderOffline(job,io,signal);
  if (!root.S88Web?.exportRoms) throw Error('Open the song in the browser to render its audio');
  const roms = await root.S88Web.exportRoms(job.song);
  if (signal.aborted) return null;
  await root.S88Later?.sure();
  if (signal.aborted) return null;
  if (!root.S88Web?.engineTag) throw Error('Reload Studio');
  const worker = new Worker('export-worker.js' + root.S88Web.engineTag);
  try {
    return await new Promise((ok,no) => {
      worker.onmessage = e => {
        const d = e.data;
        if (d.progress != null) io.progress?.(d.progress);
        else if (d.done) { job.printDelay=d.delay; ok(d.done); }
        else if (d.stopped) ok(null);
        else no(new Error(d.error));
      };
      worker.onerror = e => no(new Error(e.message || 'The export stopped'));
      signal.addEventListener('abort',()=>ok(null),{once:true});
      worker.postMessage({roms,job},[...new Set((job.parts||[]).map(p=>p.data.buffer))]);
    });
  } finally { worker.terminate(); }
}
/** @param {Song} source @param {number} t @param {number} from @param {number} to @param {PrintTakeOptions} [o] */
async function printTake(source,t,from,to,o = {}) {
  const rate = Math.min(o.rate || M.sampleRate(), o.sampler ? 48000 : 96000);
  const job = plan(source,{ format:o.format || '32f', tail:o.tail ?? 30, stems:o.stems,
    rate:[44100,48000,96000].includes(rate) ? rate : 48000 });
  if (job.error) throw new Error(job.error);
  // Start at zero so notes, automation, sidechains and effects have their
  // actual history. Skip only at the output after compensating latency.
  const at = root.S88Clips.clock(source,M.tempoMap(source)).secs;
  job.skipFrames = Math.round(at((from-1)*16)*job.rate);
  job.stopFrame = Math.round(at(to*16)*job.rate);
  if (job.stopFrame <= job.skipFrames) throw Error('Choose a longer range');
  job.to = to*16;
  job.name = o.name || source.tracks[t]?.name || source.name;
  job.raw = o.raw;
  job.preMaster = o.preMaster;
  job.fixed = o.fixed;
  job.wrap = o.wrap;
  job.pcm = !o.file;
  if (!o.master) {
    job.printTrack = t;
    if (o.bus != null) job.outputs = {bus:o.bus};
    else if (source.tracks[t]?.host && M.hosts) job.outputs = M.hosts.printOutputs(M.playFrozen(source),t);
  }
  const signal=o.io?.signal||new AbortController().signal;
  const progress=(/** @type {number} */ p)=>o.io?.progress?.(p);
  const data = await renderJob(job, {progress:(/** @type {number} */ p)=>progress(.94*p)}, {signal});
  if (!data || signal.aborted) return false;
  o.delay?.(job.printDelay || 0);
  if (data.left?.length) {
    if (o.left) o.left.push(...data.left);
    else root.S88Host?.say(data.left.join('. '));
  }
  if (o.bytes) return data.blob;
  if (o.file) return deliver(data);
  if (o.measure) {
    const meter=root.S88App.referenceMath.meter(job.rate);
    let peak=0;
    for(let i=0;i<data.size;i+=524288) {
      const x=new Float32Array(await data.slice(i,i+524288).arrayBuffer());
      const l=new Float32Array(x.length/2),r=new Float32Array(l.length);
      for(let j=0;j<l.length;j++) {
        l[j]=x[j*2]??0; r[j]=x[j*2+1]??0;
        peak=Math.max(peak,Math.abs(l[j]??0),Math.abs(r[j]??0));
      }
      meter.push(l,r);
    }
    return {...meter.finish(),peak:20*Math.log10(peak)};
  }
  if (o.sampler) return toSampler(data,job,signal,progress);
  const size = 65536 * 8, meta = { name:job.name, rate:job.rate, bpm:source.bpm };
  if (root.S88Takes) {
    await root.S88Takes.ready();
    return root.S88Takes.put(0,meta,data.size/8,async (/** @type {number} */ k) => {
      signal.throwIfAborted();
      progress(.94+.06*k*size/data.size);
      return new Float32Array(await data.slice(k*size,(k+1)*size).arrayBuffer());
    });
  }
  let id = 0;
  for (let i = 0; i < data.size; i += size) {
    signal.throwIfAborted();
    const pcm = b64(new Uint8Array(await data.slice(i,i+size).arrayBuffer()));
    id = await M.call('audioPut',id,{ ...meta, more:+!!i, open:+(i+size<data.size) },pcm);
    if (!(id > 0)) return false;
  }
  await M.refreshTakes();
  return id;
}
if (root.S88App) {
  // The script page has the engine and the analysis worker, without the take library.
  root.S88App.listenTake = async (id,sensitivity=50) => {
    if (root.S88Takes) return root.S88Takes.heard(id,sensitivity);
    const t = M.takes.find(t=>t.id===id);
    if (!t) throw Error('Take not found');
    const x = new Float32Array(Math.min(t.frames,t.rate*1200));
    for (let i=0;i<x.length;i+=65536) {
      const data = await M.call('audioPcm',id,i,Math.min(i+65536,x.length));
      const pair = new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
      for (let j=0;j<pair.length;j+=2) {
        const p0 = pair[j]??0, p1 = pair[j+1]??0, v = (p0+p1)*.5;
        x[i+j/2] = Math.abs(v)>5e-8 ? v : p0;
      }
    }
    if (root.S88ClipAnalysis) return root.S88ClipAnalysis.all(x,t.rate,sensitivity);
    await root.S88Later?.sure();
    const worker = new Worker('clip-analysis.js');
    try {
      return await new Promise((ok,no)=>{
        worker.onmessage=e=>e.data.error?no(Error(e.data.error)):ok(e.data);
        worker.onerror=e=>no(Error(e.message));
        worker.postMessage({x,rate:t.rate,sensitivity},[x.buffer]);
      });
    } finally { worker.terminate(); }
  };
  root.S88App.printTake = printTake;
  root.S88App.measureMix = (source, signal, progress) => {
    const job = plan(source, { format: '32f' });
    if (job.error) throw new Error(job.error);
    return listenWorker({ job, measure: true }, signal, progress);
  };
}

/** @param {{ blob: Blob; name: string }} file */
async function deliver({blob,name}) {
  if (M.plugin || root.__S88_APP__) return (await root.S88L.exportFile(name,new Uint8Array(await blob.arrayBuffer()),blob.type)).ok;
  if (root.S88App?.renderOffline)
    return root.S88Host.download(name,new Uint8Array(await blob.arrayBuffer()),blob.type);
  save(blob,name);
  return true;
}
function save(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** the options whole: the mix when no file is named @param {any} o */
const fill = o => ({ ...DEFAULTS, ...o, mix: o.mix == null ? !o.stems && !o.midi && !o.musicxml && !o.mxl && !o.video && !projects(o).length : o.mix });
/** the projects for other programs that are asked for @param {any} o */
const projects = o => [o.als && { f: exportAls, at: 0.85, say: 'export-stage-building-als-set' }, o.dawproject && { f: exportDawProject, at: 0.92, say: 'export-stage-building-dawproject' }, o.abl && { f: exportAbl, at: 0.96, say: 'export-stage-building-abl-set' }].filter(Boolean), sounds = x => !!(x.mix || x.stems || x.midi || x.musicxml || x.mxl);
/** all that was asked for: the sound and the notes, the video, then the projects. The last file made is given back, and all of them in
 * `made`; null when it was stopped before the first. how.progress is told how far it is, and what it is doing */
const make = (o, how = {}) => held(async handle => {
  const made = [], signal = handle.signal, say = (p, words) => how.progress?.(p, words), notes = !!(o.midi || o.musicxml || o.mxl), part = (o.mix || o.stems || notes) && o.video ? 0.4 : 1;
  const done = () => made.length ? { ...made[made.length - 1], made } : null, add = x => { if (x) made.push(x); return !!x && !signal.aborted; };
  await root.S88App?.yardStand?.sure(); if (signal.aborted) return null;
  const tell = p => say(p * part, msg('export-stage-making-the-sound')), app = root.S88App?.appSound, host = !root.S88Web?.exportRoms && !root.S88App?.renderOffline && app?.can() && (o.mix || o.stems); // (the app makes the sound itself, where the page has no engine to)
  if (host && !add(await app.make(o, tell, signal))) return done();
  if ((host ? notes : sounds(o)) && !add(await render(host ? { ...o, mix: false, stems: false } : o, { ...how, progress: tell }, handle))) return done();
  if (o.video) {
    await loadExportFiles('video-export.js'); if (signal.aborted) return done();
    const bars = o.range === 'song' ? { from: 0, to: songBars(M.song) } : rangeBars(o), sound = (x, progress) => render(x, { keep: true, progress }, handle);
    if (!add(await root.S88VideoExport.make(o, bars, sound, (p, words) => say(part === 1 ? p : part + p * (1 - part), words), signal))) return done();
  }
  for (const x of projects(o)) { say(x.at, msg(x.say)); if (!add(await x.f(o, how))) break; }
  return done();
});
/** what is exported: the song without a room that is only looked at (ui/os/doc/store.js) */
const songOut = () => { const s = root.S88App?.audition?.exportSong() ?? root.S88Doc.own(); return root.S88App?.yardStand?.out(s) ?? s; }; // (and with the yard where it stands on a track)
/** why it could not be made, before any work */
const check = o => { const x = fill(o), r = rangeOf(songOut(), x); return r.error ? r : !sounds(x) && !x.video && !projects(x).length ? { error: NONE } : x.video && !root.S88Surface?.page?.g?.X?.videoMods ? { error: msg('export-the-video-did-not-load') } : !root.S88Export.FORMATS[x.format] ? { error: 'The formats are 16, 24 and 32f.' } : ![44100, 48000, 96000].includes(x.rate) ? { error: 'The rates are 44.1, 48 and 96 kHz.' } : (x.midi && !WAYS.includes(x.midi)) || (x.musicxml && !XML_WAYS.includes(x.musicxml)) ? { error: 'The notes are played or written.' } : {}; };
let io = {};
/** the command song.export, with what the page wants told as it goes: { line, name?, error? } @param {any} o @param {any} [how] { progress } */
const ask = async (o, how) => { const no = busy ? 'An export is already running.' : check(o).error; if (no) return { error: no, line: 'Not exported. ' + no }; io = how || {}; try { return await root.S88C.exec('song.export', o); } catch (e) { return { error: String(e?.message || e), line: 'Not exported. ' + (e?.message || e) }; } finally { io = {}; } };
let busy = null; // { stop }
/** one export at a time, which stop() gives up @template T @param {(handle: AbortController) => Promise<T>} work @returns {Promise<T>} */
async function held(work) {
  if (busy) throw new Error('An export is already running.');
  const handle = new AbortController();
  busy = { stop: () => handle.abort() };
  try { return await work(handle); } finally { busy = null; }
}
const stop = () => { if (busy) busy.stop(); };
/** Renders and hands the file over. Resolves to what was made, or null when stopped; throws with the reason
 * @param {any} o @param {{progress?:(p:number)=>void, keep?:boolean}} [io] keep: the file is returned, not saved */
const run = (o, io = {}) => held(handle => render(o, io, handle));
/** @param {any} o @param {{progress?:(p:number)=>void, keep?:boolean}} io @param {AbortController} handle @returns {Promise<any>} */
async function render(o, io, handle) {
  const job = await plan(songOut(),o);
  if (handle.signal.aborted) return null;
  if (job.error) throw new Error(job.error);
  const sound = job.mix || job.stems || job.midi === 'played' || job.musicxml === 'played';
  if (sound && !root.S88App?.renderOffline && !(root.S88Web && root.S88Web.exportRoms)) throw new Error('Only the notes as written can be exported here. In a plugin, the host records the sound.');
  let done;
  if (!job.midi && !job.musicxml && !job.mxl) await root.S88Later?.sure();
  if (!sound) {
    const scoreScripts = [['gm-table', 'S88GmTable'], ['note-score', 'S88Score'], ['midi-file', 'S88MidiFile'], ['zip', 'S88Zip'], ['score-marks', 'S88ScoreMarks'], ['musicxml', 'S88MusicXml']];
    for (const [f, key] of scoreScripts) if (!(key in root)) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'os/doc/' + f + '.js'; s.onload = ok; s.onerror = () => no(new Error('The page could not load what writes notes')); document.head.append(s); });
    const X = root.S88Export, name = X.safe(job.name), notes = X.noteFiles(job);
    done = X.packed({ name, files: [], stems: null, notes: notes.files, left: notes.left, seconds: job.times[job.to] - job.times[job.from], took: 0, rate: job.rate, format: job.format }, job);
  } else {
    done = await renderJob(job, io, handle);
  }
  if(handle.signal.aborted) return null;
  if (done && !io.keep) await deliver(done);
  return done;
}
const size = b => b < 1e5 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const says = r => r ? r.name + ', ' + size(r.blob.size) + (r.took ? ', made in ' + r.took.toFixed(1) + ' s' : '') + (r.over ? '. ' + r.over + ' samples were past full scale: lower the master, or use 32-bit' : '') + (r.left?.length ? '. '+r.left.join('. ') : '') + (r.missing ? '. ' + msg('export-some-of-its-pictures-did-not') : '') : 'Export stopped.';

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
    else if (x === 'musicxml') { o.musicxml = 'played'; if (XML_WAYS.includes(next)) { o.musicxml = next; ++i; } }
    else if (x === 'mxl') o.mxl = true;
    else if (x === 'split') o.split = true;
    else if (x === 'all') { o.mix = o.stems = true; o.midi = o.midi || 'played'; }
    else if (x === '16' || x === '24' || x === '32f' || x === '32') o.format = x === '32' ? '32f' : x;
    else if (x === '44.1' || x === '44100' || x === '48' || x === '48000' || x === '96' || x === '96000') o.rate = Number(x) < 1000 ? Number(x) * 1000 : Number(x);
    else if (x === 'loop') o.range = 'loop';
    else if (x === 'section' && num(next, 0) > 0) { o.range = 'section ' + next; ++i; }
    else if (x === 'bars' && /^\d+-\d+$/.test(next || '')) { o.range = 'bars'; [o.from, o.to] = next.split('-').map(Number); ++i; }
    else if (x === 'tail' && num(next, -1) >= 0) { o.tail = Math.min(60, Number(next)); ++i; }
    else return { error: 'Usage: ' + USAGE };
  }
  if (!o.stems && !o.midi && !o.musicxml && !o.mxl) o.mix = true;
  return { o };
}

// ======================================================================= the dialog
let dlg = null;
const isOpen = () => !!dlg;
function close() { if (dlg) { const d = dlg; dlg = null; if (busy) root.S88C.exec('song.exportStop'); d.close(); d.remove(); if (root.S88SplHome) root.S88SplHome.render(); } }
function open() {
  if (dlg) return;
  const s = songOut(), all = songBars(M.txPlayed?.(s) || s), l = loopNow(), web = !!(root.S88Web && root.S88Web.exportRoms);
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
      ${pick('midi', 'MIDI', [['', 'None'], ['played', 'As played'], ['written', 'As written']])}
      <p class="note" data-midi></p></fieldset>
    <fieldset><legend>Range</legend>
      ${pick('range', 'Bars', [['song', 'Whole song'], ...(l ? [['loop', 'Loop, bars ' + (l.from + 1) + ' to ' + l.to]] : []), ...(s.sections || []).map((x, k) => ['section ' + (k + 1), 'Section ' + (k + 1)]), ['bars', 'From and to']])}
      <label data-bars>From<input type="number" name="from" min="1" max="${all}" step="1"></label>
      <label data-bars>To<input type="number" name="to" min="1" max="${all}" step="1"></label>
      ${pick('tail', 'Tail', [['0', 'None'], ['10', 'Until silent, 10 s at most'], ['30', 'Until silent, 30 s at most']])}</fieldset>
    <fieldset data-sound><legend>Sound</legend>
      ${pick('format', 'Bits', [['16', '16, dithered'], ['24', '24'], ['32f', '32, floating point']])}
      ${pick('rate', 'Rate', [['44100', '44.1 kHz'], ['48000', '48 kHz'], ['96000', '96 kHz']])}</fieldset>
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
    if (!busy) { const r = rangeOf(s, x); out.textContent = r.error || (sound || x.midi ? '' : 'Choose at least one of mix, stems and MIDI.'); go.disabled = !!out.textContent; }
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
  await root.S88Later?.sure();
  for (const f of files) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => no(new Error(f + ' did not load')); document.head.append(s); });
}
const rangeBars = o => { const r = rangeOf(songOut(), Object.assign({}, DEFAULTS, o || {})); if (r.error || r.from==null) throw new Error(r.error); return { from: r.from, to: r.to }; };
// Render only tracks that need a file. Leave fader moves in the project.
function setOptions(/** @type {{devices?:string,pluginFormat?:string,rate?:number}} */ o, /** @type {Song} */ song, /** @type {{from:number,to:number}} */ bars) {
  const rate=o.rate || 48000;
  return {...bars,devices:o.devices || 'plugins',pluginFormat:o.pluginFormat || 'vst3',
    async render(/** @type {number} */ track, /** @type {boolean} */ raw, /** @type {number|undefined} */ bus=undefined) {
      const tracks=song.tracks.map((tr,i)=>i===track?{...tr,level:100,pan:0,mute:0,solo:0}:tr);
      const automation=song.automation?.filter(l=>l.target.track!==track || !['level','pan'].includes(l.target.param));
      /** @type {string[]} */
      const left=[];
      const blob=await printTake({...song,tracks,automation},track,bars.from+1,bars.to,{rate,raw,bus,tail:0,file:true,bytes:true,left,format:'32f'});
      if (!(blob instanceof Blob)) throw Error('Could not render track '+(track+1));
      const bytes=new Uint8Array(await blob.arrayBuffer());
      return {track,bytes,left,name:'Track-'+(track+1)+'.wav',rate,frames:Math.round((bytes.length-44)/8),duration:(bars.to-bars.from)*4};
    }};
}
async function exportAls(o = {}, /** @type {{keep?:boolean}} */ io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/doc/zip.js','os/export/parts.js','os/export/plugins.js','os/export/donor.js', 'os/export/drumrack.js', 'os/export/fxrack.js', 'os/export/fxrack2.js', 'os/export/masterrack.js', 'os/export/als-devices.js', 'os/export/ring.js', 'os/export/als.js', 'os/export/s88-to-als.js');
  const song=songOut(), res=await root.S88ToAls.exportAls(song,{...setOptions(o,song,rb),all:true});
  let name=res.name, blob=new Blob([res.bytes],{type:'application/octet-stream'});
  if (res.audio.length || res.left.length) {
    const entries=[{name,data:res.bytes},...res.audio.map((/** @type {{name:string,bytes:Uint8Array}} */ a)=>({name:'audio/'+a.name,data:a.bytes}))];
    if (res.left.length) entries.push({name:'Report.txt',data:res.left.join('\n')});
    blob=new Blob([new Uint8Array(await Reflect.get(root,'S88Zip').writeAsync(entries))],{type:'application/zip'});
    name+='.zip';
  }
  if (!io.keep) save(blob,name);
  return {name,blob,left:res.left,tracks:res.tracks,clips:res.clips,sound:res.sound};
}
async function exportDawProject(o = {}, /** @type {{keep?:boolean}} */ io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/doc/zip.js','os/export/parts.js','os/export/plugins.js', 'os/export/ring.js', 'os/export/dawproject.js');
  const song=songOut(), res = await root.S88DawProject.exportProject(song,setOptions(o,song,rb));
  const blob = new Blob([res.bytes], { type: 'application/vnd.bitwig.dawproject' });
  if (!io.keep) save(blob, res.name);
  return { name:res.name, blob, left:res.left, entries:res.entries };

}
async function exportAbl(o = {}, io = {}) {
  const rb = rangeBars(o);
  await loadExportFiles('os/export/abl-donor.js', 'os/export/abl.js');
  const res = await root.S88Abl.exportAbl(songOut(), { from: rb.from, to: rb.to });
  const name = res.name + '.abl';
  const blob = new Blob([res.bytes], { type: 'application/json' });
  if (!io.keep) save(blob, name);
  return { name, blob, left: res.left || [] };
}

/** @type {any} */ (M).smartListen = listen; // (SMART MIX's ears, for the engine's calls: web-backend.js)
// song.export's hands: what it is asked for checked before it starts, and how it ended said when it has (it throws what stopped it). { progress, keep } are run's
if (root.S88App) root.S88App.exporter = { stop, busy: () => !!busy, plan: o => { const p = busy ? { error: 'An export is already running.' } : check(o); return { error: p.error }; },
  run: o => make(fill(o), io).then(r => ({ ...r, line: r ? r.made.map(says).join('. ') : says(r) })).then(r => { root.S88Host.say(r.line); return r; }) };
root.S88ExportPage = { listenWorker, listen, open, close, isOpen, plan, length, tooLong, ask, run, stop, says, command, USAGE };
})(window);
