// SCRIPTS, as a room: read, change and run SPL, STELLATE's language. The script is above and the console below. A script runs on the
// open song (one step of undo; one that stops half way changes nothing) or on a copy of it, to listen to. What it changed is said
// in plain words, and the sliders it declares stand beside it: moving one runs it again in place of the run before.
//   spl:KIND/NAME   a script of the library's (ui/spl). spl:mine/NAME: one kept in this browser. room:script: an empty one
// An edit to a script of the library's is kept as a draft until it is put back. Fills S88Rooms.made.script. The scripts
// kept as your own are in ui/scripts-kept.js.
(function (root) {
'use strict';
const msg = window.S88L10n.t;
const { h, slider, menu, choice } = root.S88Plain, P = () => root.S88Spl, C = root.S88C, D = root.S88Doc, A = root.S88App, M = root.S88, clone = (/** @type {unknown} */ v) => JSON.parse(JSON.stringify(v));
const DRAFT = 's88.script-drafts', CSS = 'room-script.css';
const { read, write } = root.S88Scripts, own = root.S88Scripts;
const EMPTY = '# A script is read from the top down. This one says hello,\n# and sets the tempo of the song.\nsay "Hello"\nsong.bpm value=112\n';
/** the machine's words are in capitals: said as a sentence @param {unknown} s */
const plain = s => { let t = String(s || '').replace(/\s+/g, ' ').trim(); const m = t.match(/[a-z]/g), up = t.match(/[A-Z]/g); if ((up || []).length > (m || []).length * 2) t = t.toLowerCase(); if (/select a picture entrance/i.test(t)) return msg('script-there-is-no-picture-in-the'); t = t.replace(/^([a-z]+\.[a-zA-Z]+) refused: /i, (_, c) => msg('script-could-not-be-done', { command: c }) + ' '); return t.length > 220 ? t.slice(0, 200) + '\u2026' : t[0] ? (/^[a-z]+\.[a-zA-Z]/.test(t) ? t : t[0].toUpperCase() + t.slice(1)) : ''; };
/** some of the library's instruments hand their design over as text @param {string} id @param {{ inst?: unknown }} a */
const args = (id, a) => id === 'design.instrument' && a && typeof a.inst === 'string' ? { ...a, inst: JSON.parse(a.inst) } : a;
const settingNames = {
  fx: () => msg('script-shared-effects'),
  master: () => msg('script-master'),
  eq: () => msg('script-equalizer'),
  chords: () => msg('script-chords')
};
const notesOf = (/** @type {Track} */ t) => (t.patterns || []).reduce((a, p) => a + p.notes.length, 0), same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => JSON.stringify(a) === JSON.stringify(b);

/** what is different between two songs, in words: [{ text, t, tab }] @param {Song} a @param {Song} b @param {{ nice: (v: unknown) => string }} g @param {string[]} cmds */
function changes(a, b, g, cmds) {
  /** @type {{ text: string, t?: number, tab?: string }[]} */
  const out = [];
  /** @param {string} text @param {number} [t] @param {string} [tab] */
  const say = (text, t, tab) => out.push({ text, ...(t !== undefined ? { t } : {}), ...(tab !== undefined ? { tab } : {}) }), nice = g.nice;
  if (cmds.some(c => /^(song\.(init|put|load|new)|band\.newSong)$/.test(c)) && !same(a.tracks, b.tracks)) { say(msg('script-new-song', { name: nice(b.name || msg('script-untitled')), tracks: b.tracks.length, parts: b.sections.length, tempo: b.bpm })); return out; }
  if (a.name !== b.name) say(msg('script-the-song-is-called', { name: nice(b.name) })); if (a.bpm !== b.bpm) say(msg('script-the-tempo-is-it-was', { bpm: b.bpm, bpm2: a.bpm })); if (a.swing !== b.swing) say(msg('script-the-swing-changed'));
  if (a.key !== b.key || a.scale !== b.scale) say(msg('script-key', { key: C.fmt.key(b.key), scale: String(nice(typeof b.scale === 'number' ? (root.S88D.SCALES || [])[b.scale]?.name || '' : b.scale || '')).toLowerCase() }));
  if (a.sections.length !== b.sections.length) say(msg('script-parts', { count: b.sections.length, old: a.sections.length })); else if (!same(a.sections, b.sections) || !same(a.scenes, b.scenes)) say(msg('script-the-order-of-the-parts-or'));
  b.tracks.forEach((t, i) => { const o = a.tracks[i], n = nice(t.name || msg('script-sound-number', { index: i + 1 })); if (!o) { say(msg('script-a-new-sound', { value: n }), i, 'sound'); return; } if (o === t || same(o, t)) return; const from = out.length;
    const d = notesOf(t) - notesOf(o); if (!same(o.patterns, t.patterns)) { const mg = p => (p.patterns || []).reduce((s, x) => s + (x.mangles || []).length, 0); if (mg(t) !== mg(o)) say(msg('script-transform', { name: n, state: mg(t) > mg(o) ? 'on' : 'off' }), i, 'notes'); else say(msg('script-edit-notes', { name: n, change: Math.sign(d), count: Math.abs(d) }), i, 'notes'); }
    if (!same(o.patch, t.patch) || !same(o.kit, t.kit) || o.mode !== t.mode) say(msg('script-its-sound', { value: n }), i, 'sound');
    if (!same(o.inserts, t.inserts)) { const e = (t.inserts || []).length - (o.inserts || []).length; say(msg('script-effects', { name: n, change: Math.sign(e) }), i, 'effects'); }
    if (out.length === from) say(msg('script-its-settings', { value: n }), i, 'mix'); });
  if (b.tracks.length < a.tracks.length) say(msg('script-removed', { count: a.tracks.length - b.tracks.length }));
  if (!same(a.vid, b.vid) || !same(a.video, b.video)) say(msg('script-the-video'), null, 'video'); const know = new Set(['name', 'bpm', 'swing', 'key', 'scale', 'sections', 'scenes', 'tracks', 'vid', 'video', 'micro', 'tables']);
  const more = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !know.has(k) && !same(a[k], b[k])); if (more.length) say(msg('script-settings', { settings: window.S88L10n.list(more.map(k => settingNames[k]?.() || k)) }));
  if (!out.length && (b.tables || []).length > (a.tables || []).length) say(msg('script-wave', { name: nice(b.tables.at(-1).name || msg('script-new-wave')) }));
  if (!out.length && (b.micro || []).length > (a.micro || []).length) say(msg('script-a-design-kept-in-the-song', { name: nice(b.micro[b.micro.length - 1].name) })); return out;
}

/** a script run on the open song: one step of undo, or nothing at all when it stops */
async function runHere(g, src, values, mine) {
  A.U.track = Math.min(g.U.t, M.song.tracks.length - 1);
  A.U.arrange.at = g.U.k;
  // (a change to a recording works on one picture's entrance: the first of the open part, when none is chosen)
  if (/^\s*vid\.mangle\b/m.test(src) && A.vid) { const q = A.vid.cues(M.song), ok = i => q[i] && /IN$/.test(q[i].do), v = A.vid.ui(); if (!ok(v.cue)) { const bar = g.secStart(g.U.k), i = q.findIndex((x, j) => ok(j) && x.bar >= bar); v.cue = i < 0 ? q.findIndex((x, j) => ok(j)) : i; } }
  const was = clone(M.song);
  let r;
  if (mine && src === own.get(mine)) {
    const result = await C.run('macro.run', { name: mine, values });
    r = result.ok ? result.gave : { ok: false, error: result.why };
  } else r = await A.runHere(src, values, 'RUN');
  if (g.U.t >= M.song.tracks.length) g.U.t = 0; if (g.U.k >= M.song.sections.length) g.U.k = 0;
  return { ...r, note: plain(r.note), said: r.ok ? changes(was, M.song, g, r.cmds) : [] };
}
/** a script that draws a design (an effect, a change to notes, a voice) and does not say where it goes: it is put on the chosen sound */
const designs = cmds => cmds.some(c => c === 'design.program' || c === 'design.new') && !cmds.includes('design.use');
const eased = new WeakSet(); // A closed script window can be collected.
/** the same on a copy, in the hidden page that runs scripts: the song it makes comes back */
async function runApart(g, src, values, closed) {
  const w = await root.S88Songs.machine();
  if (closed()) return;
  if (!eased.has(w)) {
    eased.add(w);
    const H = w.S88App.splHost, ex = H.exec, ck = H.check;
    H.exec = (id, a) => ex(id, args(id, a));
    H.check = (id, a) => ck(id, args(id, a));
  }
  const from = { song: M.song, at: { track: g.U.t, section: g.U.k, notes: C.front().notes }, values };
  let r = await root.S88Songs.cell(src, from);
  if (r.ok && !closed() && designs(r.cmds)) {
    const x = await root.S88Songs.cell(src + '\ndesign.use\n', from);
    if (x.ok) r = x;
  }
  if (!r.ok) return r;
  // (a change to this song is heard in the part that is open; a song of its own from its start)
  if (!r.cmds.some(c => /^song\.(init|put|load)|newSong/.test(c)) && r.song.sections[g.U.k]) r.song.sections = [r.song.sections[g.U.k]]; return r;
}
const controls = vars => [...vars.values()].flatMap(v => root.S88DocCells.controls(v)).filter((c, i, a) => a.findIndex(x => x.key === c.key) === i);

// ---- the editor: a text box that shows nothing but its caret, over the same words in colour
function editor({ src, changed, run }) {
  const Ide = root.S88Ide, ta = h('textarea', { spellcheck: false, autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': msg('script-script'), 'data-k': 'script-text' }), code = h('pre', { 'aria-hidden': 'true' }), gut = h('div', { class: 'gut', 'aria-hidden': 'true' }), pop = h('div', { class: 'comp', role: 'listbox', id: 'spl-words', hidden: true, 'aria-label': msg('script-what-can-come-here') });
  const says = h('button', { type: 'button', class: 'errs', 'aria-live': 'polite', hidden: true, onclick: () => goLine((bad || note).line) }), page = h('div', { class: 'page' }, code, ta, pop), el = h('div', { class: 'ed', 'data-scroll': 'script' }, gut, page); let bad = null, note = null, timer = 0, items = [], at = 0, rep = 0;
  const narrow = matchMedia('(max-width: 820px)');
  const syncScroll = () => {
    if (ta.scrollTop) { el.scrollTop += ta.scrollTop; ta.scrollTop = 0; }
    if (ta.scrollLeft) { if (!narrow.matches) el.scrollLeft += ta.scrollLeft; ta.scrollLeft = 0; }
  };
  const wrap = () => {
    ta.wrap = narrow.matches ? 'soft' : 'off';
    if (narrow.matches) el.scrollLeft = ta.scrollLeft = 0;
    syncScroll();
    pop.hidden = true;
  };
  wrap();
  narrow.addEventListener('change', wrap);
  // The caret is in a transparent textarea. Measure its place in the matching
  // highlighted line, where a long word may have wrapped several times.
  function caret(row, column) {
    const line = code.children[row];
    if (!line) return { x: 0, y: 0 };
    const nodes = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let n = nodes.nextNode(); n; n = nodes.nextNode()) {
      if (column > n.length) { column -= n.length; continue; }
      const r = document.createRange();
      r.setStart(n, column);
      r.collapse(true);
      const box = r.getBoundingClientRect(), origin = page.getBoundingClientRect();
      if (box.height) return { x: box.left - origin.left, y: box.bottom - origin.top };
    }
    return { x: 0, y: line.offsetTop + line.offsetHeight };
  }
  const draw = () => { const r = Ide.renderHighlightedHtml(ta.value, 'spl', 1, bad ? bad.line : 0, 0); code.innerHTML = r.codeHtml; gut.innerHTML = r.gutterHtml; syncScroll(); };
  const show = (b, n) => { bad = b && b.line >= 0 ? b : null; note = !bad && n || null; says.hidden = !bad && !note; says.classList.toggle('note', !!note); if (note) says.textContent = msg('script-error-at-line', { line: note.line, error: note.text }); if (bad) says.textContent = bad.line ? msg('script-error-at-line', { line: bad.line, error: plain(bad.error) }) : plain(bad.error); draw(); };
  const check = () => { const r = Ide.analyze(ta.value, ta.value, 'full', null, 'SCRIPT', {}); show(r.ok ? null : { line: r.editorLine || r.line || 0, error: r.error }, Ide.notes(r.ok ? ta.value : '')[0]); };
  // (laid out one way, as the library's are; one undo takes it back)
  const tidy = () => {
    const now = root.S88SplFmt.format(ta.value), line = ta.value.slice(0, ta.selectionStart).split('\n').length;
    if (now !== ta.value) { ta.focus(); ta.select(); put(now); goLine(Math.min(line, now.split('\n').length)); hide(); }
  };
  const goLine = n => { const lines = ta.value.split('\n'), i = lines.slice(0, Math.max(0, n - 1)).reduce((a, l) => a + l.length + 1, 0); ta.focus(); ta.setSelectionRange(i, i + (lines[n - 1] || '').length); el.scrollTop = Math.max(0, (code.children[n - 1]?.offsetTop ?? (n - 1) * lineH()) - 3 * lineH()); syncScroll(); };
  const lineH = () => parseFloat(getComputedStyle(code).lineHeight) || 24, hide = () => { pop.hidden = true; items = []; ta.removeAttribute('aria-activedescendant'); };
  const put = (text, back = 0) => { if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionEnd); if (!document.execCommand('insertText', false, text)) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
  const take = i => { const x = items[i]; hide(); if (x) { ta.focus(); put(x.insert, x.replace || 0); hide(); } };
  function suggest(force) { const pos = ta.selectionStart; if (pos !== ta.selectionEnd) return hide(); const r = Ide.getCompletions(ta.value, pos, ta.value, '', 'SCRIPT', 'spl'); if (!force && !r.word) return hide(); items = r.items.filter(x => x.insert).slice(0, 8); if (!items.length) return hide(); at = 0; rep = r.word.length;
    const line = ta.value.slice(0, pos).split('\n'), px = parseFloat(getComputedStyle(code).fontSize) * 0.602; pop.replaceChildren(...items.map((x, i) => h('div', { role: 'option', id: 'spl-w' + i, 'aria-selected': String(!i), onpointerdown: e => { e.preventDefault(); take(i); } }, h('b', null, x.label), h('small', null, plain(x.doc || (x.sig !== x.label ? x.sig : '') || '')))));
    const column = line.at(-1).length, point = caret(line.length - 1, column);
    pop.hidden = false; const y = point ? point.y : line.length * lineH() + 12, left = Math.max(0, (point ? point.x : column * px) - rep * px); pop.style.top = (y + pop.offsetHeight > Math.max(page.clientHeight, el.scrollTop + el.clientHeight) && y > pop.offsetHeight + lineH() ? y - pop.offsetHeight - lineH() - 4 : y) + 'px'; pop.style.left = Math.min(left, Math.max(0, el.clientWidth + el.scrollLeft - pop.offsetWidth - 60)) + 'px'; ta.setAttribute('aria-activedescendant', 'spl-w0'); }
  ta.addEventListener('scroll', syncScroll);
  ta.addEventListener('input', e => { bad = null; draw(); changed(ta.value); clearTimeout(timer); timer = setTimeout(check, 350); if (e.inputType && /^insertText|^delete/.test(e.inputType)) suggest(); else hide(); });
  ta.addEventListener('blur', () => setTimeout(hide, 120)); ta.addEventListener('click', () => { syncScroll(); hide(); });
  ta.addEventListener('keydown', e => { const cmd = e.metaKey || e.ctrlKey; e.stopPropagation(); // (the page's own keys play notes and leave the room: not while a script is being typed)
    if (!pop.hidden) { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at = (at + d + items.length) % items.length; [...pop.children].forEach((c, i) => { c.setAttribute('aria-selected', String(i === at)); if (i === at) c.scrollIntoView({ block: 'nearest' }); }); ta.setAttribute('aria-activedescendant', 'spl-w' + at); return; } if ((e.key === 'Enter' || e.key === 'Tab') && !cmd) { e.preventDefault(); take(at); return; } if (e.key === 'Escape') { hide(); return; } if (/^Arrow|Home|End/.test(e.key)) hide(); }
    if (e.shiftKey && e.altKey && e.code === 'KeyF') { e.preventDefault(); tidy(); }
    else if (cmd && e.key === 'Enter') { e.preventDefault(); run(); } else if (e.ctrlKey && e.key === ' ') { e.preventDefault(); suggest(true); } else if (e.key === 'Escape') { const b = el.closest('.nroom').querySelector('[data-k=script-run]'); if (b) b.focus(); }
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); put('  '); } else if (e.key === 'Enter' && !cmd) { const line = ta.value.slice(0, ta.selectionStart).split('\n').pop(), ind = /^ */.exec(line)[0], deep = /^\s*(for|if|else|while|repeat|def|effect|mangle|voice|chain|fused|per_block)\b/.test(line) && !/\bend\s*$/.test(line) ? '  ' : ''; if (ind || deep) { e.preventDefault(); put('\n' + ind + deep); } } });
  const set = text => { ta.value = text; check(); hide(); }; set(src); return { el, says, ta, set, show, check, tidy, close() { narrow.removeEventListener('change', wrap); clearTimeout(timer); }, get value() { return ta.value; } };
}

// ---- the console: one line at a time, on the open song
function consoleHost(g) {
  const L = root.S88L, drum = t => (M.song.tracks[t] || {}).mode === 3, list = () => { const k = drum(g.U.t) ? 'kits' : 'patches'; return L.presets[k] || (L.loadPresets(k), []); };
  return { song: () => M.song, activeTrack: () => g.U.t, kinds: () => root.S88SoundKinds, setActiveTrack: t => { g.U.t = Math.max(0, Math.min(M.song.tracks.length - 1, t)); A.U.track = g.U.t; }, selectedSec: () => g.U.k, setSelectedSec: k => g.goBar(g.secStart(k)), activePat: t => g.patAt(g.U.k, t), setActivePat: () => {}, isPlaying: () => g.playing(), togglePlay: () => g.play(),
    undo: () => { if (!D.canUndo()) return null; const l = D.history[D.history.length - 1].label; C.exec('edit.undo', {}); return plain(l) || msg('script-the-last-change'); }, redo: () => { if (!D.canRedo()) return null; const l = D.future[D.future.length - 1].label; C.exec('edit.redo', {}); return plain(l) || msg('script-the-change'); },
    setTab: v => { const tab = { sound: 'sound', mix: 'mix', ops: 'sound', lanes: 'notes', arrange: 'chords' }[v]; if (v === 'score') g.enter('room:score'); else if (tab) { g.U.tab = tab; g.U.shut = false; g.leave(); } }, dispatch: (ops, label) => g.edit(ops, label || 'CONSOLE'), historyLen: () => D.history.length, collapseHistory: (from, label) => D.collapse(from, label), lastDocError: () => D.errors[D.errors.length - 1] || '',
    clearLog: () => {}, previewNote: (t, n, ms) => g.heard(t, n, 95, ms), hearNotes: (t, ns) => { const step = 15000 / M.song.bpm; for (const x of (ns || []).slice(0, 16)) setTimeout(() => g.heard(t, x.n, x.v || 95, Math.max(110, (x.l || 2) * step * 0.9)), (x.s || 0) * step); }, tunings: () => (root.S88D && root.S88D.TUNINGS) || [], presets: list, presetNamed: n => root.S88Library.named(list(), n),
    applyPreset: (t, p) => g.edit(p.kit ? [root.S88Ops.replaceSound(['tracks', t, 'kit'], p.kit.map((x, k) => M.patch({ note: 36 + k, ...clone(x) })))] : [root.S88Ops.replaceSound(['tracks', t, 'patch'], M.patch(clone(p.patch)))], 'SOUND'), go: id => g.enter(id),
    // (genre house, genre tempo [120, 126], genre hear: ui/genre-book.js, fetched the first time it is asked for)
    genres: async (text, push, links) => { if (!root.S88GenreBook) { await root.S88Rooms.need('genre-book.js'); await root.S88Drawers.ready('genres'); root.S88GenreBook.load(M.band.genreBook()); }
      await root.S88GenreBook.repl(text, push, links, { ready: async () => {}, composeGenre: (n, seed) => A.bandMake(n, seed || 1), openComposed: (s, n, hear) => { if (g.openSong(clone(s), n) && hear) g.play(); }, openGenre: k => g.enter('room:compose?genre=' + root.S88GenreBook.record(k).name) }); } };
}
let repl = null; const lines = [];
function consoleBox(g) {
  if (!repl) repl = root.S88Repl.create(consoleHost(g));
  const log = h('div', { class: 'log', role: 'log', 'aria-label': msg('script-console'), 'data-scroll': 'console' }), sug = h('div', { class: 'sug' }), at = h('label', { for: 'spl-line' }), inp = h('input', { class: 'pl-in', id: 'spl-line', 'data-k': 'console', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: msg('script-one-line-try-bpm-120') });
  const take = t => { inp.value = t; inp.focus(); look(); }, line = x => h('div', { class: 'l-' + x.kind }, x.line ? h('button', { type: 'button', class: 'link', onclick: () => take(x.line) }, x.text) : x.text, x.made ? root.S88ReplLine.picture(x.made, take) : null), push = (kind, text) => { const x = { kind, text: typeof text === 'string' ? text : String(text && text.text || text || ''), made: text && text.made, line: text && text.line }; lines.push(x); if (lines.length > 400) lines.shift(); log.append(line(x)); log.scrollTop = 1e6; };
  const previousList = A.consoleList;
  const list = A.consoleList = text => log.isConnected && (push('out', text), true); // (a command that lists something, such as faults.list)
  const look = () => { const v = inp.value, r = v.trim() ? repl.suggest(v) : null, items = r ? r.items.slice(0, 6) : root.S88ReplLine.starts().concat([['help', msg('script-try-help')], ['show', msg('script-try-show')], ['= c4 e g', msg('script-try-notes')], ['bpm 120', msg('script-try-tempo')]].map(([l, d]) => ({ label: l, insert: l, desc: d }))); sug.replaceChildren(...items.map(i => h('button', { type: 'button', class: 'pl-b pl-q', title: i.desc || null, onclick: () => { inp.value = i.insert; inp.focus(); look(); } }, i.label)), h('small', null, r && r.help ? plain(typeof r.help === 'string' ? r.help : [r.help.syntax, r.help.desc].filter(Boolean).join('. ')) : '')); };
  let busy = false; const go = async () => { const v = inp.value.trim(); if (!v || busy) return; busy = true; inp.value = ''; if (/^clear$/i.test(v)) { lines.length = 0; log.replaceChildren(); } else try { A.U.track = g.U.t; A.U.arrange.at = g.U.k; const r = await repl.run(v, push); if (r && r.prefill) inp.value = r.prefill; } catch (e) { push('err', e.message); } busy = false; look(); where(); inp.focus(); };
  inp.addEventListener('input', look); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); inp.value = e.key === 'ArrowUp' ? repl.histUp() : repl.histDown(); inp.setSelectionRange(1e4, 1e4); look(); } else if (e.key === 'Tab' && !e.shiftKey && inp.value.trim()) { const i = repl.suggest(inp.value).items[0]; if (i && i.insert !== inp.value) { e.preventDefault(); inp.value = i.insert; look(); } } else if (e.key === 'Escape') { if (inp.value) { inp.value = ''; look(); } else inp.blur(); } });
  const where = () => { at.textContent = (M.song.tracks[g.U.t] ? g.nice(M.song.tracks[g.U.t].name) : '') + ', ' + g.secName(g.U.k); };
  for (const x of lines) log.append(line(x)); look(); root.S88ReplLine.library().then(() => { if (!inp.value) look(); }); where(); setTimeout(() => { log.scrollTop = 1e6; });
  return { el: h('section', { class: 'con rcard', 'aria-label': msg('script-console') }, log, sug, h('div', { class: 'ask' }, at, inp, h('button', { type: 'button', class: 'pl-b', onclick: go }, msg('script-do-it')))), where, close() {
    if (A.consoleList !== list) return;
    if (previousList) A.consoleList = previousList;
    else delete A.consoleList;
  } };
}

// ---- a script's own panel (use "panels"): what it would do to the notes of this part, before it is kept
function notesPicture(view) {
  const a = view.pat.notes, b = view.preview, all = a.concat(b), len = view.pat.len, lo = Math.min(...all.map(n => n.n)) - 1, hi = Math.max(...all.map(n => n.n)) + 1, W = 280, H = 96, y = n => H - (n - lo + 0.5) / (hi - lo + 1) * H, key = n => n.s + ':' + n.n, old = new Set(a.map(key)), now = new Set(b.map(key));
  const bar = (n, c) => `<rect x="${n.s / len * W + 0.5}" y="${y(n.n) - 3}" width="${Math.max(3, n.l / len * W - 1)}" height="6" rx="2" class="${c}"></rect>`;
  return h('div', { class: 'np', role: 'img', 'aria-label': msg('script-notes-preview', { count: b.filter(n => !old.has(key(n))).length, removed: a.filter(n => !now.has(key(n))).length }), html: `<svg viewBox="0 0 ${W} ${H}">${a.filter(n => !now.has(key(n))).map(n => bar(n, 'gone')).join('')}${b.map(n => bar(n, old.has(key(n)) ? 'kept' : 'new')).join('')}</svg>` });
}

root.S88Rooms.made.script = async (el, g, id) => {
  await root.S88Rooms.need(CSS, 'spl-bridge.js', 'spl-next.js', 'wb-ide.js', 'repl-line.js', 'repl-engine.js', 'kernel.js', 'song-runner.js', 'doc-cells.js'); await root.S88SplBridge.ensureReady().catch(() => {});
  const player = root.S88Audition.player();
  const rawMine = /^(?:spl:mine|macros)\//.test(id) ? id.replace(/^(?:spl:mine|macros)\//, '') : null;
  const mine = rawMine ? (own.find ? own.find(rawMine) || rawMine : rawMine) : null;
  const e = g.browse.get(id), path = e && e.src && e.src.path; let name = mine || (e ? e.name : msg('script-new-script')), first = mine ? own.get(mine) || EMPTY : EMPTY, busy = '', hearing = false, last = null, made = null, values = {}, result = null, timer = 0, gone = false;
  if (path) { const r = await fetch(path); if (!r.ok) throw new Error(msg('script-its-file-is-not-here')); first = (await r.text()).replace(/\r/g, ''); }
  const draft = read(DRAFT)[id], bar = h('div', { class: 'rbar pairs' }), side = h('div', { class: 'beside', 'data-scroll': 'side' });
  const desk = document.createElement('div');
  desk.className = 'fill desk';
  const abHost = document.createElement('div');
  abHost.className = 'fill ab-host';
  abHost.hidden = true;
  /** @type {(key: string, vars?: Readonly<Record<string, string | number | boolean>>) => string} */
  const abMsg = (k, v) => {
    const fn = window.S88L10n?.t;
    return typeof fn === 'function' ? String(Reflect.apply(fn, window.S88L10n, [k, v])) : k;
  };
  /** @type {import('./types/spl-builder.js').S88SplBuilderInstance | null} */
  let abInst = null;
  let keepIt = 0, abMode = /^spl:apps\//.test(id), abLoading = false, startedHere = false;
  if (/^spl:apps\//.test(id) && !path) {
    const tplId = id.slice(9);
    const mod = await import('./kits/spl-kit/builder.mjs');
    const tpl = mod.APP_TEMPLATES.find(x => x.id === tplId);
    if (tpl) { name = e?.name || tpl.name; first = mod.blueprintToSpl(tpl.blueprint); }
  }
  const con = consoleBox(g);
  const ed = editor({ src: draft ?? first, run: () => run(), changed(src) {
    clearTimeout(keepIt);
    keepIt = setTimeout(save, 400);
    values = {};
    if (mine) made = A.macroQuestions(src);
    if (result && !hearing) { result = null; last = null; draw(); }
    else if (mine || tested() !== !!bar.querySelector('[data-k=script-test]')) draw();
  } });
  const isAppSrc = () => /^\s*use\s+"app"/m.test(ed.value) || /^spl:apps\//.test(id);
  async function ensureBuilder() {
    if (abInst || abLoading || gone) return;
    const rooms = root.S88Rooms;
    if (!rooms) return;
    abLoading = true;
    /** @param {string} method @param {...unknown} args @returns {unknown} */
    const call = (method, ...args) => {
      const fn = g[method];
      return typeof fn === 'function' ? Reflect.apply(fn, g, args) : undefined;
    };
    try {
      await rooms.need('kit/spl-builder.css', 'kit/spl-builder.js');
      const splKit = await import('./kits/spl-kit/builder.mjs');
      const { loadWorkshop } = await import('./kits/instrument-kit/workshop.mjs');
      const [palette, workshop] = await Promise.all([splKit.loadSdkPalette(), loadWorkshop()]);
      if (gone || !abMode) return;
      if (!root.S88SplBuilder) throw new Error(msg('browse-did-not-load', { name: msg('spl-builder-title') }));
      abInst = root.S88SplBuilder.mount(abHost, {
        splKit,
        palette, workshop,
        ...(isAppSrc() ? { initialSpl: ed.value } : {}),
        t: abMsg,
        onSplChange(spl) { if (ed.value !== spl) { ed.set(spl); save(); } },
        onPlay() { if (!call('playing')) { startedHere = true; call('play'); } },
        onStop() { if (startedHere && call('playing')) call('play'); startedHere = false; },
        onPlayNote(_vid, midi, vel) { const state = g.U;
          if (state && typeof state === 'object' && 't' in state) call('heard', state.t, midi, vel, 320); },
      });
    } catch (err) {
      if (gone) return;
      call('say', err instanceof Error ? err.message : String(err));
      abMode = false;
      desk.hidden = false;
      abHost.hidden = true;
    } finally {
      abLoading = false;
      draw();
    }
  }
  /** @param {boolean} on */
  async function setBuilderMode(on) {
    abMode = Boolean(on);
    desk.hidden = abMode;
    abHost.hidden = !abMode;
    if (abMode) {
      if (!abInst) await ensureBuilder();
      else if (isAppSrc() && abInst.getSpl() !== ed.value) abInst.setSpl(ed.value);
    } else abInst?.stop();
    draw();
  }
  const panels = () => (P().parse(ed.value).uses || []).includes('panels');
  if (mine) made = A.macroQuestions(ed.value);
  const save = () => { clearTimeout(keepIt); const d = read(DRAFT); if (ed.value === first) delete d[id]; else d[id] = ed.value; write(DRAFT, d); };
  const settle = (what, r) => { busy = ''; if (gone) return; ed.show(r.ok ? null : { line: r.line || 0, error: r.error }); result = { what, ...r }; if (r.ok && r.vars) made = controls(r.vars); draw(); };
  async function run(again) {
    if (busy) return; busy = 'run'; draw(); if (panels()) { C.exec('spl.text', { value: ed.value }); A.U.track = g.U.t; A.U.arrange.at = g.U.k; const r = await A.splRun(ed.value); settle('panel', r); return; }
    // (a slider moved: this run takes the place of the last one, if nothing has been done since)
    const replace = again && last && last === M.song;
    if (replace) C.exec('edit.undo', {});
    const before = D.history.at(-1);
    const r = await runHere(g, ed.value, values, mine);
    if (replace && !r.ok) C.exec('edit.redo', {});
    // A script can succeed without making an undo step. In that case a
    // slider must leave the user's preceding edit alone.
    last = r.ok && D.history.at(-1) !== before ? M.song : null;
    settle('run', r);
    g.paint();
  }
  async function listen() {
    if (hearing) { hearing = false; result = null; player.stop(); draw(); return; } if (busy) return; busy = 'hear'; draw(); if (g.playing()) g.play();
    let r; try { r = await runApart(g, ed.value, values, () => gone); } catch (x) { r = { ok: false, error: x.message }; } if (gone) return; if (r.ok) { hearing = r.song.tracks.some(t => notesOf(t) || (t.clips || []).length); if (hearing) await player.play('script', r.song, r.media); } settle('hear', r);
  }
  const tested = () => /^\s*test\s+"/m.test(ed.value);
  async function test() {
    if (busy) return;
    busy = 'test'; draw();
    let r;
    try { r = await root.S88Songs.test(ed.value); } catch (x) { r = { ok: false, bad: 0, error: x.message, out: [] }; }
    settle('test', r.count ? { ...r, ok: true } : r);
  }
  const turn = (key, v) => { values = { ...values, [key]: v }; clearTimeout(timer); timer = setTimeout(async () => { while (busy && !gone) await new Promise(r => setTimeout(r, 40)); if (gone) return; if (hearing) { busy = 'hear'; const r = await runApart(g, ed.value, values, () => gone); if (gone) return; if (hearing && r.ok) await player.play('script', r.song, r.media); settle('hear', r); } else if (last) run(true); }, 140); };
  const panel = async (cmd, a) => { const was = A.scriptPanel(); C.exec(cmd, a); for (let i = 0; i < 60 && A.scriptPanel() === was && cmd !== 'spl.action'; ++i) await new Promise(r => setTimeout(r, 25)); if (cmd === 'spl.action' && ['apply', 'loop'].includes(a.action)) { result = { what: 'kept', ok: true, out: [], said: [{ text: msg('script-the-notes-are-kept-in-this'), t: g.U.t, tab: 'notes' }] }; } draw(); };
  /** one control a script declares */
  const control = (c, set) => { const v = values[c.key] ?? c.value ?? c.low ?? 0, lab = c.label || c.key;
    if (c.kind === 'choice' && c.options) return h('label', { class: 'row' }, h('span', null, lab), h('select', { class: 'pl-pick', onchange: x => set(c.key, +x.target.value) }, c.options.map((o, i) => h('option', { value: i, selected: i === v }, plain(typeof o === 'string' ? o : o.label || o.name || o)))));
    if (c.kind === 'toggle') return h('div', { class: 'row' }, h('span', null, lab), choice(lab, [[0, msg('script-off')], [1, msg('script-on')]], +!!v, x => { set(c.key, x); draw(); }));
    if (c.kind === 'field') return h('label', { class: 'row' }, h('span', null, lab), h('input', { class: 'pl-in', value: v, maxlength: c.limit || 60, onchange: x => set(c.key, x.target.value) }));
    if (c.kind === 'steps' && Array.isArray(v)) return h('div', { class: 'row' }, h('span', null, lab), h('div', { class: 'st', role: 'group', 'aria-label': lab }, v.map((b, i) => h('button', { type: 'button', 'aria-pressed': String(!!b), 'aria-label': lab + ' ' + (i + 1), onclick: () => (set.step ? set.step(c.key, i) : (set(c.key, v.map((x, j) => j === i ? 1 - x : x)), draw())) }))));
    if (typeof v !== 'number' || !(c.high > c.low)) return null; const out = h('output', null, String(v)), whole = [c.low, c.high, v].every(Number.isInteger); return h('div', { class: 'row' }, h('span', null, lab), slider({ id: 'spl.' + c.key, label: lab, value: v, min: c.low, max: c.high, set: x => { x = whole ? Math.round(x) : +x.toFixed(3); out.textContent = window.S88Units.number(x, { upTo: 3 }); set(c.key, x); } }), out); };
  function panelCard() { const v = A.scriptPanel(); if (!v || A.U.spl.src !== ed.value) return null; const set = (key, value) => (typeof value === 'number' ? panel('spl.control', { key, value }) : panel('spl.field', { key, value })); set.step = (key, i) => panel('spl.control', { key, value: i }); const names = { before: msg('script-hear-it-as-it-was'), after: msg('script-hear-it-changed'), stop: msg('script-stop'), apply: msg('script-keep-it'), loop: msg('script-keep-it-every-other-time'), sequence: msg('script-hear-the-turns') };
    return h('section', { class: 'rcard' }, h('h3', null, plain(v.title)), notesPicture(v), v.problem && !C.can('spl.action', { action: 'apply' }) ? h('p', { class: 'soft' }, plain(v.problem)) : null, v.widgets.filter(w => ['slider', 'choice', 'steps', 'field', 'toggle'].includes(w.kind)).map(w => control({ ...w }, set)), h('div', { class: 'acts' }, v.widgets.map((w, i) => names[w.kind] && h('button', { type: 'button', class: 'pl-b', disabled: C.can('spl.action', { action: w.kind, row: i }) ? null : true, onclick: () => panel('spl.action', { action: w.kind, row: i }) }, names[w.kind])))); }
  function resultCard() { if (!result || result.ok && result.what === 'panel') return null; const r = result, S = r.said || [];
    if (!r.ok) return h('section', { class: 'rcard', role: 'status' }, h('h3', null, r.line ? msg('script-it-stopped-at-line', { value: r.line }) : msg('script-it-did-not-run')), h('p', null, plain(r.error)), r.what === 'run' ? h('p', { class: 'soft' }, msg('script-the-song-is-as-it-was')) : null);
    if (r.what === 'test') {
      const said = r.bad ? msg('script-tests-failed', { bad: r.bad, count: r.count }) : msg('script-tests-passed', { count: r.count });
      return h('section', { class: 'rcard', role: 'status' }, h('h3', null, said), h('pre', { class: 'out' }, r.out.join('\n')));
    }
    const go = x => { if (x.t != null) { g.U.t = x.t; A.U.track = x.t; } g.U.tab = x.tab; g.U.shut = false; g.leave(); g.paint(); };
    return h('section', { class: 'rcard', role: 'status' }, h('h3', null, r.what === 'hear' ? (hearing ? msg('script-playing-a-copy') : msg('script-there-is-nothing-to-hear')) : msg('script-what-changed')), r.what === 'hear' ? h('p', { class: 'soft' }, hearing ? msg('script-the-song-is-not-changed') : msg('script-the-script-leaves-no-notes')) : null, r.note ? h('p', null, r.note) : null,
      r.what === 'run' && !S.length ? h('p', { class: 'soft' }, msg('script-nothing-in-the-song')) : S.length ? h('ul', null, S.slice(0, 12).map(x => h('li', null, x.tab ? h('button', { type: 'button', class: 'link', onclick: () => go(x) }, x.text) : x.text))) : null, r.out && r.out.length ? h('pre', { class: 'out' }, r.out.slice(-40).join('\n')) : null, r.what === 'run' && last === M.song && S.length ? h('button', { type: 'button', class: 'pl-b', onclick: () => { C.exec('edit.undo', {}); last = null; result = null; draw(); } }, msg('script-undo')) : null); }
  const labs = {
    acid: [msg('script-listen-once-for-pitch-and-once'), 'synth'],
    bell: [msg('script-listen-to-the-first-instant-then'), 'synth'],
    bounce: [msg('script-tap-a-steady-pulse-while-watching'), 'beat'],
    cube: [msg('script-hold-pitch-steady-as-you-compare'), 'synth'],
    echo: [msg('script-count-the-distance-from-a-sound'), 'beat'],
    fugue: [msg('script-listen-for-the-same-shape-entering'), 'voice'],
    ground: [msg('script-a-ground-is-a-recurring-bass'), 'bass'],
    home: [msg('script-stop-before-the-ending-imagine-a'), 'chord'],
    one: [msg('script-tap-the-rhythm-without-singing-a'), 'tune'],
    space: [msg('script-count-through-a-missing-kick-if'), 'beat'],
    string: [msg('script-a-pluck-starts-suddenly-compare-the'), 'synth'],
    three: [msg('script-divide-one-pulse-into-two-equal'), 'beat'],
    tremolo: [msg('script-tremolo-varies-loudness-vibrato-varies-pitch'), 'synth'],
    voices: [msg('script-follow-the-low-voice-on-one'), 'voice']
  };
  const study = labs[id.replace("spl:lessons/",'')];
  const resource = {synth:'index.html#manual.synth-book',voice:'https://openmusictheory.github.io/speciesIntro.html',
    beat:'index.html#manual.beatlab',bass:'index.html#manual.rhythm',
    chord:'index.html#manual.chords',tune:'index.html#manual.notes'};
  const about = () => (result || (made && made.length) || !e ? null : h('section', { class: 'rcard' }, h('h3', null, name), h('p', null, e.about || msg('script-a-script-of-the-library-s'))));
  const start = text => { if (abMode) setBuilderMode(false); ed.set(text); save(); values = {}; made = null; result = null; draw(); };
  const file = () => { const i = h('input', { type: 'file', accept: '.spl,.txt,text/plain', onchange: async () => { const f = i.files[0]; if (f) { start(await f.text()); name = f.name.replace(/\.\w+$/, ''); draw(); } } }); i.click(); };
  const saveAs = at => g.ask(at, msg('script-name'), mine || name.slice(0, 16), n => {
    if (!C.exec('macro.edit', { name: n, text: ed.value })) return;
    if (mine !== n) ed.set(first);
    else first = ed.value;
    save();
    g.say(msg('script-is-kept-as-yours', { value: n }));
    if (mine !== n) g.enter('spl:mine/' + n);
  });
  const bind = at => g.ask(at, msg('macro-key-ask'), own.key(mine) || '', key => {
    C.exec('macro.key', { name: mine, key: /^[-–]$/.test(key) ? '' : key });
  }, 1);
  const more = at => menu(at, [
    { label: msg('script-new-script'), go: () => g.enter('room:script') },
    { label: msg('script-from-the-library'), go: () => { g.leave(); g.find('scripts'); } },
    { label: msg('script-this-song-as-a-script'), go: () => start(root.S88SongSpl.write(M.song)) },
    { label: msg('script-tidy'), keys: '⇧⌥F', off: !ed.value.trim(), go: () => ed.tidy() },
    '-', { label: msg('script-open-a-file'), go: file },
    { label: msg('script-save-to-a-file'), go: () => root.S88L.download(
      name.toLowerCase().replace(/[^\w]+/g, '-') + '.spl', new TextEncoder().encode(ed.value), 'text/plain') },
    '-', !mine && ed.value !== first && { label: msg('script-put-it-back-as-it-came'), go: () => start(first) },
    ...own.all().length ? [{ head: msg('decks-yours') }, ...own.all().map(n => ({
      label: n, on: n === mine, go: () => g.enter('spl:mine/' + n) }))] : [],
    mine && '-',
    mine && { label: msg('macro-key'), keys: own.key(mine), go: () => bind(at) },
    mine && { label: msg('script-throw-it-away'), bad: true, go: () => {
      if (!C.exec('macro.remove', { name: mine })) return;
      first = ed.value; g.say(msg('script-is-thrown-away', { mine })); g.leave(); } }], { label: msg('script-scripts') });
  function draw() { if (gone) return; const S = M.song; bar.replaceChildren(...[h('h2', null, name), h('label', { class: 'on' }, h('span', null, msg('script-on')), h('select', { class: 'pl-pick', 'data-k': 'script-on', 'aria-label': msg('script-the-sound-it-works-on'), onchange: x => { g.U.t = +x.target.value; A.U.track = g.U.t; con.where(); g.paint(); } }, S.tracks.map((t, i) => h('option', { value: i, selected: i === g.U.t }, g.nice(t.name || msg('script-sound-number', { index: i + 1 })))))),
    h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('spl-builder-title') },
      h('button', { type: 'button', 'data-k': 'script-mode-code', 'aria-pressed': String(!abMode), onclick: () => setBuilderMode(false) }, msg('spl-builder-mode-code-tab')),
      h('button', { type: 'button', 'data-k': 'script-mode-builder', 'aria-pressed': String(abMode), onclick: () => setBuilderMode(true) }, msg('spl-builder-mode-builder-tab'))),
    h('span', { class: 'sp' }),
    h('button', { type: 'button', class: 'pl-b', 'data-k': 'script-hear', 'aria-pressed': String(hearing), disabled: busy === 'run' || panels() || null, title: msg('script-on-a-copy-the-song-is'), onclick: listen }, busy === 'hear' && !hearing ? msg('script-wait') : hearing ? msg('script-stop') : msg('script-listen')), h('button', { type: 'button', class: 'pl-b go', 'data-k': 'script-run', disabled: busy === 'run' || null, onclick: () => run() }, busy === 'run' ? msg('script-running') : panels() ? msg('script-show-it') : msg('script-run-on-the-song')), tested() ? h('button', { type: 'button', class: 'pl-b', 'data-k': 'script-test', disabled: !!busy || null, title: msg('script-test-help'), onclick: test }, busy === 'test' ? msg('script-testing') : msg('script-test')) : null, h('button', { type: 'button', class: 'pl-b', 'data-k': 'script-keep', onclick: x => saveAs(x.currentTarget) }, msg('script-keep-as-yours')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'script-more', 'aria-haspopup': 'menu', onclick: x => more(x.currentTarget) }, msg('app-more'))].filter(Boolean)); window.S88Rooms.pairs(bar);
    side.replaceChildren(...[about(), study && h('section',{class:'rcard'},h('h3',null,msg('script-listening-exercise')),h('p',null,study[0]),
      h('a',{href:resource[study[1]],target:'_blank',rel:'noopener noreferrer'},msg('script-explore-the-idea'))), panels() ? panelCard() : made && made.length ? h('section', { class: 'rcard' }, h('h3', null, msg('script-its-controls')), made.map(c => control(c, turn)), !last && !hearing ? h('p', { class: 'soft' }, msg('script-run-it-or-listen-and-move')) : null) : null, resultCard()].filter(Boolean)); el.classList.toggle('quiet', !side.children.length); }
  const prevChange = own.onChange;
  const onOwnChange = own.onChange = () => { prevChange?.(); if (!gone && !root.S88Plain.dragging && !busy) draw(); };
  desk.append(h('section', { class: 'rcard sheet', 'aria-label': msg('script-the-script') }, ed.el, ed.says), side, con.el);
  desk.hidden = abMode; abHost.hidden = !abMode;
  el.append(bar, desk, abHost); draw();
  if (abMode) ensureBuilder();
  return { paint: () => { con.where(); if (!root.S88Plain.dragging && !busy) draw(); }, close: () => { gone = true; save(); ed.close(); con.close(); abInst?.dispose(); abInst = null; clearTimeout(timer); player.end(); root.S88Songs?.release(); if (own.onChange === onOwnChange) { if (prevChange) own.onChange = prevChange; else delete own.onChange; } if (A.scriptPanel()) A.closePanel(); }, keys: ev => { if (!abMode && (ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') { run(); return true; } return false; } };
};
})(window);
