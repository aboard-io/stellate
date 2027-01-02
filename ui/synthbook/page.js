// THE SYNTH BOOK'S PAGE, drawn wholly from a record (ui/synthbook/records) and what the audit heard of it
// (ui/synthbook/heard). An instrument that is modelled is drawn by the model's own shape, to scale, as it stands: with a
// thing held away it is drawn without it. A synthesizer is drawn as its chain, and its notebook drawing is one press away.
// What is open, held and playing is the desk's (ui/synthbook/desk.js), by command (ui/os/app/synth-book.js).
// Defines S88SynthbookPage: { mount(box, { drawing(id), sketch(id) }), stop() }
//   drawing(id)   turns to a drawing of the notebook;  sketch(id)  a drawing as SVG text, to look at only
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const Leaf = () => root.S88SynthbookLeaf, Desk = () => root.S88SynthbookDesk, Form = () => root.S88SynthbookForm, Play = () => root.S88SynthbookPlay;
const Pictures = () => root.S88ModelPictures, Shapes = () => root.S88ModelShapes;
const esc = (/** @type {unknown} */ s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const run = (/** @type {string} */ id, args = {}) => root.S88C.exec('synthbook.' + id, args);
const itemOf = (/** @type {string} */ name) => root.S88Library.get(name);
let page = null;

// ------------------------------------------------------------------------------------------------- the picture
/** the patch of a record as it stands, or in the state that is held */
async function patchOf(record, set) {
  const s = await Play().song(record, { set, notes: [] });
  return s.tracks[0].patch;
}
/** its layer that has a shape to draw, or null: a voice has none, and a synthesizer is a chain */
const shaped = patch => root.S88.layers(patch).find(op => op.type !== 'OFF' && Shapes().of(op)) || null;
const isPage = r => r.sound.startsWith('page:');

/** the pins as they stand in a picture: heads above their places, and clear of one another */
function pinsAt(record, op, /** @type {number} */ w, /** @type {number} */ h) {
  const HEAD = 36, GAP = 48, out = [];
  record.defines.forEach((d, /** @type {number} */ i) => {
    const at = d.at && Pictures().spot(op, d.at, w, h);
    if (at) out.push({ i, x: at[0], y: at[1], hx: at[0], hy: at[1] > HEAD + 24 ? at[1] - HEAD : at[1] + HEAD });
  });
  // (from left to right, so that no two stems cross)
  out.sort((a, b) => a.x - b.x);
  const near = (a, b) => Math.abs(a.hy - b.hy) < GAP;
  out.forEach((p, k) => { p.hx = Math.max(24, p.hx, ...out.slice(0, k).filter(q => near(p, q)).map(q => q.hx + GAP)); });
  out.reverse().forEach((p, k) => { p.hx = Math.min(w - 24, p.hx, ...out.slice(0, k).filter(q => near(p, q)).map(q => q.hx - GAP)); });
  return out;
}
/** @type {Record<string, string>} */
const CHAIN_KEY = { makes: 'synthbook-chain-makes', shapes: 'synthbook-chain-shapes', stands: 'synthbook-chain-stands' };
/** @type {Record<string, string>} */
const PART_KEY = { spectra: 'synthbook-part-spectra', care: 'synthbook-part-care', strange: 'synthbook-part-strange', made: 'synthbook-part-made', played: 'synthbook-part-played', kin: 'synthbook-part-kin', history: 'synthbook-part-history' };
/** @type {Record<string, string>} */
const SURE_KEY = { known: 'synthbook-sure-known', likely: 'synthbook-sure-likely', told: 'synthbook-sure-told' };
const pinHead = (/** @type {number} */ i, /** @type {string} */ name) => `<button type="button" class="bk-pin" data-bk-pin="${i}" aria-pressed="false" aria-label="${esc(name)}"><span>${i + 1}</span></button>`;
const stationsOf = record => Form().LINKS.map(k => ({ k, name: msg((Object.hasOwn(CHAIN_KEY, k) && CHAIN_KEY[k]) || 'synthbook-chain-makes'), text: record.chain[k].replace(/\banalogue\b/g, 'analog'), pins: record.defines.flatMap((d, /** @type {number} */ i) => (d.on === k ? [i] : [])) }));
const GLYPH = {
  makes: '<path d="M4 20c4-16 8-16 12 0s8 16 12 0 8-16 12 0"/>',
  shapes: '<path d="M4 12h18c7 0 7 17 18 19"/>',
  stands: '<path d="M10 34V14M34 34V14M5 34h10M29 34h10"/><circle cx="10" cy="9" r="4"/><circle cx="34" cy="9" r="4"/>'
};
function chainHtml(record, pinned) {
  return `<ol class="bk-chain${pinned ? ' has-pins' : ''}">` + stationsOf(record).map(s => `<li>
    <svg class="bk-glyph" viewBox="0 0 44 40" aria-hidden="true">${GLYPH[s.k]}</svg>
    <h3>${esc(s.name)}</h3><p>${esc(s.text)}</p>
    ${pinned && s.pins.length ? `<div class="bk-chain-pins">${s.pins.map((/** @type {number} */ i) => `<span>${pinHead(i, record.defines[i].what)}<em>${esc(record.defines[i].what)}</em></span>`).join('')}</div>` : ''}
  </li>`).join('') + '</ol>';
}
/** a long thin instrument is given a low picture, and room above it for the pins */
function heightOf(op, /** @type {number} */ w) {
  const { w: across, d: down } = Shapes().of(page.whole || op) ?? { w: 1, d: 1 }, most = Math.min(420, w * 0.66);
  return Math.round(Math.max(200, Math.min(most, down > across ? most : w * down / across + 130)));
}
/** the instrument, drawn into its box at the box's own size */
async function drawFigure() {
  const p = page, box = p && p.box.querySelector('[data-bk-figure]');
  if (!box) return;
  const record = Desk().record, held = Desk().held, mine = ++p.drawn;
  const patch = await patchOf(record, Desk().stateOf(held).set);
  if (page !== p || mine !== p.drawn || !box.isConnected) return;
  const op = shaped(patch), w = box.clientWidth, h = op ? heightOf(op, w) : 0;
  if (!op || !w) return;
  const key = Play().keyOf(record.play.keys[1]), pins = pinsAt(record, p.whole || op, w, h) /* (they stay where they are in the whole instrument) */;
  const stems = pins.map(q => `<path class="bk-stem" data-bk-stem="${q.i}" d="M${f1(q.hx)} ${f1(q.hy)}L${f1(q.x)} ${f1(q.y)}"/><circle class="bk-foot" cx="${f1(q.x)}" cy="${f1(q.y)}" r="3"/>`).join('');
  const name = Shapes().of(op)?.name ?? '';
  const art = `<svg class="mp" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(name + '. ' + Pictures().how(op, patch, key))}">
    ${Pictures().draw(op, patch, w, h, { key, still: true })}${stems}</svg>`;
  const heads = pins.map(q => `<div class="bk-pin-at" style="left:${f1(q.hx)}px;top:${f1(q.hy)}px">${pinHead(q.i, record.defines[q.i].what)}</div>`).join('');
  // (the pins that are there stay: one of them may be under a finger, or have the keyboard)
  const old = box.querySelector('svg.mp');
  if (old && p.heads === heads) old.outerHTML = art;
  else box.innerHTML = art + heads;
  p.heads = heads;
  marks();
}
/** a small drawing for the contents */
async function thumb(box, /** @type {string} */ id) {
  const art = await Leaf().picture(await Desk().peek(id));
  if (box.isConnected) box.innerHTML = art;
}

// ------------------------------------------------------------------------------------------------- the two spectra
const LOW = 50, HIGH = 14000, FLOOR = -66;
const AXIS = [100, 1000, 10000];
function spectraHtml(/** @type {number} */ i) {
  const { record, heard } = Desk(), W = 560, H = 210, base = H - 24, x = (/** @type {number} */ hz) => Math.log(hz / LOW) / Math.log(HIGH / LOW) * W;
  const at = (v, k, l) => `${f1(k / (l.length - 1) * W)} ${f1(8 + Math.min(1, Math.max(0, v / FLOOR)) * (base - 8))}`;
  const line = l => 'M' + l.map(at).join('L');
  const whole = heard.spectra.whole, less = heard.spectra.without[i], what = record.defines[i].what;
  const grid = AXIS.map(hz => `<path class="bk-grid" d="M${f1(x(hz))} 4V${base}"/><text x="${f1(x(hz))}" y="${H - 6}">${hz >= 1000 ? hz / 1000 + ' kHz' : hz + ' Hz'}</text>`).join('');
  return `<svg class="bk-spectra" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(msg('synthbook-spectra-say', { what, note: record.play.keys[1] }))}">
    ${grid}<path class="bk-whole" d="${line(whole)}L${W} ${base}L0 ${base}Z"/><path class="bk-less" d="${line(less)}"/><path class="bk-base" d="M0 ${base}H${W}"/></svg>
    <p class="bk-key"><span class="is-whole">${esc(msg('synthbook-as-it-is'))}</span><span class="is-less">${esc(msg('synthbook-without', { what: lower(what) }))}</span></p>`;
}
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

// ------------------------------------------------------------------------------------------------- a record
const section = (/** @type {string} */ name, inner, more = '') => `<section class="bk-part ${more}"><h2>${esc(msg((Object.hasOwn(PART_KEY, name) && PART_KEY[name]) || 'synthbook-part-made'))}</h2>${inner}</section>`;
const nameOfKey = k => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][k % 12] + (Math.floor(k / 12) - 1);
/** @param {string} to */
const opLabel = to => (to.slice(3).split('.').pop() ?? '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
function relativesHtml(record, index) {
  return '<ul class="bk-kin">' + record.relatives.map(({ to, why }) => {
    const there = index.records.find(r => r.id === to || r.sounds.includes(to)), item = !there && itemOf(to);
    const name = there ? there.title : item ? item.name : /^ops?:/.test(to) ? opLabel(to) : to;
    const press = there ? `data-bk-open="${esc(there.id)}"` : `data-bk-hear="${esc(to)}"`;
    return `<li><button type="button" ${press}><b>${esc(name)}</b><span>${esc(why)}</span><i>${esc(msg(there ? 'synthbook-kin-open' : 'synthbook-kin-hear'))}</i></button></li>`;
  }).join('') + '</ul>';
}
function historyHtml({ text, sources, inferred }) {
  const said = text.map(t => `<p>${esc(t.say)} <small class="bk-sure">${esc(msg((Object.hasOwn(SURE_KEY, t.sure) && SURE_KEY[t.sure]) || 'synthbook-sure-known'))} [${t.from.map((/** @type {number} */ i) => i + 1).join(', ')}]</small></p>`).join('');
  const from = sources.map(s => `<li>${esc(s.by)}, <cite>${esc(s.title)}</cite>, ${s.year}${s.where ? '. ' + esc(s.where) : ''}.</li>`).join('');
  return `${said}<h3>${esc(msg('synthbook-inferred'))}</h3><p>${esc(inferred.replace(/\banalogue\b/g, 'analog'))}</p><h3>${esc(msg('synthbook-sources'))}</h3><ol class="bk-sources">${from}</ol>`;
}
function numbersHtml(record, entry) {
  const item = isPage(record) ? null : itemOf(record.sound), rows = [];
  const shape = page.whole && Shapes().of(page.whole);
  if (shape) {
    const { k, w, d } = shape;
    rows.push([msg('synthbook-number-range'), msg('synthbook-number-range-is', { low: nameOfKey(k[0]), high: nameOfKey(k[1]) })], [msg('synthbook-number-size'), Shapes().cm(Math.max(w, d))]);
  }
  if (item && item.cost) rows.push([msg('synthbook-number-price'), msg('synthbook-number-price-is', { percent: item.cost })]);
  if (entry && entry.score != null) rows.push([msg('synthbook-number-score'), msg('synthbook-number-score-is', { decibels: entry.score })]);
  return rows.length ? '<dl class="bk-numbers">' + rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('') + '</dl>' : '';
}
async function recordHtml() {
  const { record, heard } = Desk(), index = await Desk().index(), at = index.records.findIndex(r => r.id === record.id), entry = index.records[at];
  const drawn = isPage(record), patch = drawn ? null : await patchOf(record, {}), op = patch && shaped(patch);
  const sketch = drawn ? page.host.sketch(record.sound.slice(5)) : '';
  page.whole = op || null;
  const prev = index.records[at - 1], next = index.records[at + 1], family = Form().FAMILIES[Form().familyOf(record.id)];
  const turn = (r, way) => (r ? `<button type="button" class="bk-turn is-${way}" data-bk-open="${esc(r.id)}"><small>${esc(msg(way === 'before' ? 'synthbook-before' : 'synthbook-after'))}</small>${esc(r.title)}</button>` : '<span></span>');
  const leafId = await Desk().pageOf(record.id);
  const shown = Desk().held && Desk().held.kind === 'defines' ? Desk().held.i : 0;
  return `<article class="bk-record">
  <nav class="bk-top"><button type="button" data-bk-contents>${esc(msg('synthbook-contents'))}</button>${leafId ? `<button type="button" data-bk-page="${esc(leafId)}">${esc(msg('synthbook-to-page'))}</button>` : `<span>${esc(family)}</span>`}</nav>
  <div class="bk-spread">
    <div class="bk-left">
      <header><h1 tabindex="-1">${esc(record.title)}</h1><p class="bk-sentence">${esc(record.sentence)}</p></header>
      ${op ? '<div class="bk-figure" data-bk-figure></div>' : chainHtml(record, true)}
      <div class="bk-bar" role="group" aria-label="${esc(msg('synthbook-bar'))}">
        <button type="button" class="bk-play" data-bk-play aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="is-go" d="M7 4l13 8-13 8z"/><path class="is-stop" d="M6 5h12v14H6z"/></svg><span></span></button>
        ${record.defines.map((d, /** @type {number} */ i) => `<button type="button" class="bk-hold" data-bk-pin="${i}" aria-pressed="false"><b>${i + 1}</b><span>${esc(d.what)}</span></button>`).join('')}
        <p class="bk-now" data-bk-now aria-live="polite"></p>
      </div>
      ${drawn ? `<button type="button" class="bk-sketch" data-bk-drawing="${esc(record.sound.slice(5))}">${sketch ? `<span aria-hidden="true">${sketch}</span>` : ''}<b>${esc(msg('synthbook-to-drawing'))}</b></button>` : ''}
    </div>
    <div class="bk-right">
      <p class="bk-question">${esc(record.question)}</p>
      <ol class="bk-three">${record.defines.map((d, /** @type {number} */ i) => `<li data-bk-thing="${i}"><h3>${esc(d.what)}</h3><p>${esc(d.listen)}</p><p class="bk-then">${esc(msg('synthbook-taken-away'))} ${esc(d.then)}</p></li>`).join('')}</ol>
      ${heard ? section('spectra', `<div data-bk-spectra>${spectraHtml(shown)}</div><p class="bk-fine">${esc(msg('synthbook-spectra-fine', { note: record.play.keys[1] }))}</p>`) : ''}
      ${record.care ? section('care', `<p><b>${esc(record.care.whose)}</b></p><p>${esc(record.care.say)}</p>`, 'is-care') : ''}
      ${section('strange', '<ul class="bk-strange">' + record.strange.map((s, /** @type {number} */ i) => `<li><button type="button" data-bk-strange="${i}" aria-pressed="false"><b>${esc(s.name)}</b><span>${esc(s.say)}</span></button></li>`).join('') + '</ul>')}
      ${op ? section('made', chainHtml(record, false)) : ''}
      ${section('played', `<p>${esc(record.play.how)}</p>${numbersHtml(record, entry)}`)}
      ${section('kin', relativesHtml(record, index))}
      ${section('history', historyHtml(record.history), 'is-history')}
    </div>
  </div>
  <nav class="bk-foot">${turn(prev, 'before')}${turn(next, 'after')}</nav>
</article>`;
}

// ------------------------------------------------------------------------------------------------- the contents
function contentsHtml(list) {
  const names = s => s.pages.slice(6).map(([key, name]) => `<li><button type="button" data-bk-page="${esc(s.id + '/' + key)}">${esc(name)}</button></li>`).join('');
  const cards = s => s.pages.slice(0, 6).map(([key, name]) => `<li><button type="button" class="bk-card" data-bk-page="${esc(s.id + '/' + key)}"><span class="bk-thumb" data-bk-thumb="${esc(s.id + '/' + key)}" aria-hidden="true"></span><b>${esc(name)}</b></button></li>`).join('');
  const kinds = ['sound', 'effect'].map(kind => [kind, list.filter(s => s.kind === kind)]);
  return `<div class="bk-contents"><header><h1 tabindex="-1">${esc(msg('synthbook-how'))}</h1><p class="bk-sentence">${esc(msg('synthbook-pages-intro'))}</p>
    ${kinds.map(([kind, l]) => `<nav class="bk-jumps" aria-label="${esc(msg(kind === 'sound' ? 'synthbook-kind-sound' : 'synthbook-kind-effect'))}"><b>${esc(msg(kind === 'sound' ? 'synthbook-kind-sound' : 'synthbook-kind-effect'))}</b>${l.map(s => `<button type="button" data-bk-jump="${s.id}">${esc(s.name)}</button>`).join('')}</nav>`).join('')}
    <p class="bk-ways"><button type="button" class="bk-notebook" data-bk-drawing="">${esc(msg('synthbook-notebook'))}</button><button type="button" class="lf-look" data-bk-look aria-pressed="${!Desk().sketchOff()}">${esc(msg('synthbook-by-hand'))}</button></p>
    <input type="search" data-bk-search aria-label="${esc(msg('synthbook-search'))}" placeholder="${esc(msg('synthbook-search'))}"></header>
    <p data-bk-empty hidden role="status">${esc(msg('synthbook-no-match'))}</p>
    ${list.map(s => `<section data-bk-section="${s.id}"><div><h2>${esc(s.name)}</h2><p>${esc(s.about)}</p></div><div><ul>${cards(s)}</ul>${s.pages.length > 6 ? `<ul class="bk-names">${names(s)}</ul>` : ''}</div></section>`).join('')}</div>`;
}

// ------------------------------------------------------------------------------------------------- what is held shows
/** what the bar says of a thing held away, or of a strange state */
const saysOf = (record, /** @type {string} */ kind, /** @type {number} */ i) => { const x = record[kind][i]; return kind === 'defines' ? x.then : x.name + '. ' + x.say; };
/** the bar is given the room its longest words need, so that nothing moves under the hand when they change; and on a phone,
 * where it stays at the top, the page begins under it, however tall it is there */
function fit() {
  const { record } = Desk(), now = page && page.box.querySelector('[data-bk-now]');
  if (!record || !now) return;
  const bar = now.parentElement, ruler = now.cloneNode();
  ruler.setAttribute('aria-hidden', 'true');
  ruler.style.minHeight = 0;
  now.hidden = true;
  bar.append(ruler);
  const words = ['defines', 'strange'].flatMap(kind => record[kind].map((_, /** @type {number} */ i) => saysOf(record, kind, i)));
  const tall = [msg('synthbook-hold-a-pin'), ...words].map(text => {
    ruler.textContent = text;
    return ruler.offsetHeight;
  });
  ruler.remove();
  now.hidden = false;
  now.style.minHeight = Math.max(...tall) + 'px';
  bar.closest('.bk').style.setProperty('--bk-bar', bar.offsetHeight + 'px');
}
function marks() {
  if (!page) return;
  const { record, held, on, say } = Desk(), box = page.box, all = sel => box.querySelectorAll(sel);
  if (!record) return;
  const is = (/** @type {string} */ kind, /** @type {number} */ i) => !!held && held.kind === kind && held.i === +i;
  all('[data-bk-pin]').forEach(b => b.setAttribute('aria-pressed', is('defines', b.dataset.bkPin)));
  all('[data-bk-strange]').forEach(b => b.setAttribute('aria-pressed', is('strange', b.dataset.bkStrange)));
  all('[data-bk-thing]').forEach(b => b.classList.toggle('is-gone', is('defines', b.dataset.bkThing)));
  all('[data-bk-stem]').forEach(b => b.classList.toggle('is-gone', is('defines', b.dataset.bkStem)));
  const play = box.querySelector('[data-bk-play]'), now = box.querySelector('[data-bk-now]');
  play.setAttribute('aria-pressed', on);
  play.querySelector('span').textContent = msg(on ? 'synthbook-stop' : 'synthbook-hear');
  now.textContent = say || (held ? saysOf(record, held.kind, held.i) : msg('synthbook-hold-a-pin'));
  now.classList.toggle('is-held', !!held || !!say);
}
const openNow = () => { const D = Desk(); return D.page ? 'page:' + D.page.id : D.record ? D.record.id : null; };
function changed(_desk, what) {
  if (!page) return;
  const { record, held } = Desk(), id = openNow();
  if (id !== page.id) return void show();
  if (Desk().page) return void Leaf().told(what);
  if (what === 'sketch') return void show();
  if (!record) return;
  marks();
  const spectra = page.box.querySelector('[data-bk-spectra]');
  if (spectra && held && held.kind === 'defines') spectra.innerHTML = spectraHtml(held.i);
  if (page.whole) drawFigure();
}
const jump = (/** @type {string} */ id) => page.box.querySelector(`[data-bk-section="${id}"]`)?.scrollIntoView();
async function show() {
  const p = page, record = Desk().record;
  p.id = openNow();
  p.whole = null;
  if (p.seen) p.seen.disconnect();
  root.S88Sketch.plain = Desk().sketchOff();
  Leaf().stop();
  if (Desk().page) {
    await Leaf().show(p.box, { drawing: p.host.drawing, moved: () => { if (page) page.moved = true; }, contents: s => { p.goes = s; Desk().close(); changed(); } });
    if (page === p && p.moved) p.box.querySelector('h1')?.focus({ preventScroll: true });
    return;
  }
  const sections = record ? null : await Desk().sections();
  const html = record ? await recordHtml() : contentsHtml(sections);
  if (page !== p || openNow() !== p.id) return;
  p.box.innerHTML = `<div class="bk${record ? ' is-record' : ''}${Desk().sketchOff() ? ' is-clean' : ''}">${html}</div>`;
  if (p.moved) p.box.querySelector('h1').focus({ preventScroll: true });
  if (record) {
    marks();
    fit();
    await drawFigure();
    return;
  }
  const search = p.box.querySelector('[data-bk-search]');
  const entries = new Map(sections.flatMap(s => s.pages.map(row => [s.id + '/' + row[0], Desk().foldName([s.name, ...Desk().names(row)].join(' '))])));
  search.oninput = () => {
    const terms = Desk().foldName(search.value).split(' ');
    let count = 0;
    for (const section of p.box.querySelectorAll('[data-bk-section]')) {
      const before = count;
      for (const b of section.querySelectorAll('[data-bk-page]')) {
        const match = terms.every(t => entries.get(b.dataset.bkPage).includes(t));
        b.parentElement.hidden = !match;
        if (match) ++count;
      }
      section.hidden = count === before;
      p.box.querySelector(`[data-bk-jump="${section.dataset.bkSection}"]`).hidden = section.hidden;
    }
    p.box.querySelector('[data-bk-empty]').hidden = !!count;
  };
  if (p.goes) jump(p.goes);
  p.goes = '';
  p.seen = new root.IntersectionObserver(list => {
    for (const e of list) {
      if (!e.isIntersecting) continue;
      p.seen.unobserve(e.target);
      thumb(e.target, e.target.dataset.bkThumb).catch(() => {});
    }
  }, { rootMargin: '300px' });
  p.box.querySelectorAll('[data-bk-thumb]').forEach(b => p.seen.observe(b));
}

// ------------------------------------------------------------------------------------------------- under the hand
const LATCH = 350; // (ms: a shorter press leaves the pin held until it is pressed again)
const isHeld = (/** @type {number} */ i) => { const h = Desk().held; return !!h && h.kind === 'defines' && h.i === i; };
async function pull(/** @type {number} */ i) {
  await run('hold', { value: i + 1 });
  if (!Desk().on) await run('hear');
}
const letGo = () => Desk().held && run('whole');
function down(e) {
  const pin = e.target.closest('[data-bk-pin]');
  if (!pin || e.button) return;
  const i = +pin.dataset.bkPin, was = isHeld(i), at = Date.now();
  e.preventDefault();
  pin.focus({ preventScroll: true });
  if (!was) pull(i);
  const up = () => {
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', up);
    if (isHeld(i) && (was || Date.now() - at > LATCH)) letGo();
  };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
}
async function press(e) {
  const b = e.target.closest('button');
  if (!b || !page) return;
  const d = b.dataset;
  if ('bkPin' in d) { if (e.detail === 0) isHeld(+d.bkPin) ? letGo() : pull(+d.bkPin); return; } // (by the keyboard: the hand's is above)
  if ('bkPlay' in d) return void run(Desk().on ? 'hush' : 'hear');
  if ('bkStrange' in d) {
    if (b.getAttribute('aria-pressed') === 'true') letGo();
    else run('strange', { value: +d.bkStrange + 1 });
    return;
  }
  if ('bkJump' in d) return void jump(d.bkJump);
  if ('bkLook' in d) return void run('sketch');
  if (!Object.keys(d).some(k => k.startsWith('bk'))) return; // (a page's own buttons say for themselves what they do)
  page.moved = true;
  if ('bkPage' in d) return void run('page', { value: d.bkPage, stay: true });
  if ('bkOpen' in d) return void run('record', { value: d.bkOpen, stay: true });
  if ('bkContents' in d) { Desk().close(); changed(); return; }
  if ('bkDrawing' in d) { Desk().stop(); page.host.drawing(d.bkDrawing); return; }
  if ('bkHear' in d) {
    if (d.bkHear.startsWith('op:')) return void run('hear', { id: d.bkHear });
    Desk().stop();
    root.S88C.exec('library.hear', { id: d.bkHear });
  }
}

function mount(box, host) {
  stop();
  page = { box, host, id: undefined, whole: null, drawn: 0, seen: null, moved: false };
  box.addEventListener('pointerdown', down);
  box.addEventListener('click', press);
  box.addEventListener('contextmenu', still);
  Desk().listeners.add(changed);
  let wide = 0;
  page.size = new root.ResizeObserver(() => {
    const w = box.clientWidth;
    if (w && wide && w !== wide) {
      fit();
      drawFigure();
    }
    wide = w;
  });
  page.size.observe(box);
  return show();
}
const still = e => { if (e.target.closest('[data-bk-pin]')) e.preventDefault(); }; // (a long press is a hold, not a menu)
function stop() {
  if (!page) return;
  const { box, size, seen } = page;
  box.removeEventListener('pointerdown', down);
  box.removeEventListener('click', press);
  box.removeEventListener('contextmenu', still);
  size.disconnect();
  if (seen) seen.disconnect();
  Desk().listeners.delete(changed);
  Leaf().stop();
  Desk().end();
  Desk().held = null;
  page = null;
}
root.S88SynthbookPage = { mount, stop };
})(typeof window !== 'undefined' ? window : globalThis);
