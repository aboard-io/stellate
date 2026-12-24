// EXPORT in the Studio (docs/machine/export.md): the dialog, the commands, and the song made ready to render. The sound
// is made by export-core.js in a worker (export-worker.js), with an engine of its own. Defines window.S88ExportPage.
//   open() close() isOpen()          the dialog (SONG, Export; the address over=export)
//   plan(song, o) -> job             what to render, without its takes and samples (pure)
//   run(o, {progress}) -> Promise    renders and hands the file to the browser; stop() gives up
//   ask(o, {progress})             the command song.export, for the dialog and the pages: { line, name?, error? }
//   command(words) -> {o} | {error}  the REPL's words as options
(function (root) {
'use strict';
const M = root.S88, KEEP = 's88.export.v1';
const DEFAULTS = { mix: true, stems: false, midi: '', format: '24', rate: 48000, range: 'song', tail: 10 };
const num = (v, or) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : or);
const barsOf = sec => (sec.bars || 4) * (sec.repeat || 1);
const songBars = s => (s.sections || []).reduce((a, x) => a + barsOf(x), 0);
const loopNow = () => { const u = root.S88SplHome && root.S88SplHome.ui; return u && u.loop ? { from: Math.floor(u.loop.start_bar), to: Math.max(Math.floor(u.loop.start_bar) + 1, Math.ceil(u.loop.end_bar)) } : null; };

/** the range asked for, in bars [from, to), or why there is none */
function rangeOf(s, o) {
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

/** The Studio's automation, which the page applies as the song plays, as commands at their places: every quarter of a
 * sixteenth where a value changes. The song itself gets the values it starts with. tools: { eval, params, engineParam } */
function automation(s, from, to, tools) {
  const out = [];
  if (!tools) return out;
  for (const lane of s.automation || []) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target || String(lane.target.param).startsWith('host:')) continue; // (host: S88Hosts.automation)
    const { module: mod = '', param: pid = 'cutoff', track = 0, pad } = lane.target, k = Math.max(0, Math.min(3, lane.target.k | 0)), tr = s.tracks[track | 0];
    const def = tools.params.find(x => x.id === pid) || { lo: 0, hi: 127 }, lo = lane.target.lo ?? def.lo, hi = lane.target.hi ?? def.hi;
    let path = null, index = -1;
    if (mod === 'master') { if (pid === 'master') path = ['master']; else { s.mix = Object.assign(M.MIX_DEFAULTS(), s.mix); path = ['mix', pid]; } }
    else if (mod === 'bus') { if (!s.groups || !s.groups[k]) continue; path = ['groups', k, pid === 'bus_pan' ? 'pan' : 'level']; }
    else if (mod === 'send') { if (!s.fx || !s.fx[k]) continue; path = ['fx', k, pid === 'send_feed' ? 'feed' : 'ret']; }
    else if (!tr) continue;
    else if (tr.mode === 3 && pad != null && pad >= 0 && pad < 16 && def.padPath) path = ['tracks', track, 'kit', pad | 0, ...def.padPath];
    else if (tr.mode !== 3 && def.opPath) path = ['tracks', track, 'patch', ...def.opPath];
    else if ((index = tools.engineParam(track | 0, pid)) < 0) continue;
    const half = mod === 'master' && (pid === 'gain' || pid === 'ceiling') ? 2 : 1;
    let was = null;
    for (let q = from * 64; q < to * 64; ++q) {
      const n = tools.eval(lane, q / 64);
      if (n == null) break;
      const v = Math.round((lo + n * (hi - lo)) * half) / half;
      if (v === was) continue;
      if (path && was === null) { let at = s, ok = true; for (const key of path.slice(0, -1)) { if (at[key] == null) { ok = false; break; } at = at[key]; } if (!ok) break; at[path[path.length - 1]] = v; }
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
  if (!opts.mix && !opts.stems && !opts.midi) return { error: 'Choose at least one of mix, stems and MIDI.' };
  if (!root.S88Export.FORMATS[opts.format]) return { error: 'The formats are 16, 24 and 32f.' };
  if (![44100, 48000, 96000].includes(opts.rate)) return { error: 'The rates are 44.1, 48 and 96 kHz.' };
  // (lanes on the knobs of a track's instrument: the song as they leave it at the start, and what they send after)
  const hosted = M.hosts && tools ? M.hosts.automation(source, r.from, r.to, tools.eval) : { song: source, auto: [] };
  const song = JSON.parse(M.songForEngine ? M.songForEngine(hosted.song) : JSON.stringify(hosted.song)), map = M.tempoMap(song), steps = songBars(song) * 16;
  const times = Float64Array.from({ length: steps + 1 }, (_, i) => map ? i === steps ? map.secs : map.at(i) : i * 15 / (song.bpm || 120));
  const m = song.meter || {}, den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  return { song, name: (song.name || 'Untitled') + (r.name ? ' ' + r.name : ''), rate: opts.rate, format: opts.format, times, from: r.from * 16, to: r.to * 16, tail: opts.tail,
    mix: !!opts.mix, stems: !!opts.stems, midi: opts.midi || '', meter: { num: Math.max(1, Math.min(32, Math.round(m.num) || 4)), den }, grown: opts.midi === 'written' ? grown(song) : null, auto: hosted.auto.concat(automation(song, r.from, r.to, tools)).sort((a, b) => a[0] - b[0]) };
}

/** SMART MIX with ears: the song played through an engine of its own, off the page, and what to change
 * @param {any} opts SMART MIX's (its genre's profile, its target) @returns {Promise<any>} { ops, report } */
async function listen(opts = {}) {
  const job = { song: JSON.parse(M.songForEngine ? M.songForEngine(M.song) : JSON.stringify(M.song)), opts };
  await carry(job);
  const roms = await root.S88Web.exportRoms(), w = new Worker('export-worker.js');
  try {
    return await new Promise((ok, no) => {
      w.onmessage = e => { if (e.data.done) ok(e.data.done); else no(new Error(e.data.error)); };
      w.onerror = e => no(new Error(e.message || 'the listening stopped'));
      w.postMessage({ roms, smart: job });
    });
  } finally { w.terminate(); }
}

const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
/** the takes the song plays and the samples of its own, from the engine and the page */
async function carry(job) {
  if (M.tableSnapshot) await M.tableSnapshot(job.song); // (the Tape Table's tape as worn as it is now)
  const ids = new Set(), tape = job.song.tapeTable && job.song.tapeTable.tape;
  if (tape) for (const id of [tape.media, tape.worn]) if (id > 0) ids.add(id);
  for (const t of job.song.tracks) if (t.mode === 4) for (const c of t.clips || []) if (c.media > 0) ids.add(c.media);
  for (const x of job.song.cubes || []) if (x && x.media > 0) ids.add(x.media);
  for (const x of job.song.loops || []) if (x) for (const id of [x.media, x.firstMedia, x.latestMedia]) if (id > 0) ids.add(id);
  job.media = ids.size && M.audioOut ? await M.audioOut([...ids]) : [];
  const got = new Set(job.media.map(x => x.id)), lost = [...ids].filter(id => !got.has(id));
  if (lost.length) throw new Error('A recording this song plays is not here (take ' + lost.join(', ') + ').');
  job.samples = (M.samples || []).filter(s => s && s.user && s.data).map(s => ({ name: s.name, rate: s.rate || 44100, pcm: b64(new Uint8Array(s.data.buffer, s.data.byteOffset, s.data.byteLength)),
    zone: s.group && !/^U[0-9]+$/.test(s.group) ? { group: s.group, root: s.root, lo: s.lo, hi: s.hi, vel: s.vel, rr: s.rr, tune: s.tune, loop: s.loop != null && s.loop >= 0 ? [s.loop, s.loopEnd] : null } : null }));
}

function save(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** the options whole: the mix when no file is named @param {any} o */
const fill = o => ({ ...DEFAULTS, ...o, mix: o.mix == null ? !o.stems && !o.midi : o.mix });
/** why it could not be made, before any work */
const check = o => { const x = fill(o), r = rangeOf(M.song, x); return r.error ? r : !x.mix && !x.stems && !x.midi ? { error: 'Choose at least one of mix, stems and MIDI.' } : !root.S88Export.FORMATS[x.format] ? { error: 'The formats are 16, 24 and 32f.' } : ![44100, 48000, 96000].includes(x.rate) ? { error: 'The rates are 44.1, 48 and 96 kHz.' } : x.midi && !['played', 'written'].includes(x.midi) ? { error: 'The MIDI is played or written.' } : {}; };
let io = {};
/** the command song.export, with what the page wants told as it goes: { line, name?, error? } @param {any} o @param {any} [how] { progress } */
const ask = async (o, how) => { const no = busy ? 'An export is already running.' : check(o).error; if (no) return { error: no, line: 'Not exported. ' + no }; io = how || {}; try { return await root.S88C.exec('song.export', o); } finally { io = {}; } };
let busy = null; // { worker, stop }
const stop = () => { if (busy) busy.stop(); };
/** Renders and hands the file over. Resolves to what was made, or null when stopped; throws with the reason
 * @param {any} o @param {{progress?:(p:number)=>void, keep?:boolean}} [io] keep: the file is returned, not saved */
async function run(o, io = {}) {
  if (busy) throw new Error('An export is already running.');
  const job = plan(M.song, o);
  if (job.error) throw new Error(job.error);
  const sound = job.mix || job.stems || job.midi === 'played';
  if (sound && !(root.S88Web && root.S88Web.exportRoms)) throw new Error('Only the MIDI as written can be exported here. In a plugin, the host records the sound.');
  let given = false, worker = null, end = () => {};
  busy = { stop: () => { given = true; if (worker) worker.postMessage({ stop: true }); else end(); } };
  try {
    let done;
    if (!sound) {
      const X = root.S88Export, midi = X.midiFile([{ name: X.safe(job.name), events: X.conductor(job.times, job.from, job.to, job.meter) }, ...X.midiFromSong(job.song, job.from, job.to, undefined, job.grown)]);
      done = X.packed({ name: X.safe(job.name), files: [], stems: null, midi, seconds: job.times[job.to] - job.times[job.from], took: 0 }, job);
    } else {
      await carry(job);
      const roms = await root.S88Web.exportRoms();
      if (given) return null;
      worker = new Worker('export-worker.js');
      done = await new Promise((ok, no) => {
        worker.onmessage = e => { const d = e.data; if (d.progress != null) { if (io.progress) io.progress(d.progress); } else if (d.done) ok(d.done); else if (d.stopped) ok(null); else no(new Error(d.error)); };
        worker.onerror = e => no(new Error(e.message || 'the export stopped'));
        worker.postMessage({ roms, job });
      });
    }
    if (done && !io.keep) save(done.blob, done.name);
    return done;
  } finally { if (worker) worker.terminate(); busy = null; }
}
const says = r => r ? r.name + ', ' + (r.blob.size / 1048576).toFixed(1) + ' MB' + (r.took ? ', made in ' + r.took.toFixed(1) + ' s' : '') + (r.over ? '. ' + r.over + ' samples were past full scale: lower the master, or use 32-bit' : '') : 'Export stopped.';

// ======================================================================= the words
const USAGE = 'export [mix] [stems] [midi | midi written] [all] [16|24|32f] [44.1|48|96] [section <n> | loop | bars <a>-<b>] [tail <seconds>] | export stop';
/** @param {string[]} words */
function command(words) {
  const o = { ...DEFAULTS, mix: false }, w = words.map(x => String(x).toLowerCase());
  for (let i = 0; i < w.length; ++i) {
    const x = w[i], next = w[i + 1];
    if (x === 'mix' || x === 'wav') o.mix = true;
    else if (x === 'stems') o.stems = true;
    else if (x === 'midi') { o.midi = 'played'; if (next === 'written' || next === 'played') { o.midi = next; ++i; } }
    else if (x === 'all') { o.mix = o.stems = true; o.midi = o.midi || 'played'; }
    else if (x === '16' || x === '24' || x === '32f' || x === '32') o.format = x === '32' ? '32f' : x;
    else if (x === '44.1' || x === '44100' || x === '48' || x === '48000' || x === '96' || x === '96000') o.rate = Number(x) < 1000 ? Number(x) * 1000 : Number(x);
    else if (x === 'loop') o.range = 'loop';
    else if (x === 'section' && num(next, 0) > 0) { o.range = 'section ' + next; ++i; }
    else if (x === 'bars' && /^\d+-\d+$/.test(next || '')) { o.range = 'bars'; [o.from, o.to] = next.split('-').map(Number); ++i; }
    else if (x === 'tail' && num(next, -1) >= 0) { o.tail = Math.min(60, Number(next)); ++i; }
    else return { error: 'Usage: ' + USAGE };
  }
  if (!o.stems && !o.midi) o.mix = true;
  return { o };
}

// ======================================================================= the dialog
let dlg = null;
const isOpen = () => !!dlg;
function close() { if (dlg) { const d = dlg; dlg = null; stop(); d.close(); d.remove(); if (root.S88SplHome) root.S88SplHome.render(); } }
function open() {
  if (dlg) return;
  const s = M.song, all = songBars(s), l = loopNow(), web = !!(root.S88Web && root.S88Web.exportRoms);
  let was = {}; try { was = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { /* none kept */ }
  const o = Object.assign({}, DEFAULTS, was, { range: 'song', from: 1, to: all });
  if (!web) Object.assign(o, { mix: false, stems: false, midi: 'written' });
  const d = dlg = document.createElement('dialog');
  d.className = 'studio-dialog sheet export-sheet'; d.setAttribute('aria-label', 'Export');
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
    q('[data-midi]').textContent = x.midi === 'played' ? 'Arpeggios, chords, swing and chance are in the notes.' : x.midi === 'written' ? 'The notes of the patterns, on the grid, before arpeggios and other changes.' : x.stems ? 'Each stem is after its fader. Together they are the mix before the master.' : '';
    if (!web) { E.mix.disabled = E.stems.disabled = true; E.midi.options[1].disabled = true; q('[data-midi]').textContent = 'In a plugin the host records the sound. The MIDI is as written.'; }
    q('[data-sound]').disabled = !sound; E.tail.disabled = !sound;
    if (!busy) { const r = rangeOf(s, x); out.textContent = r.error || (sound || x.midi ? '' : 'Choose at least one of mix, stems and MIDI.'); go.disabled = !!out.textContent; }
  };
  f.oninput = show;
  f.onsubmit = async e => {
    e.preventDefault();
    if (busy) { root.S88C.exec('song.exportStop'); return; }
    const x = read(); try { localStorage.setItem(KEEP, JSON.stringify({ mix: x.mix, stems: x.stems, midi: x.midi, tail: x.tail, format: x.format, rate: x.rate })); } catch (err) { /* not kept */ }
    bar.hidden = false; bar.value = 0; go.textContent = 'Stop'; out.textContent = 'Loading';
    d.querySelectorAll('fieldset').forEach(n => { n.disabled = true; });
    const { line } = await ask(x, { progress: p => { bar.value = p; out.textContent = Math.floor(p * 100) + '%'; } });
    bar.hidden = true; go.textContent = 'Export'; d.querySelectorAll('fieldset').forEach(n => { n.disabled = false; });
    show(); out.textContent = line; go.disabled = false;
  };
  q('[data-close]').onclick = close;
  d.oncancel = e => { e.preventDefault(); close(); };
  d.addEventListener('keydown', e => e.stopPropagation()); // (the Studio's keys are not the dialog's)
  document.body.append(d); show(); d.showModal(); E.mix.focus();
  if (root.S88SplHome) root.S88SplHome.render();
}

/** @type {any} */ (M).smartListen = listen; // (SMART MIX's ears, for the engine's calls: web-backend.js)
// song.export's hands: what it is asked for checked before it starts, and how it ended said when it has. { progress, keep } are run's
if (root.S88App) root.S88App.exporter = { stop, busy: () => !!busy, plan: o => { const p = busy ? { error: 'An export is already running.' } : check(o); return { error: p.error }; },
  run: o => run(fill(o), io).then(r => ({ ...r, line: says(r) }), e => ({ error: e && e.message || String(e), line: 'Not exported. ' + (e && e.message || e) })).then(r => { root.S88Host.say(r.line); return r; }) };
root.S88ExportPage = { listen, open, close, isOpen, plan, automation, ask, run, stop, says, command, USAGE };
})(window);
