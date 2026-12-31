// Regression: augmentation dots on second-interval dotted chords must not collide at identical (x, y).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
for (const f of ['note-score', 'score-marks']) require('../ui/os/doc/' + f + '.js');
const MX = require('../ui/os/doc/musicxml.js');
/** @type {{ console: Console; Math: Math; JSON: JSON; Map: MapConstructor; Set: SetConstructor; Array: ArrayConstructor; Object: ObjectConstructor; Number: NumberConstructor; String: StringConstructor; Boolean: BooleanConstructor; RegExp: RegExpConstructor; S88Score: unknown; S88ScoreMarks: unknown; S88MusicXml: unknown; window?: unknown; globalThis?: unknown; S88ScoreEngrave?: { engrave(doc: unknown, opts?: unknown): { svg: string } | null } }} */
const ctx = {
  console, Math, JSON, Map, Set, Array, Object, Number, String, Boolean, RegExp,
  S88Score: Reflect.get(globalThis, 'S88Score'),
  S88ScoreMarks: Reflect.get(globalThis, 'S88ScoreMarks'),
  S88MusicXml: MX,
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../ui/os/doc/score-engrave.js', import.meta.url), 'utf8'), ctx, { filename: 'ui/os/doc/score-engrave.js' });

const Eng = ctx.S88ScoreEngrave;
assert.ok(Eng && typeof Eng.engrave === 'function', 'S88ScoreEngrave.engrave loaded');
const doc = {
  name: 'DottedSeconds',
  bars: [{ num: 4, den: 4, fifths: 0 }],
  parts: [{
    id: 'P1', name: 'Piano', staves: 1,
    events: [
      // E4 (line 1) + F4 (space 1): dotted quarter chord
      { t: 0, d: 1.5, n: 64, vc: 1 },
      { t: 0, d: 1.5, n: 65, vc: 1 },
      // B4 (line 3) + C5 (space 3): dotted quarter chord
      { t: 2, d: 1.5, n: 71, vc: 1 },
      { t: 2, d: 1.5, n: 72, vc: 1 },
    ],
  }],
};

const res = Eng.engrave(doc, { space: 6, wrapWidth: 600 });
assert.ok(res && res.svg, 'engraver produced SVG');

// Extract augmentationDot <use href="#...-augmentationDot" transform="translate(x y) ..."/> positions per chord beat
const dotUses = [...res.svg.matchAll(/data-beat="([^"]+)"[^>]*>[\s\S]*?<\/g>/g)].flatMap(m => {
  const beat = m[1] || '';
  return [...m[0].matchAll(/<use[^>]*href="#[^"]*-augmentationDot"[^>]*transform="translate\(([^\s)]+)\s+([^\s)]+)\)/g)]
    .map(u => ({ beat, x: Number(u[1]), y: Number(u[2]) }));
});

assert.equal(dotUses.length, 4, 'expected 4 augmentation dots across two 2-note dotted chords');
for (let i = 0; i < dotUses.length; i++) {
  for (let j = i + 1; j < dotUses.length; j++) {
    const a = dotUses[i], b = dotUses[j];
    assert.ok(a && b);
    const overlaps = Math.abs(a.x - b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5;
    assert.ok(!overlaps, `augmentation dots overlap at beat ${a.beat}: (${a.x}, ${a.y}) vs (${b.x}, ${b.y})`);
  }
}
console.log('ok   notation-dot-collision');
