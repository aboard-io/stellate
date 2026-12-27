// A PANEL AS THE ROOM NEEDS IT (docs/ROOM-SYNTHS.md): a rack's own page, drawn once where nobody sees it (S88RackStudio.still), then
// measured and photographed. What stands on it, its knobs, caps, keys, buttons, jacks and lamps, becomes a list of parts, which ui/room/synth.js
// builds as solid things; the rest, metal, letters, lines and screws, becomes a picture that lies on the panel. Nothing here knows one synth
// from another, so one that is new in the racks is in the room as well.
//
//   S88RoomPanel.key(song, t)     what track T's panel depends on: another key, another picture. '' when it has none
//   S88RoomPanel.measure(song, t) a promise of { w, h (px), parts, keys, at, wood }. PARTS: [{ is, x, y (its middle), w, h, r, model, cap, node, param,
//                                 min, max, curve, scale, u, turn, key, colour, ... }], IS one of knob, fader, lever, slide, button, wheel, jack, lamp, glass
//   S88RoomPanel.picture(p, o)    a promise of a canvas: o.scale px of it to one of the panel's; o.bare: without what stands on it
// One panel is done at a time, and a frame is let through between two steps. Defines window.S88RoomPanel.
(function (/** @type {any} */ root) {
'use strict';
const doc = root.document, rest = () => new Promise(ok => { root.setTimeout(ok, 0); }), RS = () => root.S88RackStudio;
let stage = null, coming = null, turn = Promise.resolve();
/** what draws racks, and their dyed pictures at their finest */
const ready = () => (coming ||= (async () => {
  await root.S88RoomParts.need('rack'); await RS().ready(); stage = doc.createElement('div'); stage.className = 'rs-stage is-near'; stage.setAttribute('aria-hidden', 'true'); stage.inert = true;
  stage.style.cssText = 'position:fixed;left:-30000px;top:0;width:6000px;height:4000px;overflow:hidden;contain:strict;pointer-events:none'; doc.body.append(stage); await root.S88Parts.ready(); root.S88Parts.near(stage, true);
})());
/** one after the other, whoever asks */
const queue = work => { const p = turn.then(work); turn = p.catch(() => {}); return p; };

const numbers = new WeakMap(); let last = 0; const number = o => { if (!o) return 0; if (!numbers.has(o)) numbers.set(o, ++last); return numbers.get(o); };
/** the shape of a rack, whatever its knobs are set to: its modules, its cords and its looks */
const shapes = new WeakMap();
const shapeOf = g => { let k = shapes.get(g); if (!k) { const nodes = g.nodes.map(n => n.id + ':' + n.type + ':' + (n.face || '')).join(), s = nodes + JSON.stringify([g.wires, g.looks, g.matrix, g.case]); let h = 5381; for (let i = 0; i < s.length; ++i) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; shapes.set(g, k = h.toString(36) + '.' + s.length); } return k; };
const key = (song, t) => { const r = root.S88Tabletop.stands.rackAt(song, t); return !r ? '' : r.machine ? 'machine ' + r.machine.id : shapeOf(r.graph); };

// ---------------------------------------------------------------- what stands on it
const hex = v => { const m = /#([0-9a-f]{6})/i.exec(v || ''); if (m) return m[0]; const q = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(v || ''); return q ? '#' + q.slice(1, 4).map(x => (+x).toString(16).padStart(2, '0')).join('') : ''; };
const css = (el, name) => el.style.getPropertyValue(name).trim() || root.getComputedStyle(el).getPropertyValue(name).trim();
/** where on its way a value stands, as ui/hw-controls.js has it: 0..1 */
const along = (v, q) => { const a = q.curve === 'log' && q.min > 0 ? Math.log(Math.max(v, q.min) / q.min) / Math.log(q.max / q.min) : (v - q.min) / ((q.max - q.min) || 1); return Math.max(0, Math.min(1, a)); };
const dial = el => { const d = el.dataset, q = { min: +(d.hwMin ?? 0), max: +(d.hwMax ?? 100), curve: d.hwCurve || 'lin', scale: +(d.rkScale || 1), node: d.rkNode, param: d.rkParam, step: +(d.hwStep || 0) }; return { ...q, u: along(+el.getAttribute('aria-valuenow'), q) }; };
/** (what is a button on a panel, and how high it stands over it, in px) */
const HIGH = [['.pt-key,[data-mx-key]', 3], ['.cl-word,.cl-key2', 5.5], ['.cl-big:not(.is-paddle)', 6], ['.sc-key', 4], ['.cl-btn,.cl-chip', 4.5], ['.cl-small', 5]];
function parts(box) {
  const o = box.getBoundingClientRect(), list = [], put = (is, el, more) => { const r = el.getBoundingClientRect(); if (r.width + r.height > 0 || is === 'knob' && el.getClientRects().length) list.push({ el, is, x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top, w: r.width, h: r.height, ...more }); };
  const name = el => el.getAttribute('aria-label') || '', all = q => box.querySelectorAll(q);
  for (const el of all('.pt-seat')) { const c = el.closest('.hw-ctl'); if (c) put('knob', el, { r: +c.dataset.r, model: c.dataset.model || 'flutes', cap: hex(css(el, '--cap')), name: name(c), ...dial(c) }); }
  for (const el of all('.hw-sl-cap')) { const c = el.closest('.hw-ctl'), way = el.closest('.hw-sl-body')?.getBoundingClientRect(); if (c && way) put('fader', el, { from: [way.left - o.left, way.bottom - o.top], to: [way.right - o.left, way.top - o.top], lies: c.classList.contains('hw-sl-h') || !!c.closest('.cl-across'), cap: hex(css(el, '--cap')), name: name(c), ...dial(c) }); }
  for (const el of all('.pt-mx > i')) put('fader', el, { matrix: true, w: 12, h: 9, cap: hex(css(el, '--edge')) || '#dddddd' });
  for (const el of all('.pt-sw')) { const i = el.querySelector('i'), bat = el.classList.contains('is-bat'); if (i) put(bat ? 'lever' : 'slide', i, { k: +(css(el, '--k') || 1), on: el.classList.contains('is-on'), cap: hex(css(el, '--cap')), name: name(el), node: el.dataset.rkNode, param: el.dataset.rkParam, scale: +(el.dataset.rkScale || 1) }); }
  for (const el of all('.cl-big.is-paddle')) put('paddle', el, { on: el.classList.contains('is-on'), cap: hex(css(el, '--cap')), name: name(el), node: el.dataset.rkNode, param: el.dataset.rkParam, scale: +(el.dataset.rkScale || 1) });
  for (const el of all('.cl-wheel')) put('wheel', el, { key: el.dataset.clWheel, min: +el.dataset.min, max: +el.dataset.max, back: el.dataset.back === '1', name: name(el) });
  for (const el of all('[data-rk-jack]')) put('jack', el, { jack: el.dataset.rkJack, name: name(el), kind: ['quarter', 'small', 'hex', 'joint', 'banana'].find(k => el.querySelector('.is-' + k) || el.classList.contains('is-' + k)) || 'small', cap: hex(css(el.querySelector('.pt-jack') || el, '--cap')), plug: el.classList.contains('has-plug') || !!el.querySelector('.has-plug') });
  for (const el of all('.pt-lamp,.cl-jewel')) put('lamp', el, { jewel: el.classList.contains('cl-jewel'), colour: hex(css(el, '--l')) || hex(css(el, '--cap')) || '#ff2a1c', on: el.classList.contains('is-lit') });
  for (const el of all('canvas')) put('glass', el, { window: !!el.nextElementSibling?.matches('.dp-shine') || !el.matches('.dp-light'), round: root.getComputedStyle(el).borderRadius, data: { ...el.dataset } });
  const seen = new Set(); for (const [q, high] of HIGH) for (const el of all(q)) if (!seen.has(el) && !el.disabled) { seen.add(el); put('button', el, { high, node: el.dataset.rkNode, param: el.dataset.rkParam, pick: el.dataset.clPick, to: el.dataset.to, program: el.dataset.clProgram, on: el.classList.contains('is-on') || el.classList.contains('is-in'), scale: +(el.dataset.rkScale || 1), name: name(el), note: el.dataset.mxKey == null ? undefined : +el.dataset.mxKey }); }
  const keys = [...all('.cl-keys [data-rk-key]')].map(el => { const r = el.getBoundingClientRect(); return { note: +el.dataset.rkKey, x: r.left - o.left, w: r.width, h: r.height, y: r.top - o.top, black: [1, 3, 6, 8, 10].includes(el.dataset.rkKey % 12) }; });
  return { parts: list, keys };
}
/** all of a page that its picture shows and a value does not: another one, and the picture has to be taken again */
const faceOf = box => { const c = box.cloneNode(true); for (const e of c.querySelectorAll('.hw-ctl,.cl-wheel,canvas,.cl-keys,.pt-lamp,.rk-cables,.pt-sw[data-rk-node]')) e.remove(); return c.outerHTML.replace(/ (title|aria-[a-z]+|tabindex)="[^"]*"/g, ''); };
/** the cords, each as it hangs on the page: [[x, y], ...] and its colour */
const cords = box => { const o = box.getBoundingClientRect(); return [...box.querySelectorAll('.rk-cables .rk-wire')].filter(p => p.getAttribute('d')).map(p => { const m = p.getScreenCTM(), n = p.getTotalLength(); const at = u => { const q = p.getPointAtLength(n * u); return [m.a * q.x + m.c * q.y + m.e - o.left, m.b * q.x + m.d * q.y + m.f - o.top]; }; return { a: at(0), b: at(1), long: n, colour: hex(root.getComputedStyle(p).stroke) }; }).filter(c => c.long > 4 && c.colour); };

// ---------------------------------------------------------------- the photograph: the same page inside a picture, with all it needs in it
const data = new Map();
/** a picture's address as the picture itself */
const whole = url => { if (!data.has(url)) data.set(url, root.fetch(url).then(r => (r.ok ? r.blob() : Promise.reject(new Error(url)))).then(b => new Promise((ok, no) => { const f = new root.FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); })).catch(() => 'data:,')); return data.get(url); };
const URLS = /url\((['"]?)(?!data:|#)([^'")]+)\1\)/g;
/** the rules that some element in BOX goes by, and the pictures they name */
async function rules(box, tries = 80) {
  const out = [], vars = new Map(), said = box.outerHTML, asks = new Set(said.match(/--[\w-]+/g) || []), chain = []; for (let e = box; e; e = e.parentElement) chain.push(e);
  const goes = sel => sel.split(/,(?![^(]*\))/).some(s => { const q = s.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/:(hover|focus|focus-visible|focus-within|active)\b/g, ':not(*)').trim() || '*'; try { return chain.some(e => e.matches(q)) || !!box.querySelector(q); } catch { return false; } });
  const from = (list, base) => { for (const r of list) {
    if (r.selectorText) {
      if (!goes(r.selectorText)) continue; const text = r.cssText.replace(URLS, (_, _q, u) => `url("${new URL(u, base).href}")`);
      if (/^(:root|html|\.is-near)$/.test(r.selectorText.trim())) for (const k of r.style) if (k.startsWith('--')) { const near = r.selectorText.trim() === '.is-near', was = vars.get(k); if (!was || near || !was.near) vars.set(k, { near, v: r.style.getPropertyValue(k).replace(URLS, (_, _q, u) => `url("${new URL(u, base).href}")`) }); }
      if (!/^(:root|\.is-near)$/.test(r.selectorText.trim())) { out.push(text.replace(/:root\b/g, 'html')); for (const v of text.match(/--[\w-]+/g) || []) asks.add(v); }
    } else if (r.cssRules && (!r.media || root.matchMedia(r.media.mediaText).matches) && !/^@keyframes/.test(r.cssText)) from(r.cssRules, base);
  } };
  for (const s of doc.styleSheets) { try { from(s.cssRules, s.href || doc.baseURI); } catch { /* (another site's) */ } }
  const own = []; for (let more = true; more;) { more = false; for (const [k, q] of vars) if (asks.has(k) && !q.used) { q.used = more = true; own.push(`${k}:${q.v}`); for (const v of q.v.match(/--[\w-]+/g) || []) asks.add(v); } }
  // (the dyed pictures are made as they are first asked for: those still on their way are waited for, a little)
const told = said + out.join(''), none = [...asks].filter(k => k.startsWith('--pt-') && k !== '--pt-pen' && !vars.has(k) && !told.includes(k + ':') && root.S88Parts.wants(k.slice(5))); if (none.length && tries > 0) { await new Promise(ok => { root.setTimeout(ok, 50); }); return rules(box, tries - 1); }
  let text = `html{${own.join(';')}}` + out.join('\n'); const urls = [...new Set([...text.matchAll(URLS)].map(m => m[2]))], got = new Map(await Promise.all(urls.map(async u => [u, await whole(u)])));
  text = text.replace(URLS, (_, _q, u) => `url("${got.get(u)}")`); return text;
}
/** (what is a solid thing in the room is not on the picture: only its shade on the metal is, and the hole it stands in) */
const BARE = `.pt-seat>:not(.pt-shade),.pt-line,.hw-sl-cap,.hw-sl-fill,.pt-mx>i,.pt-sw i,.pt-arc,.cl-wheel>*,.cl-jewel,.pt-lamp,.cl-big.is-paddle,.cl-keys>*,.pt-now{visibility:hidden!important}`;
const ALWAYS = `*{animation:none!important;transition:none!important;caret-color:transparent!important}.rk-cables,canvas,.dp-shine,.sc-scene .sc-bead:not(.dp-tab),.sc-scene .dp-halo,.sc-scene .dp-way,.sc-scene .dp-say,.pt-tag,.pt-says,.hw-val,.pt-hit{visibility:hidden!important}.is-bare-only{display:none}`;
async function shoot(p, { scale = 2, bare = false } = {}) {
  const w = Math.ceil(p.w), h = Math.ceil(p.h), svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}"><html xmlns="http://www.w3.org/1999/xhtml" class="${p.classes}"><head><style>${p.css.replace(/&/g, '&amp;').replace(/</g, '&lt;')}\n${ALWAYS}${bare ? BARE : ''}html,body{margin:0;background:none!important;overflow:hidden}</style></head><body class="is-near">${p.html}</body></html></foreignObject></svg>`;
  // (an address with the whole of it, not a blob's: with that a canvas could not be read again)
  const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await i.decode(); const c = doc.createElement('canvas'); c.width = w * scale; c.height = h * scale; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c;
}

/** track T's panel; MEASURED: only that, with nothing to photograph @param {any} song @param {number} t */
const measure = (song, t, measured = false) => queue(async () => {
  await ready(); const r = root.S88Tabletop.stands.rackAt(song, t); if (!r) return null; await rest();
  RS().still(stage, r.machine ? root.S88RackTracks.bare(r.machine.id) : r.graph, t);
  await root.S88Parts.ready(); await rest(); const box = stage.querySelector('.rk-case'); if (!box) return null; await rest();
  const o = parts(box); for (const e of o.parts) delete e.el; const p = { face: faceOf(box), w: box.offsetWidth, h: box.offsetHeight, ...o, cords: cords(box), wood: 'walnut', classes: doc.documentElement.className };
  if (measured) { stage.replaceChildren(); return p; }
  await rest(); p.css = await rules(box); let el = box, html = new root.XMLSerializer().serializeToString(box); while ((el = el.parentElement) && el !== stage) html = `<div class="${el.className}" style="width:${p.w}px;height:${p.h}px;margin:0;padding:0;transform:none;position:relative;overflow:visible">${html}</div>`;
  p.html = html.replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, ''); stage.replaceChildren(); return p;
});
const picture = (p, o) => queue(() => shoot(p, o));
root.S88RoomPanel = { ready, things: box => parts(box).parts, key, measure, picture, along, number };
})(window);
