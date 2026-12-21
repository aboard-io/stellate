// Focused test for Phase 5 ABC 2.2 bidirectional notation engine & SMuFL vector engraver (ui/os/music/abc.js)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = { console, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Set, Map, parseInt, parseFloat, isNaN, isFinite };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/os/music/abc.js'), 'utf8'), ctx, { filename: 'ui/os/music/abc.js' });
const Abc = ctx.S88Abc;

let passed = 0;
function test(name, fn) {
  fn();
  console.log('ok ', name);
  passed++;
}

test('patternToAbc -> abcToPattern round-trip for melody with accidentals and lyrics', () => {
  const pat = {
    name: 'Starlight',
    len: 16,
    notes: [
      { s: 0, n: 60, l: 4, v: 96, w: 'star' },
      { s: 4, n: 64, l: 4, v: 96, w: 'light' },
      { s: 8, n: 66, l: 2, v: 96, w: 'bright' }, // F#4 accidental in C major
      { s: 10, n: 67, l: 2, v: 96, w: 'now' },
      { s: 12, n: 72, l: 4, v: 96, w: 'shine' },
    ],
  };
  const abc = Abc.patternToAbc(pat, { bpm: 112, key: 0 });
  assert.ok(abc.includes('T:Starlight'));
  assert.ok(abc.includes('Q:1/4=112'));
  assert.ok(abc.includes('K:C'));
  assert.ok(abc.includes('^F'), 'F#4 should emit explicit sharp in C major');
  assert.ok(abc.includes('w: star light bright now shine'));

  const back = Abc.abcToPattern(abc);
  assert.equal(back.bpm, 112);
  assert.equal(back.notes.length, pat.notes.length);
  for (let i = 0; i < pat.notes.length; i++) {
    assert.equal(back.notes[i].s, pat.notes[i].s);
    assert.equal(back.notes[i].n, pat.notes[i].n);
    assert.equal(back.notes[i].l, pat.notes[i].l);
    assert.equal(back.notes[i].w, pat.notes[i].w);
  }
});

test('polyphonic chords, rests, and key signatures (G major, Bb major)', () => {
  const pat = {
    name: 'Chords',
    len: 16,
    notes: [
      { s: 0, n: 62, l: 4 }, { s: 0, n: 66, l: 4 }, { s: 0, n: 69, l: 4 }, // D major triad in G major (F# is in key sig!)
      { s: 8, n: 67, l: 8 }, { s: 8, n: 71, l: 8 },
    ],
  };
  const abc = Abc.patternToAbc(pat, { key: 'G', bpm: 120 });
  assert.ok(abc.includes('K:G'));
  assert.ok(abc.includes('[DFA]4'), 'F#4 should use key sig without redundant ^ in G major');
  assert.ok(abc.includes('z4'), 'rest between beat 2 and beat 3');
  const back = Abc.abcToPattern(abc);
  assert.equal(back.notes.length, 5);
  assert.equal(JSON.stringify(back.notes.map(x => [x.s, x.n, x.l])), JSON.stringify([
    [0, 62, 4], [0, 66, 4], [0, 69, 4], [8, 67, 8], [8, 71, 8],
  ]));
});

test('bass clef auto-selection for low melodies and ties across barlines', () => {
  const pat = {
    name: 'Bassline',
    len: 32,
    notes: [
      { s: 0, n: 40, l: 8 },
      { s: 8, n: 43, l: 12 }, // crosses bar 1 -> bar 2
      { s: 24, n: 45, l: 8 },
    ],
  };
  const abc = Abc.patternToAbc(pat, { key: 'Am' });
  assert.ok(abc.includes('clef=bass'));
  const back = Abc.abcToPattern('X:1\nM:4/4\nL:1/16\nK:Am clef=bass\nE,8 G,8- | G,4 z4 A,8 |]');
  assert.equal(back.clef, 'bass');
  assert.equal(back.notes[1].l, 12, 'tied notes across barline should merge duration');
});

test('engrave generates valid SMuFL-proportioned SVG, clickable hit-boxes, beams, and stepToX', () => {
  const pat = {
    name: 'Beamed',
    len: 16,
    notes: [
      { s: 0, n: 60, l: 2, w: 'do' },
      { s: 2, n: 62, l: 2, w: 're' },
      { s: 4, n: 64, l: 2, w: 'mi' },
      { s: 6, n: 65, l: 2, w: 'fa' },
      { s: 8, n: 67, l: 4, w: 'sol' },
      { s: 12, n: 72, l: 4, w: 'do' },
    ],
  };
  const res = Abc.engrave(pat, { width: 800, height: 180, key: 'C', playStep: 4 });
  assert.ok(res.svg.startsWith('<svg ') && res.svg.endsWith('</svg>'));
  assert.ok(res.svg.includes('<path '), 'should include vector clef path');
  assert.ok(res.svg.includes('<ellipse '), 'should include tilted elliptical noteheads');
  assert.ok(res.svg.includes('stroke-width="3.2"'), 'consecutive 8th notes should be beamed');
  assert.equal(res.hits.length, 6, 'every note should have a clickable hit box');
  assert.ok(res.hits[0].cx < res.hits[5].cx, 'notes progress left-to-right');
  const pos = res.stepToX(4);
  assert.ok(pos && pos.x > 0 && pos.botY > pos.topY, 'stepToX should map playhead step to staff coords');
});

test('renderAbc2Svg delegates to window.abc2svg when loaded and falls back cleanly', () => {
  const fallback = Abc.renderAbc2Svg('X:1\nM:4/4\nL:1/4\nK:C\nC D E F |]', { width: 600 });
  assert.equal(fallback.engine, 'built-in');
  assert.ok(fallback.svg.includes('<svg'));

  // Mock external abc2svg plugin hook
  ctx.abc2svg = {
    Abc: function (user) {
      this.tosvg = () => { user.img_out('<svg viewBox="0 0 100 40"><line x1="0" y1="10" x2="100" y2="10"/></svg>'); };
    },
  };
  const delegated = Abc.renderAbc2Svg('X:1\nK:C\nCDEF|]');
  assert.equal(delegated.engine, 'abc2svg');
  assert.ok(delegated.svg.includes('<svg viewBox="0 0 100 40">'));
  delete ctx.abc2svg;

  // Real vendored ui/vendor/abc2svg-1.js classical engraving check
  const vendorSrc = fs.readFileSync(path.join(ROOT, 'ui/vendor/abc2svg-1.js'), 'utf8');
  vm.runInContext(vendorSrc, ctx);
  const real = Abc.renderAbc2Svg('X:1\nT:Test\nM:4/4\nL:1/16\nK:G\nG4 B4 d4 g4|]', { width: 720 });
  assert.equal(real.engine, 'abc2svg');
  assert.ok(real.svg.includes('<svg') && real.svg.length > 1000, 'vendored abc2svg should produce full classical SVG');
  delete ctx.abc2svg;
});

test('engraveTimelineGutter & engraveTimelineStrip render measure-by-measure abc2svg bars without duplicate id="stdef"', () => {
  const vendorSrc = fs.readFileSync(path.join(ROOT, 'ui/vendor/abc2svg-1.js'), 'utf8');
  vm.runInContext(vendorSrc, ctx);

  const gutter = Abc.engraveTimelineGutter({ width: 54, height: 78, clef: 'treble', key: 'G' });
  assert.ok(gutter.svg.includes('<svg') && !gutter.svg.includes('id="stdef"'));

  const pat = {
    name: 'Theme',
    len: 32,
    notes: [
      { s: 0, n: 67, l: 4, v: 96 },
      { s: 4, n: 71, l: 4, v: 96 },
      { s: 8, n: 74, l: 4, v: 96 },
      { s: 12, n: 79, l: 4, v: 96 },
      { s: 16, n: 76, l: 8, v: 102 },
      { s: 24, n: 74, l: 8, v: 90 },
    ],
  };
  const strip = Abc.engraveTimelineStrip(pat, { bars: 2, barWidth: 112, height: 78, startBar: 0, key: 'G', clef: 'treble' });
  assert.equal(strip.engine, 'abc2svg');
  assert.equal((strip.svg.match(/class="arr-bar-svg/g) || []).length, 2, 'should emit 1 SVG per bar');
  assert.ok(!strip.svg.includes('id="stdef"'), 'inlined staff lines must avoid duplicate id="stdef"');
  assert.ok(strip.svg.includes('data-abs-s0="0"') && strip.svg.includes('data-abs-s0="16"'), 'should tag playhead note rects with absolute step offsets');

  const drumStrip = Abc.engraveTimelineStrip({ len: 16, notes: [{ s: 0, n: 0, l: 2 }, { s: 4, n: 1, l: 2 }, { s: 8, n: 3, l: 2 }] }, { bars: 1, barWidth: 112, height: 78, isDrums: true });
  assert.equal(drumStrip.engine, 'abc2svg');
  assert.equal((drumStrip.svg.match(/class="arr-bar-svg/g) || []).length, 1);

  delete ctx.abc2svg;
});

console.log(`${passed} passed`);
