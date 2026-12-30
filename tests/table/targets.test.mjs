// Check 44 px minimum target sizes in the Room HUD CSS and S88Table.targets spacing.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('ui/room/hud/hud.css', 'utf8');
assert.match(css, /\.rh-sign\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/);
assert.match(css, /\.rh-root \.tb-tray button\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px/);
assert.match(css, /\.rh-root \.tt-lift\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px/);

assert.match(css, /\.instrument-name\s*\{[^}]*padding:\s*3px 6px/);
assert.match(css, /\.instrument-name[^{}]*svg\s*\{[^}]*width:\s*24px/);
assert.match(css, /\.rh-object-name\s*\{[^}]*cursor:\s*default/);

// Non-overlapping 44 px targets stay clear of reserved boxes.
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
// Two things out of sight in one direction: neither's name lies over the other or its dot.
for (const x of [30, 170, 200, 350]) {
  const put = window.S88Table.targets(374, 470, null), NAME = 78;
  const box = ([a, b]) => (a > 187 ? [a - NAME - 22, a + 22, b] : [a - 22, a + NAME + 22, b]);
  const [p, q] = [put(x, 300, NAME), put(x, 300, NAME)].map(box);
  assert(Math.abs(p[2] - q[2]) >= 44 || p[1] <= q[0] || q[1] <= p[0], `at ${x} one name lies over another`);
}
