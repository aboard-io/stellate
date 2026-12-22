// A document in the Studio's Library (DOCS): ui/docs/NAME.md, its prose set to be read and its cells run in place. What a
// document is and what a cell runs after is doc-cells.js; what a result looks like is doc-views.js. A cell's script runs
// in the machine (S88Songs.cell), so it has every command; its sound is a second engine, never the project's. Your own
// text and the controls as you left them are kept in this browser. Defines S88DocPage.
(function (root) {
'use strict';
const C = root.S88DocCells, V = root.S88DocViews, el = V.el, KEEP = 'stellate88.docs.';
const btn = (text, cls, f, tip) => { const b = el('button', 'p-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (tip) b.title = tip; b.onclick = f; return b; };
const clone = v => JSON.parse(JSON.stringify(v));
const pause = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- the shelf: ui/docs/index.json (tools/docs_index.mjs)
const page = { index: [], now: null };
const ready = fetch('docs/index.json').then(r => r.json()).then(d => { page.index = d; }).catch(() => {});

// ---------------------------------------------------------------- the REPL's lines, on a song of the document's own
let shelf = null;
const presets = async () => shelf || (shelf = await Promise.all(['patches', 'kits'].map(k => fetch('presets/' + k + '.json').then(r => r.json()).then(d => (Array.isArray(d) ? d : d[k] || [])))));
async function repl(src, song, at) {
  const O = root.S88Ops, E = root.S88Edits, S = root.S88Schema, [patches, kits] = await presets(), out = [], past = []; let s = clone(song), track = at.track, sec = at.section, own = null, why = '', bad = '';
  const put = ops => { const next = O.applyAll(s, clone(ops)), errs = S && S.validate ? S.validate(next) : []; if (errs.length) { why = errs[0]; return false; } past.push(s); s = next; return true; };
  const eng = root.S88Repl.create({
    song: () => s, activeTrack: () => track, setActiveTrack: t => { track = Math.max(0, Math.min(s.tracks.length - 1, t)); own = null; }, selectedSec: () => sec, setSelectedSec: k => { sec = k; own = null; },
    activePat: ti => { if (own != null) return own; const t = s.tracks[ti == null ? track : ti], p = (E.sceneOf(s, sec) || { pats: [] }).pats[ti == null ? track : ti]; return p === -1 ? -1 : t && t.patterns[p] ? p : 0; }, setActivePat: p => { own = p; },
    isPlaying: () => false, togglePlay() {}, setTab() {}, clearLog() {}, previewNote() {}, hearNotes() {}, dispatch: ops => put(ops), lastDocError: () => why,
    undo: () => (past.length ? (s = past.pop(), 'last edit') : null), redo: () => null, historyLen: () => past.length, collapseHistory: from => { past.length = Math.min(past.length, from + 1); },
    tunings: () => (root.S88D && root.S88D.TUNINGS) || [], presets: () => (s.tracks[track].mode === 3 ? kits : patches),
    applyPreset: (t, p) => { put(s.tracks[t].mode === 3 ? [O.set(['tracks', t, 'kit'], clone(p.kit || p.pads))] : [O.set(['tracks', t, 'patch'], { ...clone(p.patch || p), name: p.name })]); },
  });
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; ++i) {
    const l = lines[i].trim(); if (!l || l[0] === '#') continue;
    await eng.run(l, (kind, text) => { if (kind === 'err') bad = bad || String(text); else out.push([kind === 'in' ? 'in' : 'out', String(text)]); });
    if (bad) return { ok: false, error: bad, line: i + 1, log: out };
  }
  return { ok: true, song: s, at: { track, section: sec }, vars: new Map(), defs: {}, out: [], log: out, cmds: ['repl'] };
}

// ---------------------------------------------------------------- the sound: one engine for the page, made at the first RUN
const sampled = song => song.tracks.some(t => (t.patterns || []).some(p => p.notes.length) && JSON.stringify([t.patch, t.kit]).match(/"type":"(SAMPLE|VOICE|WIND|BRASS|SPLICE)"|"(sample|smp)":"[^"]|ddsp|neural/)) || (song.tracks || []).some(t => (t.clips || []).length);
function player() {
  const p = { engine: null, status: null, on: null, level: null, an: null, song: null, full: false, turn: 0 };
  const start = async () => {
    if (p.engine) return p.engine;
    const e = await root.S88Web.engine({ status: s => { p.status = s; }, failed: () => { p.on = null; } }), ac = e.context, split = ac.createChannelSplitter(2);
    p.level = ac.createGain(); p.level.gain.value = 0; p.an = [0, 1, 2].map(() => { const a = ac.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0.7; return a; });
    e.node.connect(p.level); p.level.connect(ac.destination); p.level.connect(p.an[0]); p.level.connect(split); split.connect(p.an[1], 0); split.connect(p.an[2], 1); p.engine = e; return e;
  };
  const fade = v => { if (p.level) p.level.gain.setTargetAtTime(v, p.engine.context.currentTime, 0.02); };
  /** play a song from its start, or (the same thing playing) go on with it changed */
  p.play = async (id, song) => {
    const mine = ++p.turn, e = await start(); if (mine !== p.turn) return false;
    const go = p.on === id; if (!go) { fade(0); p.on = id; }
    if (!p.full && sampled(song)) { p.full = true; await e.samples(); if (mine !== p.turn) return false; }
    if (!go) { await pause(60); await e.call('stop'); }
    const ok = await e.call('setSong', root.S88.songForEngine ? root.S88.songForEngine(song) : JSON.stringify(song)); if (mine !== p.turn) return false;
    if (ok !== true) { p.on = null; return false; } p.song = song;
    if (!go) { await e.call('transport', { mode: 'SONG', rec: false, metro: false }); await e.call('locate', 0); await e.call('play'); if (e.context.state === 'suspended') await e.context.resume(); fade(0.9); } return true;
  };
  p.stop = async () => { ++p.turn; p.on = null; if (!p.engine) return; fade(0); const e = p.engine, t = p.turn; await pause(80); if (t === p.turn && e === p.engine) await e.call('stop'); };
  p.end = () => { ++p.turn; p.on = null; const e = p.engine; p.engine = null; p.full = false; p.status = null; if (!e) return; p.level.gain.setTargetAtTime(0, e.context.currentTime, 0.02); setTimeout(() => e.dispose(), 300); };
  p.data = () => { if (!p.an) return null; const n = 2048, get = a => { const b = new Float32Array(n); a.getFloatTimeDomainData(b); return b; }, bins = new Uint8Array(1024); p.an[0].getByteFrequencyData(bins); return { mono: get(p.an[0]), l: get(p.an[1]), r: get(p.an[2]), bins, sampleRate: p.engine ? p.engine.context.sampleRate : 48000 }; };
  p.peak = () => (p.an ? Math.max(...p.data().mono.map(Math.abs)) : 0);
  return p;
}

// ---------------------------------------------------------------- a document on the page
async function mount(stage, name, host = {}) {
  stop(); const me = page.now = { name, cells: [], player: player(), stage, gone: false }, live = () => page.now === me && !me.gone;
  stage.replaceChildren(el('p', 'doc-wait', 'Opening the document…')); await ready; if (!live()) return;
  let text; try { const r = await fetch('docs/' + encodeURIComponent(name) + '.md', { cache: 'no-cache' }); if (!r.ok) throw 0; text = await r.text(); } catch (e) { stage.replaceChildren(el('p', 'doc-wait', 'There is no document called ' + name + '.')); return; }
  const libs = await library(); if (!live()) return;
  const doc = C.read(text, name), P = me.player, scope = root.S88Scope.make(1024);
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP + name) || '{}'); } catch (e) { /* nothing kept */ }
  const save = () => { const out = {}; for (const c of me.cells) { const k = {}; if (c.src !== c.cell.src) k.src = c.src; if (Object.keys(c.values).length) k.values = c.values; if (Object.keys(k).length) out[c.cell.key] = k; } try { if (Object.keys(out).length) localStorage.setItem(KEEP + name, JSON.stringify(out)); else localStorage.removeItem(KEEP + name); } catch (e) { /* no room: this visit only */ } };

  const wrap = el('div', 'doc-layout'), side = el('nav', 'doc-side'), art = el('article', 'doc-page'); side.setAttribute('aria-label', 'Documents');
  const shelfBox = el('details'), sum = el('summary', '', 'DOCUMENTS'); shelfBox.open = stage.clientWidth > 760; shelfBox.append(sum); let group = '';
  for (const d of page.index) { if (d.group !== group) { group = d.group; shelfBox.append(el('div', 'doc-side-group', group.toUpperCase())); } const a = el('a', d.name === name ? 'active' : '', d.title); a.href = '#/docs/' + d.name; shelfBox.append(a);
    if (d.name === name) for (const h of doc.heads.filter(x => x.level === 2)) { const b = el('a', 'doc-side-head', h.text); b.href = '#/docs/' + name + '/' + h.id; shelfBox.append(b); } }
  side.append(shelfBox); art.append(el('h1', '', doc.title)); wrap.append(side, art);
  for (const b of doc.blocks) {
    if (b.kind === 'html') art.insertAdjacentHTML('beforeend', b.html);
    else if (b.kind === 'head') { const h = el('h' + b.level); h.id = 'doc-' + b.id; const a = el('a', 'doc-anchor'); a.href = '#/docs/' + name + '/' + b.id; a.title = 'The address of this part'; a.innerHTML = b.html; h.append(a); art.append(h); }
    else art.append(cellBox(b.cell).box);
  }
  const at = page.index.findIndex(d => d.name === name), foot = el('div', 'doc-pager');
  for (const [d, t] of [[page.index[at - 1], '← '], [page.index[at + 1], '']]) { if (!d || at < 0) { foot.append(el('span')); continue; } const a = el('a', 'p-btn', t ? t + d.title : d.title + ' →'); a.href = '#/docs/' + d.name; foot.append(a); }
  art.append(foot); stage.replaceChildren(wrap);

  // ---- running
  let plan = []; const replan = () => { plan = C.plan(me.cells.map(c => ({ ...c.cell, src: c.src })), root.S88Spl.parse, n => libs[n] || new Map()); for (const c of me.cells) c.linkUp(); };
  const keyOf = i => { const c = me.cells[i]; return C.hash(c.src + '\u0000' + JSON.stringify(c.values) + '\u0000' + plan[i].libs.join() + '\u0000' + plan[i].needs.map(keyOf).join()); };
  /** the cell's result: what is kept if nothing it hangs on has changed, else made again (what it needs first) */
  async function made(i) {
    const c = me.cells[i], key = keyOf(i); if (c.key === key) return c.result; if (c.busy && c.busy.key === key) return c.busy.job;
    const job = (async () => {
      const p = plan[i], vars = new Map(), defs = {}; let bad = null;
      for (const n of p.needs) { const r = await made(n); if (!r.ok) { bad = { ok: false, line: 0, error: 'Cell ' + (n + 1) + ' has to run first, and it has a mistake: ' + r.error, out: [] }; break; } if (Object.values(p.names).includes(n) || p.needs.some(m => Object.values(plan[m].names).includes(n))) { for (const [k, v] of r.vars) if (plan[n].facts.makes.has(k)) vars.set(k, v); Object.assign(defs, r.own); } }
      const from = p.from >= 0 && !bad ? await made(p.from) : null; let r = bad;
      if (!r && c.cell.lang === 'repl') { const base = from || await empty(); r = await repl(c.src, base.song, base.at); r.own = {}; }
      if (!r) { const f = p.facts; r = await root.S88Songs.cell(f.run, { song: from && from.song, at: from && from.at, vars, defs, uses: p.libs.filter(l => !f.libs.includes(l)), values: c.values }); if (r.ok) { r.own = {}; for (const n of f.makes) if (r.defs[n]) r.own[n] = r.defs[n]; } }
      r.from = from; r.key = key; if (keyOf(i) === key) { c.key = key; c.result = r; if (live()) c.show(r); } return r;
    })();
    c.busy = { key, job }; try { return await job; } finally { if (c.busy && c.busy.job === job) c.busy = null; }
  }
  const empty = async () => me.blank || (me.blank = await root.S88Songs.cell('song.init'));
  async function run(i) { // RUN: the cell, and its sound
    const c = me.cells[i]; if (host.stopPlayback) host.stopPlayback(); c.box.classList.add('busy'); const r = await made(i); c.box.classList.remove('busy'); if (!live()) return r;
    if (r.ok && plan[i].changes && V.hasNotes(r.song)) { const ok = await P.play(i, r.song); if (!ok && P.on === null) c.fail('The engine would not take this song', 0); } else if (P.on === i) await P.stop();
    mark(); loop(); return r;
  }
  let moving = null, again = false;
  /** something changed at cell i: what is on the page and hangs on it is made again, and what is playing goes on with it */
  function changed(i) {
    save(); if (moving) { again = true; return moving; }
    return moving = (async () => { do { again = false; await pause(40); if (!live()) break; const on = P.on, first = on != null && (on === i || plan[on].needs.includes(i)) ? [on] : []; for (const k of [...new Set([i, ...first, ...C.after(plan, i)])]) { if (again) break; if (k !== i && !me.cells[k].result) continue; const r = await made(k); if (k === P.on && r.ok && V.hasNotes(r.song)) await P.play(k, r.song); } } while (again && live()); moving = null; })();
  }
  const mark = () => { for (const c of me.cells) { c.box.classList.toggle('playing', P.on === c.cell.i); c.runB.textContent = P.on === c.cell.i ? '■ STOP' : '▶ RUN'; c.runB.classList.toggle('t-red', P.on === c.cell.i); if (P.on !== c.cell.i && c.head) c.head(null); } };

  // ---- the moving parts: the playhead, the scope and the picture of what is sounding
  let looping = false, frame = 0, drawing = false;
  function loop() { if (looping || !live()) return; looping = true; const tick = () => { if (!live() || !stage.isConnected) { looping = false; if (page.now === me) stop(); return; } if (P.on == null) { looping = false; mark(); return; } const c = me.cells[P.on], t = P.status && P.status.transport; if (c && t && t.playing) { if (c.head) c.head(t.posSteps); if (c.scope && c.scope.isConnected) scope.render(c.scope, P.data(), { compact: true, mode: 'dual', bpm: t.bpm });
      if (c.picture && !drawing && ++frame % 2 === 0) { drawing = true; const song = P.song; root.S88Songs.picture(song, t.posSteps, P.status).then(f => { if (f && c.picture && P.song === song) paint(c.picture, f); }).catch(() => {}).finally(() => { drawing = false; }); } }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  function paint(cv, f) { const h = f.px.length / 4 / f.w; if (cv.width !== f.w || cv.height !== h) { cv.width = f.w; cv.height = h; } cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px), f.w, h), 0, 0); cv.dataset.drawn = '1'; }

  // ---- a cell
  function cellBox(cell) {
    const k = kept[cell.key] || {}, c = { cell, src: typeof k.src === 'string' ? k.src : cell.src, values: k.values || {}, key: '', result: null, busy: null, tab: cell.view, controls: '', first: {}, head: null, scope: null, picture: null }; me.cells[cell.i] = c;
    const box = c.box = el('section', 'doc-cell'), bar = el('div', 'doc-bar'), num = el('a', 'doc-num', String(cell.i + 1)), needs = el('span', 'doc-needs'), code = el('div', 'doc-code'), hl = el('pre', 'wb-code-hl'), ta = el('textarea', 'wb-code-area'), err = el('div', 'doc-error'), out = el('div', 'doc-out'), knobs = el('div', 'doc-controls');
    box.id = 'doc-' + cell.id; num.href = '#/docs/' + name + '/' + cell.id; num.title = 'The address of cell ' + (cell.i + 1); ta.spellcheck = false; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('aria-description', 'Escape, then Tab, leaves the text.'); ta.setAttribute('aria-label', 'Cell ' + (cell.i + 1) + ', ' + (cell.lang === 'repl' ? 'typed at the REPL' : 'SPL')); err.setAttribute('role', 'alert'); err.hidden = true; hl.setAttribute('aria-hidden', 'true');
    c.runB = btn('▶ RUN', 't-green', () => (P.on === cell.i ? P.stop().then(mark) : run(cell.i)), 'Run this cell and what it needs (Command or Control and Return)');
    const reset = btn('RESET', '', () => { c.src = ta.value = cell.src; c.values = {}; c.controls = ''; edited(); changed(cell.i); }, 'Back to the text and the settings it came with'), open = btn('OPEN IN THE TIMELINE', '', () => { const r = c.result; if (r && r.ok && host.keepSong) { stop(); host.keepSong(clone(r.song), r.song.name || doc.title); } }, 'Make this your song. Undo brings yours back'); open.hidden = true;
    bar.append(num, c.runB, needs, el('span', 'raw-spacer'), reset, open); code.append(hl, ta); box.append(bar, code, err, knobs, out);
    const draw = line => { hl.innerHTML = root.S88Ide.renderHighlightedHtml(c.src, cell.lang === 'repl' ? 'text' : 'spl', 1, line || 0, 0).codeHtml; code.style.height = c.src.split('\n').length * (parseFloat(getComputedStyle(ta).lineHeight) || 18) + 18 + 'px'; };
    const edited = () => { draw(0); err.hidden = true; replan(); reset.hidden = c.src === cell.src && !Object.keys(c.values).length; box.classList.toggle('mine', c.src !== cell.src); box.classList.toggle('stale', !!c.result && c.key !== keyOf(cell.i)); save(); };
    ta.value = c.src; ta.addEventListener('input', () => { c.src = ta.value; edited(); }); ta.addEventListener('scroll', () => { hl.scrollLeft = ta.scrollLeft; hl.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(cell.i); } else if (e.key === 'Tab' && !e.shiftKey && !e.altKey && ta.selectionStart !== 0) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } else if (e.key === 'Escape') ta.blur(); });
    c.linkUp = () => { const p = plan[cell.i], first = [...new Set([...Object.values(p.names), ...(p.from >= 0 ? [p.from] : [])])].sort((x, y) => x - y); needs.replaceChildren(); if (first.length) { needs.append('after '); first.forEach((n, i) => { const a = el('a', '', String(n + 1)); a.href = '#/docs/' + name + '/' + me.cells[n].cell.id; needs.append(i ? ', ' : '', a); }); needs.title = 'Running this runs those first, if they have changed'; } };
    c.fail = (why, line) => { err.hidden = false; err.textContent = (line ? 'Line ' + line + ': ' : '') + String(why).replace(/^LINE \d+: /i, ''); draw(line); };
    c.show = r => {
      box.classList.remove('stale'); draw(0); err.hidden = true; box.dataset.done = r.ok ? 'ok' : 'error'; reset.hidden = c.src === cell.src && !Object.keys(c.values).length;
      if (!r.ok) { c.fail(r.error, r.line); open.hidden = true; return; }
      const f = plan[cell.i].facts, mine = [...f.makes].filter(n => r.vars.has(n)).map(n => r.vars.get(n)), it = r.vars.get('it_'), last = f.last ? r.vars.get(f.last) : null, music = plan[cell.i].changes && V.hasNotes(r.song), parts = [];
      const cons = [...new Map([...mine, it].flatMap(C.controls).map(x => [x.key, x])).values()], sig = JSON.stringify(cons.map(x => [x.kind, x.key, x.label, x.low, x.high, x.options, x.rows, x.table])); let first = null;
      for (const x of cons) if (!(x.key in c.values)) c.first[x.key] = x;
      if (sig !== c.controls) { c.controls = sig; knobs.replaceChildren(...cons.map(x => V.control(x, c.first[x.key] || x, v => { c.values = { ...c.values, [x.key]: v }; replan(); reset.hidden = false; changed(cell.i); }))); }
      if (r.log) { const log = el('div', 'doc-log'); for (const [kind, t] of r.log) if (kind !== 'in') log.append(el('div', '', t)); if (log.childNodes.length) parts.push(log); }
      if (r.out.length) parts.push(el('pre', 'doc-say', r.out.join('\n')));
      const effects = f.blocks.filter(b => b.word === 'effect'); for (const b of effects) parts.push(V.graph(c.src.split('\n').slice(b.line - 1).join('\n').split(/\n\s*end\s*(?=\neffect|$)/)[0]));
      c.picture = null; if (r.cmds.some(x => /^(motion|vid)\.|^design\.pixel$/.test(x)) && !(f.blocks.some(b => b.word === 'effect'))) { const cv = c.picture = el('canvas', 'doc-picture'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'The picture this makes'); if (r.shot) paint(cv, r.shot); parts.push(cv); if (P.on !== cell.i) root.S88Songs.picture(r.song, 6, null).then(x => { if (x && c.picture === cv) { r.shot = x; paint(cv, x); } }).catch(() => {}); }
      if (last != null && !C.controls(last).length && !(music && !f.asked)) { const kind = C.shape(last); parts.push(kind === 'notes' ? V.staffOf(V.bare(last), { key: r.song.key, scale: r.song.scale, bpm: r.song.bpm }, width()) : kind === 'hits' ? V.hits(last) : kind === 'steps' ? V.stepRow(last) : kind === 'wave' ? V.wave(last) : el('pre', 'doc-value', print(last))); }
      c.head = null; c.scope = null;
      if (music) { const tabs = el('div', 'doc-tabs k-rove'), view = el('div', 'doc-view'), set = t => { c.tab = t; c.head = null; c.scope = null; [...tabs.children].forEach(b => { b.classList.toggle('active', b.dataset.tab === t); b.setAttribute('aria-selected', String(b.dataset.tab === t)); b.tabIndex = b.dataset.tab === t ? 0 : -1; }); if (t === 'staff') view.replaceChildren(V.staff(r.song, width())); else if (t === 'scope') { c.scope = el('canvas', 'doc-scope'); view.replaceChildren(c.scope, el('p', 'doc-hint', 'The wave and the spectrum of what is sounding. Press RUN.')); } else { const s = V.strip(r.song); c.head = s.head; view.replaceChildren(s.el); } };
        for (const [t, label] of [['roll', 'NOTES'], ['staff', 'STAFF'], ['scope', 'SCOPE']]) { const b = btn(label, '', () => set(t)); b.dataset.tab = t; b.setAttribute('role', 'tab'); tabs.append(b); } tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Shown as'); view.setAttribute('role', 'tabpanel'); parts.push(tabs, view); set(c.tab || 'roll'); }
      open.hidden = !(music && host.keepSong); out.replaceChildren(...parts);
    };
    const width = () => Math.max(300, Math.min(900, art.clientWidth - 30)); reset.hidden = !k.src && !k.values; draw(0); box.classList.toggle('mine', !!k.src); return c;
  }
  replan(); me.run = run; me.plan = () => plan; me.changed = changed; me.made = made;

  // ---- cells near the screen are worked out, quietly, so that what they make is there to see
  const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); const c = me.cells.find(x => x.box === e.target); if (c && !c.result) made(c.cell.i).catch(() => {}); } }, { rootMargin: '500px 0px' });
  me.near = near; for (const c of me.cells) near.observe(c.box); if (host.at) go(host.at);
}
const print = v => (typeof v === 'string' ? v : Array.isArray(v) && v.length && v.every(x => typeof x === 'object') ? v.map(x => JSON.stringify(x)).join('\n') : JSON.stringify(v, null, Array.isArray(v) ? 0 : 1)).replace(/,(?=\S)/g, ', ').slice(0, 4000);

/** what each SPL library's functions do to a song (doc-cells.js's doing): ui/docs/libraries.json, by tools/docs_index.mjs */
let books = null;
const library = () => books || (books = fetch('docs/libraries.json').then(r => r.json()).then(d => Object.fromEntries(Object.entries(d).map(([n, m]) => [n, new Map(Object.entries(m))]))));

/** bring a part of the open document into view: a heading's or a cell's name */
function go(id) { const x = id && document.getElementById('doc-' + id); if (x) x.scrollIntoView({ block: 'start' }); else if (!id && page.now) page.now.stage.scrollIntoView({ block: 'start' }); }
/** leaving: the sound stops, its engine goes */
function stop() { const m = page.now; page.now = null; if (!m) return; m.gone = true; m.player.end(); if (m.near) m.near.disconnect(); }

root.S88DocPage = Object.assign(page, { ready, mount, go, stop, player });
})(window);
