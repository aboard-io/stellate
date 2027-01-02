// EXPORT, as a room: the song made into files. What: the whole song, each sound on its own, the notes (MIDI, MusicXML), the video. Which bars: the song
// drawn as its parts, pressed or dragged across. Sound: how it is written, how it ends, and the master it is finished with. Under
// them, how long and how big it will be, and one button. It is one command, song.export: the files are made by
// ui/export-page.js, off the page, with an engine of their own, so the song can be heard and changed meanwhile, and the video by
// ui/video-export.js. Fills S88Rooms.made.export.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;

const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, choice } = P, KEEP = 's88.export.v1';
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @type {Record<string, number>} */
const BYTES = { 16: 2, 24: 3, '32f': 4 };
/** @param {number} s */
const time = s => window.S88ExportPage.length(s);
const big = Units.bytes;
const PIC = { mix: '<path d="M4 30H12L17 12L25 48L33 6L41 52L48 20L53 36L58 30H68" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', stems: ['#b8740a', '#27855a', '#3566bf'].map((c, i) => `<path d="M6 ${12 + i * 18}H14L19 ${5 + i * 18}L26 ${19 + i * 18}L33 ${7 + i * 18}L39 ${17 + i * 18}L44 ${12 + i * 18}H66" fill="none" stroke="${c}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
  midi: '<path d="M6 48H22M22 34H36M36 20H48M48 34H66M36 48H52" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>', video: '<rect x="6" y="8" width="60" height="42" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M29 19L47 29L29 39Z" fill="currentColor"/>',
  als: '<path d="M10 10V48M22 10V48M34 10V48M46 14H64M46 26H64M46 38H64M46 48H64" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
  dawproject: '<rect x="8" y="10" width="56" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M18 22H42M18 30H54M18 38H34" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  abl: '<rect x="10" y="12" width="52" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="24" r="3.5" fill="currentColor"/><circle cx="36" cy="24" r="3.5" fill="currentColor"/><circle cx="48" cy="24" r="3.5" fill="currentColor"/><circle cx="24" cy="35" r="3.5" fill="currentColor"/><circle cx="36" cy="35" r="3.5" fill="currentColor"/><circle cx="48" cy="35" r="3.5" fill="currentColor"/>' };
let job = null; // (what is being made: kept past the room, so leaving it does not lose a long one)

if (window.S88Rooms) window.S88Rooms.made.export = async (el, g) => {
  await window.S88Rooms?.need('room-export.css'); const X = window.S88ExportPage, web = !!(window.S88Web && window.S88Web.exportRoms), nativeAudio = !!(M.host && M.host.canExportAudio), canAudio = web || nativeAudio, S = () => M.song;

  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { /* (none) */ }
  const o = { mix: true, stems: false, stemsThroughMaster: false, bext: false, midi: '', as: 'midi', split: false, video: false, videoFormat: 'auto', devices:'plugins', pluginFormat:'vst3', als: false, dawproject: false, abl: false, format: '24', rate: 48000, tail: 10, ...kept, from: 1, to: g.bars() }; if (!canAudio) Object.assign(o, { mix: false, stems: false, midi: 'written' }); if (!web) o.video = false;
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ mix: o.mix, stems: o.stems, stemsThroughMaster: o.stemsThroughMaster, bext: o.bext, midi: o.midi, as: o.as, split: o.split, video: o.video, videoFormat: o.videoFormat, als: o.als, dawproject: o.dawproject, abl: o.abl, tail: o.tail, format: o.format, rate: o.rate })); } catch (e) { /* (not kept) */ } }, put = q => { Object.assign(o, q); keep(); paint(); };
  const what = h('section', { class: 'rcard ex-what' }), where = h('section', { class: 'rcard ex-where' }), sound = h('section', { class: 'rcard ex-sound' }), go = h('section', { class: 'rcard ex-go', 'aria-label': msg('export-make-it') }), done = job && !job.busy ? job : null;
  el.append(h('div', { class: 'rbar' }, window.S88Rooms.title(msg('export-title'))), h('div', { class: 'ex-page' }, what, where, h('div', { class: 'ex-pair' }, sound, go))); if (done) job = null;

  // ======================================================================= the range
  const all = () => g.bars(), whole = () => o.from <= 1 && o.to >= all(), secOf = () => S().sections.findIndex((x, k) => g.secStart(k) + 1 === o.from && g.secStart(k) + g.secBars(x) === o.to);
  /** half a minute with the first drop in its middle (ui/os/app/film-make.js) */
  const short = () => { const q = A.film.piece(S(), 30); return { from: q.from + 1, to: q.to }; };
  const range = () => whole() ? { range: 'song' } : secOf() >= 0 ? { range: 'section ' + (secOf() + 1) } : { range: 'bars', from: o.from, to: o.to };
  const said = () => {
    if (whole()) return msg('export-the-whole-song');
    const section = secOf();
    if (section >= 0) {
      return msg('export-bars-to', { part: g.secName(section), from: o.from, to: o.to });
    }
    return msg('export-range', { from: o.from, to: o.to, count: o.to - o.from + 1 });
  };
  /** seconds from the start of the song to a bar. The tempo may move, so the song's own map is asked */
  const secs = bar => { const m = M.tempoMap(S()); return m ? bar >= all() ? m.secs : m.at(bar * 16) : bar * 240 / (S().bpm || 120); };
  function strip() {
    const n = all(), box = h('div', { class: 'ex-strip', style: { '--a': (o.from - 1) / n, '--b': o.to / n } }), shade = h('i', { class: 'ex-in', 'aria-hidden': 'true' }), names = [];
    S().sections.forEach((x, k) => { const len = g.secBars(x), a = g.secStart(k); box.append(h('button', { type: 'button', class: k + 1 < S().sections.length && g.secName(k + 1) === g.secName(k) ? 'run' : '', style: { left: a / n * 100 + '%', width: len / n * 100 + '%' }, 'data-k': 'exs' + k, 'aria-pressed': String(o.from <= a + 1 && o.to >= a + len), 'aria-label': msg('export-bars-to', { part: g.secName(k), from: (a + 1), to: (a + len) }), title: g.secName(k), onclick: e => { if (e.detail === 0) put({ from: a + 1, to: a + len }); } }));
      // (a run of parts with one name says it once, over all of them)
      const nm = q => q < S().sections.length ? g.secName(q) : null; if (nm(k - 1 < 0 ? 1e9 : k - 1) === nm(k)) return; let run = len; for (let j = k + 1; nm(j) === nm(k); ++j) run += g.secBars(S().sections[j]); if (run / n * Math.min(1040, innerWidth - 52) >= nm(k).length * 8.6 + 18) names.push(h('span', { 'aria-hidden': 'true', style: { left: a / n * 100 + '%', width: run / n * 100 + '%' } }, nm(k))); });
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
  const files = () => [
    o.mix && msg('export-file-song'),
    o.stems && (o.stemsThroughMaster ? msg('export-file-mastered') : msg('export-file-stems')),
    o.midi && msg('export-file-notes'),
    o.video && msg('export-file-video'),
    o.als && '.als',
    o.dawproject && '.dawproject',
    o.abl && '.abl'
  ].filter(Boolean);
  function summary() {
    const f = files(); if (!f.length) return [msg('export-stage-choose-what-to-make')]; const len = secs(o.to) - secs(o.from - 1), wav = len * o.rate * 2 * BYTES[o.format], used = S().tracks.length, size = (o.mix ? wav : 0) + (o.stems ? wav * used : 0) + (o.midi ? 2e4 : 0) + (o.video ? (len + Math.min(3, o.tail)) * 4e5 : 0) + (o.als ? 2e5 : 0) + (o.dawproject ? 3e4 : 0) + (o.abl ? 15e4 : 0);
    const showSize = size > 1e5 && !((o.midi || o.dawproject) && f.length === 1);
    const most = o.mix || o.stems ? X.tooLong(len, o) : null; if (most) return [msg('export-too-long', { duration: time(len), most: time(most) })];
    const tail = (o.mix || o.stems || o.video) && o.tail;
    const list = window.S88L10n.list(f);
    return [msg('export-summary', {
      duration: time(len),
      tail: tail ? 'yes' : 'no',
      files: list[0].toLocaleUpperCase(window.S88L10n.lang()) + list.slice(1),
      size: big(size),
      estimate: !showSize ? 'none' : o.stems && o.format !== '16' ? 'stems' : 'normal'
    })];
  }

  // ======================================================================= making it
  async function start() {
    if (job && job.busy) return stop(); if (!files().length) return; const mine = job = { busy: true, p: 0, words: msg('export-getting-ready'), out: [], tell: null }; paint();
    const r = await X.ask({ ...range(), mix: o.mix, stems: o.stems, midi: o.as === 'xml' ? '' : o.midi, musicxml: o.as === 'midi' ? '' : o.midi, split: o.as !== 'xml' && o.split, video: o.video, videoFormat: o.videoFormat, als: o.als, dawproject: o.dawproject, abl: o.abl, devices: o.devices, pluginFormat: o.pluginFormat,
      format: o.format, rate: o.rate, tail: o.tail, bext: o.bext, stemsThroughMaster: o.stemsThroughMaster }, { progress: (p, w) => { mine.p = p; if (w) mine.words = w; if (mine.tell) mine.tell(); } });
    if (r.error) mine.error = r.error; else mine.out = r.made || [];
    mine.busy = false; if (mine.tell) mine.tell(true); else g.say(mine.error ? msg('export-the-export-stopped', { error: mine.error }) : mine.out.length ? msg('export-saved', { name: window.S88L10n.list(mine.out.map(x => x.name)) }) : msg('export-the-export-was-stopped'));
  }
  const stop = () => C.exec('song.exportStop');

  // ======================================================================= the page
  const tile = (id, title, says, on, flip, off) => h('button', { type: 'button', class: 'ex-tile', 'data-k': 'ex-' + id, 'aria-pressed': String(!!on), disabled: off, onclick: flip }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="0 0 72 58" aria-hidden="true">${PIC[id]}</svg>` }), h('b', null, title), h('span', null, says));
  const line = (words, e) => h('div', { class: 'ex-line' }, h('span', null, words), e);
  function made(x) { const over = x.over ? h('p', { class: 'ex-bad' }, msg('export-clipping', { count: x.over })) : ''; return [h('p', { class: 'ex-ok' }, h('b', null, msg('export-saved', { name: x.name })), ', ' + big(x.blob.size)), over, (x.left || []).length ? h('p', null, x.left.map(q => q + '.').join(' ')) : '', x.missing ? h('p', { class: 'ex-bad' }, msg('export-some-of-its-pictures-did-not')) : '']; }
  function paintGo() {
    const on = job && job.busy, f = files(), last = !on && (job || done), bar = h('div', { class: 'ex-prog', role: 'progressbar', 'aria-label': msg('export-how-far-it-is'), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i')), pc = h('span', { role: 'status' });
    const tell = end => { if (end) { job.tell = null; return paint(); } const v = Math.round(job.p * 100); bar.setAttribute('aria-valuenow', v); bar.firstChild.style.width = v + '%'; pc.textContent = msg('export-progress', { doing: job.words, done: Units.percent(v) }); };
    go.replaceChildren(h('div', { class: 'ex-words' }, ...(on ? [pc, bar] : [sum, ...(last ? last.error ? [h('p', { class: 'ex-bad' }, msg('export-it-could-not-be-made', { error: last.error }))] : last.out.length ? last.out.flatMap(made) : [h('p', null, msg('export-stopped-nothing-was-saved'))] : [])])), h('button', { type: 'button', class: 'pl-b ex-start' + (on ? ' on' : ''), 'data-k': 'exgo', disabled: !on && (!f.length || (o.mix || o.stems) && !!X.tooLong(secs(o.to) - secs(o.from - 1), o)), onclick: start }, on ? msg('export-stop') : msg('export-go')));
    if (on) { job.tell = tell; tell(); }
  }
  function paint() {
    if (P.dragging) return; o.to = Math.min(o.to, all()); o.from = Math.min(o.from, o.to); const busy = !!(job && job.busy), noSound = !(o.mix || o.stems || o.video), eras = A.eras(), era = A.eraNow();
    g.keep(() => {
      what.replaceChildren(h('h3', null, msg('export-what')), h('div', { class: 'ex-tiles' }, tile('mix', msg('export-the-song'), msg('export-the-song-about'), o.mix, () => put({ mix: !o.mix }), !canAudio), tile('stems', msg('export-each-sound'), msg('export-each-sound-about'), o.stems, () => put({ stems: !o.stems }), !canAudio), tile('midi', msg('export-the-notes'), msg('export-the-notes-about'), o.midi, () => put({ midi: o.midi ? '' : web ? 'played' : 'written' })), tile('video', msg('export-video'), msg('export-video-about'), o.video, () => put({ video: !o.video }), !web)),
        h('p', { class: 'ex-sub' }, msg('export-daw')),
        h('div', { class: 'ex-tiles ex-tiles-daw' }, tile('als', '.als', msg('export-als-about'), o.als, () => put({ als: !o.als, pluginFormat:o.pluginFormat==='clap'?'vst3':o.pluginFormat }), false), tile('dawproject', '.dawproject', msg('export-dawproject-about'), o.dawproject, () => put({ dawproject: !o.dawproject }), false), tile('abl', '.abl', msg('export-abl-about'), o.abl, () => put({ abl: !o.abl }), false)),
        o.als || o.dawproject ? line(msg('export-devices'),choice(msg('export-devices'),[['plugins',msg('folder-plug-ins')],['native',msg('export-native-devices')],['audio',msg('tree-audio')]],o.devices,v=>put({devices:v}))) : '',
        (o.als || o.dawproject) && o.devices==='plugins' ? line(msg('tree-format'),choice(msg('tree-format'),o.als?[['vst3','VST3'],['au','AU']]:[['vst3','VST3'],['au','AU'],['clap','CLAP']],o.pluginFormat,v=>put({pluginFormat:v}))) : '',
        (o.als || o.dawproject) && o.devices==='plugins' ? h('p',{class:'ex-sub'},msg('export-install-plugins')) : '',
        o.midi ? line(msg('export-written-as'), choice(msg('export-written-as'), [['midi', msg('export-midi')], ['xml', msg('export-musicxml')], ['both', msg('export-both')]], o.as, v => put({ as: v }))) : '', o.midi && o.as !== 'xml' ? line(msg('export-midi-files'), choice(msg('export-midi-files'), [[false, msg('export-one')], [true, msg('export-one-each')]], o.split, v => put({ split: v }))) : '',
        o.midi ? line(msg('export-the-notes'), choice(msg('export-the-notes'), [...(web ? [['played', msg('export-as-played')]] : []), ['written', msg('export-as-written')]], o.midi, v => put({ midi: v }))) : '',
        o.video ? line(msg('video-shape'), choice(msg('video-shape'), [['WIDE', msg('video-shape-wide')], ['TALL', msg('video-shape-tall')], ['SQUARE', msg('video-shape-square')]], S().videoLab?.tracks.length
          ? (S().videoLab?.shape||'wide').toUpperCase() : (S().film || {}).shape || 'WIDE',
          v => S().videoLab?.tracks.length
            ? window.S88C.exec('video.set',{address:'vid.lab.shape',value:String(v).toLowerCase()})
            : g.act('film.shape', { shape: v }))) : '',
        o.video ? line(msg('export-video-format'), choice(msg('export-video-format'), [['auto', msg('export-auto')], ['mp4', msg('export-mp4')], ['webm', msg('export-webm')]], o.videoFormat || 'auto', v => put({ videoFormat: v }))) : '');
      where.replaceChildren(h('h3', null, msg('export-which-bars')), label, strip(), h('div', { class: 'ex-nums' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'exall', 'aria-pressed': String(whole()), onclick: () => put({ from: 1, to: all() }) }, msg('export-whole-song')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'ex30', 'aria-pressed': String(!whole() && short().from === o.from && short().to === o.to), onclick: () => put(short()) }, msg('export-thirty-seconds')), num(msg('export-from-bar'), 'from', 1, all()), num(msg('export-to-bar'), 'to', 1, all())));
      sound.classList.toggle('off', noSound); sound.replaceChildren(h('h3', null, msg('export-sound')), line(msg('export-quality'), choice(msg('export-quality'), [['16', msg('export-16-bit')], ['24', msg('export-24-bit')], ['32f', msg('export-32-bit')]], o.format, v => put({ format: v }))), line(msg('export-rate'), choice(msg('export-rate'), [[44100, msg('export-44-1-khz')], [48000, msg('export-48-khz')], [96000, msg('export-96-khz')]], o.rate, v => put({ rate: v }))), line(msg('export-the-end'), choice(msg('export-the-end'), [[0, msg('export-cut')], [10, msg('export-rings10')], [30, msg('export-rings30')]], o.tail, v => put({ tail: v }))),
        line(msg('export-wav-tags'), choice(msg('export-wav-tags'), [[false, msg('export-standard')], [true, msg('export-bwf-bext')]], o.bext, v => put({ bext: v }))),
        o.stems ? line(msg('export-stems'), choice(msg('export-stems'), [[false, msg('export-before-master')], [true, msg('export-through-master')]], o.stemsThroughMaster, v => put({ stemsThroughMaster: v }))) : '',
        eras.length ? h('label', { class: 'ex-line' }, h('span', null, msg('export-master')), h('select', { class: 'pl-pick', 'data-k': 'exera', title: msg('export-how-the-song-is-finished-it'), onchange: e => g.act('mix.era', { value: e.target.value }) }, h('option', { value: 'OFF', selected: !era }, msg('export-as-it-is')), eras.map(x => h('option', { value: x.name, selected: !!era && era.name === x.name }, g.nice(x.name))))) : '');
      for (const e of [what, where, sound]) e.inert = busy; words(); paintGo(); });
  }
  el.addEventListener('keydown', e => { if (e.target.matches('input') && e.key === 'Enter') e.target.blur(); });
  return { paint, close: () => { if (job) job.tell = null; }, keys: e => { if (e.key !== 'Escape' || !job || !job.busy) return false; stop(); return true; } };
};
})();
