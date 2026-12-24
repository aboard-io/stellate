// EXPORT, as a room: the song made into files. What: the whole song, each sound on its own, the notes (MIDI, MusicXML), the video. Which bars: the song
// drawn as its parts, pressed or dragged across. Sound: how it is written, how it ends, and the master it is finished with. Under
// them, how long and how big it will be, and one button. The sound and the notes are made by ui/export-page.js, off the page, with
// an engine of their own, so the song can be heard and changed meanwhile. The video is made here: that same sound, and the
// pictures (ui/video-engine.js) a frame at a time, through the browser's encoder (ui/os/host/encoder.js). Fills S88Rooms.made.export.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, choice } = P, KEEP = 's88.export.v1', FPS = 30, W = 1280, H = 720;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wait = ms => new Promise(ok => setTimeout(ok, ms)), BYTES = { 16: 2, 24: 3, '32f': 4 };
const time = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, big = b => b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' KB' : b < 1e9 ? (b / 1048576).toFixed(b < 1e7 ? 1 : 0) + ' MB' : (b / 1073741824).toFixed(1) + ' GB';
const PIC = { mix: '<path d="M4 30H12L17 12L25 48L33 6L41 52L48 20L53 36L58 30H68" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', stems: ['#b8740a', '#27855a', '#3566bf'].map((c, i) => `<path d="M6 ${12 + i * 18}H14L19 ${5 + i * 18}L26 ${19 + i * 18}L33 ${7 + i * 18}L39 ${17 + i * 18}L44 ${12 + i * 18}H66" fill="none" stroke="${c}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
  midi: '<path d="M6 48H22M22 34H36M36 20H48M48 34H66M36 48H52" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>', video: '<rect x="6" y="8" width="60" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M29 19L47 29L29 39Z" fill="currentColor"/>',
  als: '<path d="M10 10V48M22 10V48M34 10V48M46 14H64M46 26H64M46 38H64M46 48H64" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
  dawproject: '<rect x="8" y="10" width="56" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M18 22H42M18 30H54M18 38H34" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  move: '<rect x="10" y="12" width="52" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="24" r="3.5" fill="currentColor"/><circle cx="36" cy="24" r="3.5" fill="currentColor"/><circle cx="48" cy="24" r="3.5" fill="currentColor"/><circle cx="24" cy="35" r="3.5" fill="currentColor"/><circle cx="36" cy="35" r="3.5" fill="currentColor"/><circle cx="48" cy="35" r="3.5" fill="currentColor"/>' };
/** how loud each of 24 bands is, a third of an octave each from 50 Hz up: 0 to 255, for the things that draw the sound */
function bands(x) { const n = Math.min(1024, x.length), out = new Uint8Array(24); for (let b = 0; b < 24; b++) { const w = 2 * Math.PI * 50 * Math.pow(2, b / 3) / 48000, c = 2 * Math.cos(w); let p = 0, q = 0; for (let i = 0; i < n; i++) { const v = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + c * p - q; q = p; p = v; } const m = Math.sqrt(Math.max(0, p * p + q * q - c * p * q)) * 4 / n; out[b] = clamp(255 * (1 + Math.log10(Math.max(m, 1e-4)) / 3), 0, 255); } return out; }
let job = null; // (what is being made: kept past the room, so leaving it does not lose a long one)

window.S88Rooms.made.export = async (el, g) => {
  await window.S88Rooms.need('room-export.css'); const X = window.S88ExportPage, web = !!(window.S88Web && window.S88Web.exportRoms), S = () => M.song;
  const I18n = () => window.S88I18n, trT = (k, fb) => I18n() ? I18n().t(k) : fb;
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { /* (none) */ }
  const o = { mix: true, stems: false, stemsThroughMaster: false, bext: false, midi: '', as: 'midi', split: false, video: false, videoFormat: 'auto', als: false, dawproject: false, move: false, format: '24', rate: 48000, tail: 10, ...kept, from: 1, to: g.bars() }; if (!web) Object.assign(o, { mix: false, stems: false, video: false, midi: 'written' });
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ mix: o.mix, stems: o.stems, stemsThroughMaster: o.stemsThroughMaster, bext: o.bext, midi: o.midi, as: o.as, split: o.split, video: o.video, videoFormat: o.videoFormat, als: o.als, dawproject: o.dawproject, move: o.move, tail: o.tail, format: o.format, rate: o.rate })); } catch (e) { /* (not kept) */ } }, put = q => { Object.assign(o, q); keep(); paint(); };
  const what = h('section', { class: 'rcard ex-what' }), where = h('section', { class: 'rcard ex-where' }), sound = h('section', { class: 'rcard ex-sound' }), go = h('section', { class: 'rcard ex-go', 'aria-label': 'Make it' }), done = job && !job.busy ? job : null;
  el.append(h('div', { class: 'rbar' }, h('h2', null, trT('export.title', 'Export'))), h('div', { class: 'ex-page' }, what, where, h('div', { class: 'ex-pair' }, sound, go))); if (done) job = null;

  // ======================================================================= the range
  const all = () => g.bars(), whole = () => o.from <= 1 && o.to >= all(), secOf = () => S().sections.findIndex((x, k) => g.secStart(k) + 1 === o.from && g.secStart(k) + g.secBars(x) === o.to);
  const range = () => whole() ? { range: 'song' } : secOf() >= 0 ? { range: 'section ' + (secOf() + 1) } : { range: 'bars', from: o.from, to: o.to };
  const said = () => whole() ? 'The whole song' : secOf() >= 0 ? g.secName(secOf()) + ', bars ' + o.from + ' to ' + o.to : o.from === o.to ? 'Bar ' + o.from : 'Bars ' + o.from + ' to ' + o.to;
  /** seconds from the start of the song to a bar. The tempo may move, so the song's own map is asked */
  const secs = bar => { const m = M.tempoMap(S()); return m ? bar >= all() ? m.secs : m.at(bar * 16) : bar * 240 / (S().bpm || 120); };
  function strip() {
    const n = all(), box = h('div', { class: 'ex-strip', style: { '--a': (o.from - 1) / n, '--b': o.to / n } }), shade = h('i', { class: 'ex-in', 'aria-hidden': 'true' }), names = [];
    S().sections.forEach((x, k) => { const len = g.secBars(x), a = g.secStart(k); box.append(h('button', { type: 'button', class: k + 1 < S().sections.length && g.secName(k + 1) === g.secName(k) ? 'run' : '', style: { left: a / n * 100 + '%', width: len / n * 100 + '%' }, 'data-k': 'exs' + k, 'aria-pressed': String(o.from <= a + 1 && o.to >= a + len), 'aria-label': g.secName(k) + ', bars ' + (a + 1) + ' to ' + (a + len), title: g.secName(k), onclick: e => { if (e.detail === 0) put({ from: a + 1, to: a + len }); } }));
      // (a run of parts with one name says it once, over all of them)
      const nm = q => q < S().sections.length ? g.secName(q) : null; if (nm(k - 1 < 0 ? 1e9 : k - 1) === nm(k)) return; let run = len; for (let j = k + 1; nm(j) === nm(k); ++j) run += g.secBars(S().sections[j]); if (run / n * Math.min(1040, innerWidth - 52) >= nm(k).length * 7.2 + 9) names.push(h('span', { 'aria-hidden': 'true', style: { left: a / n * 100 + '%', width: run / n * 100 + '%' } }, nm(k))); });
    box.append(shade, ...names); const at = e => { const r = box.getBoundingClientRect(); return clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1); };
    // (pressed, a part. Dragged, the bars dragged over. The edges are pulled the same way)
    box.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const r = box.getBoundingClientRect(), x0 = e.clientX, b0 = at(e), near = q => Math.abs(e.clientX - r.left - q * r.width) < 9, edge = whole() ? 0 : near((o.from - 1) / n) ? 1 : near(o.to / n) ? 2 : 0; let moved = false; box.setPointerCapture(e.pointerId); P.dragging = true;
      box.onpointermove = q => { if (!moved && Math.abs(q.clientX - x0) < 5) return; moved = true; const b = at(q); if (edge === 1) o.from = Math.min(b + 1, o.to); else if (edge === 2) o.to = Math.max(b + 1, o.from); else { o.from = Math.min(b0, b) + 1; o.to = Math.max(b0, b) + 1; } box.style.setProperty('--a', (o.from - 1) / n); box.style.setProperty('--b', o.to / n); words(); };
      box.onpointerup = box.onpointercancel = () => { box.onpointermove = box.onpointerup = box.onpointercancel = null; P.dragging = false; if (!moved) { const k = S().sections.findIndex((x, i) => b0 < g.secStart(i) + g.secBars(x)); if (k >= 0) Object.assign(o, { from: g.secStart(k) + 1, to: g.secStart(k) + g.secBars(S().sections[k]) }); } paint(); }; });
    return box;
  }
  const num = (label, key, lo, hi) => h('label', null, label, h('input', { class: 'pl-in', type: 'number', min: lo, max: hi, value: o[key], 'data-k': 'ex' + key, onchange: e => { const v = clamp(Math.round(+e.target.value) || lo, 1, all()); put(key === 'from' ? { from: v, to: Math.max(v, o.to) } : { to: v, from: Math.min(v, o.from) }); } }));
  const label = h('b', { class: 'ex-said' }), sum = h('p', { class: 'ex-sum' }), words = () => { label.textContent = said(); sum.replaceChildren(...summary()); };

  // ======================================================================= how long and how big
  const files = () => [o.mix && 'the song', o.stems && (o.stemsThroughMaster ? 'mastered stems' : 'a file for each sound'), o.midi && 'the notes', o.video && 'a video', o.als && 'Ableton Live (.als)', o.dawproject && 'DAWproject', o.move && 'Ableton Move (.abl)'].filter(Boolean);
  function summary() {
    const f = files(); if (!f.length) return ['Choose what to make.']; const len = secs(o.to) - secs(o.from - 1), wav = len * o.rate * 2 * BYTES[o.format], used = S().tracks.length, size = (o.mix ? wav : 0) + (o.stems ? wav * used : 0) + (o.midi ? 2e4 : 0) + (o.video ? (len + Math.min(3, o.tail)) * 4e5 : 0) + (o.als ? 2e5 : 0) + (o.dawproject ? 3e4 : 0) + (o.move ? 15e4 : 0);
    const list = f.length > 1 ? f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1] : f[0]; return [h('b', null, time(len)), o.mix || o.stems || o.video ? (o.tail ? ' and the end ringing out' : '') : '', '. ' + list[0].toUpperCase() + list.slice(1) + '. ', size > 1e5 && !((o.midi || o.dawproject) && f.length === 1) ? 'About ' + big(size) + (o.stems && o.format !== '16' ? ', less where a sound is silent' : '') + '.' : ''].filter(Boolean); }

  // ======================================================================= making it
  async function start() {
    if (job && job.busy) return stop(); const f = files(); if (!f.length) return; const mine = job = { busy: true, p: 0, words: 'Getting ready', out: [], stop: false, tell: null, off: new AbortController() }; paint();
    const tell = (p, w) => { mine.p = p; if (w) mine.words = w; if (mine.tell) mine.tell(); }, r0 = { ...range(), format: o.format, rate: o.rate, tail: o.tail, bext: o.bext, stemsThroughMaster: o.stemsThroughMaster }, hasAudio = o.mix || o.stems || o.midi, other = async what => { const r = await X.ask({ ...r0, ...what }); if (r.error) throw new Error(r.error); mine.out.push(r); }, both = hasAudio && o.video ? 0.4 : 1;
    try {
      if (hasAudio) { const r = await X.ask({ ...r0, mix: o.mix, stems: o.stems, midi: o.as === 'xml' ? '' : o.midi, musicxml: o.as === 'midi' ? '' : o.midi, split: o.as !== 'xml' && o.split }, { progress: p => tell(p * both, 'Making the sound') }); if (r.error) throw new Error(r.error); if (r.name) mine.out.push(r); else mine.stop = true; }
      if (o.video && !mine.stop) { const r = await film(mine, r0, (p, w) => tell(both === 1 ? p : 0.4 + p * 0.6, w)); if (r) mine.out.push(r); else mine.stop = true; }
      if (o.als && !mine.stop) { tell(0.85, 'Building Ableton Live set'); await other({ als: true }); }
      if (o.dawproject && !mine.stop) { tell(0.92, 'Building DAWproject'); await other({ dawproject: true }); }
      if (o.move && !mine.stop) { tell(0.96, 'Building Ableton Move set'); await other({ abl: true }); }
    } catch (e) { mine.error = String(e && e.message || e); }
    mine.busy = false; if (mine.tell) mine.tell(true); else g.say(mine.error ? 'The export stopped: ' + mine.error : mine.out.length ? 'Saved ' + mine.out.map(x => x.name).join(' and ') : 'The export was stopped');
  }
  const stop = () => { if (!job) return; job.stop = true; job.off.abort(); if (C.when('song.exportStop')) C.exec('song.exportStop'); };
  /** the song's video with its sound: every frame drawn at the bar the sound is at, as fast as it can be */
  async function film(mine, r0, tell) {
    tell(0, 'Loading the video'); await window.S88Rooms.need('os/host/encoder.js'); g.X.videoMods(); for (let i = 0; i < 200 && !ready(); ++i) await wait(100); if (!ready()) throw new Error('the video did not load');
    const song = JSON.parse(JSON.stringify(S())), proj = JSON.parse(JSON.stringify(window.S88Video.project())), a = r0.range === 'song' ? 0 : o.from - 1, b = r0.range === 'song' ? all() : o.to, t0 = secs(a), at = Float64Array.from({ length: (b - a) * 4 + 1 }, (_, i) => barSecs(song, a + i / 4) - t0); // (as they are now, like the sound: the song can be changed meanwhile)
    const { blob, error, name: wav } = await X.ask({ ...r0, mix: true, stems: false, midi: '', format: '24', rate: 48000 }, { keep: true, progress: p => tell(p * 0.3, 'Making the sound') }); if (error) throw new Error(error); if (!blob || mine.stop) return null;
    const au = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await blob.arrayBuffer()), L = au.getChannelData(0), R = au.numberOfChannels > 1 ? au.getChannelData(1) : L, block = 48000 / FPS, n = Math.ceil(au.length / block), enc = await window.S88Host.encoder({ w: W, h: H, fps: FPS, rate: 48000, scale: 1, format: o.videoFormat || 'auto' }); if (enc.why) throw new Error(enc.why);
    const VE = window.S88VideoEngine, cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); cv.width = W; cv.height = H;
    const v = g.X.film, clock = x => barSecs(song, x); let q = 0, missing = false;
    const draw = async (k, bar, l, r) => { let e = 0; for (let i = 0; i < l.length; i += 4) e = Math.max(e, Math.abs(l[i]), Math.abs(r[i])); await VE.exactFrame(proj, { making: true, signal: mine.off.signal, reset: k === 0, secs: clock, selScene: 0, selObjId: '', scrubFrac: 0, syncPlayhead: true, playing: true, songBar: bar, previewTrans: null, lyrics: window.S88Video.lyrics(song, bar), audio: { cv: window.S88NewSchool.clock(song, bar), level: clamp(e, 0, 1), scope: l, bins: bands(l), bpm: song.bpm } }, cv); };
    v.on = true; // (the pictures have one clock. It is the film's until the film is done, so the drawer's stage waits)
    try {
      for (let i = 0; (missing = !proj.scenes.map(x => VE.sceneReady(x)).every(Boolean)) && i < 200; ++i) { if (mine.stop) return null; tell(0.3, 'Loading the pictures'); await wait(100); }
      for (let k = 0; k < n; ++k) { if (mine.stop) return null; const t = k / FPS; while (q < at.length - 2 && at[q + 1] <= t) q++; const bar = Math.min(b - 0.001, a + (q + clamp((t - at[q]) / (at[q + 1] - at[q] || 1), 0, 1)) / 4); const l = new Float32Array(block), r = new Float32Array(block); l.set(L.subarray(k * block, (k + 1) * block)); r.set(R.subarray(k * block, (k + 1) * block));
        await draw(k, bar, l, r); enc.frame(new Uint8Array(c.getImageData(0, 0, W, H).data.buffer), k); enc.audio(l, r); await enc.ready(); if (k % 10 === 0) tell(0.3 + 0.7 * k / n, 'Drawing the video'); }
      const out = await enc.end(n * 1000 / FPS), name = wav.replace(/\.\w+$/, '') + '.' + out.ext; if (mine.stop) return null; const file = new Blob([out.bytes], { type: out.mime }); window.S88Host.download(name, out.bytes, out.mime); return { name, blob: file, frames: n, missing };
    } catch (e) { if (mine.stop) return null; throw e; // (stopped in the middle of a picture)
    } finally { v.on = false; enc.close(); }
  }
  const ready = () => !!(window.S88Video && window.S88VideoEngine && window.S88NewSchool && (() => { try { return window.S88Video.project().scenes.length; } catch (e) { return 0; } })()), barSecs = (s, bar) => { const m = M.tempoMap(s); return m ? bar >= all() ? m.secs : m.at(bar * 16) : bar * 240 / (s.bpm || 120); };

  // ======================================================================= the page
  const tile = (id, title, says, on, flip, off) => h('button', { type: 'button', class: 'ex-tile', 'data-k': 'ex-' + id, 'aria-pressed': String(!!on), disabled: off, onclick: flip }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="0 0 72 58" aria-hidden="true">${PIC[id]}</svg>` }), h('b', null, title), h('span', null, says));
  const line = (words, e) => h('div', { class: 'ex-line' }, h('span', null, words), e);
  function made(x) { const over = x.over ? h('p', { class: 'ex-bad' }, 'It was too loud in ' + (x.over === 1 ? 'one place' : x.over + ' places') + ' and those peaks were cut. Turn the song\u2019s level down, or choose 32-bit.') : ''; return [h('p', { class: 'ex-ok' }, h('b', null, 'Saved ' + x.name), ', ' + big(x.blob.size)), over, (x.left || []).length ? h('p', null, x.left.map(q => q + '.').join(' ')) : '', x.missing ? h('p', { class: 'ex-bad' }, 'Some of its pictures did not load, and are not in the video.') : '']; }
  function paintGo() {
    const on = job && job.busy, f = files(), last = !on && (job || done), bar = h('div', { class: 'ex-prog', role: 'progressbar', 'aria-label': 'How far it is', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i')), pc = h('span', { role: 'status' });
    const tell = end => { if (end) { job.tell = null; return paint(); } const v = Math.round(job.p * 100); bar.setAttribute('aria-valuenow', v); bar.firstChild.style.width = v + '%'; pc.textContent = job.words + ', ' + v + '%'; };
    go.replaceChildren(h('div', { class: 'ex-words' }, ...(on ? [pc, bar] : [sum, ...(last ? last.error ? [h('p', { class: 'ex-bad' }, 'It could not be made: ' + last.error)] : last.out.length ? last.out.flatMap(made) : [h('p', null, 'Stopped. Nothing was saved.')] : [])])), h('button', { type: 'button', class: 'pl-b ex-start' + (on ? ' on' : ''), 'data-k': 'exgo', disabled: !on && !f.length, onclick: start }, on ? trT('export.stop', 'Stop') : trT('export.go', 'Export')));
    if (on) { job.tell = tell; tell(); }
  }
  function paint() {
    if (P.dragging) return; o.to = Math.min(o.to, all()); o.from = Math.min(o.from, o.to); const busy = !!(job && job.busy), noSound = !(o.mix || o.stems || o.video), eras = A.eras(), era = A.eraNow();
    g.keep(() => {
      what.replaceChildren(h('h3', null, trT('export.what', 'What')), h('div', { class: 'ex-tiles' }, tile('mix', trT('export.theSong', 'The song'), trT('export.theSongAbout', 'One file, as you hear it'), o.mix, () => put({ mix: !o.mix }), !web), tile('stems', trT('export.eachSound', 'Each sound'), trT('export.eachSoundAbout', 'A file for every sound'), o.stems, () => put({ stems: !o.stems }), !web), tile('midi', trT('export.theNotes', 'The notes'), trT('export.theNotesAbout', 'For other music programs'), o.midi, () => put({ midi: o.midi ? '' : web ? 'played' : 'written' })), tile('video', trT('export.video', 'Video'), trT('export.videoAbout', 'The pictures with the song'), o.video, () => put({ video: !o.video }), !web)),
        h('p', { class: 'ex-sub' }, trT('export.daw', 'DAW & projects')),
        h('div', { class: 'ex-tiles ex-tiles-daw' }, tile('als', 'Ableton Live', trT('export.liveAbout', 'Live 12 set (.als)'), o.als, () => put({ als: !o.als }), false), tile('dawproject', 'DAWproject', trT('export.dawprojectAbout', 'Open format, both ways'), o.dawproject, () => put({ dawproject: !o.dawproject }), false), tile('move', 'Ableton Move', trT('export.moveAbout', '4×8 sketch set (.abl)'), o.move, () => put({ move: !o.move }), false)),
        o.midi ? line(trT('export.writtenAs', 'Written as'), choice(trT('export.writtenAs', 'Written as'), [['midi', 'MIDI'], ['xml', 'MusicXML'], ['both', 'Both']], o.as, v => put({ as: v }))) : '', o.midi && o.as !== 'xml' ? line(trT('export.midiFiles', 'MIDI files'), choice(trT('export.midiFiles', 'MIDI files'), [[false, trT('export.one', 'One')], [true, trT('export.oneEach', 'One for each sound too')]], o.split, v => put({ split: v }))) : '',
        o.midi ? line(trT('export.theNotes', 'The notes'), choice(trT('export.theNotes', 'The notes'), [...(web ? [['played', trT('export.asPlayed', 'As they are played')]] : []), ['written', trT('export.asWritten', 'As they are written')]], o.midi, v => put({ midi: v }))) : '',
        o.video ? line('Video format', choice('Video format', [['auto', 'Auto'], ['mp4', 'MP4'], ['webm', 'WebM']], o.videoFormat || 'auto', v => put({ videoFormat: v }))) : '');
      where.replaceChildren(h('h3', null, trT('export.whichBars', 'Which bars')), label, strip(), h('div', { class: 'ex-nums' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'exall', 'aria-pressed': String(whole()), onclick: () => put({ from: 1, to: all() }) }, trT('export.wholeSong', 'The whole song')), num(trT('export.fromBar', 'From bar'), 'from', 1, all()), num(trT('export.toBar', 'To bar'), 'to', 1, all())));
      sound.classList.toggle('off', noSound); sound.replaceChildren(h('h3', null, trT('export.sound', 'Sound')), line(trT('export.quality', 'Quality'), choice(trT('export.quality', 'Quality'), [['16', '16-bit'], ['24', '24-bit'], ['32f', '32-bit']], o.format, v => put({ format: v }))), line(trT('export.rate', 'Rate'), choice(trT('export.rate', 'Rate'), [[44100, '44.1 kHz'], [48000, '48 kHz'], [96000, '96 kHz']], o.rate, v => put({ rate: v }))), line(trT('export.theEnd', 'The end'), choice(trT('export.theEnd', 'The end'), [[0, trT('export.cut', 'Cut')], [10, trT('export.rings10', 'Rings 10 s')], [30, trT('export.rings30', 'Rings 30 s')]], o.tail, v => put({ tail: v }))),
        line(trT('export.wavTags', 'WAV tags'), choice(trT('export.wavTags', 'WAV tags'), [[false, trT('export.standard', 'Standard')], [true, 'BWF (bext)']], o.bext, v => put({ bext: v }))),
        o.stems ? line(trT('export.stems', 'Stems'), choice(trT('export.stems', 'Stems'), [[false, trT('export.beforeMaster', 'Pre-master')], [true, trT('export.throughMaster', 'Through master')]], o.stemsThroughMaster, v => put({ stemsThroughMaster: v }))) : '',
        eras.length ? h('label', { class: 'ex-line' }, h('span', null, trT('export.master', 'Master')), h('select', { class: 'pl-pick', 'data-k': 'exera', title: 'How the song is finished. It is part of the song, so you hear it here too', onchange: e => g.act('mix.era', { value: e.target.value }) }, h('option', { value: 'OFF', selected: !era }, trT('export.asItIs', 'As it is')), eras.map(x => h('option', { value: x.name, selected: !!era && era.name === x.name }, g.nice(x.name))))) : '');
      for (const e of [what, where, sound]) e.inert = busy; words(); paintGo(); });
  }
  el.addEventListener('keydown', e => { if (e.target.matches('input') && e.key === 'Enter') e.target.blur(); });
  return { paint, close: () => { if (job) job.tell = null; }, keys: e => { if (e.key !== 'Escape' || !job || !job.busy) return false; stop(); return true; } };
};
})();
