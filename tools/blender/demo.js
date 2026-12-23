// The demo's page (demo.html): the 1004 as it is drawn now, packed in rendered parts, and as one render; the whole cabinet packed; the lettering; the ways to turn a knob.
(async () => {
'use strict';
const R = window.S88Rendered, H = window.S88HwControls, $ = s => document.querySelector(s), where = n => (window.PARTS ? window.PARTS[n] : `parts/${n}.webp`);
const LOOKS = { Aluminium: ['#dfe3e6', '#edf0f2', '#b9bfc5'], Champagne: ['#e9dcbd', '#f4ebd5', '#c9b98f'], Ice: ['#cfe1ee', '#e2eef6', '#a3bccd'], Mint: ['#cfe6d8', '#e2f1e8', '#a2c2b0'], Rose: ['#eed6d3', '#f7e6e4', '#cdaaa6'] };
const JOBS = ['#1f5fcc', '#d3322a', '#c2660a', '#1d8a4e', '#e08a00', '#7a3fc4', '#30343b'], BLUE = JOBS[0];
const CAPS = { Blue: '#1f62c4', Sky: '#3f97dc', Green: '#1f8a5c', Yellow: '#e3b21c', Orange: '#ee6a1f', Red: '#d8332a', Violet: '#8f78d8', White: '#f1f1ee', Silver: '#d3d6da', Nickel: '#b9bcc2', Grey: '#8b9098', Black: '#17181b' }; // (ui/kit/rack-faces.js)
const ask = new URLSearchParams(location.search);
await R.load(where, JOBS); await Promise.all(Object.values(CAPS).flatMap(c => [R.cap(c), R.slide(c)]));

if (ask.has('bench')) { await bench(ask.get('bench'), Number(ask.get('n')) || 120); return; }

// ---- the 1004 as it is and packed, and the whole cabinet packed
const held = $('#module').innerHTML, html = held.includes('<div') ? held : await (await fetch('module-1004.html')).text(), all = window.CABINET || await (await fetch('cabinet.json')).json();
const topOf = (side, l) => (side === 'a' ? (l ? (l - 1) * 14 : 140) : (l ? 73 + (l - 1) * 14 : 58));
function lines(el) {
  for (const side of ['a', 'b']) {
    let s = el.querySelector('.mx-lines.is-' + side); if (!s) { el.insertAdjacentHTML('beforeend', `<svg class="mx-lines is-${side}" width="314" height="213" style="top:${side === 'a' ? 0 : 585}px;transform:none"></svg>`); s = el.querySelector('.mx-lines.is-' + side); }
    s.innerHTML = R.LINES.map((c, i) => { const y = topOf(side, i + 1) + 7, at = [...el.querySelectorAll(`.is-${side} .mx-slot`)].filter(q => Number(q.dataset.mxLine) === i + 1).map(q => q.offsetLeft + 9.5); return `<g style="--l:${c}"><path class="mx-rail" d="M0,${y}H314"/>${at.length ? `<path class="mx-join" d="M${Math.min(...at)},${y}H314"/>` : ''}</g>`; }).join('');
  }
}
const now = $('#now'), P = window.S88Panel; now.innerHTML = html; now.querySelector('.mx-mod').style.width = '314px'; lines(now); now.inert = true;
const one = all.find(m => m.name === '1004 OSC 1'); $('#new').innerHTML = P.html(one);
const rows = [...new Set(all.map(m => m.row))].sort(); $('#cabinet').innerHTML = rows.map(r => `<div class="pn-row">${all.filter(m => m.row === r).map(P.html).join('')}</div>`).join('');
const packed = [...document.querySelectorAll('.pn-row')]; packed.forEach(r => { r.querySelectorAll('.pn-mx').forEach(s => P.put(s, Number(s.dataset.mxLine))); r.querySelectorAll('.pn-ctl').forEach(e => { P.write(e, e.querySelector('.hw-val').textContent); if (e.dataset.hwKnob) R.follow(e); }); P.lines(r); });
$('#whole').innerHTML = `<img alt="" src="${where('module')}">`;
const tell = (el, v) => { const u = el.dataset.hwUnit, n = Number(Number(v).toPrecision(3)); return n + (u === '%' || u === 'x' ? '' : ' ') + u; };
const put = (el, v) => { const t = tell(el, v); H.updateKnobElement(el, v, t); P.write(el, t); if (el.dataset.hwKnob) R.follow(el); return t; };
for (const r of packed) {
  H.bindControls(r, put);
  r.addEventListener('click', ev => { const s = ev.target.closest('.pn-sw'); if (s) s.setAttribute('aria-pressed', String(s.classList.toggle('is-on'))); });
  const seat = (s, l) => { P.put(s, l); P.lines(r); };
  r.addEventListener('pointerdown', ev => {
    const s = ev.target.closest('.pn-mx'); if (!s) return; ev.preventDefault(); s.focus({ preventScroll: true, focusVisible: false }); const move = e => { const b = s.getBoundingClientRect(); seat(s, P.lineAt(s.dataset.side, (e.clientY - b.top) * P.STRIP / b.height)); };
    move(ev); const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); }; addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  r.addEventListener('keydown', ev => { const s = ev.target.closest('.pn-mx'), d = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (s && d) { ev.preventDefault(); seat(s, Math.max(0, Math.min(10, Number(s.dataset.mxLine) + d))); } });
}

// ---- the bar
const press = (box, b) => box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
const sizes = [...document.querySelectorAll('.scale')].map(e => [e, e.id === 'now' ? [314, 798] : e.id === 'cabinet' ? [Math.max(...packed.slice(1).map(r => [...r.children].reduce((s, m) => s + Number(m.dataset.w), 0))), rows.length * (P.HIGH + 8)] : [P.pack(one).W, P.HIGH]]);
function zoom(k) { for (const [e, [w, h]] of sizes) { Object.assign(e.style, { width: w + 'px', height: h + 'px', transform: `scale(${k})` }); e.classList.toggle('is-small', k < 0.6); e.querySelectorAll('.pn-mod').forEach(m => { m.classList.toggle('is-near', k * devicePixelRatio > 4); m.classList.toggle('is-small', k < 0.6); }); e.parentNode.style.cssText = `width:${w * k + 40}px;height:${h * k + 40}px`; } }
$('#zoom').innerHTML = [0.1, 0.25, 0.5, 1, 1.5, 2, 4, 6].map(k => `<button data-k="${k}">${k * 100}%</button>`).join('');
$('#zoom').onclick = ev => { const k = Number(ev.target.dataset.k); if (k) { zoom(k); press($('#zoom'), ev.target); } };
const bright = hex => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.4 + 255 * 0.6).toString(16).padStart(2, '0')).join(''); // (the light and the brushing take some back)
function look(name) { const [plate, head, rail] = LOOKS[name]; document.body.style.setProperty('--plate', bright(plate)); for (const e of [now, now.querySelector('.rk-mod')]) for (const [k, v] of Object.entries({ plate, head, line: rail, mx: plate, 'mx-hi': head, 'mx-lo': rail, 'mx-ink': '#14171b' })) e.style.setProperty('--' + k, v); }
$('#colour').innerHTML = Object.keys(LOOKS).map(k => `<button>${k}</button>`).join('');
$('#colour').onclick = ev => { if (LOOKS[ev.target.textContent]) { look(ev.target.textContent); press($('#colour'), ev.target); } };
const patched = packed.flatMap(r => [...r.querySelectorAll('.pn-ctl')]).map(e => [e, Number(e.getAttribute('aria-valuenow')), e.getAttribute('aria-valuetext')]);
$('#ends').onclick = ev => { const u = ev.target.dataset.u; if (u == null) return; for (const [e, v, t] of patched) { const d = e.dataset; put(e, u === '' ? v : H.valueAt(Number(u), d.hwMin, d.hwMax, d.hwCurve)); if (u === '') { H.updateKnobElement(e, v, t); P.write(e, t); } } };
look('Aluminium'); press($('#colour'), $('#colour button')); zoom(1); press($('#zoom'), $('#zoom [data-k="1"]'));

// ---- the lettering: what the repo ships that comes nearest, and our own alphabet three ways
const SAMPLE = [['1004 OSC 1', 9], ['TUNE   WIDTH   FM 1 AMT', 6.6], ['SYNC  SAW  PULSE  SQUARE  SINE', 5.6], ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 5.2], ['0123456789  . - + / % #', 5.2], ['.063   100   -24   2.5 KHZ', 4.6]];
const FACES = [['Varela Round (in tools/fonts, OFL)', null], ['Ours, light', { pen: 0.55, wide: 1.08, track: 0.32 }], ['Ours, as used', { pen: 0.72, wide: 1, track: 0.26 }], ['Ours, wide and full', { pen: 0.95, wide: 1.22, track: 0.24 }]];
$('#types').innerHTML = FACES.map(([n, o]) => `<div><b>${n}</b><div class="r3 r3-plate">${[1, 2].map(k => `<svg class="pn-ink" width="${190 * k}" height="${78 * k}" viewBox="0 0 190 78">${SAMPLE.map(([t, size], i) => { const y = 14 + i * 12; return o ? `<path style="stroke-width:${o.pen}px" d="${window.S88Type.draw(t, { x: 6, y, size, wide: o.wide, track: o.track }).d}"/>` : `<text x="6" y="${y}" font-size="${size / 0.7}">${t}</text>`; }).join('')}</svg>`).join('')}</div></div>`).join('');

// ---- the ways side by side
const WAYS = [['As drawn now', 'flat colours, SVG'], ['Whole render turned', 'its light and shade turn too: the fault to avoid'], ['Strip, 128 angles at 2x', 'right, but steps, and soft when near'], ['Layers', 'still body in 8 flute steps, turning pointer, still top'], ['Shader', 'a normal map lit in WebGL']];
const svg = '<svg class="w-svg" viewBox="0 0 34 34"><circle cx="17" cy="17" r="10" fill="#17191d" stroke="#000"/><g class="hand"><path d="M17,12V7.5" stroke="#fff" stroke-width="2"/></g><circle cx="17" cy="17" r="5.6" fill="#1f5fcc" stroke="rgba(0,0,0,.45)" stroke-width=".75"/></svg>';
const dyed = await stripDyed();
const cell = (i, k) => (i === 4 ? '<canvas></canvas>' : `<div class="w-at r3${k > 2 ? ' is-near' : ''}" style="transform:scale(${k})">${i === 0 ? svg : i === 3 ? R.knob(BLUE) : `<div class="w-whole w-frame" style="background-image:url(${dyed});background-size:768px 384px"></div>`}</div>`);
$('#ways').innerHTML = WAYS.map(([n, t], i) => `<div><b>${n}</b>${t}</div>` + [1, 2, 6].map(k => `<div class="metal${k === 6 ? ' big' : ''}" data-way="${i}" data-k="${k}">${cell(i, k)}</div>`).join('')).join('');
const shaders = await Promise.all([...document.querySelectorAll('[data-way="4"]')].map(async d => { const c = d.querySelector('canvas'), k = Number(d.dataset.k), px = Math.round(48 * k * devicePixelRatio); c.width = c.height = px; c.style.cssText = `width:${48 * k}px;height:${48 * k}px;margin:${-24 * k}px`; const s = await R.Shader(c, where); return t => s.draw([{ x: px / 2, y: px / 2, size: k * devicePixelRatio, turn: t, colour: BLUE }]); }));
function angle(u) {
  const t = -135 + 270 * u; $('#deg').textContent = Math.round(t) + '°'; const f = Math.round(u * 127), back = f0 => `${-(f0 % 16) * 48}px ${-Math.floor(f0 / 16) * 48}px`;
  document.querySelectorAll('[data-way="0"] .hand').forEach(g => g.setAttribute('transform', `rotate(${t} 17 17)`));
  document.querySelectorAll('[data-way="1"] .w-frame').forEach(e => { e.style.backgroundPosition = back(64); e.style.transform = `rotate(${t - (-135 + 270 * 64 / 127)}deg)`; });
  document.querySelectorAll('[data-way="2"] .w-frame').forEach(e => { e.style.backgroundPosition = back(f); });
  document.querySelectorAll('[data-way="3"] .r3-knob').forEach(e => R.turn(e, t)); shaders.forEach(d => d(t));
}
$('#angle').oninput = ev => angle(Number(ev.target.value)); angle(0.18);
let going = 0; $('#spin').onchange = ev => { cancelAnimationFrame(going); if (ev.target.checked) { const go = n => { const u = 0.5 - 0.5 * Math.cos(n / 1800); $('#angle').value = u; angle(u); going = requestAnimationFrame(go); }; going = requestAnimationFrame(go); } };

const plates = Object.values(LOOKS); $('#tints').innerHTML = Object.entries(CAPS).map(([n, c], i) => `<div class="r3 r3-plate" style="--plate:${plates[i < 7 ? 0 : i % 5][0]}"><span>${n}</span><div class="w-at r3 is-near">${R.knob(c)}</div><div class="w-at low r3 is-near"><span class="hw-slider hw-sl-v"><span class="hw-sl-cap" style="--p:0;--r3-cap:var(--r3-cap-${c.slice(1)})"></span></span></div></div>`).join('');
document.querySelectorAll('#tints .r3-knob').forEach((k, i) => R.turn(k, -135 + 270 * i / 11));
document.documentElement.dataset.ready = '1';

/** the strip's tops dyed, as the layers' are (its frames are grey there) */
async function stripDyed() {
  const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src; }), [strip, top] = await Promise.all([load(where('knob-strip')), load(getComputedStyle($('#new .r3')).getPropertyValue('--r3-top-1f5fcc').slice(4, -1).replace(/"/g, ''))]);
  const c = document.createElement('canvas'); c.width = strip.width; c.height = strip.height; const g = c.getContext('2d'); g.drawImage(strip, 0, 0); g.imageSmoothingQuality = 'high'; for (let i = 0; i < 128; ++i) g.drawImage(top, (i % 16) * 96 + 36, Math.floor(i / 16) * 96 + 36, 24, 24);
  return new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b))));
}
/** N knobs all turning, one way: ?bench=svg|strip|layers|shader&n=120&zoom=1 */
async function bench(way, n) {
  const k = Number(ask.get('zoom')) || 1, cols = 20; document.body.innerHTML = `<div id="b" class="r3${k * devicePixelRatio > 4 ? ' is-near' : ''}" style="position:relative;width:${cols * 48 * k}px;height:${Math.ceil(n / cols) * 48 * k}px;background:#dfe3e6;overflow:hidden"></div>`;
  const box = $('#b'), at = i => [(i % cols + 0.5) * 48 * k, (Math.floor(i / cols) + 0.5) * 48 * k]; let set;
  if (way === 'shader') { const c = document.createElement('canvas'); c.width = cols * 48 * k * devicePixelRatio; c.height = Math.ceil(n / cols) * 48 * k * devicePixelRatio; c.style.cssText = 'width:100%;height:100%'; box.append(c); const s = await R.Shader(c, where); set = f => s.draw(Array.from({ length: n }, (_, i) => ({ x: at(i)[0] * devicePixelRatio, y: at(i)[1] * devicePixelRatio, size: k * devicePixelRatio, turn: f(i), colour: BLUE }))); }
  else {
    box.innerHTML = Array.from({ length: n }, (_, i) => `<div class="w-at" style="left:${at(i)[0]}px;top:${at(i)[1]}px;transform:scale(${k})">${way === 'layers' ? R.knob(JOBS[0]) : way === 'svg' ? `<svg class="w-svg" viewBox="0 0 34 34"><circle cx="17" cy="17" r="10" fill="#17191d" stroke="#000"/><path class="arc" stroke="#1f5fcc" stroke-width="2" fill="none"/><g class="hand"><path d="M17,12V7.5" stroke="#fff" stroke-width="2"/></g><circle cx="17" cy="17" r="5.6" fill="#1f5fcc"/></svg>` : `<div class="w-whole w-frame" style="background-image:url(${where('knob-strip')});background-size:768px 384px"></div>`}</div>`).join('');
    const el = [...box.children].map(e => e.firstElementChild);
    set = f => el.forEach((e, i) => { const t = f(i); if (way === 'layers') R.turn(e, t); else if (way === 'svg') { e.querySelector('.hand').setAttribute('transform', `rotate(${t.toFixed(1)} 17 17)`); e.querySelector('.arc').setAttribute('d', `M7.45,26.55A13.5,13.5 0 ${t > 45 ? 1 : 0} 1 ${(17 + 13.5 * Math.sin(t * Math.PI / 180)).toFixed(2)},${(17 - 13.5 * Math.cos(t * Math.PI / 180)).toFixed(2)}`); } else { const q = Math.round((t + 135) / 270 * 127); e.style.backgroundPosition = `${-(q % 16) * 48}px ${-Math.floor(q / 16) * 48}px`; } });
  }
  const gaps = []; let last = 0; const still = ask.has('still');
  const go = now => { if (last) gaps.push(now - last); last = now; if (!still) set(i => 134 * Math.sin(now / 700 + i * 0.4)); requestAnimationFrame(go); }; set(i => i * 2 - 100); requestAnimationFrame(go);
  window.BENCH = { gaps }; document.documentElement.dataset.ready = '1';
}
})();
