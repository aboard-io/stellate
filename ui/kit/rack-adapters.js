// WHERE CORDS GO IN (docs/RACKS.md, "Several cords in one jack"): the boot each cord comes out of, and the adapter that stands between a
// jack and the cords when there are several. An adapter is of the jack's own world: banana plugs stand on each other; two
// others share a moulded Y; three or four a round hub; more a mult the size of a power strip. OUT, fed from one mono cord, wears a
// Y that takes it to both sides. It is drawn from the patch alone: nothing of it is kept, and pulling a cord changes what it is.
//
//   A.cord(a, b)            a cord's curve: {d, at(t), arrow}
//   A.boot(cord, end)       the boot at its START (0) or END (1), as markup
//   A.hub(o)                {kind: 'stack' | 'y' | 'hub' | 'strip' | 'both', at: the jack, to: OUT's other jack, n, spot: its middle, room: {w, h}, color}
//                           as {svg, box: [x, y, w, h], ends: [{x, y}]}: ends, where each cord goes in
(function (root) {
'use strict';
const f = v => (Math.round(v * 10) / 10).toString(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), T = () => root.S88Type;
function cord(a, b) {
  const far = Math.hypot(b.x - a.x, b.y - a.y), sag = Math.min(90, 18 + far * 0.16), bow = far > 26 ? clamp(1 - Math.abs(b.x - a.x) / 44, 0, 1) * Math.min(46, 16 + far * 0.24) : 0, c = { x: a.x + (b.x - a.x) * 0.2 + bow, y: a.y + sag * (bow ? 0.6 : 1) }, e = { x: a.x + (b.x - a.x) * 0.8 + bow, y: b.y + sag * (bow ? 0.6 : 1) }; // (one straight under the other bows out, clear of the jacks between)
  const at = t => { const u = 1 - t, q = k => u * u * u * a[k] + 3 * u * u * t * c[k] + 3 * u * t * t * e[k] + t * t * t * b[k]; return { x: q('x'), y: q('y') }; }, p = at(0.62), q = at(0.6);
  return { d: `M${f(a.x)},${f(a.y)}C${f(c.x)},${f(c.y)} ${f(e.x)},${f(e.y)} ${f(b.x)},${f(b.y)}`, at, far, arrow: `translate(${f(p.x)},${f(p.y)}) rotate(${(Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI).toFixed(0)})` };
}
const LONG = 19, FAT = 5.4, THIN = 2.1;
/** along the cord from its end: a round shoulder over the plug, narrowing to the cord's own width, with three ribs */
function boot(c, end) {
  const pts = [], to = t => c.at(end ? 1 - t : t); let last = to(0), run = 0; pts.push({ ...last, s: 0 });
  for (let t = 0.004; t < 0.5 && run < LONG; t += 0.004) { const p = to(t), d = Math.hypot(p.x - last.x, p.y - last.y); run += d; last = p; if (run - pts[pts.length - 1].s > 1.2 || run >= LONG) pts.push({ ...p, s: run }); }
  if (pts.length < 3) return ''; const all = run, wide = s => { const u = clamp((s - 3) / (all - 3), 0, 1); return FAT + (THIN - FAT) * (u * u * (3 - 2 * u) * 0.55 + u * 0.45); };
  const side = (i, k) => { const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = wide(p.s) * k; return f(p.x - dy / l * w) + ',' + f(p.y + dx / l * w); };
  const left = pts.map((_, i) => side(i, 1)), right = pts.map((_, i) => side(i, -1)).reverse(), rib = [0.36, 0.54, 0.7].map(u => { const i = pts.findIndex(p => p.s >= u * all); return `M${side(i, 0.95)}L${side(i, -0.95)}`; }).join('');
  // (the lit side is the one nearer the top left)
  const p0 = side(1, 1).split(',').map(Number), p1 = side(1, -1).split(',').map(Number), k = p0[0] + p0[1] < p1[0] + p1[1] ? 0.5 : -0.5, lit = pts.slice(1, -2).map((_, i) => side(i + 1, k));
  return `<path class="rk-boot" d="M${left.join('L')}A${THIN},${THIN} 0 0 0 ${right.join('L')}A${FAT},${FAT} 0 0 0 ${left[0]}Z"/><path class="rk-ribs" d="${rib}"/>${lit.length > 1 ? `<path class="rk-lit" d="M${lit.join('L')}"/>` : ''}`;
}

/** a lead from the jack to the adapter, a boot at the jack's end */
const lead = (a, b, bend = 0) => { const y = Math.max(a.y, b.y) + bend, d = bend ? `M${f(a.x)},${f(a.y)}C${f(a.x)},${f(y)} ${f(b.x)},${f(y)} ${f(b.x)},${f(b.y)}` : `M${f(a.x)},${f(a.y)}L${f(b.x)},${f(b.y)}`; return `<path class="ad-lead" d="${d}"/><path class="ad-lead is-top" d="${d}"/><path class="ad-shine" d="${d}" transform="translate(-0.7 -0.7)"/>`; };
const plug = p => `<circle class="ad-body" cx="${f(p.x)}" cy="${f(p.y)}" r="6.4"/><circle class="ad-edge" cx="${f(p.x)}" cy="${f(p.y)}" r="4.6"/>`;
const socket = p => `<circle class="ad-nut" cx="${f(p.x)}" cy="${f(p.y)}" r="5.6"/><circle class="ad-hole" cx="${f(p.x)}" cy="${f(p.y)}" r="2.7"/>`;
const says = (t, x, y, size, ink) => `<path class="ad-say${ink ? ' is-ink' : ''}" d="${T().draw(t, { x, y, size, track: 0.2, anchor: 'middle' }).d}"/>`;
const block = (x, y, w, h, r) => `<rect class="ad-fall" x="${f(x + 2)}" y="${f(y + 4)}" width="${f(w)}" height="${f(h)}" rx="${r}"/><rect class="ad-body" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}"/><rect class="ad-edge" x="${f(x + 1.4)}" y="${f(y + 1.4)}" width="${f(w - 2.8)}" height="${f(h - 2.8)}" rx="${f(r - 1.2)}"/>`;
const SIZE = { y: () => [32, 27], hub: () => [44, 44], strip: n => [Math.max(4, Math.ceil(n / 2)) * 15 + 20, 48], both: () => [32, 24] };
/** the nearest place for a W by H body, under the jack or over it, that covers least of what is there */
function clear(at, w, h, full, held) {
  let best = null, least = 1e9;
  for (const d of [20, 32, 46, 62]) for (const up of [1, -1]) for (const dx of [0, -16, 16, -34, 34, -52, 52]) { const c = held({ x: at.x + dx, y: at.y + up * (d + h / 2) }); if (Math.abs(c.y - at.y) < h / 2 + 10) continue;
    let bad = d * 0.09 + Math.abs(dx) * 0.07 + (up < 0 ? 1 : 0); for (const q of full) { const a = Math.min(c.x + w / 2, q.x + q.w) - Math.max(c.x - w / 2, q.x), b = Math.min(c.y + h / 2, q.y + q.h) - Math.max(c.y - h / 2, q.y); if (a > 0 && b > 0) bad += q.bad * Math.min(1, 0.35 + a * b / (q.w * q.h || 1)); }
    if (bad < least) { least = bad; best = c; } }
  return best || { x: at.x, y: at.y + 24 + h / 2 };
}
/** which adapter N cords need in a jack of a family */
const kindOf = (n, banana) => (banana && n <= 4 ? 'stack' : n === 2 ? 'y' : n <= 4 ? 'hub' : 'strip');
function hub(o) {
  const { at, n } = o, ends = []; let s = '';
  if (o.kind === 'stack') { // (seen from the front, each plug a little up and to the side of the one it stands on)
    for (let i = 0; i < n; ++i) { const p = { x: at.x + i * 3.4, y: at.y - i * 5.2 }; ends.push(p); s += `<circle class="ad-fall" cx="${f(p.x + 1.5)}" cy="${f(p.y + 3.5)}" r="8.4"/><circle class="ad-stack" cx="${f(p.x)}" cy="${f(p.y)}" r="8.2" fill="${o.colors[i]}"/><circle class="ad-ring" cx="${f(p.x)}" cy="${f(p.y)}" r="6.3"/><circle class="ad-hole" cx="${f(p.x)}" cy="${f(p.y)}" r="2.3"/>`; }
    return { svg: `<g class="rk-ad is-stack">${s}</g>`, box: null, ends };
  }
  const [w, h] = SIZE[o.kind](n), held = p => ({ x: clamp(p.x, w / 2 + 6, o.room.w - w / 2 - 6), y: clamp(p.y, h / 2 + 6, o.room.h - h / 2 - 6) }), c = held(o.spot || (o.kind === 'both' ? { x: (at.x + o.to.x) / 2, y: at.y + (Math.abs(o.to.y - at.y) > 20 ? (o.to.y - at.y) / 2 : 38) } : clear(at, w, h, o.full || [], held))), under = c.y > at.y, x = c.x - w / 2, y = c.y - h / 2, neck = { x: c.x, y: under ? y + 2 : y + h - 2 };
  if (o.kind === 'both') { const l = { x: c.x - 7, y: neck.y }, r = { x: c.x + 7, y: neck.y }, [p, q] = at.x <= o.to.x ? [at, o.to] : [o.to, at]; s += lead(p, l, 0) + lead(q, r, 0) + plug(p) + plug(q) + block(x, y, w, h, 6); const e = { x: c.x, y: c.y + 2.5 }; ends.push(e); s += socket(e) + says('L+R', c.x, y + 7, 4); }
  else { s += lead(at, neck) + plug(at) + (o.to ? lead(o.to, neck) + plug(o.to) : '');
    if (o.kind === 'y') { const d = `M${f(c.x - 4)},${f(under ? y : y + h)}h8L${f(x + w)},${f(under ? y + 10 : y + h - 10)}V${f(under ? y + h - 5 : y + 5)}q0,${under ? 5 : -5} -5,${under ? 5 : -5}H${f(x + 5)}q-5,0 -5,${under ? -5 : 5}V${f(under ? y + 10 : y + h - 10)}Z`; s += `<path class="ad-fall" d="${d}" transform="translate(2 4)"/><path class="ad-body" d="${d}"/>`; for (const k of [-1, 1]) ends.push({ x: c.x + k * 7.6, y: c.y + (under ? 4.5 : -4.5) }); }
    if (o.kind === 'hub') { s += `<circle class="ad-fall" cx="${f(c.x + 2)}" cy="${f(c.y + 4)}" r="22"/><circle class="ad-body" cx="${f(c.x)}" cy="${f(c.y)}" r="22"/><circle class="ad-edge" cx="${f(c.x)}" cy="${f(c.y)}" r="20.4"/>`; for (let i = 0; i < 4; ++i) { const a = (i * 90 + 45) * Math.PI / 180; ends.push({ x: c.x + Math.cos(a) * 13, y: c.y + Math.sin(a) * 13 }); } s += `<circle class="ad-lamp" cx="${f(c.x)}" cy="${f(c.y)}" r="1.8"/>`; }
    if (o.kind === 'strip') { s += block(x, y, w, h, 5); const m = Math.max(4, Math.ceil(n / 2)); for (let r = 0; r < 2; ++r) for (let i = 0; i < m; ++i) ends.push({ x: x + 17.5 + i * 15, y: y + 9 + r * 30 }); s += `<rect class="ad-tape" x="${f(c.x - 21)}" y="${f(c.y - 6)}" width="42" height="11" transform="rotate(-2 ${f(c.x)} ${f(c.y)})"/>` + says('MULT', c.x, c.y + 2.3, 5.4, true) + [x + 5, x + w - 5].map(q => `<circle class="ad-nut" cx="${f(q)}" cy="${f(c.y)}" r="2.1"/>`).join(''); }
    s += ends.map(socket).join(''); }
  return { svg: `<g class="rk-ad is-${o.kind}">${s}</g>`, box: [x, y, w, h], ends };
}
root.S88RackAdapters = { cord, boot, hub, kindOf };
})(typeof window !== 'undefined' ? window : globalThis);
