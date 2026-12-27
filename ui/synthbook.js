// THE SYNTH BOOK'S ROOM. It has two views of the same things: the book itself, a record for each sound that has one, drawn by
// ui/synthbook/page.js (docs/SYNTH-BOOK.md), and the notebook here: 22 drawings of synthesizers from 1920 to 1990, whose
// controls work. The notebook draws and runs commands: the drawing it is open at and its controls are the song's
// (song.labs.synthbook: ui/os/core/lab-synthbook.js, which sets the drawing's rack by them as they move), its commands
// ui/os/app/lab-synthbook.js, its sound a rack on a track (ui/os/core/rack-player.js). The scope and the VU show that sound.
// Where the engine cannot play it, it is silent.
// Exports window.S88Synthbook = { mount, stop, runtime, goTo }.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const PG = () => root.S88SynthbookPages;
const Store = root.S88LabStore, Lab = root.S88SynthbookLab, Player = () => root.S88RackPlayer.of('synthbook');
const commanded = () => !!(root.S88C && root.S88C.get('synthbook.play') && root.S88 && root.S88.song);

const runtime = {
  box: null,
  host: null,
  pageId: 'book', // the book, 'toc' (the notebook's index) or a drawing's id
  pageState: null,
  hold: null, // the page's hold on the lab in the song, and its copy of the state
  state: null,
  statusMsg: 'Turn any page to play its hand-drawn SPL synth.',
  raf: 0,
  lastTs: 0,
  stepIdx: 0,
  power: false,
  vu: 0,
  pace: null, // when to draw, the needle, and the two measurements they follow (ui/kit/true-lamps.js)
  needle: null,
  level: null,
  scope: null,
  activeMidi: 60,
};

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function f1(n) {
  return (Math.round(n * 10) / 10).toString();
}

function currentPage() {
  return (PG().PAGES || []).find(p => p.id === runtime.pageId) || null;
}

/** a hand on a control, by the name the lab gives it: one drag is one step */
function turn(set) {
  Object.assign(runtime.state.sheets[runtime.pageId], set);
  runtime.hold.push(runtime.state);
}

const DR = () => root.S88Sheet;
/** what moves on the open drawing */
function updateLiveVisuals() {
  const svg = runtime.box && runtime.box.querySelector('.sb-svg'), held = commanded() && Player().held;
  if (svg) DR().show(svg, currentPage(), runtime.pageState, { on: runtime.power || held, vu: runtime.vu, wave: runtime.wave, held, step: runtime.stepIdx });
}

function playNote(midi, vel) {
  runtime.activeMidi = midi;
  if (commanded()) sound('note', { value: midi, vel: vel || 104 });
}

function releaseNote() {
  if (commanded()) Player().off();
}

/** one of its sound's commands: the first of a page puts its rack on a track */
function sound(name, args) {
  const C = root.S88C, page = currentPage(), said = e => { runtime.statusMsg = String((e && e.message) || e); runtime.power = Player().on; updateBar(); };
  const r = C.exec('synthbook.' + name, args || {});
  if (r === false) { if (name !== 'stop') said(C.whyNot('synthbook.' + name, args || {})); }
  else if (r && r.then) r.then(() => { const t = Lab.track(); if (t >= 0 && page && page.id === runtime.pageId) { runtime.statusMsg = page.about || ''; } updateBar(); }).catch(said);
}

function power(on) {
  runtime.power = on; runtime.stepIdx = -1;
  if (commanded()) sound(on ? 'play' : 'stop');
  updateBar();
}

function stopEmbedded() {
  if (runtime.level) { runtime.level.stop(); runtime.scope.stop(); runtime.level = runtime.scope = null; }
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  const P = Player(); if (P) { P.changed = null; if (P.on) P.stop(); }
  if (root.S88ModelD && runtime.pageId === 'model-d') root.S88ModelD.stop();
  if (root.S88WestDistributor && runtime.pageId === 'west-distributor') root.S88WestDistributor.stop();
}

function renderNavHtml() {
  const { CHAPTERS, PAGES } = PG();
  const cur = currentPage(), at = cur ? PAGES.findIndex(p => p.id === cur.id) : -1;
  const tabs = CHAPTERS.map(ch => {
    const on = cur && cur.chapter === ch.id;
    return `<button type="button" class="k-seg-btn${on ? ' active' : ''}" data-sb-chapter="${ch.id}">${ch.title}</button>`;
  }).join('');
  const opts = `<option value="toc"${!cur ? ' selected' : ''}>All ${PAGES.length}</option>` + PAGES.map(p =>
    `<option value="${p.id}"${cur && cur.id === p.id ? ' selected' : ''}>${p.num}. ${esc(p.title)} (${p.year})</option>`).join('');
  return `<nav class="paper-bar" aria-label="Synthbook navigation">
    <button type="button" class="p-btn" data-sb-book>${esc(msg('synthbook-to-book'))}</button>
    <div class="k-seg"><button type="button" class="k-seg-btn${!cur ? ' active' : ''}" data-sb-goto="toc">Index</button>${tabs}</div>
    <button type="button" class="p-btn" data-sb-nav="prev" aria-label="Page before">←</button>
    <select class="p-field" data-sb-select aria-label="Jump to page">${opts}</select>
    <button type="button" class="p-btn" data-sb-nav="next" aria-label="Next page">→</button>
    ${cur ? `<span class="paper-say">${at + 1} of ${PAGES.length}</span>` : ''}
  </nav>`;
}

function renderTocHtml() {
  const { CHAPTERS, PAGES } = PG();
  const cols = CHAPTERS.map(ch => {
    const items = PAGES.filter(p => p.chapter === ch.id).map(p =>
      `<button type="button" class="sb-toc-item" data-sb-goto="${p.id}">
        <span>${p.num}. ${esc(p.title)}</span>
        <span class="sb-toc-yr">${esc(p.year)}</span>
      </button>`
    ).join('');
    return `<div class="sb-toc-ch"><div class="sb-toc-ch-h">${ch.num}. ${ch.title}<br>${ch.years}</div>${items}</div>`;
  }).join('');
  return `<div class="sb-toc">
    <div class="sb-toc-head">
      <div class="sb-toc-title">Synthbook</div>
      <div class="sb-toc-sub">22 hand-drawn architectures · 1920 Prehistory → 1988 Sampling</div>
    </div>
    <div class="sb-toc-grid">${cols}</div>
    <div class="sb-toc-foot">Every page plays. Turn to one, then pull drawbars, drop pins in the matrix, program drum steps, or draw waveforms with the light pen.</div>
  </div>`;
}

const riffName = page => page.notes ? 'Sequence' : runtime.state.riff ? msg('instrument-riff-on') : msg('instrument-riff');

function renderControlsHtml(page) {
  if (!page || page.customMount) return '';
  const b = (act, name, on) => `<button type="button" class="p-btn${on ? ' active' : ''}" data-sb-act="${act}">${name}</button>`;
  return `<div class="paper-bar">
    ${b('power', runtime.power ? msg('instrument-power-on') : msg('instrument-power-off'), runtime.power)}
    ${b('riff', riffName(page), runtime.state.riff)}${b('edit-spl', 'Script')}
    <span class="paper-say" data-sb-status>${esc(runtime.statusMsg)}</span>
  </div>`;
}

function updateBar() {
  if (!runtime.box) return;
  const pwr = runtime.box.querySelector('[data-sb-act="power"]');
  if (pwr) { pwr.classList.toggle('active', runtime.power); pwr.textContent = runtime.power ? msg('instrument-power-on') : msg('instrument-power-off'); }
  const rf = runtime.box.querySelector('[data-sb-act="riff"]'), page = currentPage();
  if (rf && page) { rf.classList.toggle('active', !!runtime.state.riff); rf.textContent = riffName(page); }
  const st = runtime.box.querySelector('[data-sb-status]');
  if (st) st.textContent = runtime.statusMsg;
}

/** what is heard, for the scope and the needle: the page's own player, and the track it is on */
function listen(secs) {
  const T = root.S88True, P = commanded() ? Player() : null; let level = 0;
  if (P) { const t = Lab.track(); runtime.wave = P.wave(t >= 0 && T.sounds(t) ? runtime.scope.samples() : null); level = Math.max(T.rms(P.own()), runtime.level.rms()); }
  runtime.vu = T.still() ? runtime.needle.at(T.loud(level)) : runtime.needle.to(T.loud(level), secs);
}

function tick(ts) {
  if (!runtime.box || !currentPage()) return;
  const page = currentPage();
  if (!page || page.customMount) return;
  runtime.raf = root.requestAnimationFrame(tick); // (first: a fault in one frame does not stop the rest)
  const dt = runtime.lastTs ? Math.min(0.08, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  runtime.stepIdx = commanded() && Player().step >= 0 ? Player().step % 16 : -1; // (the lab's player goes round by itself)
  const secs = runtime.pace.due(ts); if (secs) { listen(secs); updateLiveVisuals(); }
}

// ---- the two views
/** a drawing as SVG text, as the song has its controls: to look at only. The two pages of their own have none */
function sketch(id) {
  const page = PG().PAGES.find(p => p.id === id);
  if (!page || page.customMount) return '';
  return DR().svg(page, DR().stateOf(page, Lab.sheetOf(page)));
}
const Book = () => root.S88SynthbookPage, Desk = () => root.S88SynthbookDesk;
/** the book, at the record on the desk or at its contents */
function book() {
  stopEmbedded();
  runtime.pageId = 'book';
  return Book().mount(runtime.box, { drawing: id => goTo(id || 'toc'), sketch });
}
/** from a drawing to its record, or to the contents */
async function toBook() {
  const page = currentPage(), r = page && await Desk().find('page:' + page.id);
  if (r) await Desk().open(r.id);
  else Desk().close();
  if (runtime.box) book();
}
/** a record opened by a command while a drawing is up */
const opened = (_desk, what) => { if (!runtime.box || runtime.pageId === 'book') return; if (what === 'sketch') { root.S88Sketch.plain = Desk().sketchOff(); render(); } else if (Desk().record || Desk().page) book(); };

function goTo(pageId) {
  stopEmbedded();
  Book().stop();
  Desk().close();
  runtime.pageId = pageId || 'toc';
  root.S88Sketch.plain = Desk().sketchOff();
  if (pageId && pageId !== 'toc' && runtime.hold && runtime.state.page !== pageId) runtime.hold.run('open', { value: pageId });
  runtime.power = false;
  runtime.vu = 0;
  runtime.stepIdx = 0;
  render();
}

function render() {
  const box = runtime.box;
  if (!box) return;
  const page = currentPage();

  if (!page) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet">${renderTocHtml()}</div></div>`;
    return;
  }

  if (page.customMount === 'model-d' && root.S88ModelD) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88ModelD.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }
  if (page.customMount === 'west-distributor' && root.S88WestDistributor) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88WestDistributor.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }

  runtime.pageState = DR().stateOf(page, runtime.state.sheets[page.id]);
  runtime.statusMsg = page.about || '';
  const P = Player();
  if (P) P.changed = () => { if (P.say) runtime.statusMsg = P.say; if (runtime.power !== P.on || P.say) { runtime.power = P.on; updateBar(); } };

  box.innerHTML = `<div class="paper">${renderNavHtml()}${renderControlsHtml(page)}<div class="sb-sheet">${DR().svg(page, runtime.pageState)}</div></div>`;
  if (runtime.unbind) runtime.unbind(); runtime.unbind = DR().bind(box.querySelector('.sb-svg'), page, runtime.pageState, { turn, note: playNote, off: releaseNote, say: text => { runtime.statusMsg = text; updateBar(); } });
  const T = root.S88True;
  if (runtime.level) { runtime.level.stop(); runtime.scope.stop(); }
  runtime.wave = null; runtime.vu = 0; runtime.pace = T.pace(box); runtime.needle = T.needle(); { const own = () => { const t = commanded() ? Lab.track() : -1; return t >= 0 && T.sounds(t) ? { t } : null; }; runtime.level = T.level(own); runtime.scope = T.wave(own); }
  updateLiveVisuals();
  runtime.lastTs = 0;
  runtime.raf = root.requestAnimationFrame(tick);
}

function bindRootEvents(box) {
  box.addEventListener('click', e => {
    const g = e.target.closest('[data-sb-goto]');
    if (g) { goTo(g.dataset.sbGoto); return; }

    if (e.target.closest('[data-sb-book]')) { toBook(); return; }

    const ch = e.target.closest('[data-sb-chapter]');
    if (ch) {
      const first = PG().PAGES.find(p => p.chapter === ch.dataset.sbChapter);
      if (first) goTo(first.id);
      return;
    }

    const nav = e.target.closest('[data-sb-nav]');
    if (nav) {
      const list = PG().PAGES;
      const curIdx = list.findIndex(p => p.id === runtime.pageId);
      if (nav.dataset.sbNav === 'prev') goTo(curIdx <= 0 ? 'toc' : list[curIdx - 1].id);
      else goTo(curIdx < 0 ? list[0].id : (curIdx >= list.length - 1 ? 'toc' : list[curIdx + 1].id));
      return;
    }

    const act = e.target.closest('[data-sb-act]');
    if (act) {
      const page = currentPage();
      if (act.dataset.sbAct === 'power') {
        power(!runtime.power);
      } else if (act.dataset.sbAct === 'riff') {
        runtime.state.riff = runtime.state.riff ? 0 : 1;
        runtime.hold.push(runtime.state);
        if (runtime.power && commanded()) power(true);
        updateBar();
      } else if (act.dataset.sbAct === 'edit-spl' && page && runtime.host && runtime.host.openInIde) {
        runtime.host.openInIde(page.rackPath, page.title, page.rackPath.split('/')[1]);
      }
    }
  });

  box.addEventListener('change', e => {
    const sel = e.target.closest('[data-sb-select]');
    if (sel) goTo(sel.value);
  });
}

function mount(container, host) {
  stop();
  runtime.box = container;
  runtime.host = host || null;
  // (the lab changed by a script or an undo: the page is drawn again where that shows)
  runtime.hold = Store.page('synthbook', { moved: s => {
    const was = runtime.state; runtime.state = s; if (!was || !runtime.box) return;
    if (s.page !== was.page && s.page !== runtime.pageId) goTo(s.page);
    else if (!currentPage()) return;
    else if (!Store.same(s.sheets[runtime.pageId], was.sheets[runtime.pageId])) { const on = runtime.power; if (runtime.raf) root.cancelAnimationFrame(runtime.raf); render(); runtime.power = on; updateBar(); }
    else updateBar();
  } });
  runtime.state = runtime.hold.now();
  if (!container._sbBound) {
    container._sbBound = true;
    bindRootEvents(container);
  }
  Desk().listeners.add(opened);
  book();
  // (a record is said by its id, a drawing after page., and the notebook's index as it is called)
  root.S88Rooms?.stand({
    view: () => runtime.pageId === 'book' ? Desk().page?.id || Desk().record?.id || '' : runtime.pageId === 'toc' ? 'toc' : 'page.' + runtime.pageId,
    go(v) {
      if (v === 'toc') goTo('toc'); else if (v.startsWith('page.')) goTo(v.slice(5)); else if (!v) { Desk().close(); book(); } else (v.split('/').length === 2 ? Desk().openPage(v) : Desk().open(v)).then(() => { if (runtime.pageId !== 'book') book(); }, e => root.S88Faults.warn('that page did not open', e));
    },
  });
}

function stop() {
  stopEmbedded();
  Book()?.stop(); // (another room of the labs loads this file and not the book, and stops it all the same)
  Desk()?.listeners.delete(opened);
  runtime.power = false;
  if (runtime.hold) { runtime.hold.stop(); runtime.hold = null; }
  runtime.box = null;
}

root.S88Synthbook = { mount, stop, goTo, runtime };
})(typeof window !== 'undefined' ? window : globalThis);
