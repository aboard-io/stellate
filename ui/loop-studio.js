// The loop studios: Acid, Pulse and Loss, made for a phone in one hand and as good on a desk. Acid and Pulse are read from
// their SPL (ui/spl/studios/acid.spl, pulse.spl: the parts, the pads, the sliders, the first notes); Loss records them into
// four loops and copies each copy. The song is the room's own (ui/kernel.js), so nothing here touches the open song
// until Keep as my song. The work is kept on this device: a draft for each studio, and Loss's recordings beside it.
//   S88LoopStudio.mount(element, { id: 'acid', title, source? }, { keep(song, name), quiet() })     .close()
// host { draft: false } is for a song kept somewhere else, as on a track (ui/track-studio.js): no draft is read or written, it
// opens on the studio's first song, and the buttons that wear out or start over are not there. The host loads its own song
// into .kernel and listens to it.
// Every control is made once and told its value: nothing is rebuilt under a hand or the focus. Defines window.S88LoopStudio.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const doc = root.document;
/** @type {(what: string, attrs?: any, ...kids: any[]) => any} */ const h = (what, attrs, ...kids) => root.S88Kit.h(what, attrs, ...kids);
const K = () => root.S88LabKit;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const PAGE = 16; // steps on the screen at once
const TONES = ['blue', 'violet', 'orange', 'green'];
/** @type {any} */ let now = null;
let sent = ''; // (the studio Loss was opened from)
/** to another of the studios, by its address, so the page's name and the browser's Back are right */
const visit = (/** @type {string} */ id, from = '') => { sent = from; try { root.sessionStorage.setItem('stellate.loss.from', from); } catch (e) { /* (Loss asks which song) */ } root.location.hash = '#/open/room/' + id; };

// ------------------------------------------------------------------ the parts of the page every studio uses
/** draw again only when the key changes @param {any} el @param {any} key @param {() => void} draw */
const live = (el, key, draw) => { if (el._live !== key) { el._live = key; draw(); } };
/** n children in a box, made and dropped at its end, so the ones there keep the focus
 * @param {any} box @param {number} n @param {(i: number) => any} make @param {(el: any, i: number) => void} paint */
function pool(box, n, make, paint) {
  while (box.children.length > n) box.lastElementChild.remove();
  while (box.children.length < n) box.append(make(box.children.length));
  [...box.children].forEach(paint);
}
/** a list to choose from, the phone's own: opts [[value, label, group?]] */
function select(/** @type {string} */ name, /** @type {(v: string) => void} */ pick, o = /** @type {any} */ ({})) {
  const el = h('select.p-field', { 'aria-label': name, title: o.title, onchange: () => pick(el.value) });
  el.set = (/** @type {any[][]} */ opts, /** @type {any} */ value) => {
    live(el, JSON.stringify(opts), () => {
      const groups = new Map(), at = (/** @type {string} */ g) => { if (!g) return el; if (!groups.has(g)) { const box = h('optgroup', { label: g }); groups.set(g, box); el.append(box); } return groups.get(g); };
      el.replaceChildren(); for (const [v, label, group] of opts) at(group).append(h('option', { value: v }, label));
    });
    if (doc.activeElement !== el || el.value !== String(value)) el.value = String(value);
  };
  return el;
}
const field = (/** @type {string} */ name, /** @type {any[]} */ ...kids) => h('label.lp-field', null, h('span.lp-lbl', null, name), ...kids);
/** a button that asks once more before it throws work away (o.when: only while there is some) */
function sure(/** @type {string} */ label, /** @type {string} */ ask, /** @type {() => void} */ act, o = /** @type {any} */ ({})) {
  let timer = 0; const rest = () => { clearTimeout(timer); timer = 0; if (o.rest) o.rest(); else b.set(label, o.icon); };
  const b = K().button(label, () => { if (timer || (o.when && !o.when())) { rest(); act(); } else { b.set(ask, o.icon); timer = root.setTimeout(rest, 3500); } }, o);
  b.addEventListener('blur', () => { if (timer) rest(); });
  return b;
}
const sentence = (/** @type {any} */ s) => { const t = String(s || ''); return t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; };

const cap = (/** @type {string} */ id) => id[0].toUpperCase() + id.slice(1);

/** what both kinds of studio stand on: the kernel's song, its sliders, undo, and one frame at a time */
function desk(/** @type {any} */ n, /** @type {any} */ w) {
  const A = w.S88App, C = w.S88C, Doc = w.S88Doc, M = w.S88;
  /** @type {any[]} */ const sliders = [];
  const d = {
    w, A, C, Doc, M, O: w.S88Ops, E: w.S88Edits, U: A.U, rev: 0,
    ex: (/** @type {string} */ id, a = {}, o = undefined) => C.exec(id, a, o),
    say: (/** @type {string} */ s) => { n.say.textContent = s; clearTimeout(n.hush); n.hush = s ? root.setTimeout(() => { n.say.textContent = ''; }, 5000) : 0; },
    /** one hand on one control, however far it goes: one undo step */
    hold() { const mark = Doc.mark(); return () => { Doc.gather(mark); Doc.seal(); }; },
    /** bind() gives {get, set, min, max, def, fmt} or null while there is nothing to set */
    slider(/** @type {string} */ label, /** @type {() => any} */ bind, o = /** @type {any} */ ({})) {
      const el = h('div.lp-slider'); /** @type {any} */ let drop = null, last = '';
      const spec = (/** @type {any} */ b) => { const v = b.get(), name = typeof o.label === 'function' ? o.label() : label;
        return { control: 'slider', lbl: name, lo: b.min, hi: b.max, step: b.step || 1, val: v, def: b.def ?? b.min, txt: b.fmt ? b.fmt(v) : String(v), unit: '', fmt: b.fmt || String, opts: { vertical: false, curve: o.curve } }; };
      const sync = () => {
        const b = bind(); el.hidden = !b; if (!b) return;
        const s = spec(b), key = [s.lbl, s.lo, s.hi, s.val, s.txt].join('|'); if (key === last) return; last = key;
        if (el.updateInfoSpec) el.updateInfoSpec(s);
        else root.S88HwControls.attachControl(el, s, {
          update: (/** @type {number} */ v, /** @type {boolean} */ quiet) => { M.start(); if (!drop) { drop = d.hold(); if (o.begin) o.begin(); } bind().set(v); if (!quiet) { if (o.end) o.end(); drop(); drop = null; last = ''; } },
          format: (/** @type {number} */ v, /** @type {any} */ fmt) => fmt(v) });
      };
      sliders.push(sync); el.sync = sync; sync();
      return el;
    },
    /** one of a list of values, by its place in it: a few as buttons, more as a list */
    choice(/** @type {string} */ label, /** @type {() => any} */ bind, /** @type {string[]} */ options, o = /** @type {any} */ ({})) {
      const few = options.length <= (o.few || 5), pick = (/** @type {any} */ v) => { M.start(); bind().set(Number(v)); };
      const el = few ? K().seg(label, options.map((/** @type {string} */ s, /** @type {number} */ i) => [i, s]), bind().get(), pick) : select(label, pick);
      let last = -9; const sync = () => { const v = bind().get(); if (v === last) return; last = v; if (few) el.set(v); else el.set(options.map((s, i) => [i, s]), v); };
      sliders.push(sync); sync();
      return few ? K().group(label, el) : field(label, el);
    },
    sync() { for (const f of sliders) f(); },
    forget(/** @type {any} */ box) { for (const el of box.querySelectorAll('.lp-slider')) { const i = sliders.indexOf(el.sync); if (i >= 0) sliders.splice(i, 1); } },
  };
  return d;
}
const read = (/** @type {string} */ key) => { try { return JSON.parse(root.localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
const write = (/** @type {string} */ key, /** @type {any} */ v) => { try { root.localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } };
const hash = (/** @type {string} */ s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 ^ s.charCodeAt(i)) >>> 0; return x.toString(36); };

/** the bar at the top: play, tempo, undo and redo. It stays as the page goes by
 * @param {any} d @param {{ play: () => void, playing: () => boolean, more?: any[], stopName?: string }} o */
function topBar(d, o) {
  const k = K(), { M, Doc } = d;
  const play = k.button(msg('app-play'), o.play, { main: true, icon: 'play' });
  const tempo = h('input.lp-tempo', { type: 'number', inputmode: 'decimal', min: M.BPM_MIN, max: M.BPM_MAX, step: 'any', 'aria-label': msg('loop-studio-tempo-beats-a-minute'), onchange: () => { const v = M.bpmIn(Math.round(+tempo.value * 100) / 100 || M.song.bpm); d.ex('song.bpm', { value: v }); tempo.value = v; }, onfocus: () => tempo.select() });
  tempo.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') tempo.blur(); });
  const undo = k.button('', () => d.back(false), { icon: 'undo', name: 'Undo', title: msg('app-undo') }), redo = k.button('', () => d.back(true), { icon: 'redo', name: 'Redo', title: msg('app-redo') });
  const el = h('div.lp-bar', null, play, ...(o.more || []), h('label.lp-bpm', null, tempo, h('span', { 'aria-hidden': 'true' }, msg('loop-studio-bpm'))), h('span.lab-gap'), undo, redo);
  return { el, paint() {
    const on = o.playing(); live(play, String(on), () => play.set(on ? 'Stop' : 'Play', on ? 'stop' : 'play', on));
    if (doc.activeElement !== tempo && +tempo.value !== M.song.bpm) tempo.value = M.song.bpm;
    undo.disabled = !Doc.canUndo(); redo.disabled = !Doc.canRedo();
  } };
}

// ------------------------------------------------------------------ Acid and Pulse
/** @param {any} n @param {any} what @param {any} host @param {any} w */
async function buildLoop(n, what, host, w) {
  const k = K(), d = /** @type {any} */ (desk(n, w)), { A, C, Doc, M, O, E, U, ex, say } = d, H = w.S88Chords, D = w.S88D;
  const shipped = await w.S88L.fetchText('spl/studios/' + what.id + '.spl'), src = what.source || shipped;
  const spec = await A.readStudio(src, () => [12, 24]);
  if (now !== n) return;
  const title = sentence(spec.title), parts = spec.parts, tracks = parts.map((/** @type {any} */ p) => p.track), basses = tracks.filter(Boolean), drums = tracks.includes(0);
  const key = 'stellate.' + what.id + (what.source ? '.edited' : '') + '.draft', where = key + '.position', made = hash(src);
  const drafted = host.draft !== false; let keeps = true, busy = false;

  // the first song: the studio's kit, voices and opening bars
  const steps0 = (/** @type {number} */ t) => parts.find((/** @type {any} */ p) => p.track === t)?.steps ?? 16;
  const padSteps = Array(8).fill(0); for (const p of spec.pads) padSteps[p.pad] = p.steps ?? 0;
  const barsFor = (/** @type {number} */ t, /** @type {number} */ len) => Math.ceil(len * (M._internal.DIV_STEPS[M.song.tracks[t].div ?? 1] || 1) / 16);
  const bars0 = () => Math.max(1, barsFor(0, Math.max(...padSteps)), ...tracks.map((/** @type {number} */ t) => barsFor(t, steps0(t))));
  const blank = (/** @type {string} */ name, /** @type {number} */ t) => { const p = E.newPattern(name, steps0(t)); if (!t && padSteps.some(Boolean)) p.padSteps = padSteps.slice(); return p; };
  async function install(/** @type {any} */ song) {
    if (song) A.setSong(song, title);
    else {
      await ex('song.init', {}, { confirmed: true }); ex('file.rename', { value: title }); A.selectTrack(0);
      await ex('preset.load', { for: 'kit', name: spec.kit });
      ex('prog.chords', { p: 0, chords: [] });
      for (const t of basses) { A.selectTrack(t); ex('track.mode', { v: 1 }); await ex('preset.load', { for: 'patch', name: spec.voice }); ex('track.follow', { t, value: 0 }); }
      for (const t of tracks) {
        const at = M.song.scenes[0].pats[t], p = blank(M.song.tracks[t].patterns[at].name, t), first = (spec.start || []).find((/** @type {any} */ s) => s.track === t);
        p.notes = (first ? first.notes : []).map((/** @type {any[]} */ [s, note, how]) => M.note({ s, n: note, a: how === 'accent' ? 1 : 0, g: how === 'slide' ? 1 : 0 }));
        ex('pattern.put', { pattern: p }, { at: { track: t, pattern: at } });
      }
      ex('section.bars', { k: 0, bars: Math.max(bars0(), 2) });
    }
    Doc.clearHistory();
  }
  await M.ready; ex('song.load', { song: A.INIT.song(), fresh: true });
  const place = drafted && read(where) || {}, saved = drafted ? read(key) : null;
  let draft = saved && (!what.source || place.made === made) ? saved : null;
  try { if (draft && w.S88Schema.validate(w.S88Schema.migrate(draft)).length) draft = null; } catch (e) { draft = null; }
  await install(draft);
  if (now !== n) return;

  // where the hand is: the section (its place, and its scene: one scene can play in several places), the part, the step
  let slot = draft && M.song.sections[place.slot] ? place.slot : 0, sel = M.song.sections[slot].scene;
  let t = tracks.includes(place.t) && draft ? place.t : tracks[0], s = 0, pad = draft && spec.pads.some((/** @type {any} */ p) => p.pad === place.pad) ? place.pad : spec.pads[0]?.pad ?? 0;
  let page = 0, tool = 'hit', record = false, tapIn = false, curveKey = spec.sliders?.[0]?.key, chord = 0, env = 0;
  const rests = new Map(); // (the pitch a silenced step had, so a second tap brings it back)
  const index = () => M.song.sections[slot]?.scene === sel ? slot : Math.max(0, M.song.sections.findIndex((/** @type {any} */ x) => x.scene === sel));
  const scene = () => E.sceneOf(M.song, index()), patAt = (/** @type {number} */ i, /** @type {number} */ q) => M.song.tracks[q].patterns[E.sceneOf(M.song, i).pats[q]];
  const pattern = () => M.song.tracks[t].patterns[scene().pats[t]], here = () => ({ track: t, pattern: scene().pats[t] });
  const partName = (q = t) => parts.find((/** @type {any} */ p) => p.track === q).label, padName = (/** @type {number} */ p) => spec.pads.find((/** @type {any} */ x) => x.pad === p)?.label || 'Pad ' + (p + 1);
  const len = () => t ? pattern().len : E.padLength(pattern(), pad), noteAt = (/** @type {number} */ i, p = pad) => pattern().notes.find((/** @type {any} */ x) => x.s === i && (t || x.n === p));
  const looping = () => A.chart().state === 'LOOPING SCENE';
  /** the section that sounds, -1 when stopped */
  const sounding = () => {
    if (!A.playing()) return -1;
    const id = M.song.scenes[A.playingScene()]?.id, said = M.status?.section;
    if (said >= 0 && M.song.sections[said]?.scene === id) return said;
    if (M.transport?.mode === 'SONG') { const at = A.sectionAtBar((M.transport.posSteps || 0) / 16); if (at >= 0 && M.song.sections[at].scene === id) return at; }
    return A.sectionOfScene(A.playingScene());
  };
  const cursor = () => sounding() === index() || (sounding() >= 0 && M.song.sections[sounding()].scene === sel) ? A.playStep(t) : null;
  const elapsed = (/** @type {number} */ q, /** @type {any} */ pat, /** @type {number | null} */ step) => step == null ? null : (M.trackState?.[q]?.pass || 0) * pat.len + step;
  /** the commands work on the selected track's pattern: this section's */
  const pin = () => { A.selectTrack(t); U.page = 'notes'; U.roll.editCell = { k: index(), t, p: scene().pats[t], existing: true }; };
  const focus = () => { slot = index(); sel = M.song.sections[slot].scene; U.arrange.at = slot; if (!A.playing()) ex('scene.now', { i: E.sceneIndex(M.song, sel) }, { history: false }); s = Math.min(s, len() - 1); page = Math.min(page, Math.ceil(len() / PAGE) - 1); pin(); d.rev++; };

  let timer = 0;
  const persist = () => { clearTimeout(timer); timer = 0; if (busy || !drafted) return; keeps = write(key, JSON.stringify(M.song)) && write(where, { slot: index(), t, pad, made }); };
  const soon = () => { clearTimeout(timer); timer = root.setTimeout(persist, 200); };
  n.persist = persist;
  Doc.listeners.push((/** @type {string} */ why) => { if (why === 'engine' || busy) return; d.rev++; soon(); });

  // ---- playing
  const play = () => { M.start(); if (host.quiet) host.quiet(); endTake(); if (A.playing()) ex('transport.stop'); else { ex('section.launch', { k: index() });} pin(); };
  const loop = () => { M.start(); if (host.quiet) host.quiet(); if (!A.playing()) { focus(); ex('transport.loop'); } else if (looping()) { ex('transport.play'); } else A.transport({ type: 'LAUNCH_SCENE', i: E.sceneIndex(M.song, sel), k: -1 }); pin(); };
  n.play = play;
  const hear = (/** @type {number} */ note) => { M.start(); if (!A.playing()) A.notesParts.audition(note); };

  // ---- sections: undo goes back to the one that was edited
  const edits = new WeakMap();
  function editSections(/** @type {string} */ id, /** @type {any} */ a, /** @type {number} */ after, /** @type {string | undefined} */ label = undefined) {
    const before = index(); const was = Doc.history.at(-1); ex(id, a, label ? { label } : {}); if (Doc.history.at(-1) === was) { say(msg('loop-studio-that-could-not-be-done')); return false; }
    edits.set(Doc.history.at(-1), { before, after }); slot = after; sel = M.song.sections[after].scene; endTake(); focus(); return true;
  }
  d.back = (/** @type {boolean} */ redo) => {
    endTake(); const e = edits.get((redo ? Doc.future : Doc.history).at(-1)); if (redo) A.redo(); else A.undo();
    slot = clamp(e ? (redo ? e.after : e.before) : slot, 0, M.song.sections.length - 1); if (e || !M.song.sections.some((/** @type {any} */ x) => x.scene === sel)) sel = M.song.sections[slot].scene; focus();
  };
  n.back = d.back;
  const room = () => M.song.sections.length < 512 && E.sceneRoom(M.song) && tracks.every((/** @type {number} */ q) => M.song.tracks[q].patterns.length < E.PATTERNS_MAX);
  /** a section of its own after this one: empty, or a copy; or this one's patterns made its own (unlink) */
  function addSection(/** @type {boolean} */ copy, unlink = false) {
    if (!room()) return say(msg('loop-studio-there-is-no-room-for-another'));
    const song = M.song, i = index(); let no = song.scenes.length + 1; while (song.scenes.some((/** @type {any} */ x) => x.name === spec.title + ' ' + no)) no++; const name = spec.title + ' ' + no;
    editSections('section.own', { k: i, tracks, name, ...(unlink ? { here: true } : copy ? {} : { patterns: tracks.map((/** @type {number} */ q) => blank(name, q)), bars: Math.max(bars0(), song.sections[i].bars) }) }, unlink ? i : i + 1, unlink ? 'UNLINK SECTION' : copy ? 'COPY SECTION' : 'ADD SECTION');
  }
  const repeatSection = () => { const i = index(); editSections('section.ghost', { k: i }, i + 1, 'REPEAT SECTION'); };
  function removeSection() {
    const song = M.song, i = index(), next = Math.max(0, Math.min(i, song.sections.length - 2));
    if (song.sections.length < 2) return;
    editSections('section.remove', { k: i, own: true }, next, E.sceneSections(song, i).length > 1 ? 'REMOVE REPEAT' : 'REMOVE SECTION'); // (its own patterns go with it; undo brings all back)
  }
  const go = (/** @type {number} */ i) => { const same = i === index(); endTake(); slot = i; sel = M.song.sections[i].scene; focus(); if (A.playing() && !same) { ex('section.launch', { k: i }); pin(); } soon(); };

  const chips = h('div.lp-chips', { role: 'group', 'aria-label': msg('loop-studio-sections') });
  const add = k.button(msg('app-add'), () => addSection(false), { icon: 'plus', title: msg('loop-studio-an-empty-section-after-this-one') }), copy = k.button(msg('loop-studio-copy-section'), () => addSection(true), { icon: 'dup', title: msg('loop-studio-a-copy-of-this-section-to') });
  const bars = select(S88L10n.t('ui-loop-studio-bars-in-this-section-notice'), v => ex('section.bars', { k: index(), bars: +v }));
  const repeat = k.button(msg('loop-studio-repeat-section'), repeatSection, { icon: 'link', title: msg('loop-studio-the-same-section-again-a-change') });
  const unlink = k.button(msg('loop-studio-unlink'), () => addSection(true, true), { icon: 'dup', title: msg('loop-studio-give-this-section-patterns-of-its') });
  const earlier = k.button(msg('loop-studio-earlier'), () => { const i = index(); editSections('section.move', { k: i, to: i - 1 }, i - 1); }, { icon: 'left' }), later = k.button(msg('loop-studio-later'), () => { const i = index(); editSections('section.move', { k: i, to: i + 1 }, i + 1); }, { icon: 'right' });
  const remove = k.button(msg('app-remove'), removeSection, { icon: 'trash', title: msg('loop-studio-take-this-section-out-undo-brings') });
  const change = select(S88L10n.t('ui-loop-studio-transition-at-the-end-notice'), v => ex('section.transition', { k: index(), mode: v }));
  const tx = (/** @type {number} */ i, /** @type {string} */ name) => d.slider(name, () => { const c = A.transitionControls(index())[i]; return c && c.max > c.min ? c : null; });
  const listen = k.button(msg('loop-studio-hear-the-ending'), () => { M.start(); const { hear: go1 } = A.transitionWindow(index()); ex(go1.cmd, go1.args); pin(); }, { icon: 'play' });
  const secSet = k.button(msg('loop-studio-section'), () => openSection(secBox.hidden), { icon: 'gear', title: msg('loop-studio-length-copies-order-and-ending') });
  const secName = h('h3.lab-h', null), secBox = h('div.lp-card', { hidden: true }, h('div.lp-row', null, secName, h('span.lab-gap'), field('Bars', bars)), h('div.lp-row', null, copy, repeat, unlink, earlier, later, remove), h('div.lp-wide.rg-lines.fill', null, field(S88L10n.t('ui-loop-studio-transition-at-the-end-notice'), change), tx(0, S88L10n.t('ui-loop-studio-start-beat-notice')), tx(1, 'Length'), listen));
  const openSection = (/** @type {boolean} */ on) => { secBox.hidden = !on; secSet.setAttribute('aria-expanded', String(on)); secSet.classList.toggle('active', on); d.rev++; };
  const sectionBox = h('section.lp-sections', { 'aria-label': msg('loop-studio-song') }, h('div.lp-row', null, chips, add, h('span.lab-gap'), secSet), secBox);
  const paintSections = () => {
    const at = sounding(), i = index(), list = M.song.sections;
    live(chips, [d.rev, at, i].join(':'), () => {
      pool(chips, list.length, j => h('button.lp-chip', { type: 'button', onclick: () => go(j) }, h('b', null), h('small', null)), (b, j) => {
        const first = list.findIndex((/** @type {any} */ x) => x.scene === list[j].scene), nBars = list[j].bars, tr = list[j].transition;
        b.classList.toggle('active', j === i); b.classList.toggle('now', j === at); b.setAttribute('aria-pressed', String(j === i));
        b.children[0].textContent = String(j + 1) + (first < j ? ' = ' + (first + 1) : ''); b.children[1].textContent = S88L10n.t('ui-loop-studio-n-bars-value-yes-bar-no-textContent', { nBars: String(nBars), value: (nBars === 1) ? 'yes' : 'no' });
        b.setAttribute('aria-label', msg('loop-studio-section-is', { index: j + 1, bars: nBars, repeats: first < j ? first + 1 : 0, transition: tr ? 'yes' : 'no', change: tr ? sentence(tr.title || tr.mode) : '', playing: j === at ? 'yes' : 'no' }));
      });
      const linked = E.sceneSections(M.song, i).length > 1, tr = list[i].transition;
      secName.textContent = msg('loop-studio-section-number', { index: i + 1 });
      bars.set([...new Set([...spec.sectionBars, list[i].bars])].sort((a, b) => a - b).map(v => [v, String(v)]), list[i].bars);
      unlink.hidden = !linked; earlier.hidden = later.hidden = remove.hidden = list.length < 2; earlier.disabled = !i; later.disabled = i === list.length - 1;
      change.set([['', 'None'], ...M.TRANSITIONS.map((/** @type {any} */ x) => [x.name, sentence(x.name)])], tr ? tr.mode : ''); listen.hidden = !tr;
    });
  };

  // ---- parts
  const tabs = h('div.lp-parts', { role: 'group', 'aria-label': msg('loop-studio-parts') }), mute = k.button(msg('loop-studio-mute'), () => ex('track.mute', { t }), { pressed: false, title: msg('loop-studio-silence-this-part') }), solo = k.button(msg('loop-studio-solo'), () => ex('track.solo', { t }), { pressed: false, title: msg('loop-studio-hear-this-part-alone') });
  const pickPart = (/** @type {number} */ q) => { endTake(); t = q; page = 0; s = Math.min(s, len() - 1); pin(); d.rev++; soon(); };
  const partBox = tabs;
  const tone = (/** @type {number} */ q) => TONES[Math.max(0, parts.findIndex((/** @type {any} */ p) => p.track === q)) % TONES.length];
  const paintParts = () => {
    pool(tabs, parts.length, j => h('button.lp-part', { type: 'button', style: { '--c': 'var(--' + TONES[j % 4] + ')' }, onclick: () => pickPart(parts[j].track) }, h('b', null), h('span.lp-mini', { 'aria-hidden': 'true' })), (b, j) => {
      const { track: q, label } = parts[j], p = patAt(index(), q), tr = M.song.tracks[q];
      b.classList.toggle('active', q === t); b.classList.toggle('off', !!tr.mute); b.setAttribute('aria-pressed', String(q === t)); b.children[0].textContent = label;
      b.setAttribute('aria-label', msg('loop-studio-part-is', { name: label, steps: p.len, muted: tr.mute ? 'yes' : 'no' }));
      mini(b.children[1], p, q ? null : -1, Math.min(32, p.len));
    });
    const tr = M.song.tracks[t]; mute.set('Mute', 'mixMute', !!tr.mute); solo.set('Solo', 'mixSolo', !!tr.solo);
  };
  /** a pattern as a row of ticks */
  function mini(/** @type {any} */ el, /** @type {any} */ p, /** @type {number | null} */ only, /** @type {number} */ size) {
    const hit = Array(size).fill(0); for (const x of p.notes) if (x.s < size && (only == null || only < 0 || x.n === only)) hit[x.s] = Math.max(hit[x.s], x.a ? 1 : 0.6);
    live(el, hit.join(), () => el.replaceChildren(...hit.map(v => h(v ? 'i' : 'i.z', { style: { '--v': String(v) } }))));
  }

  // ---- the steps
  const noteName = (/** @type {number} */ note) => H.noteName(note, M.song);
  /** the note so many steps of the scale away */
  const scaleStep = (/** @type {number} */ from, /** @type {number} */ by) => { let x = from, left = Math.abs(by); const dir = Math.sign(by); while (left > 0 && x + dir >= 24 && x + dir <= 84) { x += dir; if (M.inScale(x, M.song)) left--; } return x; };
  const restKey = (/** @type {number} */ i) => [sel, t, i].join('/');
  const setNote = (/** @type {number} */ i, /** @type {number} */ note) => { rests.delete(restKey(i)); ex('step.pitch', { s: i, n: clamp(note, 24, 84) }); };
  const rest = (/** @type {number} */ i) => { const x = noteAt(i); if (x) { rests.set(restKey(i), x.n); ex('step.gate', { s: i }); } };
  const place1 = (/** @type {number} */ i) => { const was = rests.get(restKey(i)); if (was) setNote(i, was); else ex('step.gate', { s: i }); const x = noteAt(i); if (x) hear(x.n); };
  const tap = (/** @type {number} */ i) => { const x = noteAt(i); if (x && s === i) rest(i); else if (!x) place1(i); s = i; d.rev++; };
  let span = [36, 60]; /** @type {any} */ let hand = null;
  const yOf = (/** @type {number} */ v) => 1 - (v - span[0]) / (span[1] - span[0]);

  /** sixteen steps: a bass line (p null), or one drum of the kit. The hand works the box; the keyboard its buttons */
  function strip(/** @type {number | null} */ p) {
    const bass = p == null, box = h('div.lp-steps' + (bass ? '.is-bass' : '.is-drum'), { role: 'group' });
    const cells = Array.from({ length: PAGE }, (_, j) => { const b = h('button.lp-step', { type: 'button', tabindex: -1 }, h('span.lp-note', null), h('small', { 'aria-hidden': 'true' })); b.addEventListener('focus', () => { if (!hand && s !== page * PAGE + j) { s = page * PAGE + j; d.rev++; } }); return b; });
    const lines = bass ? doc.createElementNS('http://www.w3.org/2000/svg', 'svg') : null; if (lines) { lines.setAttribute('class', 'lp-lines'); lines.setAttribute('aria-hidden', 'true'); box.append(lines); }
    box.append(...cells);
    const size = () => p == null ? pattern().len : E.padLength(pattern(), p), cols = () => box.clientWidth > 560 ? 16 : 8;
    const at = (/** @type {PointerEvent} */ e) => { const r = box.getBoundingClientRect(), c = cols(), rowsN = PAGE / c; return clamp(page * PAGE + clamp(Math.floor((e.clientY - r.top) / r.height * rowsN), 0, rowsN - 1) * c + clamp(Math.floor((e.clientX - r.left) / r.width * c), 0, c - 1), 0, size() - 1); };
    const note = (/** @type {number} */ i) => pattern().notes.find((/** @type {any} */ x) => x.s === i && (bass || x.n === p));
    const act = (/** @type {number} */ i) => {
      if (bass) return tap(i);
      if (guide) guide.touched = true;
      if (tool === 'hit' || !note(i)) ex('drum.hit', { s: i, pad: p }); else if (tool === 'accent') ex('drum.accent', { s: i, pad: p });
      s = i; d.rev++;
    };
    const level = (/** @type {number} */ i, /** @type {number} */ v) => { const j = pattern().notes.findIndex((/** @type {any} */ x) => x.s === i && x.n === p); if (j >= 0) ex('drum.velocity', { i: j, v: clamp(Math.round(v), 1, 127) }); };
    box.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
      if (e.button || hand) return; box.setPointerCapture(e.pointerId); if (!bass) pickPad(/** @type {number} */ (p), false);
      const i = at(e), x = note(i); hand = { id: e.pointerId, i, x: e.clientX, y: e.clientY, was: x ? { n: x.n, v: x.v } : null, mode: '', last: i };
    });
    box.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => {
      const g = hand; if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x, dy = g.y - e.clientY;
      if (!g.mode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        g.mode = Math.abs(dy) > Math.abs(dx) ? (bass ? 'pitch' : g.was ? 'level' : 'paint') : bass ? 'pitch' : 'paint'; g.drop = d.hold();
        if (bass && !g.was) { place1(g.i); g.was = { n: note(g.i).n }; } s = g.i;
      }
      if (g.mode === 'pitch') { const to = scaleStep(g.was.n, Math.round(dy / 9)); if (note(g.i)?.n !== to) { setNote(g.i, to); hear(to); } }
      else if (g.mode === 'level') level(g.i, g.was.v + dy * 1.3);
      else { const i = at(e), dir = Math.sign(i - g.last) || 1; for (let j = g.last; ; j += dir) { if (!!note(j) !== !g.was) ex('drum.hit', { s: j, pad: p }); if (j === i) break; } g.last = s = i; if (guide) guide.touched = true; }
      d.rev++;
    });
    const up = (/** @type {PointerEvent} */ e) => { const g = hand; if (!g || g.id !== e.pointerId) return; hand = null; if (g.drop) g.drop(); else if (e.type === 'pointerup') act(g.i); d.rev++; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('click', (/** @type {MouseEvent} */ e) => { const j = cells.indexOf(/** @type {Element} */ (e.target).closest('button')); if (e.detail === 0 && j >= 0) { if (!bass) pickPad(/** @type {number} */ (p), false); act(page * PAGE + j); } }); // (the keyboard, or a screen reader)
    box.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const i = page * PAGE + cells.indexOf(doc.activeElement); if (i < page * PAGE || e.metaKey || e.ctrlKey || e.altKey) return; const x = note(i);
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: size() - 1 }[e.key], upDown = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
      if (to != null) { s = clamp(to, 0, size() - 1); page = Math.floor(s / PAGE); paint(true); cells[s % PAGE].focus(); }
      else if (upDown && bass) { if (!x) place1(i); else { const v = clamp(x.n + upDown * (e.shiftKey ? 12 : 1), 24, 84); setNote(i, v); hear(v); } }
      else if (upDown) { if (x) level(i, x.v + upDown * 8); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && x) { if (bass) rest(i); else ex('drum.hit', { s: i, pad: p }); }
      else if (/^[sat]$/i.test(e.key) && x) { const how = { s: 'slide', a: 'accent', t: 'tie' }[e.key.toLowerCase()]; if (bass) ex('step.' + how, { s: i }); else if (how === 'accent') ex('drum.accent', { s: i, pad: p }); }
      else return;
      e.preventDefault(); e.stopPropagation(); d.rev++;
    });
    /** @param {boolean} [force] */
    function paint(force) {
      const pat = pattern(), total = size(), c = cols(), step = cursor(), tick = step == null ? -1 : p == null ? step : /** @type {number} */ (elapsed(0, pat, step)) % total, off = page * PAGE;
      if (bass && !hand) { const all = pat.notes.map((/** @type {any} */ x) => x.n), lo = Math.min(...all, 60), hi = Math.max(...(all.length ? all : [48])), low = all.length ? lo : 36, mid = Math.max(0, 14 - (hi - low)) / 2; span = [low - 1 - mid, hi + 1 + mid]; }
      const base = [d.rev, c, off, t, p].join(':'), changed = force || box._key !== base; if (!changed && box._tick === tick) return;
      if (changed) box.style.setProperty('--cols', c); box._key = base; box._tick = tick; let path1 = '';
      cells.forEach((b, j) => {
        const i = off + j, x = i < total ? note(i) : null; b.classList.toggle('now', i === tick); if (!changed) return;
        b.disabled = i >= total; b.classList.toggle('on', !!x); b.classList.toggle('accent', !!x?.a); b.classList.toggle('tie', !!(bass && x && x.l > 1)); b.classList.toggle('slide', !!(bass && x?.g)); b.classList.toggle('beat', Math.floor(i / 4) % 2 === 1);
        const mine = i === s && (bass || p === pad); b.classList.toggle('sel', mine && (bass || tool !== 'hit')); b.tabIndex = (total > off + (s % PAGE) ? s % PAGE : 0) === j ? 0 : -1;
        b.style.setProperty('--y', String(x ? (bass ? yOf(x.n) : 1 - x.v / 127) : 0)); b.children[0].textContent = bass && x ? noteName(x.n) : ''; b.children[1].textContent = i % 4 ? '' : String(i + 1);
        b.setAttribute('aria-pressed', String(!!x));
        b.setAttribute('aria-label', msg('loop-studio-step-is', { index: i + 1, kind: !x ? 'rest' : bass ? 'note' : 'hit', note: x && bass ? noteName(x.n) : '', strength: x ? x.v : 0, slide: x?.g && bass ? 'yes' : 'no', accent: x?.a ? 'yes' : 'no', tie: bass && x?.l > 1 ? 'yes' : 'no' }));
        if (bass && x?.g) { let q = null; for (const y of pat.notes) if (y.s < i && (!q || y.s > q.s)) q = y; if (q && q.s >= off) { // the slide, drawn from the note it leaves
          const rowsN = PAGE / c, xy = (/** @type {number} */ a, /** @type {number} */ v, /** @type {number} */ dx) => [((a - off) % c + dx) / c * 100, (Math.floor((a - off) / c) + 0.16 + 0.58 * yOf(v)) / rowsN * 100]; const a = xy(q.s, q.n, 0.5), z = xy(i, x.n, 0.5); if (Math.floor((q.s - off) / c) === Math.floor(j / c)) path1 += `<line x1="${a[0]}%" y1="${a[1]}%" x2="${z[0]}%" y2="${z[1]}%"/>`; else path1 += `<line x1="${z[0] - 60 / c}%" y1="${z[1]}%" x2="${z[0]}%" y2="${z[1]}%"/>`; } }
      });
      if (changed && lines) lines.innerHTML = path1;
      if (changed) box.setAttribute('aria-label', bass ? msg('loop-studio-steps-of', { name: partName() }) : msg('loop-studio-steps-of', { name: padName(/** @type {number} */ (p)) }));
    }
    return { el: box, paint };
  }

  const pages = h('div.lp-pages', { role: 'group', 'aria-label': msg('loop-studio-which-steps') });
  const lengthOf = select('Steps', v => resize(+v)), lengthField = field('Steps', lengthOf), meet = k.button('', () => { const c = A.sectionCycle(M.song, index(), tracks); if (c) ex('section.bars', { k: index(), bars: c.bars }); });
  /** a longer loop makes this section long enough to hear it all: one undo step */
  function resize(/** @type {number} */ v) {
    const q = scene().pats[t], i = index(), need = barsFor(t, v || pattern().len), more = need > M.song.sections[i].bars && (v || 0) > len(), drop = d.hold();
    if (t) ex('pattern.len', { value: v }, { at: { track: t, pattern: q } }); else ex('drum.length', { pad, value: v }, { at: { track: 0, pattern: q } });
    if (more) { ex('section.bars', { k: i, bars: need }); say(msg('loop-studio-section-now-lasts', { index: i + 1, bars: need })); }
    drop(); s = Math.min(s, len() - 1); page = Math.min(page, Math.ceil(len() / PAGE) - 1); d.rev++;
  }
  const kitLength = select(S88L10n.t('ui-loop-studio-steps-of-the-whole-kit-notice'), v => { const q = scene().pats[0], need = barsFor(0, +v), i = index(), drop = d.hold(); ex('pattern.len', { value: +v }, { at: { track: 0, pattern: q } }); if (need > M.song.sections[i].bars) ex('section.bars', { k: i, bars: need }); drop(); page = 0; s = 0; d.rev++; }), kitField = field(S88L10n.t('ui-loop-studio-kit-steps-notice'), kitLength);
  const lengthRow = h('div.lp-row.lp-len', null, ...(parts.length > 1 ? [mute, solo] : []), pages, h('span.lab-gap'), kitField, lengthField, meet);
  const lengths = (/** @type {number} */ v) => [...new Set([...Array.from({ length: 16 }, (_, i) => i + 1), ...spec.stepLengths, v])].sort((a, b) => a - b);
  const paintLength = () => {
    const total = len(), nPages = Math.ceil(total / PAGE), step = cursor(), at = step == null ? -1 : Math.floor((t ? step : /** @type {number} */ (elapsed(0, pattern(), step)) % total) / PAGE);
    live(pages, [d.rev, page, at, nPages].join(), () => {
      pages.hidden = nPages < 2;
      pool(pages, nPages < 2 ? 0 : nPages, j => h('button.lp-page', { type: 'button', onclick: () => { page = j; s = j * PAGE; d.rev++; } }), (b, j) => { b.textContent = (j * PAGE + 1) + '–' + Math.min(total, (j + 1) * PAGE); b.setAttribute('aria-pressed', String(j === page)); b.classList.toggle('active', j === page); b.classList.toggle('now', j === at); });
      const own = !t && pattern().padSteps?.[pad]; kitField.hidden = !!t; lengthField.firstChild.textContent = t ? msg('loop-studio-steps') : msg('loop-studio-steps-of', { name: padName(pad) });
      if (!t) kitLength.set(lengths(pattern().len).map(v => [v, String(v)]), pattern().len);
      lengthOf.set([...(t ? [] : [[0, S88L10n.t('ui-loop-studio-as-the-kit-tip')]]), ...lengths(total).map(v => [v, String(v)])], t ? total : own || 0);
      const c = A.sectionCycle(M.song, index(), tracks), odd = c && !c.aligned && c.bars <= 256; meet.hidden = !odd; if (odd) { meet.set('Fit ' + c.bars + ' bars', 'steps'); meet.title = msg('loop-studio-loops-meet', { bars: c.period }); }
    });
  };

  // ---- a bass part
  const line = strip(null), about = h('p.lp-about', { 'aria-live': 'off' });
  const flags = (spec.switches || []).map((/** @type {any} */ o) => { const b = k.button(o.label, () => { if (noteAt(s)) ex('step.' + o.action, { s }); }, { pressed: false, title: C.tipOf('step.' + o.action, { s: 0 }) }); b._how = o.action; return b; });
  const restBtn = k.button(msg('loop-studio-rest'), () => { if (noteAt(s)) rest(s); else place1(s); d.rev++; }, { title: msg('loop-studio-silence-this-step-or-bring-its') });
  let octave = 3;
  const keys = k.piano('Note', 0, (/** @type {number} */ pc) => { const v = octave * 12 + pc; setNote(s, v); hear(v); d.rev++; }), oct = k.stepper('Octave', octave - 1, 1, 6, (/** @type {number} */ v) => { const x = noteAt(s); octave = v + 1; if (x) { const to = clamp(octave * 12 + x.n % 12, 24, 84); setNote(s, to); hear(to); } d.rev++; });
  const bassCard = h('div.lp-card', null, line.el, h('div.lp-row', null, about, h('span.lp-lbl', { 'aria-hidden': 'true' }, msg('loop-studio-octave')), oct), h('div.lp-row.lp-flags', null, ...flags, restBtn), keys);
  const paintBass = () => {
    line.paint();
    live(bassCard, [d.rev, s, t].join(), () => {
      const x = noteAt(s); about.textContent = (x ? msg('loop-studio-step-note', { index: s + 1, note: noteName(x.n) }) : msg('loop-studio-step-rest', { index: s + 1 }));
      if (x) octave = Math.floor(x.n / 12); oct.set(octave - 1);
      keys.set(x ? x.n % 12 : -1); [...keys.children].forEach((b, i) => { b.classList.toggle('in', M.inScale(i, M.song)); if (!x) b.tabIndex = i ? -1 : 0; });
      for (const b of flags) { b.disabled = !x; const on = !!(x && { slide: x.g, accent: x.a, tie: x.l > 1 }[/** @type {'slide'} */ (b._how)]); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('active', on); }
      restBtn.set(x ? 'Rest' : S88L10n.t('ui-loop-studio-add-note-notice'));
    });
  };

  // ---- the drums: a pad to play and choose, and its steps; on a wide page every drum's steps at once
  const pickPad = (/** @type {number} */ p, sound = true) => { if (sound) { M.start(); ex('drum.pad', { pad: p, tap: true }); if (tapIn) tapped(p); } if (p !== pad) { pad = p; if (page * PAGE >= len()) page = 0; s = Math.min(s, len() - 1); d.rev++; soon(); } };
  /** a pad hit while it plays goes into the pattern at the nearest step */
  function tapped(/** @type {number} */ p) {
    const step = cursor(); if (step == null) return; const total = E.padLength(pattern(), p), pos = M.transport.posSteps || 0, i = (/** @type {number} */ (elapsed(0, pattern(), step)) + (pos % 1 > 0.5 ? 1 : 0)) % total;
    if (!pattern().notes.some((/** @type {any} */ x) => x.s === i && x.n === p)) ex('drum.hit', { s: i, pad: p }, { merge: 'lp.tap' });
  }
  const pads = spec.pads.map((/** @type {any} */ o) => {
    const b = h('button.lp-pad', { type: 'button' }, h('b', null, o.label), h('span.lp-mini', { 'aria-hidden': 'true' }), h('small', null)), row = strip(o.pad);
    b.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (!e.button) pickPad(o.pad); });
    b.addEventListener('click', (/** @type {MouseEvent} */ e) => { if (e.detail === 0) pickPad(o.pad); });
    return { o, b, row, el: [b, row.el] };
  });
  const tools = (spec.tools || []).filter((/** @type {any} */ o) => ['hit', 'accent', 'velocity'].includes(o.action)), has = (/** @type {string} */ a) => (spec.tools || []).find((/** @type {any} */ o) => o.action === a);
  const toolSeg = k.seg(S88L10n.t('ui-loop-studio-what-a-tap-does-notice'), tools.map((/** @type {any} */ o) => [o.action, o.label, null, { hit: S88L10n.t('ui-loop-studio-tap-to-add-or-take-away-notice'), accent: S88L10n.t('ui-loop-studio-tap-a-hit-to-give-it-notice'), velocity: S88L10n.t('ui-loop-studio-tap-a-hit-then-set-its-notice') }[/** @type {'hit'} */ (o.action)]]), 'hit', (/** @type {string} */ v) => { tool = v; d.rev++; });
  const padMute = k.button(msg('loop-studio-mute'), () => ex('pad.mute', { t: 0, pad }), { pressed: false }), padSolo = k.button(msg('loop-studio-solo'), () => ex('pad.solo', { t: 0, pad }), { pressed: false });
  const taps = k.button(msg('loop-studio-record-taps'), () => { tapIn = !tapIn; taps.set(S88L10n.t('ui-loop-studio-record-taps-notice'), 'rec', tapIn); if (tapIn && !A.playing()) loop(); }, { icon: 'rec', pressed: false, title: msg('loop-studio-play-the-pads-while-it-loops') });
  const strength = d.slider('Velocity', () => { const j = drums && !t ? pattern().notes.findIndex((/** @type {any} */ x) => x.s === s && x.n === pad) : -1; return tool !== 'velocity' || j < 0 ? null : { min: 1, max: 127, def: 100, get: () => pattern().notes[j]?.v ?? 100, set: (/** @type {number} */ v) => ex('drum.velocity', { i: j, v }) }; }, { label: () => S88L10n.t('ui-loop-studio-step-value-label', { value: String((s + 1)) }) });
  const drumCard = h('div.lp-card', null, h('div.lp-kit', { style: { '--pads': String(pads.length) } }, ...pads.flatMap((/** @type {any} */ p) => p.el)),
    h('div.lp-row', null, tools.length > 1 ? toolSeg : null, taps, h('span.lab-gap'), has('mute') ? padMute : null, has('solo') ? padSolo : null), strength);
  const flash = new Map();
  const paintDrums = () => {
    const pat = pattern(), step = cursor(), tr = M.song.tracks[0], tick = step == null ? null : elapsed(0, pat, step), wide = drumCard.clientWidth > 620; drumCard.classList.toggle('wide', wide);
    for (const { o, b, row } of pads) {
      const p = o.pad, total = E.padLength(pat, p), hit = tick != null && pat.notes.some((/** @type {any} */ x) => x.n === p && x.s === tick % total); if (hit && flash.get(p) !== tick) { flash.set(p, tick); } b.classList.toggle('hit', !!hit);
      row.el.hidden = !wide && p !== pad; if (!row.el.hidden) row.paint();
      live(b, [d.rev, pad].join(), () => {
        const mix = A.padMix(tr, p); b.classList.toggle('active', p === pad); b.classList.toggle('off', mix.off); b.setAttribute('aria-pressed', String(p === pad)); b.children[2].textContent = mix.status || (pat.padSteps?.[p] ? S88L10n.t('ui-loop-studio-total-steps-textContent', { total: String(total) }) : '');
        b.setAttribute('aria-label', (mix.status ? msg('loop-studio-play-pad-status', { name: o.label, status: mix.status }) : msg('loop-studio-play-pad', { name: o.label }))); mini(b.children[1], pat, p, Math.min(16, total));
      });
    }
    live(drumCard, [d.rev, pad].join(), () => { const mix = A.padMix(tr, pad); padMute.set('Mute ' + padName(pad), 'mixMute', mix.mute); padSolo.set('Solo ' + padName(pad), 'mixSolo', mix.solo); });
  };

  // ---- the filter: one hand on two controls, recorded as it moves or drawn
  const dests = new Map(); for (const o of spec.sliders || []) if (o.record) { const x = M.destOf(A.destFor('patch.value', { key: o.key })?.id); if (x) dests.set(o.key, x); }
  const laneNo = (/** @type {string} */ x) => pattern().lanes.findIndex((/** @type {any} */ l) => l.dst === dests.get(x)?.id), laneOf = (/** @type {string} */ x) => { const l = pattern().lanes[laneNo(x)]; return l && l.on !== 0 ? l : null; };
  const laneStep = (/** @type {any} */ l) => { const step = cursor(); if (step == null) return s % l.vals.length; const at = M.laneIndex(l, step, M.trackState?.[t]?.pass || 0, pattern().len); return at < 0 ? 0 : at; };
  const bound = (/** @type {string} */ x) => C.bind('patch.value', { key: x });
  /** what a control is at now: its curve's value at the playhead, or its own */
  const valueOf = (/** @type {string} */ x) => { const l = laneOf(x), g = dests.get(x); if (!l) return bound(x).get(); const v = A.notesParts.heldVals(l.vals)[laneStep(l)]; return v == null || v < 0 ? bound(x).get() : Math.round(g.min + (g.max - g.min) * v / 127); };
  /** @type {Map<string, any>} */ const moves = new Map();
  const seven = (/** @type {any} */ g, /** @type {number} */ v) => clamp(Math.round((v - g.min) * 127 / (g.max - g.min)), 0, 127);
  function writeStep(/** @type {string} */ x, /** @type {number} */ v) {
    const step = cursor(), g = dests.get(x); if (step == null || step >= pattern().len) return;
    const j = laneNo(x), l = pattern().lanes[j], at = l ? M.laneIndex(l, step, M.trackState?.[t]?.pass || 0, pattern().len) : step; if (at < 0) return;
    const vals = l ? l.vals.slice() : Array(pattern().len).fill(-1), to = seven(g, v); if (vals[at] === to) return; vals[at] = to;
    ex('lane.draw', { dst: g.id, vals }, { at: here(), merge: 'studio.take', label: S88L10n.t('ui-loop-studio-record-moves-label') });
  }
  /** a control moved: into the take while recording; a curve moves as a whole; else the sound itself */
  function move(/** @type {string} */ x, /** @type {number} */ v) {
    const g = dests.get(x), l = g && laneOf(x);
    if (record && g) { moves.set(x, { v }); if (cursor() != null) writeStep(x, v); else if (!l) ex('patch.value', { key: x, value: v }); return; }
    if (!l) { ex('patch.value', { key: x, value: v }); return; }
    let m = moves.get(x); if (!m) moves.set(x, m = { vals: l.vals.slice(), from: valueOf(x) });
    const by = (v - m.from) * 127 / (g.max - g.min); ex('lane.draw', { dst: g.id, vals: m.vals.map((/** @type {number} */ y) => y < 0 ? y : clamp(Math.round(y + by), 0, 127)) }, { at: here(), merge: 'lp.move.' + x, label: S88L10n.t('ui-loop-studio-move-the-curve-label') });
  }
  const letGo = () => moves.clear();
  function endTake() { if (!record) return; record = false; moves.clear(); Doc.seal(); d.rev++; }
  const rec = k.button(spec.recordLabel || msg('loop-studio-record-moves'), () => { if (record) return endTake(); Doc.seal(); record = true; d.rev++; if (!looping() || sounding() !== index()) { if (looping()) go(index()); else loop(); } }, { icon: 'rec', title: msg('loop-studio-loop-this-section-and-keep-every') });
  const clear = k.button(msg('loop-studio-clear-moves'), () => { endTake(); const ids = new Set([...dests.values()].map(g => g.id)); const drop = d.hold(); for (let j = pattern().lanes.length - 1; j >= 0; j--) if (ids.has(pattern().lanes[j].dst)) ex('lane.remove', { j }, { at: here(), label: S88L10n.t('ui-loop-studio-clear-moves-label') }); drop(); }, { icon: 'eraser', title: msg('loop-studio-take-the-curves-off-this-part') });
  const [ax, ay] = (spec.sliders || []).slice(0, 2); /** @type {any} */ let padDrop = null; const trail = /** @type {number[][]} */ ([]);
  const norm = (/** @type {string} */ x) => { const b = bound(x); return (valueOf(x) - b.min) / (b.max - b.min); }, denorm = (/** @type {string} */ x, /** @type {number} */ v) => { const b = bound(x); return Math.round(b.min + v * (b.max - b.min)); };
  const sweep = (/** @type {number} */ x, /** @type {number} */ y) => { if (!padDrop) { padDrop = d.hold(); M.start(); } move(ax.key, denorm(ax.key, x)); move(ay.key, denorm(ay.key, 1 - y)); };
  const xy = ax && ay ? k.stage({ name: ax.label + ' across, ' + ay.label.toLowerCase() + ' up', cls: 'lp-xy', cursor: false, press: sweep, drag: sweep, up: () => { letGo(); if (padDrop) padDrop(); padDrop = null; } }) : null;
  if (xy) xy.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'); if (!x && !y) return; const by = (e.shiftKey ? 8 : 2) / 100, drop = d.hold(); if (x) move(ax.key, denorm(ax.key, clamp(norm(ax.key) + x * by, 0, 1))); if (y) move(ay.key, denorm(ay.key, clamp(norm(ay.key) + y * by, 0, 1))); letGo(); drop(); });
  const paintXY = () => {
    if (!xy || !xy.clientWidth) return; const x = norm(ax.key), y = norm(ay.key);
    live(xy, [x, y, record, xy.clientWidth, A.playing()].join(), () => {
      const f = k.fit(xy); if (!f) return; const { g, w: W, h: Hh } = f, c = k.ink(), colour = getComputedStyle(doc.documentElement).getPropertyValue('--' + tone(t)).trim(); g.fillStyle = c.bg; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = c.grid; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(W * i / 8, 0); g.lineTo(W * i / 8, Hh); } for (let i = 1; i < 4; i++) { g.moveTo(0, Hh * i / 4); g.lineTo(W, Hh * i / 4); } g.stroke();
      const cx = x * W, flat = Hh * 0.62, top = flat - y * (Hh * 0.62 - 14), wide = 26 - y * 12; // the filter's response: flat, its peak, its fall
      g.beginPath(); g.moveTo(0, flat); for (let q = 0; q <= W; q += 2) { const z = (q - cx) / wide, peak = (flat - top) * Math.exp(-z * z), fall = q > cx ? (Hh - flat + 8) * (1 - Math.exp(-(q - cx) / 44)) : 0; g.lineTo(q, flat - peak + fall); }
      g.lineTo(W, Hh + 2); g.lineTo(0, Hh + 2); g.closePath(); g.globalAlpha = 0.2; g.fillStyle = colour; g.fill(); g.globalAlpha = 1; g.strokeStyle = colour; g.lineWidth = 3; g.stroke();
      const py = (1 - y) * Hh; if (A.playing() && !padDrop) { trail.push([cx, py]); if (trail.length > 24) trail.shift(); } else trail.length = 0;
      g.fillStyle = c.mut; trail.forEach(([a, b], i) => { g.globalAlpha = i / 48; g.fillRect(a - 2, b - 2, 4, 4); }); g.globalAlpha = 1;
      g.beginPath(); g.arc(clamp(cx, 13, W - 13), clamp(py, 13, Hh - 13), 12, 0, 7); g.fillStyle = record ? '#E52521' : c.ink; g.fill(); g.lineWidth = 2; g.strokeStyle = c.bg; g.stroke();
    });
    live(xySay, [valueOf(ax.key), valueOf(ay.key)].join(), () => { xySay.textContent = ax.label + ' ' + valueOf(ax.key) + ', ' + ay.label.toLowerCase() + ' ' + valueOf(ay.key); });
  };
  const xySay = h('p.lab-say', null);
  const tones = (spec.sliders || []).map((/** @type {any} */ o) => d.slider(o.label, () => t ? { ...bound(o.key), get: () => valueOf(o.key), set: (/** @type {number} */ v) => move(o.key, v) } : null, { end: letGo, label: () => o.label + (laneOf(o.key) ? ' ~' : '') }));
  // drawing one: a point where the finger goes, a line between points
  const curveSeg = k.seg(S88L10n.t('ui-loop-studio-control-to-draw-notice'), (spec.sliders || []).filter((/** @type {any} */ o) => dests.has(o.key)).map((/** @type {any} */ o) => [o.key, o.label]), curveKey, (/** @type {string} */ v) => { curveKey = v; d.rev++; });
  /** @type {any} */ let curveDrop = null, lastCol = -1, lastVal = 0;
  const points = (/** @type {any} */ l, /** @type {number} */ total) => { const p = Array(total).fill(-1); if (l) for (const i of E.laneHandles(l)) p[i] = l.vals[i]; return p; };
  function draw(/** @type {number} */ x, /** @type {number} */ y) {
    const j = laneNo(curveKey), l = pattern().lanes[j], total = l ? l.vals.length : pattern().len, at = Math.min(total - 1, Math.floor(x * total)), v = Math.round((1 - y) * 127), p = points(l, total);
    if (!curveDrop) { curveDrop = d.hold(); lastCol = at; lastVal = v; }
    for (let i = Math.min(at, lastCol); i <= Math.max(at, lastCol); i++) p[i] = at === lastCol ? v : Math.round(lastVal + (v - lastVal) * (i - lastCol) / (at - lastCol));
    lastCol = at; lastVal = v; ex('lane.draw', { dst: dests.get(curveKey).id, points: p }, { at: here(), merge: 'lp.draw', label: S88L10n.t('ui-loop-studio-draw-a-curve-label') });
  }
  const curveEnd = () => { if (curveDrop) curveDrop(); curveDrop = null; };
  const curve = k.stage({ name: 'Curve over the steps. Arrows move, Enter sets a point', cls: 'lp-curve', grid: [16, 16], press: draw, drag: draw, up: curveEnd, key: (/** @type {number} */ x, /** @type {number} */ y) => { draw(x, y); curveEnd(); } });
  const curveOff = k.button(msg('loop-studio-clear-this-curve'), () => { const j = laneNo(curveKey); if (j >= 0) ex('lane.remove', { j }); }, { icon: 'trash' }), curveLen = select(S88L10n.t('ui-loop-studio-steps-in-this-curve-notice'), v => { const j = laneNo(curveKey); if (j >= 0) ex('lane.length', { j, value: +v }); }), curveField = field(S88L10n.t('ui-loop-studio-curve-steps-notice'), curveLen);
  const curveMore = k.more(S88L10n.t('ui-loop-studio-draw-a-curve-notice'), [curveSeg, curve, h('div.lp-row', null, curveField, curveOff)]);
  const paintCurve = () => {
    if (!curveMore.open) return; const l = laneOf(curveKey), at = l && cursor() != null ? laneStep(l) : -1, c2 = curve.at;
    live(curve, [d.rev, curveKey, at, curve.clientWidth, c2 && c2.x + '/' + c2.y].join(), () => {
      const f = k.fit(curve); if (!f) return; const { g, w: W, h: Hh } = f, c = k.ink(), total = l ? l.vals.length : pattern().len, colour = getComputedStyle(doc.documentElement).getPropertyValue('--' + tone(t)).trim(), x = (/** @type {number} */ i) => (i + 0.5) / total * W, y = (/** @type {number} */ v) => (1 - v / 127) * (Hh - 16) + 8;
      g.fillStyle = c.bg; g.fillRect(0, 0, W, Hh); g.fillStyle = c.rec; for (let i = 0; i < total; i += 8) g.fillRect((i + 4) / total * W, 0, 4 / total * W, Hh); if (at >= 0) { g.fillStyle = '#FFB800'; g.fillRect(at / total * W, 0, W / total, Hh); }
      if (l) { const held = A.notesParts.heldVals(l.vals); g.strokeStyle = colour; g.lineWidth = 3; g.beginPath(); held.forEach((/** @type {number} */ v, /** @type {number} */ i) => { if (i) g.lineTo(x(i), y(v)); else g.moveTo(x(i), y(v)); }); g.stroke(); g.fillStyle = c.ink; for (const i of E.laneHandles(l)) { g.beginPath(); g.arc(x(i), y(l.vals[i]), total > 32 ? 2.5 : 5, 0, 7); g.fill(); } }
      else { g.fillStyle = c.mut; g.font = '14px ' + getComputedStyle(curve).fontFamily; g.textAlign = 'center'; g.fillText(msg('loop-studio-draw-here-it-repeats-with-the'), W / 2, Hh / 2); }
      if (c2) k.cross(g, c2.x * W, c2.y * Hh);
    });
    live(curveOff, [d.rev, curveKey].join(), () => { curveOff.hidden = curveField.hidden = !l; if (l) curveLen.set([[0, S88L10n.t('ui-loop-studio-as-the-pattern-tip')], ...lengths(l.vals.length).map(v => [v, String(v)])], l.steps || 0); });
  };
  const filterCard = h('section.lp-card', { 'aria-label': spec.group || msg('loop-studio-sound') }, h('div.lp-row', null, h('h3.lab-h', null, spec.group || msg('loop-studio-sound')), h('span.lab-gap'), ...(dests.size ? [rec, clear] : [])), xy, ...(xy ? [xySay] : []), ...tones, ...(dests.size ? [curveMore] : []));
  const paintFilter = () => { live(rec, [record, d.rev, t].join(), () => { rec.set(record ? S88L10n.t('ui-loop-studio-stop-recording-notice') : spec.recordLabel || S88L10n.t('ui-loop-studio-record-moves-notice'), record ? 'stop' : 'rec', record); rec.classList.toggle('t-red', record); clear.disabled = ![...dests.keys()].some(x => laneNo(x) >= 0); }); paintXY(); paintCurve(); };

  // ---- time, envelopes, the mix
  const cmd = (/** @type {string} */ label, /** @type {string} */ id, /** @type {() => any} */ args, o = {}) => d.slider(label, () => { const a = args(); return a && C.get(id) ? C.bind(id, a) : null; }, o);
  const timeCard = h('section.lp-card', { 'aria-label': msg('loop-studio-time') }, h('h3.lab-h', null, msg('loop-studio-time')), cmd(S88L10n.t('ui-loop-studio-tempo-label'), 'song.bpm', () => ({})), ...(spec.timing || []).map((/** @type {any} */ o) => cmd(o.label, 'song.' + o.key, () => ({}))));
  const envs = spec.envelopes || [], envArgs = (/** @type {string} */ x) => { if (!t || !envs[env]) return null; const filter = envs[env].target === 'filter', p = M.song.tracks[t].patch, e = filter ? p.menv : p.ops[0]?.env; return e && !e.pts?.length ? { where: filter ? 'menv' : 'op', k: 0, key: x } : null; };
  const envMore = envs.length ? k.more('Envelopes', [k.seg('Envelope', envs.map((/** @type {any} */ e, /** @type {number} */ i) => [i, e.label]), 0, (/** @type {number} */ v) => { env = v; d.rev++; }), h('div.lp-wide.rg-lines.fill', null, ...[['a', 'Attack'], ['d', 'Decay'], ['s', 'Sustain'], ['r', 'Release']].map(([x, name]) => d.slider(name, () => { const a = envArgs(x); return a && { ...C.bind('env.value', a), fmt: (/** @type {number} */ v) => x === 's' ? v + '%' : v < 1000 ? v + ' ms' : (v / 1000).toFixed(1) + ' s' }; }, x === 's' ? {} : { curve: 'time' })))]) : null;
  const mixCard = h('section.lp-card', { 'aria-label': msg('loop-studio-mix') }, h('h3.lab-h', null, msg('loop-studio-mix')), cmd(S88L10n.t('ui-loop-studio-level-label'), 'track.level', () => ({ t })), ...(spec.sends || []).map((/** @type {any} */ o) => cmd(o.label, 'track.send', () => ({ t, k: o.slot }))));

  // ---- what changes the pattern as it plays, and effects on the part
  const mangleBox = h('div.lp-wide.rg-lines.fill'), mangleBtns = h('div.lab-bar'), mangleAdd = select(S88L10n.t('ui-loop-studio-another-change-notice'), v => { if (v) ex('mangle.add', { type: v }); });
  const mangleMore = k.more('Changes', [h('p.lab-say', null, msg('loop-studio-these-change-how-the-pattern-plays')), mangleBtns, mangleAdd, mangleBox]);
  const byType = () => spec[t ? 'bassMangles' : 'drumMangles'] || [];
  const paintMangles = () => {
    const list = pattern().mangles, names = byType(), kinds = D.manglesFor(M.song.tracks[t].mode).map((/** @type {any} */ x) => x.type), nameOf = (/** @type {string} */ x) => names.find((/** @type {any} */ o) => o.type === x)?.label || sentence(x);
    live(mangleBtns, [d.rev, t].join(), () => {
      pool(mangleBtns, names.length, j => { const b = k.button('', () => { const { type } = byType()[j], i = pattern().mangles.findIndex((/** @type {any} */ m) => m.type === type); if (i >= 0) ex('mangle.remove', { i }); else ex('mangle.add', { type }); }, { pressed: false }); return b; }, (b, j) => { b.set(names[j].label, null, list.some((/** @type {any} */ m) => m.type === names[j].type)); b.title = C.tipOf('mangle.add', { type: names[j].type }); });
      mangleAdd.set([['', S88L10n.t('ui-loop-studio-more-changes-tip')], ...kinds.filter((/** @type {string} */ x) => !names.some((/** @type {any} */ o) => o.type === x)).map((/** @type {string} */ x) => [x, nameOf(x)])], '');
      mangleMore.querySelector('summary').textContent = msg('loop-studio-changes-on', { count: list.length });
    });
    live(mangleBox, t + '|' + scene().pats[t] + '|' + list.map((/** @type {any} */ m) => m.type).join(), () => {
      d.forget(mangleBox);
      mangleBox.replaceChildren(...list.map((/** @type {any} */ m, /** @type {number} */ i) => k.group(nameOf(m.type), h('div.lp-wide.rg-lines.fill', null, ...D.mangleParams(M.song, m).filter((/** @type {any[]} */ q) => q[2] !== 't').map((/** @type {any[]} */ [id, label, kind, a, b, def]) => {
        const get = () => pattern().mangles[i]?.p?.[id] ?? def, set = (/** @type {any} */ value) => ex('mangle.param', { i, k: id, value });
        if (kind === 'n') return d.slider(sentence(label), () => pattern().mangles[i]?.type === m.type ? { min: a, max: b, def, get, set } : null);
        const opts = D.optsOf(a); return Array.isArray(opts) ? d.choice(sentence(label), () => ({ get, set }), opts.map(sentence), { few: 4 }) : null;
      })), k.button(msg('loop-studio-take-off'), () => ex('mangle.remove', { i }), { icon: 'trash', name: S88L10n.t('ui-loop-studio-take-off-value-notice', { value: String(nameOf(m.type)) }) }))));
    });
  };
  const fxAdd = select(S88L10n.t('ui-loop-studio-add-an-effect-notice'), v => { if (v) { M.start(); ex('studio.put', { t, name: v }); pin(); } }), fxBox = h('div.lp-wide.rg-lines.fill'), fxMore = k.more('Effects', [fxAdd, fxBox]);
  const paintEffects = () => {
    const list = A.inserts(M.song.tracks[t]);
    live(fxMore, [d.rev, t].join(), () => { fxAdd.set([['', S88L10n.t('ui-loop-studio-add-an-effect-tip')], ...(A.editorStudios.filter((/** @type {any} */ c) => c.tools).flatMap((/** @type {any} */ c) => c.tools.filter((/** @type {any} */ f) => !A.studioOn({ name: f.name, t })).map((/** @type {any} */ f) => [f.name, sentence(f.name), c.title])))], ''); fxMore.querySelector('summary').textContent = msg('loop-studio-effects-on', { count: list.length }); });
    live(fxBox, t + '|' + list.map((/** @type {any} */ x) => x.type + x.prog + (x.on !== 0)).join(), () => {
      d.forget(fxBox); fxBox.replaceChildren(...list.map((/** @type {any} */ x, /** @type {number} */ i) => {
        const name = sentence(x.type === 'USER' ? M.song.micro?.[x.prog]?.name : x.type), on = x.on !== 0, face = A.studioGuide({ t, slot: i })?.face;
        return k.group(name, h('div.lp-wide.rg-lines.fill', null, ...D.insertParams(x, M.song).slice(0, 6).map((/** @type {any} */ q, /** @type {number} */ j) => d.slider(sentence(q.label), () => { if (!A.inserts(M.song.tracks[t])[i]) return null; const b = C.bind('insert.param', { t, slot: i, k: j }, { min: q.min ?? 0, max: q.max ?? 100, def: q.def }), c = face?.controls[j]; if (c?.unit) b.fmt = (/** @type {number} */ v) => A.faceValue(c, v, q.max ?? 100); return b; }))),
          k.button(on ? msg('loop-studio-on') : msg('loop-studio-off'), () => ex('insert.bypass', { t, slot: i }), { icon: 'power', pressed: on, name: name + ' on' }), k.button(msg('loop-studio-take-off'), () => ex('insert.remove', { t, slot: i }), { icon: 'trash', name: S88L10n.t('ui-loop-studio-take-off-name-notice', { name: String(name) }) }));
      }));
    });
  };

  // ---- the key and the chords
  const prog = () => A.progOfScene(M.song, scene()), progNo = () => M.song.progs.indexOf(prog());
  const keyOf = select('Key', v => ex('song.key', { value: +v })), scaleOf = select('Scale', v => ex('song.scale', { value: v })), chordRow = h('div.lp-chords', { role: 'group', 'aria-label': msg('loop-studio-chords') }), chordAdd = select(S88L10n.t('ui-loop-studio-add-a-chord-notice'), v => { if (v === '') return; M.start(); const p = progNo(), i = prog().chords.length - 1; chord = i + 1; ex('chord.add', { p, i, chord: A.chordPalette(M.song)[+v].chord }); d.rev++; });
  const follows = basses.map((/** @type {number} */ q) => { const el = select(partName(q) + ' follows the chords', v => ex('track.follow', { t: q, value: A.FOLLOWS.indexOf(v) })); return { q, el }; });
  const chordKeys = k.piano('Root', 0, (/** @type {number} */ pc) => { M.start(); A.pressChordKey(progNo(), chord, pc); }), quality = select('Quality', v => { M.start(); ex('chord.q', { p: progNo(), i: chord, value: +v }); }), beats = k.stepper('Beats', 4, 1, 64, (/** @type {number} */ v) => ex('chord.beats', { p: progNo(), i: chord, value: v })), chordOff = k.button(msg('loop-studio-remove-chord'), () => ex('chord.remove', { p: progNo(), i: chord }), { icon: 'trash' });
  const own = k.button(msg('loop-studio-give-this-section-its-own-chords'), () => { ex('scene.newProg', { k: E.sceneIndex(M.song, sel), open: false }, { label: S88L10n.t('ui-loop-studio-separate-chords-label') }); }, { icon: 'dup' }), chordEdit = h('div.lp-stack.lp-chordkeys', null, chordKeys, h('div.lp-row', null, field('Quality', quality), k.group(msg('loop-studio-beats'), beats), chordOff));
  const chordMore = basses.length ? k.more(S88L10n.t('ui-loop-studio-key-and-chords-notice'), [h('div.lp-row', null, field('Key', keyOf), field('Scale', scaleOf)), chordRow, h('div.lp-row', null, chordAdd, own), chordEdit, k.group(msg('loop-studio-parts-that-follow-the-chords'), ...follows.map((/** @type {any} */ f) => field(partName(f.q), f.el)))]) : null;
  const paintChords = () => {
    if (!chordMore || !chordMore.open) return; const p = progNo(), list = prog().chords, at = A.playingChord(p); chord = clamp(chord, 0, Math.max(0, list.length - 1));
    live(chordMore, [d.rev, at, chord].join(), () => {
      const names = M.NOTE_NAMES.map((_, /** @type {number} */ i) => H.rootNames({ key: i, scale: M.song.scale })[i]);
      keyOf.set(names.map((/** @type {string} */ x, /** @type {number} */ i) => [i, x]), M.song.key); scaleOf.set(M.scaleChoices(M.song.scale).map(x => [x, S88Scale.name(x)]), M.song.scale);
      pool(chordRow, list.length, j => h('button.lp-chip', { type: 'button', onclick: () => { chord = j; M.start(); if (!A.playing()) ex('chord.select', { p: progNo(), i: j }); d.rev++; } }, h('b', null), h('small', null)), (b, j) => { b.children[0].textContent = H.name(list[j], M.song); b.children[1].textContent = S88L10n.t('ui-loop-studio-beats-value-yes-beat-no-beats-textContent', { beats: String(list[j].beats), value: (list[j].beats === 1) ? 'yes' : 'no' }); b.classList.toggle('active', j === chord); b.classList.toggle('now', j === at); b.setAttribute('aria-pressed', String(j === chord)); });
      const palette = A.chordPalette(M.song); chordAdd.set([['', S88L10n.t('ui-loop-studio-add-a-chord-tip')], ...palette.map((/** @type {any} */ x, /** @type {number} */ i) => [i, H.name(x.chord, M.song), x.inKey ? S88L10n.t('ui-loop-studio-in-the-key-notice') : S88L10n.t('ui-loop-studio-any-root-notice')])], '');
      const c = list[chord]; chordEdit.hidden = !c; if (c) { chordKeys.set(H.rootPc(c, M.song)); beats.set(c.beats); const kinds = A.chordQualities(M.song, c); quality.set(kinds.map((/** @type {any} */ q, /** @type {number} */ i) => [i, q.name, q.outside ? S88L10n.t('ui-loop-studio-notes-outside-the-key-notice') : S88L10n.t('ui-loop-studio-in-the-key-notice')]), kinds.findIndex(q => q.label === c.q)); }
      own.hidden = !M.song.scenes.some((/** @type {any} */ x) => x.id !== sel && A.progOfScene(M.song, x) === prog());
      for (const f of follows) f.el.set(A.FOLLOWS.map((/** @type {string} */ x) => [x, sentence(x)]), M.song.tracks[f.q].follow);
    });
  };

  // ---- a pattern from another place in the song
  const copyBox = h('div.lab-bar'), copyMore = k.more(S88L10n.t('ui-loop-studio-copy-a-pattern-here-notice'), [copyBox]);
  const paintCopies = () => {
    const from = M.song.sections.flatMap((/** @type {any} */ x, /** @type {number} */ i) => M.song.sections.findIndex((/** @type {any} */ y) => y.scene === x.scene) < i ? [] : (t ? basses : [0]).filter((/** @type {number} */ q) => patAt(i, q) !== pattern() && patAt(i, q).notes.length).map((/** @type {number} */ q) => [i, q])); copyMore.hidden = !from.length;
    if (!copyMore.hidden) live(copyBox, [d.rev, t].join(), () => { const label = (/** @type {number[]} */ [i, q]) => S88L10n.t('ui-loop-studio-section-value-value2-label', { value: String((i + 1)), value2: String(partName(q)) }); pool(copyBox, from.length, () => { const b = k.button('', () => { const [i, q] = b._from, p = patAt(i, q); ex('pattern.put', { pattern: p }, { at: here(), label: S88L10n.t('ui-loop-studio-copy-pattern-label') }); say(msg('loop-studio-is-copied-here', { name: label([i, q]) })); s = page = 0; d.rev++; }, { icon: 'dup' }); return b; }, (b, j) => { b._from = from[j]; b.set(label(from[j]), 'dup'); }); });
  };

  // ---- the guide: one song, four small goals, the player's own work (SPL: variation())
  /** @type {any} */ let guide = null; const gs = spec.guide?.steps || [];
  const gName = h('h3.lab-h', null, spec.guide?.title || ''), gCount = h('span.lab-say', null), gAsk = h('p.lp-ask', { 'aria-live': 'polite' }), gHear = h('div.lab-bar'), gNext = k.button(msg('loop-studio-next'), () => { if (guide.step + 1 >= gs.length) endGuide(); else { guide.step++; guide.touched = false; openSection(gs[guide.step].goal === 'copy'); d.rev++; } });
  const guideCard = h('section.lp-card.lp-guide', { 'aria-label': spec.guide?.title, hidden: true }, h('div.lp-row', null, gName, gCount, h('span.lab-gap'), k.button(msg('app-close'), () => endGuide())), gAsk, gHear, gNext);
  const startGuide = () => { const free = spec.pads.find((/** @type {any} */ p) => !A.padOff(M.song.tracks[0], p.pad)); if (!free || M.song.tracks[0].mute) return say(msg('loop-studio-unmute-the-drums-first')); if (A.padOff(M.song.tracks[0], pad)) pad = free.pad; tool = 'hit'; toolSeg.set('hit'); pickPart(0); guide = { step: 0, original: index(), copy: null, heard: new Set(), touched: false }; guideCard.hidden = false; guideBtn.hidden = true; d.rev++; guideCard.scrollIntoView({ block: 'nearest' }); };
  const endGuide = () => { guide = null; guideCard.hidden = true; guideBtn.hidden = false; };
  const guideBtn = k.button(spec.guide?.title || '', startGuide, { icon: 'studyMap', title: msg('loop-studio-four-short-steps-on-your-own') });
  const hearSection = (/** @type {number} */ i) => { M.start(); slot = i; sel = M.song.sections[i].scene; focus(); A.transport({ type: 'SECTION', k: i, i: E.sceneIndex(M.song, sel), audition: true }); pin(); };
  const paintGuide = () => {
    if (!guide) return; const g = guide, st = gs[g.step], tr = M.song.tracks[0], a = g.original, ends = (/** @type {number} */ i) => A.loopSpan(M.song.sections[i], tr.div, patAt(i, 0).len).steps; let hint = g.touched && st.miss ? st.miss : st.ask, ok = false;
    const hits = (/** @type {number} */ i) => { const p = patAt(i, 0); return new Map(p.notes.filter((/** @type {any} */ x) => x.s < E.padLength(p, x.n) && !A.padOff(tr, x.n)).map((/** @type {any} */ x) => [x.n + '/' + x.s, x])); };
    if (g.copy == null && st.goal === 'copy' && M.song.sections.length > 1 && index() !== a) g.copy = index();
    if (g.copy != null && !M.song.sections[g.copy]) { g.copy = null; if (g.step > 1) g.step = 1; }
    if (st.goal === 'hit') { const list = [...hits(a).values()]; ok = list.some(x => x.s < ends(a)); if (list.length && !ok) hint = st.late || hint; }
    if (st.goal === 'copy') { const tied = g.copy != null && M.song.sections[g.copy].scene === M.song.sections[a].scene; ok = g.copy != null && !tied; if (tied) hint = st.linked || hint; }
    if (st.goal === 'vary') { const x = hits(a), y = hits(g.copy), diff = [...x, ...y].filter(([q]) => x.has(q) !== y.has(q)).map(([, v]) => v).sort((p, q) => p.s - q.s)[0]; ok = !!diff && diff.s < Math.min(ends(a), ends(g.copy)); g.change = ok ? diff : null; if (ok) g.added = y.has(diff.n + '/' + diff.s); if (diff && !ok) hint = st.late || hint; }
    if (st.goal === 'compare') { const at = sounding(); if ((at === a || at === g.copy) && (M.playSteps?.[0] ?? -1) >= g.change.s) g.heard.add(at); ok = g.heard.has(a) && g.heard.has(g.copy); }
    const done = st.goal === 'vary' ? (g.added ? st.added : st.removed) || st.done : st.done, fill = (/** @type {string} */ x) => x.replaceAll('{original}', String(a + 1)).replaceAll('{copy}', String((g.copy ?? a + 1) + 1)).replaceAll('{end}', String(ends(a))).replaceAll('{step}', String((g.change?.s ?? 0) + 1)).replaceAll('{drum}', () => g.change ? padName(g.change.n) : 'the drum');
    live(guideCard, [g.step, ok, hint, g.heard.size, sounding(), g.copy].join('|'), () => {
      gCount.textContent = msg('loop-studio-guide-step', { step: g.step + 1, steps: gs.length }); gAsk.textContent = fill(ok ? done : hint); guideCard.classList.toggle('is-ok', ok); gNext.disabled = !ok; gNext.set(g.step + 1 < gs.length ? 'Next' : 'Finish'); gHear.hidden = st.goal !== 'compare';
      if (st.goal === 'compare') pool(gHear, 2, j => k.button('', () => hearSection(j ? g.copy : a), { icon: 'play' }), (b, j) => { const i = j ? g.copy : a; b.set((j ? 'Copy ' : 'Original ') + (i + 1) + (g.heard.has(i) ? ', played' : sounding() === i ? ', playing' : ''), 'play'); });
    });
  };

  // ---- the whole
  const over = sure(S88L10n.t('ui-loop-studio-start-over-label'), S88L10n.t('ui-loop-studio-tap-again-to-start-over-notice'), async () => { busy = true; ex('transport.stop'); endTake(); endGuide(); try { await install(null); slot = 0; sel = M.song.sections[0].scene; t = tracks[0]; s = page = chord = 0; rests.clear(); focus(); } finally { busy = false; } persist(); say(msg('loop-studio-a-new-song', { name: title })); }, { icon: 'init', title: msg('loop-studio-throw-this-draft-away-and-begin') });
  const keep = host.keep ? k.button(msg('loop-studio-keep-as-my-song'), () => { persist(); const song = JSON.parse(JSON.stringify(M.song)); for (const p of parts) song.tracks[p.track].name = p.label; host.keep(song, title); }, { icon: 'save', title: msg('loop-studio-replace-the-open-song-with-this') }) : null;
  const loss = !drafted ? null : k.button(msg('loop-studio-wear-it-out-in-loss'), () => { persist(); visit('loss', what.id); }, { icon: 'studioLoss', title: msg('loop-studio-record-these-parts-into-loops-and') });
  const around = k.button('', loop, { icon: 'loop', name: 'Repeat this section', title: msg('loop-studio-repeat-this-section'), pressed: false });
  const bar = topBar(d, { play, playing: () => A.playing(), more: [around] });
  const songRow = h('div.lp-row.lp-song', null, keep, loss, gs.length ? guideBtn : null, drafted ? over : null);
  const body = h('div.lp-cols', null, h('div.lp-stack', null, ...(parts.length > 1 ? [partBox] : []), guideCard, lengthRow, bassCard, drumCard, copyMore), h('div.lp-stack.lp-side', null, ...[filterCard, envMore, mangleMore, fxMore, chordMore].filter(Boolean)), h('div.lp-stack.lp-pair', null, mixCard, timeCard));
  n.el.replaceChildren(bar.el, sectionBox, body, songRow, n.say);
  focus();
  if (!M.libraryLoaded) say(msg('loop-studio-the-samples-are-still-loading'));
  let lastStep = '';
  n.paint = () => {
    if (!M.song.sections.some((/** @type {any} */ x) => x.scene === sel)) focus(); // (the host loaded another song)
    A.followEngine(); const step = cursor(), beat = [sounding(), step, d.rev].join();
    if (record && step != null) for (const [x, m] of moves) writeStep(x, m.v); else if (record && !A.playing() && lastStep.startsWith('p')) endTake();
    n.el.style.setProperty('--c', 'var(--' + tone(t) + ')'); bassCard.hidden = filterCard.hidden = !t; drumCard.hidden = !!t; if (envMore) envMore.hidden = !t;
    paintSections(); live(partBox, d.rev, paintParts); paintLength(); if (t) { paintBass(); paintFilter(); } else paintDrums(); paintGuide();
    live(n.el, beat, () => { d.sync(); paintMangles(); paintEffects(); paintCopies(); }); paintChords(); bar.paint();
    live(around, String(looping()), () => { around.set('', 'loop', looping()); }); lastStep = (A.playing() ? 'p' : 's');
    if (!keeps && !n.told) { n.told = true; say(msg('loop-studio-this-device-has-no-room-for')); }
  };
  n.at = () => ({ t, s, pad, page, section: index(), record });
}

// ------------------------------------------------------------------ Loss: four loops, each copied through a machine
/** the recordings are too big for the page's own store @param {(s: IDBObjectStore) => IDBRequest} act */
const shelf = act => new Promise((resolve, reject) => {
  const open = root.indexedDB.open('stellate-loops', 1); open.onupgradeneeded = () => open.result.createObjectStore('kept'); open.onerror = () => reject(open.error);
  open.onsuccess = () => { const db = open.result, tr = db.transaction('kept', 'readwrite'), r = act(tr.objectStore('kept')); tr.oncomplete = () => { db.close(); resolve(r.result); }; tr.onerror = tr.onabort = () => { db.close(); reject(tr.error); }; };
});

/** @param {any} n @param {any} what @param {any} host @param {any} w */
async function buildLoss(n, what, host, w) {
  const k = K(), d = /** @type {any} */ (desk(n, w)), { A, C, Doc, M, ex, say } = d, L = w.S88L, D = w.S88D, decks = [0, 1, 2, 3];
  await M.ready; ex('song.load', { song: A.INIT.song(), fresh: true });
  let dk = 0, from = '', busy = false, sources = false; const waves = /** @type {any[]} */ ([]);
  const loops = () => decks.map(i => A.loopOf(i)), one = () => A.loopOf(dk), set = () => M.song.loss?.[dk] || {};
  const recording = () => loops().some(l => ['REC', 'DUB', 'ARMED'].includes(l.state)), running = () => A.playing() || recording() || loops().some(l => l.state === 'PLAY');
  const drafts = () => ['acid', 'pulse'].map(id => ({ id, name: cap(id), song: read('stellate.' + id + '.draft') })).filter(x => x.song);

  // ---- kept between visits: the song, and the sound of its loops
  let timer = 0;
  async function keepNow() {
    clearTimeout(timer); timer = 0; if (busy || !from || recording() || now !== n) return;
    try { const { song, media } = await L.songWithMedia(JSON.stringify(M.song)); if (now === n) await shelf(s => s.put({ song, media, from }, 'loss')); } catch (e) { say(msg('loop-studio-the-recording-could-not-be-kept')); }
  }
  const soon = () => { clearTimeout(timer); timer = root.setTimeout(keepNow, 1200); };
  n.persist = () => { if (timer) keepNow(); };
  const install = async (/** @type {any} */ song, /** @type {string} */ label) => { ex('transport.stop'); A.setSong(song, 'LOSS'); Doc.clearHistory(); waves.length = 0; from = label; dk = 0; sources = false; d.rev++; };
  async function openDraft(/** @type {string} */ id) {
    const x = drafts().find(y => y.id === id); if (!x) return say(msg('loop-studio-no-song-yet', { name: cap(id) }));
    busy = true;
    try {
      const spec = await A.readStudio(await L.fetchText('spl/studios/' + id + '.spl'), () => [12, 24]), song = w.S88Schema.migrate(x.song); for (const p of spec.parts) song.tracks[p.track].name = p.label;
      if (loops().some(l => l.state !== 'EMPTY')) for (const i of decks) if (C.can('loop.clear', { k: i })) ex('loop.clear', { k: i });
      await install(song, x.name); ex('loss.send', { k: 0, t: spec.parts[0].track, value: 100 }); Doc.clearHistory(); say(msg('loop-studio-a-copy-of-your-song', { name: x.name }));
    } finally { busy = false; } soon();
  }
  async function openKept(/** @type {any} */ kept) { const map = await M.audioIn(kept.media || []); L.remapMedia(kept.song, map); await install(kept.song, kept.from || S88L10n.t('ui-loop-studio-your-song-label')); }

  // ---- the loops
  const stateWord = (/** @type {any} */ l) => l.pend === 'PLAY' ? 'Starting' : { EMPTY: 'Empty', ARMED: 'Waiting', REC: 'Recording', PLAY: 'Playing', DUB: 'Adding', STOP: 'Stopped' }[/** @type {'REC'} */ (l.state)] || l.state;
  const deckRow = h('div.lp-decks', { role: 'group', 'aria-label': msg('loop-studio-loops') }, ...decks.map(i => h('button.lp-deck', { type: 'button', onclick: () => { dk = i; d.rev++; } }, h('b', null, msg('loop-studio-loop-number', { index: i + 1 })), h('small', null), h('i', { 'aria-hidden': 'true' }))));
  const wave = h('canvas.lp-wave', { role: 'img', 'aria-label': msg('loop-studio-the-recording') }), hint = h('p.lp-ask', { 'aria-live': 'polite' });
  const act = k.button(msg('loop-studio-capture'), () => main(), { icon: 'rec', main: true }), both = k.button(msg('loop-studio-capture-together'), () => capture(true), { icon: 'rec' });
  const solo = k.button(msg('loop-studio-loop-alone'), () => { M.start(); if (!set().solo && set().monitor) ex('loss.listen', { k: dk, key: 'monitor' }); ex('loss.listen', { k: dk, key: 'solo' }); }, { icon: 'mixSolo', pressed: false, title: msg('loop-studio-hear-this-recording-without-the-song') });
  const erase = sure(S88L10n.t('ui-loop-studio-erase-label'), S88L10n.t('ui-loop-studio-tap-again-to-erase-notice'), () => { if (set().solo) ex('loss.listen', { k: dk, key: 'solo' }); ex('loop.clear', { k: dk }); soon(); }, { icon: 'trash' });
  function capture(/** @type {boolean} */ together) { M.start(); if (host.quiet) host.quiet(); if (!A.playing()) { M.transport.mode = 'SONG'; M.flush(); M.call('locate', 0); } if (together) ex('loss.capture'); else ex('loop.rec', { k: dk }); }
  function main() { const l = one(); if (l.state === 'EMPTY') { if (C.can('loop.rec', { k: dk })) capture(false); return; } M.start(); if (l.state === 'STOP') return ex('loop.play', { k: dk }); if (set().solo) ex('loss.listen', { k: dk, key: 'solo' }); ex('loop.stop', { k: dk }); }
  const peaks = (/** @type {number} */ i, /** @type {any} */ l) => {
    if (!l.media || !['PLAY', 'STOP'].includes(l.state)) return waves[i] = null;
    if (waves[i]?.media !== l.media) { const e = waves[i] = { media: l.media, data: /** @type {any} */ (null), quiet: false }; M.audioPeaks(l.media, 0, 0x7fffffff, 300).then((/** @type {any} */ p) => { if (waves[i] !== e || p?.length !== 600) return; const top = Math.max(...[...p].map(Math.abs)); e.quiet = !top; e.data = [...p].map(v => v / Math.max(0.125, top)); d.rev++; }).catch(() => {}); }
    return waves[i];
  };
  const feeds = h('div.lp-wide.rg-lines.fill'), length = select(S88L10n.t('ui-loop-studio-how-long-notice'), v => ex('loss.length', { k: dk, value: +v, tracks: 1 })), grid = k.seg(S88L10n.t('ui-loop-studio-recording-starts-on-notice'), [[0, S88L10n.t('ui-loop-studio-the-bar-tip')], [4, S88L10n.t('ui-loop-studio-the-beat-tip')]], 0, (/** @type {number} */ v) => { if ((set().grid === 4) !== (v === 4)) ex('loss.grid', { k: dk, tracks: 1 }); });
  const slider = (/** @type {string} */ name, /** @type {string} */ id, /** @type {() => any} */ args, o = {}) => d.slider(name, () => { const a = args(); return a ? C.bind(id, a) : null; }, o), pct = (/** @type {any} */ b) => Object.assign(b, { fmt: (/** @type {number} */ v) => v + '%' });
  const loopCard = h('section.lp-card', { 'aria-label': msg('loop-studio-the-loop') }, wave, hint, h('div.lp-row', null, act, both, solo, h('span.lab-gap'), erase),
    d.slider(S88L10n.t('ui-loop-studio-loop-volume-notice'), () => set().on ? pct(C.bind('loop.level', { k: dk })) : null), d.slider(S88L10n.t('ui-loop-studio-song-volume-notice'), () => M.song.loss?.some((/** @type {any} */ x) => x?.on) ? pct(C.bind('loss.dry', {})) : null));
  const feedCard = h('section.lp-card', { 'aria-label': msg('loop-studio-what-to-record') }, h('h3.lab-h', null, msg('loop-studio-what-to-record')), feeds, h('div.lp-row', null, field(S88L10n.t('ui-loop-studio-how-long-notice'), length), k.group(msg('loop-studio-starts-on'), grid)));
  // ---- the machine it is copied through
  const options = (/** @type {any[]} */ items) => items.map(item => {
    const bind = () => A.lossOption(dk, item, true), names = item.options.map(sentence);
    if (item.widget === 'bar') return d.slider(item.label, () => ({ ...bind(), fmt: (/** @type {number} */ i) => names[i] ?? 'Custom' }));
    return d.choice(item.label, bind, names, { few: 5 });
  });
  const machine = h('div.lp-wide.rg-lines.fill'), about = h('p.lab-say', null), age = k.button(msg('loop-studio-age-the-tape'), () => { M.start(); ex('loss.age', { k: dk }); }, { icon: 'studioTape', title: C.tipOf('loss.age', { k: 0 }) }), freeze = k.button(msg('loop-studio-freeze-this-pass'), () => ex('loss.set', { k: dk, key: 'copy', value: 0 }), { icon: 'stop' });
  const compare = k.button(msg('loop-studio-hear-the-original'), () => ex('loss.set', { k: dk, key: 'listen', value: set().listen === 1 ? 0 : 1 }), { pressed: false }), drop = sure(S88L10n.t('ui-loop-studio-discard-the-copies-label'), S88L10n.t('ui-loop-studio-tap-again-to-discard-notice'), () => { ex('loss.reset', { k: dk }); soon(); }, { icon: 'undo' });
  const insAdd = select(S88L10n.t('ui-loop-studio-add-an-effect-to-each-copy-notice'), v => { if (v) ex('insert.add', { loss: dk, type: v }); }), insBox = h('div.lp-wide.rg-lines.fill'), insMore = k.more(S88L10n.t('ui-loop-studio-effects-in-the-loop-notice'), [h('p.lab-say', null, msg('loop-studio-each-copy-runs-through-these-so')), insAdd, insBox]);
  const machineCard = h('section.lp-card', { 'aria-label': msg('loop-studio-the-machine') }, h('h3.lab-h', null, msg('loop-studio-the-machine')), ...options(A.lossPanels.machines), about, h('div.lp-row', null, age, freeze, compare, h('span.lab-gap'), drop), machine);
  const motion = k.more(S88L10n.t('ui-loop-studio-slow-movement-notice'), [h('div.lp-wide.rg-lines.fill', null, ...options(A.lossPanels.motion)), k.button(msg('loop-studio-restart-it'), () => ex('loss.phase', { k: dk }), { icon: 'undo' })]);
  // ---- where the song came from
  const srcRow = h('div.lab-bar'), srcSay = h('p.lab-say', null), srcMore = k.more('Song', [srcSay, srcRow]);

  const paintWave = () => {
    const l = one(), p = peaks(dk, l), pos = A.loopProgress(dk) || 0;
    live(wave, [d.rev, dk, l.state, Math.round(pos * 400), wave.clientWidth, !!p?.data, l.generation, Math.round((l.inputPeak || 0) * 40)].join(), () => {
      const f = k.fit(wave); if (!f) return; const { g, w: W, h: Hh } = f, c = k.ink(), mid = Hh / 2, red = l.state === 'REC'; g.fillStyle = c.bg; g.fillRect(0, 0, W, Hh); g.strokeStyle = c.grid; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(W * i / 8, 0); g.lineTo(W * i / 8, Hh); } g.stroke();
      if (red) { g.fillStyle = '#E52521'; g.globalAlpha = 0.25; g.fillRect(0, 0, W * pos, Hh); g.globalAlpha = 1; }
      if (p?.data) { const wear = Math.min(1, (l.generation || 0) / 12); g.fillStyle = c.ink; for (let x = 0; x < W; x += 3) { const i = Math.min(299, Math.floor(x / W * 300)), up = Math.max(...[p.data[i * 2], p.data[i * 2 + 1]].map(Math.abs)) * (mid - 8); g.globalAlpha = 1 - 0.55 * wear * ((x * 7919) % 97) / 97; g.fillRect(x, mid - up, 2, Math.max(1, up * 2)); } g.globalAlpha = 1; }
      if (l.state !== 'EMPTY') { g.fillStyle = red ? '#E52521' : '#1D5BFF'; g.fillRect(W * pos - 1.5, 0, 3, Hh); }
      else if (l.inputPeak > 0.002) { g.fillStyle = '#00A859'; const u = clamp(l.inputPeak, 0, 1) * (mid - 8); g.fillRect(0, mid - u, W, u * 2); }
    });
  };
  const paint = () => {
    A.followEngine(); const l = one(), r = set(), states = loops().map(x => x.state + x.pend + x.generation + x.passFull).join();
    if (n.sig !== states) { const quietly = n.sig != null && !loops().some(x => x.state === 'REC' || x.state === 'ARMED'), took = loops().map(x => x.media + x.state).join(); if (quietly && took !== n.took) soon(); n.took = took; n.sig = states; d.rev++; }
    [...deckRow.children].forEach((b, i) => { const x = A.loopOf(i); live(b, [i === dk, x.state, x.pend, x.generation].join(), () => { b.classList.toggle('active', i === dk); b.classList.toggle('rec', x.state === 'REC'); b.classList.toggle('now', x.state === 'PLAY'); b.setAttribute('aria-pressed', String(i === dk)); b.children[1].textContent = stateWord(x) + (x.generation ? ', copy ' + x.generation : ''); }); b.children[2].style.width = (x.state === 'EMPTY' ? 0 : (A.loopProgress(i) || 0) * 100) + '%'; });
    paintWave();
    live(loopCard, [d.rev, dk, A.playing(), JSON.stringify(r)].join(), () => {
      const feed = M.song.tracks.filter((/** @type {any} */ x) => x.lossSends?.[dk]), long = A.durationName(l.steps || r.length || 16), group = A.lossGroup(), take = l.state === 'PLAY' || l.state === 'STOP', p = waves[dk], other = M.song.loss?.some((/** @type {any} */ x, /** @type {number} */ i) => i !== dk && x?.solo && x.on && !x.bypass);
      act.set(...(l.state === 'EMPTY' ? ['Capture ' + long, 'rec'] : l.state === 'ARMED' ? ['Cancel', 'stop'] : l.state === 'STOP' ? [S88L10n.t('ui-loop-studio-play-the-loop-tip'), 'play'] : [S88L10n.t('ui-loop-studio-stop-the-loop-tip'), 'stop'])); act.disabled = busy || (l.state === 'EMPTY' && (!feed.length || !C.can('loop.rec', { k: dk })));
      both.hidden = !group; if (group) both.title = group.tip; solo.set(S88L10n.t('ui-loop-studio-loop-alone-notice'), 'mixSolo', !!r.solo); solo.hidden = !take; erase.hidden = !C.can('loop.clear', { k: dk }); erase.classList.toggle('t-red', false);
      const word = p?.quiet ? S88L10n.t('ui-loop-studio-that-recording-is-silent-erase-it-notice') : l.state === 'ARMED' ? S88L10n.t('ui-loop-studio-waiting-for-the-next-value-yes-notice', { value: (r.grid === 4) ? 'yes' : 'no' }) : l.state === 'REC' ? 'Recording ' + long + '. It plays by itself when it is full.'
        : !feed.length && !take ? S88L10n.t('ui-loop-studio-turn-up-a-part-below-then-notice') : !take ? feed.map((/** @type {any} */ x) => x.name).join(' and ') + ', ready to record.' + (A.playing() ? '' : ' Capture starts the song.')
        : l.passFull ? S88L10n.t('ui-loop-studio-there-is-no-room-for-more-notice') : l.state === 'STOP' ? 'Stopped. Play the loop to hear it again.' : other && !r.solo ? S88L10n.t('ui-loop-studio-another-loop-is-playing-alone-notice') : !l.level ? S88L10n.t('ui-loop-studio-the-loop-volume-is-at-zero-notice') : r.listen === 1 ? S88L10n.t('ui-loop-studio-you-hear-the-original-notice') : !r.copy ? S88L10n.t('ui-loop-studio-holding-this-pass-choose-recopy-and-notice') : l.generation ? S88L10n.t('ui-loop-studio-you-hear-copy-generation-each-turn-notice', { generation: String(l.generation) }) : S88L10n.t('ui-loop-studio-the-first-copy-comes-with-the-notice');
      hint.textContent = word;
      age.hidden = freeze.hidden = compare.hidden = drop.hidden = true; if (take) { age.hidden = !(r.medium === 1 || !r.medium) || r.copy === 2; freeze.hidden = r.copy !== 2; compare.hidden = drop.hidden = !l.generation; compare.set(S88L10n.t('ui-loop-studio-hear-the-original-notice'), null, r.listen === 1); }
      about.textContent = A.lossMachine(dk).listenFor || '';
      length.set(A.durationSteps.map((/** @type {number} */ v) => [v, A.durationName(v)]), r.length || 16); grid.set(r.grid === 4 ? 4 : 0);
      const cycle = A.playing() && A.loopCycle(); if (cycle && cycle.left === 0 && loops().filter(x => x.state === 'PLAY').length > 1) hint.textContent = word;
    });
    const panel = A.lossMachine(dk).panel; live(machine, panel, () => { d.forget(machine); machine.replaceChildren(...options(A.lossPanels[panel])); });
    const parts = M.song.tracks.map((/** @type {any} */ x, /** @type {number} */ i) => [x, i]).filter((/** @type {any[]} */ [x]) => x.patterns.some((/** @type {any} */ p) => p.notes.length) || x.lossSends?.some(Boolean));
    live(feeds, parts.map((/** @type {any[]} */ [x, i]) => i + x.name).join(), () => { d.forget(feeds); feeds.replaceChildren(...parts.map((/** @type {any[]} */ [x, i]) => d.slider(x.name, () => pct(C.bind('loss.send', { k: dk, t: i }))))); });
    const list = A.insList(M.song, { loss: dk });
    live(insMore, [d.rev, dk].join(), () => insAdd.set([['', S88L10n.t('ui-loop-studio-add-an-effect-tip')], ...D.INSERTS.slice(1, 9).map((/** @type {string} */ x) => [x, sentence(x)])], ''));
    live(insBox, dk + list.map((/** @type {any} */ x) => x.type).join(), () => { d.forget(insBox); insBox.replaceChildren(...list.map((/** @type {any} */ x, /** @type {number} */ i) => k.group(sentence(x.type), h('div.lp-wide.rg-lines.fill', null, ...D.insertParams(x, M.song).slice(0, 4).map((/** @type {any} */ q, /** @type {number} */ j) => d.slider(sentence(q.label), () => A.insList(M.song, { loss: dk })[i] ? C.bind('insert.param', { loss: dk, slot: i, k: j }, { min: q.min ?? 0, max: q.max ?? 100, def: q.def }) : null))), k.button(msg('loop-studio-take-off'), () => ex('insert.remove', { loss: dk, slot: i }), { icon: 'trash', name: S88L10n.t('ui-loop-studio-take-off-value-notice', { value: String(sentence(x.type)) }) })))); });
    live(srcMore, [from, sources, running(), d.rev].join(), () => {
      const all = drafts(); srcSay.textContent = from ? msg('loop-studio-this-is-a-copy', { name: from }) : all.length ? msg('loop-studio-loss-records-loops-from-a-song') : msg('loop-studio-make-something-in-acid-or-pulse');
      pool(srcRow, 2, j => { const id = ['acid', 'pulse'][j], b = sure('', S88L10n.t('ui-loop-studio-tap-again-to-replace-notice'), () => { if (drafts().some(x => x.id === id)) openDraft(id); else visit(id); }, { rest: () => d.rev++, when: () => loops().some(l => l.state !== 'EMPTY') && drafts().some(x => x.id === id) }); return b; }, (b, j) => { const id = ['acid', 'pulse'][j], there = all.some(x => x.id === id); b.set(there ? S88L10n.t('ui-loop-studio-start-from-value-notice', { value: String(cap(id)) }) : 'Open ' + cap(id), 'studio' + cap(id)); });
      if (!from) srcMore.open = true;
    });
    loopCard.hidden = feedCard.hidden = machineCard.hidden = motion.hidden = insMore.hidden = deckRow.hidden = bar.el.hidden = !from; if (keep) keep.hidden = !from;
    live(n.el, [d.rev, dk, l.level].join(), () => d.sync()); bar.paint();
  };
  d.back = (/** @type {boolean} */ redo) => { if (redo) A.redo(); else A.undo(); d.rev++; }; n.back = d.back;
  const play = () => { M.start(); if (host.quiet) host.quiet(); if (running()) { ex('loss.stopAll'); ex('transport.stop'); } else if (from) ex('section.launch', { k: 0 }); }; n.play = play;
  const bar = topBar(d, { play, playing: running });
  const back = k.button(msg('loop-studio-back-to', { name: cap(what.from || 'acid') }), async () => { await keepNow(); visit(what.from); }, { icon: 'left' });
  const keep = host.keep ? k.button(msg('loop-studio-keep-as-my-song'), async () => {
    if (recording()) return say(msg('loop-studio-wait-for-the-recording-to-finish'));
    try { say(msg('loop-studio-bringing-the-recordings-over')); const { song, media } = await L.songWithMedia(JSON.stringify(M.song)), map = await root.parent.S88.audioIn(media); L.remapMedia(song, map); host.keep(song, 'Loss'); } catch (e) { say(msg('loop-studio-the-recordings-could-not-be-brought')); }
  }, { icon: 'save', title: msg('loop-studio-replace-the-open-song-with-this-2') }) : null;
  n.el.replaceChildren(bar.el, deckRow, h('div.lp-cols', null, h('div.lp-stack', null, loopCard, feedCard), h('div.lp-stack', null, machineCard, insMore, motion)), srcMore, h('div.lp-row.lp-song', null, keep, what.from ? back : null), n.say);
  Doc.listeners.push((/** @type {string} */ why) => { if (why === 'engine' || busy) return; d.rev++; soon(); });
  /** @type {any} */ const kept = await shelf(s => s.get('loss')).catch(() => null);
  if (now !== n) return;
  const worth = kept?.song && kept.media?.length;
  if (kept?.song && (worth || !what.from)) { try { await openKept(kept); if (what.from) { srcMore.open = true; say(msg('loop-studio-your-last-loops', { name: cap(what.from) })); } } catch (e) { from = ''; } }
  if (!from && what.from) await openDraft(what.from);
  if (!from && drafts().length === 1) await openDraft(drafts()[0].id);
  n.paint = paint; n.at = () => ({ dk, from, state: one().state, generation: one().generation });
}

// ------------------------------------------------------------------ opening and closing
const close = () => {
  if (!now) return; const n = now; now = null; cancelAnimationFrame(n.raf); clearTimeout(n.hush);
  doc.removeEventListener('keydown', n.keys, true); root.removeEventListener('pagehide', n.hide); doc.removeEventListener('visibilitychange', n.leave);
  try { if (n.persist) n.persist(); } catch (e) { /* (it did not open) */ }
  n.kernel.close(); n.el.remove();
};
/** @param {any} stage @param {{ id: string, title?: string, source?: string, from?: string }} what @param {any} [host] */
function mount(stage, what, host = {}) {
  // (in a room of its own this file is loaded again, so who sent us is left where the next one can take it, once)
  if (what.id === 'loss') { try { sent = root.sessionStorage.getItem('stellate.loss.from') || sent; root.sessionStorage.removeItem('stellate.loss.from'); } catch (e) { /* (as it was) */ } what = { ...what, from: sent }; } else sent = '';
  if (now && now.id === what.id && stage.contains(now.el)) return now.opened;
  close();
  const say = h('p.lab-say.lp-say', { role: 'status' }, msg('loop-studio-getting-the-instruments-ready')), el = h('section.lp.lab', { 'aria-label': what.title || what.id }, say);
  stage.replaceChildren(el);
  /** @type {any} */ const n = now = { id: what.id, stage, el, say, kernel: root.S88Kernel.open({ sound: true }), raf: 0, w: null, opened: null };
  // (Space and undo are this song's while it is open, not the one underneath)
  n.keys = (/** @type {KeyboardEvent} */ e) => {
    const at = /** @type {any} */ (e.target); if (!n.paint || (at !== doc.body && !el.contains(at)) || at.closest?.('input,textarea,[contenteditable]')) return;
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !(at.matches('button,summary,select,canvas') && at.matches(':focus-visible'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) n.play(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); n.back(e.shiftKey); }
  };
  n.hide = () => { if (n.persist) n.persist(); };
  n.leave = () => { if ((doc.hidden || !doc.hasFocus()) && n.persist) n.persist(); };
  doc.addEventListener('keydown', n.keys, true); root.addEventListener('pagehide', n.hide); doc.addEventListener('visibilitychange', n.leave);
  n.opened = n.kernel.ready.then(async (/** @type {any} */ w) => {
    if (now !== n) return; n.w = w; w.S88Host.use({ say: (/** @type {string} */ s) => { say.textContent = sentence(s); } });
    await (what.id === 'loss' ? buildLoss : buildLoop)(n, what, host, w); if (now !== n) return;
    if (/^Getting/.test(say.textContent)) say.textContent = '';
    const frame = () => { if (now !== n) return; n.raf = requestAnimationFrame(frame); if (!n.el.isConnected) return close(); w.S88Host.nextFrame(); w.S88App.beat(w.S88Host.now()); n.paint(); };
    frame();
  }).catch((/** @type {Error} */ e) => { if (now === n) { say.textContent = msg('loop-studio-did-not-open', { error: String(e && e.message || e) }); say.classList.add('is-bad'); root.S88Faults.error('', e); } });
  return n.opened;
}

root.S88LoopStudio = { mount, close, get open() { return now ? now.id : ''; }, get kernel() { return now && now.w; }, get at() { return now && now.at ? now.at() : null; } };
})(window);
