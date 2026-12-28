// Focused test for Phase 5 ABC 2.2 bidirectional notation engine & SMuFL vector engraver (ui/os/music/abc.js)
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = { console, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Set, Map, parseInt, parseFloat, isNaN, isFinite };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(Object.assign(ctx, { S88L10n }));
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

const vendored = fn => () => { vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/vendor/abc2svg-1.js'), 'utf8'), ctx); try { fn(); } finally { delete ctx.abc2svg; } };
const lit = svg => [...svg.matchAll(/class="score-note" data-s0="(\d+)" data-s1="(\d+)"/g)].map(m => [+m[1], +m[2]]);

test('engraveLine: staves on one line, the clefs and the key apart from the music, every note with its time', vendored(() => {
  const right = { notes: [{ s: 0, n: 67, l: 4 }, { s: 4, n: 71, l: 12 }, { s: 16, n: 70, l: 16 }] }, left = { clef: 'bass', notes: [{ s: 0, n: 43, l: 32 }] };
  const r = Abc.engraveLine([right, left], { steps: 32, key: 'G', meter: '4/4' });
  assert.equal((r.svg.match(/<svg/g) || []).length, 1); assert.equal(r.staves.length, 2);
  assert.ok(r.sigWidth > 30 && r.sig.includes('<text') && !r.svg.includes('<!--sig'), 'the signature is a drawing of its own');
  assert.ok(+/viewBox="([\d.]+)/.exec(r.svg)[1] <= r.sigWidth + 0.1, 'the music starts where the signature ends');
  assert.deepEqual(lit(r.svg).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[0, 4], [0, 16], [4, 16], [16, 32], [16, 32]], 'a tied note is lit in the bar that is playing');
  assert.ok(r.marks.every((m, i) => !i || m[1] > r.marks[i - 1][1]) && r.marks[0][1] >= 0);
  const longer = Abc.engraveLine([{ notes: right.notes.concat(right.notes.map(n => ({ ...n, s: n.s + 32 }))) }, left], { steps: 64, key: 'G' });
  assert.ok(longer.width > r.width * 1.5, 'as wide as the music needs');
}));

test('engraveLine on a grid: a bar is exactly as wide as it is told, from the section\'s own place in the song', vendored(() => {
  const notes = [{ s: 32, n: 60, l: 4 }, { s: 32, n: 64, l: 8 }, { s: 40, n: 66, l: 4 }, { s: 48, n: 67, l: 4 }];
  const r = Abc.engraveLine([{ notes }], { start: 32, steps: 32, barWidth: 300 });
  assert.equal(r.width, 600); assert.equal(r.sig, '');
  assert.deepEqual([...r.marks].map(m => m[0]).filter(s => notes.some(n => n.s === s)), [32, 40, 48]);
  assert.ok(r.marks.find(m => m[0] === 48)[1] > 300 && r.marks.find(m => m[0] === 40)[1] < 300);
  assert.deepEqual(lit(r.svg).slice(0, 2), [[32, 40], [32, 36]], 'a chord\'s shorter note has its own end');
  assert.ok(Abc.lineStep([{ notes }], { start: 32, steps: 32 }) > 0);
  const drums = Abc.engraveLine([{ isDrums: true, notes: [{ s: 0, n: 0, l: 2 }, { s: 4, n: 1, l: 2 }, { s: 8, n: 3, l: 2 }] }], { steps: 16, barWidth: 240 });
  assert.deepEqual(lit(drums.svg), [[0, 2], [4, 6], [8, 10]]);
  const kit = { isDrums: true, notes: [{ s: 0, n: 0, l: 2 }] }, tune = { notes: [{ s: 0, n: 66, l: 4 }] };
  const sharps = r => [...r.sig.matchAll(/\n>([^<]*)<\/text>/g)].map(m => m[1].length);
  assert.deepEqual(sharps(Abc.engraveLine([kit, tune], { key: 'D' })), [1, 1, 2], 'drums have no key, and the staff under them has its own');
  assert.deepEqual(sharps(Abc.engraveLine([tune, kit], { key: 'D' })), [1, 2, 1]);
}));

test('a note held over a bar line is tied, alone and in a chord, and reads back as one note', () => {
  const notes = [{ s: 8, n: 60, l: 16 }, { s: 8, n: 64, l: 8 }, { s: 24, n: 67, l: 8 }];
  const text = Abc.patternToAbc({ len: 32, notes }, { key: 'C' }), back = Abc.abcToPattern(text).notes;
  assert.match(text, /\[C-E\]8/);
  assert.deepEqual([...back].map(n => [n.s, n.n, n.l]), [[8, 60, 16], [8, 64, 8], [24, 67, 8]]);
});

test('svgFile: a score of many lines is one SVG', vendored(() => {
  const notes = Array.from({ length: 128 }, (_, i) => ({ s: i * 2, n: 60 + i % 12, l: 2 }));
  const svg = Abc.svgFile(Abc.patternToAbc({ len: 256, notes }, {}), { width: 600 });
  assert.ok((svg.match(/<svg /g) || []).length > 3); assert.ok(/^<svg [^>]*viewBox/.test(svg) && svg.endsWith('</svg>'));
  let depth = 0; for (const m of svg.matchAll(/<(\/?)svg\b/g)) { depth += m[1] ? -1 : 1; assert.ok(depth > 0 || m.index > svg.length - 10, 'one root'); }
  assert.equal((svg.match(/@font-face/g) || []).length, 1, 'with the music font, once');
}));

console.log(`${passed} passed`);
