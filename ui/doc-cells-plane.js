// THE MANUAL'S EXAMPLES, RUN WHERE THEY STAND. A chapter lies on the plane as words (chapter in ui/surface.js); its blocks of SPL become
// cells here: text to change, Hear (Run, where nothing would sound), and Use as the song. A cell runs after the cells above it that it needs (ui/doc-cells.js, ui/doc-run.js),
// in the hidden page that runs scripts (ui/song-runner.js), and is heard through an engine of its own (ui/audition.js), so the open
// song is not touched. What is changed is kept in this browser. Defines window.S88PlaneCells:
//   dress(el, chapter, g)   el: the chapter as it was drawn; chapter: { name, md }. Its links to places in the page work too
//   address(href)           where on the page a '#/...' link of the manual leads (an address for S88Surface.visit), or null
//   follow(href, g)         go there. True when it led somewhere
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const KEEP = 's88.docs.', FILES = ['doc-cells-plane.css', 'doc-cells.js', 'doc-views.js', 'doc-run.js', 'wb-ide.js'], RUNS = ['spl-bridge.js', 'spl-next.js', 'repl-engine.js', 'kernel.js', 'song-runner.js'];
const PLAY = '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>', STOP = '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>', copy = v => JSON.parse(JSON.stringify(v));
let current = null, P = null, on = '', watch = 0, libs = null, sounds = null; // the engine the cells are heard through, and the cell that sounds: 'chapter:number'
const library = () => libs || (libs = fetch('docs/libraries.json').then(r => r.json()).then(d => Object.fromEntries(Object.entries(d).map(([n, m]) => [n, new Map(Object.entries(m))]))));
/** the examples that can be heard, by chapter and key (tools/manual/heard.mjs writes them): what a button says before its cell has run */
const sounding = () => sounds || (sounds = fetch('docs/heard.json').then(r => r.json()).then(d => new Map(Object.entries(d).map(([n, l]) => [n, new Set(l)]))).catch(() => new Map()));
const say = v => (typeof v === 'string' ? v : JSON.stringify(v)).replace(/,(?=\S)/g, ', ').slice(0, 600);

// Only the open article owns drawings. Edits survive in local storage.
function bookOf(name, md) {
  let kept = {}; try { kept = JSON.parse(root.localStorage.getItem(KEEP + name) || '{}'); } catch { /* nothing kept */ }
  const text = md.replace(/<!--[\s\S]*?-->/g, ''), doc = root.S88DocCells.read(text, name), B = { name, cells: doc.cells.map(cell => ({ cell, src: kept[cell.key] || cell.src, values: {}, busy: false, bad: null, out: '', song: null, hear: null, draw: () => {} })), book: null, plan: [] };
  // (which of the chapter's code blocks each cell is, counted as they are drawn: the others are only to read)
  B.at = []; let k = 0, n = 0, code = false; for (const l of text.split('\n')) { const f = /^```\s*(\w*)/.exec(l); if (!f) continue; if (!code && /^(spl|repl)$/.test(f[1])) B.at.push([k, B.cells[n++]]); if (!code) k++; code = !code; }
  B.save = () => { const o = {}; for (const c of B.cells) if (c.src !== c.cell.src) o[c.cell.key] = c.src; try { if (Object.keys(o).length) root.localStorage.setItem(KEEP + name, JSON.stringify(o)); else root.localStorage.removeItem(KEEP + name); } catch { /* this visit only */ } };
  return B;
}
/** what each cell makes and what it runs after, worked out from its words alone */
async function planned(B) { const S = await sounding(); B.heard = S.get(B.name) || new Set(); if (!B.book) { const l = await library(); B.book = B.book || root.S88DocRun.book({ cells: () => B.cells, libs: l, run: (...a) => current === B ? root.S88Songs.cell(...a) : { ok: false }, live: () => current === B, show: () => {}, shelf: async () => ({ patches: root.S88L.loadPresets('patches') || [], kits: root.S88L.loadPresets('kits') || [] }) }); } B.book.replan(); B.plan = B.book.plan(); }
async function ready(B) { await root.S88Rooms.need(...RUNS); await root.S88SplBridge.ensureReady().catch(() => {}); await planned(B); }
const drawAll = () => { for (const c of current?.cells || []) c.draw(); };
async function quiet() { on = ''; clearInterval(watch); drawAll(); if (P) await P.stop(); }
/** run a cell, and what it needs first; heard when it makes music */
async function run(B, c, g, hear) {
  if (current !== B) return null;
  if (c.busy) { c.more = true; return null; } const i = c.cell.i, id = B.name + ':' + i; c.busy = true; c.bad = null; c.draw(); let r;
  try { await ready(B); if (current !== B) return null; r = await B.book.made(i); } catch (e) { r = { ok: false, error: String(e && e.message || e), line: 0 }; }
  if (current !== B) return null;
  c.busy = false; if (!r.ok) { c.bad = { line: r.line, text: String(r.error).replace(/^LINE \d+: /i, '') }; c.song = c.hear = null; c.parts = []; c.draw(); return null; }
  const last = B.plan[i].facts.last, v = last && r.vars && r.vars.get(last); c.song = B.plan[i].changes && root.S88DocRun.written(r.song) ? r.song : null; try { c.hear = c.song ? root.S88DocRun.played(c.song) : root.S88DocRun.heard(r, (await B.book.empty()).song, v); } catch (e) { root.S88Faults.error('a cell of the manual', e); c.hear = null; } c.ran = true; c.media = r.media; c.out = [...(r.log || []).filter(x => x[0] !== 'in').map(x => x[1]), ...(r.out || [])].join('\n').slice(0, 900) || (v != null && !c.song && typeof v !== 'function' && !(v && v.kind) ? say(v) : c.hear ? '' : 'Done.');
  if (current !== B) return null;
  const found = r.vars ? [...new Map([...[...B.plan[i].facts.makes].filter(n => r.vars.has(n)).map(n => r.vars.get(n)), r.vars.get('it_')].flatMap(root.S88DocCells.controls).map(x => [x.key, x])).values()] : []; c.knobs = found; c.first = c.first || {}; for (const x of found) if (!(x.key in c.values)) c.first[x.key] = x;
  c.parts = shown(B, c, r, v); if ((c.knobs.length || c.parts.length) && c.out === 'Done.') c.out = '';
  if (hear && c.hear) {
    if (g.playing()) g.play();
    P ||= root.S88Audition.player();
    on = id;
    drawAll();
    const played = await P.play(id, c.hear, r.media);
    if (current !== B || on !== id) return null;
    clearInterval(watch);
    if (!played && P.on == null) {
      on = '';
      c.bad = { line: 0, text: msg('doc-cells-plane-it-could-not-be-played') };
    } else {
      follows(B, c);
      watch = setInterval(() => { if (g.playing()) quiet(); }, 300);
    }
  }
  c.draw(); return r;
}
/** what a cell made, drawn: an effect as its patch, notes on a staff, steps, a wave, a picture, or the whole of a song (ui/doc-views.js) */
function shown(B, c, r, v) {
  const V = root.S88DocViews, D = root.S88DocCells, f = B.plan[c.cell.i].facts, l = [], wide = 460, kind = v == null || D.controls(v).length ? '' : D.shape(v), effects = f.blocks.filter(b => b.word === 'effect'); c.head = c.picture = null;
  for (const b of effects) l.push(V.graph(c.src.split('\n').slice(b.line - 1).join('\n').split(/\n\s*end\s*(?=\neffect|$)/)[0]));
  if (!effects.length && r.cmds && r.cmds.some(x => /^(motion|vid)\.|^design\.pixel$/.test(x))) { const cv = c.picture = V.el('canvas', 'doc-picture'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', msg('doc-cells-plane-the-picture-this-makes')); if (r.shot) paintOn(cv, r.shot); else root.S88Songs.picture(r.song, 6, null).then(x => { if (x) { r.shot = x; paintOn(cv, x); } }).catch(() => {}); l.push(cv); }
  if (kind === 'notes') l.push(V.staffOf(V.bare(v), { key: r.song.key, scale: r.song.scale, bpm: r.song.bpm }, wide)); else if (kind === 'hits') l.push(V.hits(v)); else if (kind === 'steps') l.push(V.stepRow(v)); else if (kind === 'wave') l.push(V.wave(v));
  if (kind && kind !== 'value' && c.out === say(v)) c.out = '';
  if (c.song && V.hasNotes(c.song)) { if (c.cell.view === 'staff') l.push(V.staff(c.song, wide)); else { const q = V.strip(c.song); c.head = q.head; l.push(q.el); } }
  return l;
}
const paintOn = (cv, f) => { const ht = f.px.length / 4 / f.w; if (cv.width !== f.w || cv.height !== ht) { cv.width = f.w; cv.height = ht; } cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px), f.w, ht), 0, 0); };
/** while cell C of B sounds: the line along its notes, and its picture moving */
function follows(B, c) { let drawing = false; const id = B.name + ':' + c.cell.i, tick = () => { const at = on === id && P && P.status && P.status.transport; if (current !== B || on !== id) { if (c.head) c.head(null); return; }
  if (at && at.playing) { if (c.head) c.head(at.posSteps); if (c.picture && !drawing) { drawing = true; const cv = c.picture; root.S88Songs.picture(c.hear, at.posSteps, P.status).then(x => { if (x && c.picture === cv) paintOn(cv, x); }).catch(() => {}).finally(() => { drawing = false; }); } } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
/** a control of a cell was moved: the cell is made again, and what sounds and hangs on it goes on with the change */
async function again(B, c, g) { if (c.busy) { c.more = true; return; } do { c.more = false; const sounds = on.startsWith(B.name + ':') ? B.cells[+on.split(':').pop()] : null; await run(B, c, g, sounds === c); if (sounds && sounds !== c && B.plan[sounds.cell.i].needs.includes(c.cell.i)) await run(B, sounds, g, true); for (const q of B.cells) if (q.ran && q !== c && q !== sounds && B.plan[q.cell.i].needs.includes(c.cell.i)) await run(B, q, g); } while (c.more); }
/** a control, in the page's own look where the page has one, else as it is drawn in ui/doc-views.js. Moved, the cell is made again in a moment */
function turned(B, c, g, x, id) {
  const { h } = root.S88Plain; let wait = 0; const put = v => { c.values = { ...c.values, [x.key]: v }; clearTimeout(wait); wait = setTimeout(() => again(B, c, g), 120); }; // (by hand or by the arrows)
  const own = { id: 'pc.' + id + '.' + x.key, label: x.label, min: x.low, max: x.high, value: c.values[x.key] ?? x.value, def: (c.first[x.key] || x).value, set: v => put(Math.round(v)) };
  if (x.kind === 'slider') return h('div', { class: 'pcsl' }, h('span', null, x.label), root.S88Plain.slider(own)); if (x.kind === 'knob') return root.S88Controls.control({ ...own, k: x.label });
  return root.S88DocViews.control(x, c.first[x.key] || x, put);
}
/** one cell on the page, in the place of its code block */
function cellEl(B, c, g) {
  const { h } = root.S88Plain, id = B.name + ':' + c.cell.i, n = c.cell.i + 1, code = h('pre', { 'aria-hidden': 'true' }), ta = h('textarea', { spellcheck: false, autocapitalize: 'off', autocomplete: 'off', 'aria-label': msg('doc-cells-example',{index:n}), rows: 1 }), acts = h('div', { class: 'pcrow' }), turn = h('div', { class: 'pcturn' }), out = h('div', { class: 'pcout', role: 'status' }), view = h('div', { class: 'pcview' }), el = h('div', { class: 'pcell', 'data-cell': id }, h('div', { class: 'pced' }, code, ta), acts, turn, out, view); ta.value = c.src;
  const paint = () => { code.innerHTML = root.S88Ide.renderHighlightedHtml(c.src, c.cell.lang === 'repl' ? 'text' : 'spl', 1, c.bad ? c.bad.line : 0, 0).codeHtml; }, press = (label, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'pc.' + id + '.' + k, disabled: o.off || null, 'aria-label': o.say || null, 'aria-pressed': o.on == null ? null : String(o.on), title: o.title || null, onclick: go }, o.svg && h('i', { html: o.svg }), label);
  const music = () => (c.ran ? !!c.hear : c.src === c.cell.src && !!(B.heard && B.heard.has(c.cell.key)));
  c.draw = () => { if (!el.isConnected && el.parentNode == null) return; const mine = on === id, f = root.document.activeElement, was = f && acts.contains(f) ? f.dataset.k : ''; paint(); el.classList.toggle('on', mine);
    acts.replaceChildren(...[press(c.busy ? S88L10n.t('ui-doc-cells-plane-working-label') : mine ? S88L10n.t('ui-doc-cells-plane-stop-label') : music() ? S88L10n.t('ui-doc-cells-plane-hear-label') : S88L10n.t('ui-doc-cells-plane-run-label'), 'run', () => (mine ? quiet() : run(B, c, g, true)), { on: mine, off: c.busy, svg: mine ? STOP : PLAY, say: mine ? msg('doc-cells-stop-example',{index:n}) : music() ? msg('doc-cells-hear-example',{index:n}) : msg('doc-cells-run-example',{index:n}) }), c.song && press(S88L10n.t('ui-doc-cells-plane-use-as-the-song-label'), 'use', async () => { quiet(); const s = copy(c.song); if (c.media && c.media.length) { const to = await root.S88.audioIn(c.media); for (const tr of s.tracks) for (const x of tr.clips || []) x.media = to[x.media] || x.media; } if (g.openSong(s, s.name || 'Example')) g.say(msg('doc-cells-plane-it-is-your-song-now-undo')); }), c.src !== c.cell.src && press(S88L10n.t('ui-doc-cells-plane-as-it-came-label'), 'back', () => { ta.value = c.src = c.cell.src; changed(); }, { title: msg('doc-cells-plane-take-out-what-you-changed-here') })].filter(Boolean)); if (was) { const b = acts.querySelector('[data-k="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
    const sig = JSON.stringify((c.knobs || []).map(x => [x.kind, x.key, x.label, x.low, x.high, x.options, x.rows, x.table])); if (turn.dataset.for !== sig) { turn.dataset.for = sig; turn.replaceChildren(...(c.knobs || []).map(x => turned(B, c, g, x, id))); }
    const l = c.parts || []; if (view.children.length !== l.length || l.some((e, k) => view.children[k] !== e)) view.replaceChildren(...l);
    out.className = 'pcout' + (c.bad ? ' bad' : ''); out.textContent = c.bad ? (c.bad.line ? 'Line ' + c.bad.line + ': ' : '') + c.bad.text : c.out; };
  const changed = () => { c.knobs = []; c.parts = []; c.first = {}; c.values = {}; c.bad = null; planned(B).then(c.draw).catch(() => {}); c.out = ''; c.song = c.hear = null; c.ran = false; B.save(); if (on === id) quiet(); c.draw(); };
  ta.addEventListener('input', () => { c.src = ta.value; changed(); }); ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(B, c, g, true); } else if (e.key === 'Escape') ta.blur(); });
  for (const k of ['pointerdown', 'dblclick']) el.addEventListener(k, e => e.stopPropagation()); // (the plane under it would take a drag as its own)
  return el;
}
function dress(el, chapter, g) {
  el.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (!a) return; e.preventDefault(); e.stopPropagation(); if (!follow(a.getAttribute('href'), g)) g.say(msg('doc-cells-plane-that-has-no-place-on-this')); }, true);
  if (!/^```\s*(spl|repl)/m.test(chapter.md)) return; const pres = [...el.querySelectorAll('pre')];
  let closed = false;
  root.S88Rooms.need(...FILES).then(() => {
    if (closed) return;
    const B = current = bookOf(chapter.name, chapter.md);
    planned(B).then(() => { if (current === B) drawAll(); }).catch(() => {});
    for (const [k, c] of B.at) if (pres[k] && c) {
      pres[k].replaceWith(cellEl(B, c, g));
      c.draw();
    }
  }).catch(e => root.S88Faults.error('a cell of the manual', e));
  return () => {
    closed = true;
    current = null; on = ''; clearInterval(watch);
    P?.end(); P = null;
    root.S88Songs?.release();
  };
}

// ================================================================ WHERE A LINK LEADS
const LEARN = { ear: 'learn:ear', form: 'learn:form', chords: 'learn:chords', cof: 'learn:cof', fux: 'course:counterpoint' }, ROOMS = { dj: 'room:decks' };
const known = id => { const S = root.S88Surface, b = id.replace(/\/in$/, ''); return /^manual/.test(b) || (/^room:/.test(b) ? !!root.S88Rooms.of(b) : !!S.page.g.browse.get(b) || S.known(b)); }, first = (...l) => l.find(x => x && known(x)) || null;
/** a sound's or a part's place, or its nearest: a song has fewer sounds than the one the manual was written beside */
const track = (n, what) => { const c = root.S88.song.tracks.length; return first('t' + (Math.min(c, Math.max(1, +n || 1)) - 1) + '.' + what, 't' + (Math.min(c, Math.max(1, +n || 1)) - 1) + '.play', 'song'); }, notes = (t, k) => track(t, 'p' + (Math.min(root.S88.song.sections.length, Math.max(1, +k || 1)) - 1));
function address(href) {
  const m = /^#\/([^?]*)(?:\?(.*))?$/.exec(String(href || '')); if (!m) return null; const [a, b = '', c = ''] = decodeURIComponent(m[1]).split('/').filter(Boolean), q = new URLSearchParams(m[2] || ''), rows = /^(\d+)\.(\w+)/.exec(q.get('rows') || ''), over = (q.get('over') || '').split('/');
  if (over[0]) { const [o, x, y] = over; return o === 'export' ? 'room:export/in' : o === 'transforms' ? notes(x, y) : o === 'notes' ? notes(y, x) : o === 'motif' || o === 'compose' ? 'room:compose/in' : o === 'chords' ? 'chords' : o === 'style' ? first('genres') : o === 'meter' ? 'master.out' : o === 'perform' || o === 'clips' ? 'song' : null; }
  if (rows) return rows[2] === 'sound' ? track(rows[1], 'sound') : /ops|lanes/.test(rows[2]) ? notes(rows[1], 1) : 'song'; if (/ops|lanes/.test(q.get('view') || '')) return notes(+b || root.S88Surface.page.g.U.t + 1, 1);
  switch (a) {
    case undefined: case 'overview': return 'song'; case 'track': return track(b, 'sound'); case 'video': return 'video'; case 'score': return 'room:score/in'; case 'rack': return first('racks');
    case 'row': return { final: 'master.out', repl: 'room:script/in' }[b] || first('bus0', 'master.out');
    case 'docs': return first('manual.' + b, 'manual');
    case 'open': return b === 'course' ? first('course:' + c + '/in') : b === 'ear' ? 'learn:ear/in' : b === 'learn_studio' ? first(LEARN[c] + '/in') : b === 'tutorial' ? first('tut:' + c + '/in') : b === 'genre' ? first('genre:' + c, 'genres') : LEARN[c] ? LEARN[c] + '/in' : ROOMS[c] ? ROOMS[c] + '/in' : first('studio:' + c + '/in', 'lab:' + c + '/in', 'rack:' + c + '/in');
    case 'library': return first(c, b, b.split('.')[0], 'sounds');
    case 'source': return c === 'this-song' ? 'room:script/in' : first('spl:' + b + '/' + c.replace(/^inst:/, '') + '/in', { songs: 'song:', repertoire: 'rep:', pictures: 'pic:', studios: 'studio:' }[b] && { songs: 'song:', repertoire: 'rep:', pictures: 'pic:', studios: 'studio:' }[b] + c, 'spl:' + b + '/' + c, b, 'scripts');
    case 'commands': return first(b && 'cmd:' + b, 'commands');
  }
  return null;
}
function follow(href, g) {
  const to = address(href); if (!to) return false; const lesson = /^#\/open\/course\/(\w+)\/(\d+)/.exec(href); quiet();
  const go = () => { root.S88Surface.visit(to); if (/over=(perform|clips)/.test(href)) { root.S88Surface.visit('moves'); } };
  if (lesson) root.S88Rooms.need('learn-engine.js').then(() => { const p = root.S88Learn.state.progress; (p.at = p.at || {})[lesson[1]] = lesson[2] - 1; root.S88Learn.saveProgress(); go(); }); else go(); return true;
}
root.S88PlaneCells = { dress, address, follow };
})(window);
