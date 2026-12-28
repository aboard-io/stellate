// Check the space the CSS gives eight notes, without a browser.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync('ui/table/table.css', 'utf8');
const keys = css.match(/\.tb-keys\s*\{([^}]+)\}/)[1];
const gap = Number(keys.match(/gap:\s*(\d+)px/)[1]);
const min = Number(keys.match(/minmax\((\d+)px/)[1]);
assert(min >= 44);
for (const width of [390, 320]) {
  const available = width - 16; // .tt padding
  const columns = keys.includes('auto-fit') ? Math.min(8, Math.floor((available + gap) / (min + gap))) : 8;
  const size = (available - (columns - 1) * gap) / columns;
  assert(size >= 44, width + 'px gives each note ' + size + 'px');
}
assert.match(css, /\.pl\.tb button:not\(\.tt-stop, \.tt-span\)\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px/);
assert.match(css, /\.tb \.pl-seg\s*\{[^}]*flex-wrap: wrap/);

// A socket and the turn handle can project to the same point under the zoom buttons.
const window = { S88L10n: {} };
vm.runInNewContext(readFileSync('ui/table/page.js', 'utf8'), { window });
const place = window.S88Table.targets(374, 470, { offsetLeft: 168, offsetTop: 12,
  offsetWidth: 194, offsetHeight: 44 });
const spots = Array.from({ length: 3 }, () => place(290, 35));
for (const [i, [x, y]] of spots.entries()) {
  assert(x >= 22 && x <= 352 && y >= 22 && y <= 448);
  assert(y >= 78 || x <= 146);
  for (const [a, b] of spots.slice(0, i)) assert(Math.abs(a - x) >= 44 || Math.abs(b - y) >= 44);
}
// Two things out of sight in one direction: neither's name lies over the other or its dot (a name stands towards the middle).
for (const x of [30, 170, 200, 350]) {
  const put = window.S88Table.targets(374, 470, null), NAME = 78, box = ([a, b]) => a > 187 ? [a - NAME - 22, a + 22, b] : [a - 22, a + NAME + 22, b];
  const [p, q] = [put(x, 300, NAME), put(x, 300, NAME)].map(box);
  assert(Math.abs(p[2] - q[2]) >= 44 || p[1] <= q[0] || q[1] <= p[0], `at ${x} one name lies over another`);
}
