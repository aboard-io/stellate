// Let the actual card grid lay out the lines, including a fixed two-line filter.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { glass } from './glass.mjs';

for (const mod of [6, 7.5]) {
  const g = glass(['ui/kit/plain.js', 'ui/daw-grid.js'], {
    S88Controls: { gather: list => list }, S88L10n: { t: k => k }, innerHeight: 800,
    getComputedStyle: () => ({ paddingLeft: '0', paddingRight: '0', paddingTop: '0', paddingBottom: '0', getPropertyValue: (/** @type {string} */ key) => key === '--mod' ? mod + 'px' : '' })
  });
  const { h } = g.win.S88Plain, grid = g.win.S88DawGrid({ U: { open: new Set() } });
  const strip = units => {
    const e = h('div', { class: 'rg-strip' });
    e.units = units; e.rise = n => e.style.setProperty('--rise', n); e.rise(units || 1);
    return e;
  };
  const lay = (list, room) => {
    const body = Object.assign(h('div'), { clientWidth: 1200, clientHeight: room + 66 });
    grid.lay(body, [{ id: 'sound', name: 'Sound', sections: [{ list }] }]);
    return body.querySelector('.rg-pile');
  };
  const knob = () => h('div', { class: 'rg' });
  const env = strip(), filter = strip(2), pile = lay([knob(), filter, env, knob()], 27 * mod);
  assert.equal(pile.children.length, 4, 'nothing hidden behind More');
  assert.equal(pile.across, 4);
  assert.equal(+filter.style.getPropertyValue('--rise'), 2);
  assert.equal(+env.style.getPropertyValue('--rise'), 3);
  const six = lay(Array.from({ length: 6 }, knob), 285);
  assert.ok(six.rows * mod * 7 - mod <= 285);
  assert.equal(six.across, mod === 6 ? 2 : 4);
}
console.log('ok   flexible shapes fit without adding columns at both grid sizes');

// No hit testing in glass. Check the stacking rule and the scope of the phone rules.
const css = file => readFileSync(new URL('../../ui/' + file + '.css', import.meta.url), 'utf8');
assert.match(css('kit/plain'), /\.rg-strip\.tall > [^{]*\.sb-head[^{]*\{[^}]*z-index:\s*[1-9]/);
assert.doesNotMatch(css('kit/shape-box'), /\.slim > \.sb-strip\s+\.rg-name\s*\{[^}]*row-reverse/);
assert.match(css('daw'), /\.g-mod\.deep > \.g-sec\s*\{[^}]*overflow-x:\s*auto/);
console.log('ok   tall strip headers stack above handles and wide sections scroll');
