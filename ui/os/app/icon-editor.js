// Button artwork is a personal setting. Each native size has its own draft
// and undo stack. Only APPLY changes the buttons outside the editor.
(function () {
'use strict';
const C = window.S88C, Host = window.S88Host, R = window.S88Raster;
const E = window.S88App.iconEditor = /** @type {IconEditor} */ ({
  names: [], current: null, ink: 'ink', tool: 'DRAW', sizes: () => [], source: () => [], install: () => {},
  saved: d => installed.get(d.name + '/' + d.n) || d.base, open, traced, load,
});
const key = 's88.icons.v1';
const store = (() => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch (_) { return null; } })();
const drafts = /** @type {Map<string, IconDraft>} */ (new Map());
const installed = /** @type {Map<string, string[]>} */ (new Map());
const valid = (/** @type {string} */ c) => typeof c === 'string' && /^(?:\.|ink|accent|#[0-9a-fA-F]{6})$/.test(c);
const same = (/** @type {string[]} */ a, /** @type {string[]} */ b) => a.length === b.length && a.every((c, i) => c === b[i]);
function load() {
  try {
    const data = JSON.parse(store?.getItem(key) || '{}');
    for (const [id, px] of Object.entries(data)) {
      const [name, raw] = id.split('/'), n = Number(raw);
      if (id !== name + '/' + n || !E.sizes(name).includes(n) || !Array.isArray(px) || px.length !== n*n || !px.every(valid) || px.every(c => c === ".")) continue;
      installed.set(id, px); E.install(name, n, px);
    }
  } catch (_) { /* Unavailable storage leaves the built-in artwork in place. */ }
};
/** @param {string} name @param {number} [size] */
function open(name, size) {
  const sizes = E.sizes(name), n = size || sizes[0];
  if (!sizes.includes(n)) return;
  const id = name + '/' + n;
  if (!drafts.has(id)) {
    const base = E.source(name, n);
    drafts.set(id, { name, n, base, pixels: installed.get(id) || base, back: [], forward: [] });
  }
  E.current = drafts.get(id) || null;
};
/** @param {IconDraft} d @param {string[]} pixels */
function change(d, pixels) {
  if (same(d.pixels, pixels)) return;
  d.back.push(d.pixels); if (d.back.length > 48) d.back.shift();
  d.forward.length = 0; d.pixels = pixels;
}
// Paint's raster walks a continuous stroke. Flood uses a two-colour mask so
// even packed icons with many shades keep every original pixel exactly.
/** @param {IconDraft} d @param {number[][]} pts @param {string} tool @param {string} ink */
function traced(d, pts, tool, ink) {
  const p = d.pixels.slice(), n = d.n;
  if (!pts.length || !valid(ink)) return p;
  const [x, y] = pts[0];
  if (tool === 'FILL') {
    const from = p[y*n+x], bm = R.make(n, n);
    p.forEach((c, i) => { if (c !== from) bm.px[i] = 1; });
    R.flood(bm, x, y, 2);
    bm.px.forEach((v, i) => { if (v === 2) p[i] = ink; });
  } else {
    const path = tool === 'LINE' ? [pts[0], pts[pts.length-1]] : pts;
    path.forEach(([u,v], k) => {
      const [a,b] = path[k-1] || path[k];
      R.walk(a, b, u, v, (i, j) => { p[j*n+i] = ink; });
    });
  }
  return p;
};
const active = () => !!E.current;
const needs = () => active() ? null : /** @type {[string, object]} */ (['icon.edit', { name: 'play' }]);
const tools = ['DRAW', 'LINE', 'FILL', 'PICK'];
const actions = ['UNDO', 'REDO', 'FLIP', 'TURN', 'CLEAR', 'ORIGINAL', 'REVERT', 'APPLY', 'DONE'];
const tips = ['Undo an icon edit', 'Redo an icon edit', 'Flip left to right', 'Turn a quarter clockwise', 'Make the whole icon transparent', 'Preview the factory drawing. Apply to restore it.', 'Return to your last applied drawing', 'Use this size on this device', 'Return to the icon list. Unapplied edits stay here for this session.'];
C.defs('help', [
  { id: 'icon.edit', args: { name: 'str', size: 'int?' }, label: 'EDIT ICON', icon: 'pencil', tip: 'Draw this icon and try it on a button',
    when: (c,a) => E.sizes(a.name).includes(a.size ?? E.sizes(a.name)[0]), gen: () => ({ name: 'play' }),
    run: (c,a) => { if (window.S88State.U.page !== 'help' || window.S88State.U.help.ch !== 'icons') C.exec('help.open', { ch: 'icons', cmd: '' });
      E.open(a.name, a.size); } },
  { id: 'icon.tool', args: { tool: 'str' }, label: 'ICON TOOL', noIcon: 'a choice', tip: (c,a) => ({ DRAW: 'Draw freehand', LINE: 'Drag a straight line', FILL: 'Fill a connected area', PICK: 'Pick a colour from the drawing' }[String(a.tool)] || 'Choose a drawing tool'),
    on: (c,a) => a.tool === E.tool, when: (c,a) => active() && tools.includes(a.tool), needs, gen: (c,r) => ({ tool: tools[Math.floor(r()*4)] }),
    run: (c,a) => { E.tool = a.tool; } },
  { id: 'icon.ink', args: { colour: 'str' }, label: 'ICON COLOUR', noIcon: 'a swatch', tip: (c,a) => a.colour === '.' ? 'Erase to transparency' : a.colour === 'ink' ? 'Follow the button lettering' : a.colour === 'accent' ? 'Follow the button accent' : 'Paint with ' + (a.colour || 'this colour'),
    when: (c,a) => active() && valid(a.colour), needs, gen: () => ({ colour: 'ink' }),
    run: (c,a) => { E.ink = a.colour; if (E.tool === 'PICK') E.tool = 'DRAW'; } },
  { id: 'icon.stroke', args: { pts: 'list', erase: 'bool?' }, label: 'DRAW ICON', icon: 'pencil', tip: 'Draw on the grid. Right-click to erase.',
    when: active, needs, gen: () => ({ pts: [[1, 1]] }),
    run: (c,a) => {
      const d = E.current; if (!d || !a.pts.length || !a.pts.every((/** @type {unknown} */ p) => Array.isArray(p) && p.length === 2 && p.every(v => Number.isInteger(v) && v >= 0 && v < d.n))) return;
      if (E.tool === 'PICK') { const [x,y] = a.pts[0]; E.ink = d.pixels[y*d.n+x]; E.tool = 'DRAW'; return; }
      change(d, E.traced(d, a.pts, E.tool, a.erase ? '.' : E.ink));
    } },
  { id: 'icon.action', args: { action: 'str' }, label: (c,a) => a.action || 'ICON EDIT', noIcon: 'an editor action', tip: (c,a) => tips[actions.indexOf(a.action)] || 'Edit this icon',
    needs, gen: () => ({ action: 'FLIP' }),
    when: (c,a) => {
      const d = E.current; if (!d || !actions.includes(a.action)) return false;
      if (a.action === 'UNDO') return !!d.back.length;
      if (a.action === 'REDO') return !!d.forward.length;
      if (a.action === 'APPLY' && d.pixels.every(c => c === '.')) return false;
      if (a.action === 'REVERT' || a.action === 'APPLY') return !same(d.pixels, E.saved(d));
      return true;
    },
    run: (c,a) => {
      const d = E.current; if (!d) return;
      const n = d.n, p = d.pixels;
      switch (a.action) {
        case 'DONE': E.current = null; break;
        case 'UNDO': d.forward.push(p); d.pixels = d.back.pop() || p; break;
        case 'REDO': d.back.push(p); d.pixels = d.forward.pop() || p; break;
        case 'FLIP': change(d, p.map((_,i) => p[i + n - 1 - 2*(i%n)])); break;
        case 'TURN': change(d, p.map((_,i) => p[(n-1-i%n)*n + Math.floor(i/n)])); break;
        case 'CLEAR': change(d, p.map(() => '.')); break;
        case 'ORIGINAL': change(d, d.base); break;
        case 'REVERT': change(d, E.saved(d)); break;
        case 'APPLY': {
          const id = d.name + '/' + n, reset = same(p, d.base);
          if (reset) installed.delete(id); else installed.set(id, p);
          E.install(d.name, n, reset ? null : p);
          if (store) try { store.setItem(key, JSON.stringify(Object.fromEntries(installed))); Host.say(reset ? 'Original icon restored' : 'Icon saved on this device'); return; } catch (_) { /* session only */ }
          Host.say('Icon changed for this session');
        }
      }
    } },
]);
})();
