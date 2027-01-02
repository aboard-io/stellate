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
  if (!same(a.drawings, b.drawings) || !same(a.videoLab, b.videoLab)) say(msg('script-the-video'), null, 'video'); const know = new Set(['name', 'bpm', 'swing', 'key', 'scale', 'sections', 'scenes', 'tracks', 'drawings', 'videoLab', 'micro', 'tables']);
  const more = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !know.has(k) && !same(a[k], b[k])); if (more.length) say(msg('script-settings', { settings: window.S88L10n.list(more.map(k => settingNames[k]?.() || k)) }));
  if (!out.length && (b.tables || []).length > (a.tables || []).length) say(msg('script-wave', { name: nice(b.tables.at(-1).name || msg('script-new-wave')) }));
  if (!out.length && (b.micro || []).length > (a.micro || []).length) say(msg('script-a-design-kept-in-the-song', { name: nice(b.micro[b.micro.length - 1].name) })); return out;
}

/** a script run on the open song: one step of undo, or nothing at all when it stops */
async function runHere(g, src, values, mine) {
  A.U.track = Math.min(g.U.t, M.song.tracks.length - 1);
  A.U.arrange.at = g.U.k;
  // (a change to a recording works on one picture's entrance: the first of the open part, when none is chosen)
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

// ---- the editor: CodeMirror 6 (ui/vendor/codemirror.js + ui/kit/spl-cm.js)
function editor({ src, changed, run }) {
  const Ide = root.S88Ide, CM = root.S88SplCodeMirror;
  const says = h('button', { type: 'button', class: 'errs', 'aria-live': 'polite', hidden: true, onclick: () => goLine((bad || note).line) });
  const el = h('div', { class: 'ed', 'data-scroll': 'script', 'data-k': 'script-text' });
  let bad = null, note = null, timer = 0;
  const cm = CM.mount(el, {
    doc: src,
    ariaLabel: msg('script-script'),
    ariaDescribedBy: 'script-editor-keys',
    complete(text, pos, explicit) {
      const r = Ide.getCompletions(text, pos, text, '', 'SCRIPT', 'spl');
      return explicit || r.word ? CM.fromIde(r, pos, plain) : null;
    },
    onChange(text) { bad = null; changed(text); clearTimeout(timer); timer = setTimeout(check, 320); },
    onRun: run,
    onFormat: () => tidy(),
  });
  const syncDiag = () => {
    const items = [];
    if (bad) items.push({ line: bad.line || 1, message: plain(bad.error), severity: 'error' });
    else if (note) items.push({ line: note.line || 1, message: note.text, severity: 'warning' });
    cm.setDiagnostics(items);
  };
  const show = (b, n) => {
    bad = b && b.line >= 0 ? b : null;
    note = !bad && n || null;
    says.hidden = !bad && !note;
    says.classList.toggle('note', !!note);
    if (note) says.textContent = msg('script-error-at-line', { line: note.line, error: note.text });
    if (bad) says.textContent = bad.line ? msg('script-error-at-line', { line: bad.line, error: plain(bad.error) }) : plain(bad.error);
    syncDiag();
  };
  const check = () => {
    const val = cm.value;
    const r = Ide.analyze(val, val, 'full', null, 'SCRIPT', {});
    show(r.ok ? null : { line: r.editorLine || r.line || 0, error: r.error }, Ide.notes(r.ok ? val : '')[0]);
  };
  const tidy = () => {
    const cur = cm.value, now = root.S88SplFmt.format(cur);
    if (now !== cur) {
      const line = cm.view.state.doc.lineAt(cm.view.state.selection.main.head).number;
      cm.setValue(now);
      cm.goLine(Math.min(line, now.split('\n').length));
    }
  };
  const goLine = n => cm.goLine(n);
  const set = text => { cm.setValue(text); check(); };
  check();
  return { el, says, keys: h('p', { class: 'sr-only', id: 'script-editor-keys' }, msg('script-editor-keys')), set, put: cm.setValue, show, check, tidy, close() { clearTimeout(timer); cm.destroy(); }, get value() { return cm.value; } };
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
    get exportPage() { return root.S88ExportPage; },
    get genreBook() { return root.S88GenreBook; },
    genres: async (text, push, links) => { if (!root.S88GenreBook) { await root.S88Rooms.need('genre-book.js'); await root.S88Drawers.ready('genres'); root.S88GenreBook.load(M.band.genreBook()); }
      await root.S88GenreBook.repl(text, push, links, { ready: async () => {}, composeGenre: (n, seed) => A.bandMake(n, seed || 1), openComposed: (s, n, hear) => { if (g.openSong(clone(s), n) && hear) g.play(); }, openGenre: k => g.enter('room:compose?genre=' + root.S88GenreBook.record(k).name) }); } };
}
let repl = null; const lines = [];
/** What is typed is kept at once, and once more before the page goes. The store is slow for a long script, so it is written a
 * moment after the last key; `now` is for everything that may end the room: a change of view, closing, a reload.
 * @param {() => void} write @param {number} [wait] */
function keeper(write, wait = 400) {
  let timer = 0;
  const now = () => { clearTimeout(timer); timer = 0; write(); };
  const hide = () => { if (timer) now(); };
  root.addEventListener('pagehide', hide);
  document.addEventListener('visibilitychange', hide);
  return {
    now,
    soon() { clearTimeout(timer); timer = setTimeout(now, wait); },
    close() { now(); root.removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', hide); },
  };
}
const TYPED = 's88.console-typed'; // { line }: what stands in the prompt
function consoleBox(g) {
  if (!repl) repl = root.S88Repl.create(consoleHost(g));
  const log = h('div', { class: 'log', role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', 'aria-label': msg('script-console'), 'data-scroll': 'console' });
  // (the log says what is added to it by itself; this is for the one thing that adds nothing)
  const live = h('div', { class: 'sr-only', role: 'status' });
  const hint = h('small'), sug = h('div', { class: 'sug', role: 'group', 'aria-label': msg('script-suggestions') });
  const at = h('span', { class: 'at', id: 'spl-line-at', onclick: () => focusVal() }), about = 'spl-line-at spl-line-keys';
  const inpHost = h('div', { class: 'cm-repl-host', 'data-k': 'console' });
  const CM = root.S88SplCodeMirror;
  let prompt = null;
  let fallback = null;
  const getVal = () => (prompt ? prompt.value : fallback ? fallback.value : '');
  const setVal = v => { if (prompt) prompt.setValue(v); else if (fallback) { fallback.value = v; fallback.setSelectionRange(1e4, 1e4); } };
  const focusVal = () => { if (prompt) prompt.focus(); else if (fallback) fallback.focus(); };
  const clearDiag = () => { if (prompt) prompt.setDiagnostics([]); };
  const take = t => { setVal(t); clearDiag(); focusVal(); look(); };
  const renderText = text => {
    const s = String(text || '');
    const out = [];
    let last = 0;
    for (const m of s.matchAll(root.S88ReplLine.ADDRESS)) {
      const to = root.S88ReplLine.place(m[0]);
      if (!to) continue;
      out.push(s.slice(last, m.index), h('a', { class: 'link', href: to.text, onclick: e => { e.preventDefault(); g.enter(to.id); } }, to.text));
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  };
  const line = x => h('div', { class: 'l-' + x.kind }, x.line ? h('button', { type: 'button', class: 'link', onclick: () => take(x.line) }, x.text) : renderText(x.text), x.made ? root.S88ReplLine.picture(x.lineText ? { ...x.made, lineText: x.lineText } : x.made, take) : null);
  let wrong = ''; // the last fault this line has met
  const push = (kind, text) => {
    const s = typeof text === 'string' ? text : String(text && text.text || text || '');
    const x = { kind, text: s, made: text && text.made, line: text && text.line, lineText: text && text.lineText };
    lines.push(x); if (lines.length > 400) lines.shift(); log.append(line(x)); log.scrollTop = 1e6;
    if (kind === 'err') wrong = s;
  };
  const previousList = A.consoleList;
  const list = A.consoleList = text => log.isConnected && (push('out', text), true);
  const look = () => {
    const v = getVal(), r = v.trim() ? repl.suggest(v) : null;
    const items = r ? r.items.slice(0, 6) : root.S88ReplLine.starts().concat([
      ['help', msg('script-try-help')],
      ['labs', msg('script-try-labs')],
      ['intel', msg('script-try-intel')],
      ['genres', msg('script-try-genres')],
      ['= c4 e g', msg('script-try-notes')],
      ['bpm 120', msg('script-try-tempo')],
    ].map(([l, d]) => ({ label: l, insert: l, desc: d })));
    sug.replaceChildren(...items.map(i => h('button', { type: 'button', class: 'pl-b pl-q', title: i.desc || null, onclick: () => take(i.insert) }, i.label)), hint);
    hint.textContent = r && r.help ? plain(typeof r.help === 'string' ? r.help : [r.help.syntax, r.help.desc].filter(Boolean).join('. ')) : msg('script-hint-keys');
  };
  let busy = false;
  const go = async () => {
    const v = getVal().trim(); if (!v || busy) return;
    busy = true; setVal(''); clearDiag(); wrong = ''; live.textContent = '';
    if (/^clear$/i.test(v)) { lines.length = 0; log.replaceChildren(); live.textContent = msg('script-console-cleared'); }
    else {
      let back = '';
      try {
        A.U.track = g.U.t; A.U.arrange.at = g.U.k;
        back = (await repl.run(v, push))?.prefill || '';
      } catch (e) { push('err', e.message); back = v; }
      if (gone && back && !read(TYPED).line) write(TYPED, { line: back });
      if (gone) return;
      // (a line written while this one ran stays)
      if (back && !getVal()) { setVal(back); if (prompt && wrong) prompt.setDiagnostics([{ line: 1, message: wrong, severity: 'error' }]); }
    }
    busy = false; look(); where();
    if (!document.activeElement || document.activeElement === document.body || box.contains(document.activeElement)) focusVal();
  };
  let gone = false;
  const kept = keeper(() => write(TYPED, { line: getVal() })), typed = String(read(TYPED).line || '');
  if (CM && typeof CM.mountRepl === 'function') {
    prompt = CM.mountRepl(inpHost, {
      id: 'spl-line',
      ariaLabel: msg('script-console'),
      ariaDescribedBy: about,
      doc: typed,
      placeholder: msg('script-one-line-try-bpm-120'),
      complete(text, pos) {
        const r = repl.suggest(text.slice(0, pos));
        const items = (r && r.items || []).slice(0, 20);
        if (!items.length) return null;
        return {
          from: 0,
          filter: false,
          options: items.map(it => ({
            label: it.label || it.insert,
            apply: it.insert,
            detail: it.cat || '',
            info: it.desc || '',
          })),
        };
      },
      onChange() { clearDiag(); look(); kept.soon(); },
      onSubmit: go,
      onHistUp: now => repl.histUp(now),
      onHistDown: now => repl.histDown(now),
    });
  } else {
    fallback = h('input', { class: 'pl-in', id: 'spl-line', 'aria-label': msg('script-console'), 'aria-describedby': about, value: typed, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: msg('script-one-line-try-bpm-120') });
    fallback.addEventListener('input', () => { look(); kept.soon(); });
    fallback.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); go(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setVal(e.key === 'ArrowUp' ? repl.histUp(getVal()) : repl.histDown(getVal())); look(); }
      else if (e.key === 'Tab' && !e.shiftKey && getVal().trim()) { const i = repl.suggest(getVal()).items[0]; if (i && i.insert !== getVal()) { e.preventDefault(); setVal(i.insert); look(); } }
      else if (e.key === 'Escape') { if (getVal()) { setVal(''); look(); } else fallback.blur(); }
    });
    inpHost.append(fallback);
  }
  const where = () => { at.textContent = (M.song.tracks[g.U.t] ? g.nice(M.song.tracks[g.U.t].name) : '') + ', ' + g.secName(g.U.k); };
  for (const x of lines) log.append(line(x)); look(); root.S88ReplLine.library().then(() => { if (!getVal()) look(); }); where(); setTimeout(() => { log.scrollTop = 1e6; });
  const box = h('section', { class: 'con rcard', 'aria-label': msg('script-console') }, live, log, sug, h('p', { class: 'sr-only', id: 'spl-line-keys' }, msg('script-console-keys')), h('div', { class: 'ask' }, at, inpHost, h('button', { type: 'button', class: 'pl-b', onclick: go }, msg('script-do-it'))));
  return { el: box, where, close() {
    kept.close();
    gone = true;
    if (prompt) prompt.destroy();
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
  await root.S88Rooms.need(CSS, 'vendor/codemirror.js', 'kit/spl-cm.js', 'spl-bridge.js', 'spl-next.js', 'wb-ide.js', 'repl-line.js', 'repl-engine.js', 'kernel.js', 'song-runner.js', 'doc-cells.js'); await root.S88SplBridge.ensureReady().catch(() => {});
  const rawMine = /^(?:spl:mine|macros)\//.test(id) ? id.replace(/^(?:spl:mine|macros)\//, '') : null;
  const mine = rawMine ? (own.find ? own.find(rawMine) || rawMine : rawMine) : null;
  const e = g.browse.get(id), path = e && e.src && e.src.path; let name = mine || (e ? e.name : msg('script-new-script')), first = mine ? own.get(mine) || EMPTY : EMPTY, busy = '', hearing = false, last = null, made = null, values = {}, result = null, timer = 0, gone = false;
  const hush = () => { if (A.beside.on === 'script') C.exec('library.hush', {}); };
  // (something else is heard in its place, or it has been stopped)
  const unwatch = A.beside.watch(id => { if (hearing && !busy && id !== 'script') { hearing = false; result = null; draw(); } });
  const heard = r => C.exec('song.hear', { song: r.song, id: 'script', ...(r.media ? { media: r.media } : {}) });
  // (an address of a script that is not in the library is told, never opened as an empty one)
  if (!e && !mine && /^spl:/.test(id) && read(DRAFT)[id] == null) throw new Error(msg('script-its-file-is-not-here'));
  if (path) { const r = await fetch(path); if (!r.ok) throw new Error(msg('script-its-file-is-not-here')); first = (await r.text()).replace(/\r/g, ''); }
  const BEFORE = id + ' before the builder', draft = read(DRAFT)[id], bar = h('div', { class: 'rbar pairs' }), side = h('div', { class: 'beside', 'data-scroll': 'side' });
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
  let foreign = false, abMode = /^spl:apps\//.test(id), abLoading = false, startedHere = false;
  if (/^spl:apps\//.test(id) && !path) {
    const tplId = id.slice(9);
    const mod = await import('./kits/spl-kit/builder.mjs');
    const tpl = mod.APP_TEMPLATES.find(x => x.id === tplId);
    if (tpl) { name = e?.name || tpl.name; first = mod.blueprintToSpl(tpl.blueprint); }
  }
  const con = consoleBox(g);
  const ed = editor({ src: draft ?? first, run: () => run(), changed(src) {
    kept.soon();
    values = {};
    if (mine) made = A.macroQuestions(src);
    if (result && !hearing) { result = null; last = null; draw(); }
    else if (mine || tested() !== !!bar.querySelector('[data-k=script-test]')) draw();
  } });
  /** what the builder writes, and what is typed in its own code, is the script from then on. A script that was no app is set aside
   * the first time: it is in the menu More @param {string} text */
  const fromBuilder = text => {
    if (ed.value === text) return;
    if (foreign && ed.value.trim()) write(DRAFT, { ...read(DRAFT), [BEFORE]: ed.value });
    foreign = false;
    ed.put(text);
  };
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
      await rooms.need('vendor/codemirror.js', 'kit/spl-cm.js', 'kit/spl-builder.css', 'kit/spl-builder.js');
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
        onSplChange: fromBuilder,
        onDraft: fromBuilder,
        onPlay() { if (!call('playing')) { startedHere = true; call('play'); } },
        onStop() { if (startedHere && call('playing')) call('play'); startedHere = false; },
        onPlayNote(_vid, midi, vel) { const state = g.U;
          if (state && typeof state === 'object' && 't' in state) call('heard', state.t, midi, vel, 320); },
      });
    } catch {
      if (gone) return;
      call('say', msg('browse-did-not-load', { name: msg('spl-builder-title') }));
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
    foreign = abMode && !isAppSrc();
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
  let told = false;
  const kept = keeper(() => {
    const d = read(DRAFT);
    if (ed.value === first) delete d[id]; else d[id] = ed.value;
    if (write(DRAFT, d) || ed.value === first || told) return;
    told = true;
    g.say(msg('script-this-browser-would-not-keep-it'));
  });
  const save = kept.now;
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
    if (hearing) { hearing = false; result = null; hush(); draw(); return; } if (busy) return; busy = 'hear'; draw(); if (g.playing()) g.play();
    let r; try { r = await runApart(g, ed.value, values, () => gone); } catch (x) { r = { ok: false, error: x.message }; } if (gone) return; if (r.ok) { hearing = r.song.tracks.some(t => notesOf(t) || (t.clips || []).length); if (hearing) await heard(r); } settle('hear', r);
  }
  const tested = () => /^\s*test\s+"/m.test(ed.value);
  async function test() {
    if (busy) return;
    busy = 'test'; draw();
    let r;
    try { r = await root.S88Songs.test(ed.value); } catch (x) { r = { ok: false, bad: 0, error: x.message, out: [] }; }
    settle('test', r.count ? { ...r, ok: true } : r);
  }
  const turn = (key, v) => { values = { ...values, [key]: v }; clearTimeout(timer); timer = setTimeout(async () => { while (busy && !gone) await new Promise(r => setTimeout(r, 40)); if (gone) return; if (hearing) { busy = 'hear'; const r = await runApart(g, ed.value, values, () => gone); if (gone) return; if (hearing && r.ok) await heard(r); settle('hear', r); } else if (last) run(true); }, 140); };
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
    '-', read(DRAFT)[BEFORE] && { label: msg('script-before-the-builder'), go: () => { start(read(DRAFT)[BEFORE]); const d = read(DRAFT); delete d[BEFORE]; write(DRAFT, d); } },
    !mine && ed.value !== first && { label: msg('script-put-it-back-as-it-came'), go: () => start(first) },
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
  desk.append(h('section', { class: 'rcard sheet', 'aria-label': msg('script-the-script') }, ed.el, ed.keys, ed.says), side, con.el);
  desk.hidden = abMode; abHost.hidden = !abMode;
  el.append(bar, desk, abHost); draw();
  if (abMode) { foreign = !isAppSrc(); ensureBuilder(); }
  return { paint: () => { con.where(); if (!root.S88Plain.dragging && !busy) draw(); }, close: () => { gone = true; kept.close(); ed.close(); con.close(); abInst?.dispose(); abInst = null; clearTimeout(timer); unwatch(); hush(); root.S88Songs?.release(); if (own.onChange === onOwnChange) { if (prevChange) own.onChange = prevChange; else delete own.onChange; } if (A.scriptPanel()) A.closePanel(); }, keys: ev => { if (!abMode && (ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') { run(); return true; } return false; } };
};
})(window);
