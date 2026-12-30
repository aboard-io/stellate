// DIRECT MUSICXML-ALIGNED SVG SCORE ENGRAVER TESTS (R1, R2, R3):
//   - Verifies ui/os/doc/score-engrave.js (S88ScoreEngrave) and ui/os/doc/score-window.js (S88ScoreWindow)
//     work purely in Node with ZERO DOM/screen globals and ZERO calls to S88Abc or abc2svg-1.js.
//   - Verifies preserved S88ScoreWindow public helpers (engrave, weigh, fingers, plain, halves, loud, full, LETTERS, made).
//   - Verifies SVG classes & attributes (.score-note, .score-sig-svg, .score-finger, .chord, .bn, .score-repeat,
//     .score-ending, .score-slur, .score-tie, .score-wedge, .score-dyn, .score-lyric, .score-nav, .score-rehearsal,
//     geom hit-testing, renderPattern, svgFile, grand staff, virtualized bar-window slicing).
// Run: node tests/score-engrave.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ok = (/** @type {string} */ t) => console.log('ok   ' + t);

// Verify module files exist and contain zero DOM/screen calls or ABC references
const engravePath = new URL('../ui/os/doc/score-engrave.js', import.meta.url);
assert.ok(existsSync(engravePath), 'ui/os/doc/score-engrave.js must exist');
const engraveSrc = readFileSync(engravePath, 'utf8');
const windowSrc = readFileSync(new URL('../ui/os/doc/score-window.js', import.meta.url), 'utf8');
assert.ok(!/\bdocument\b|\bcreateElement\b|\bgetComputedStyle\b/.test(engraveSrc), 'score-engrave.js must not touch DOM');
assert.ok(!/\babc2svg\b|S88Abc\b/.test(windowSrc), 'score-window.js must not reference S88Abc or abc2svg');

// Boot isolated VM context WITHOUT abc2svg-1.js or abc.js, trapping S88Abc so any access throws
for (const f of ['note-score', 'score-marks']) require('../ui/os/doc/' + f + '.js');
const MX = require('../ui/os/doc/musicxml.js');
const ctx = {
  console,
  Math,
  JSON,
  Map,
  Set,
  Array,
  Object,
  Number,
  String,
  Boolean,
  RegExp,
  S88Score: globalThis.S88Score,
  S88ScoreMarks: globalThis.S88ScoreMarks,
  S88MusicXml: MX,
  S88Abc: new Proxy({}, {
    get(_, prop) { throw new Error('Forbidden S88Abc access: ' + String(prop)); },
  }),
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['ui/os/doc/score-engrave.js', 'ui/os/doc/score-window.js']) {
  vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}

const Win = ctx.S88ScoreWindow;
const Eng = ctx.S88ScoreEngrave;
assert.ok(Eng && typeof Eng.engrave === 'function' && typeof Eng.renderPattern === 'function' && typeof Eng.svgFile === 'function', 'S88ScoreEngrave exports engrave, renderPattern, svgFile');
assert.ok(Win && typeof Win.engrave === 'function', 'S88ScoreWindow.engrave exists');
for (const fn of ['engrave', 'weigh', 'fingers', 'plain', 'halves', 'loud', 'full']) {
  assert.equal(typeof Win[fn], 'function', 'S88ScoreWindow preserves ' + fn);
}
assert.equal(Win.LETTERS, 'CDEFGAB', 'S88ScoreWindow preserves LETTERS');
assert.equal(typeof Win.made, 'number', 'S88ScoreWindow preserves made counter');
ok('loaded S88ScoreEngrave + S88ScoreWindow without S88Abc or abc2svg');

// an upper voice in the second bar puts no rest over the tune in the first
{
  const low = Array.from({ length: 8 }, (_, i) => ({ s: i * 4, n: 62, l: 4 }));
  const g = Win.engrave([{ clef: 'treble', notes: [...low, { s: 20, n: 76, l: 8 }] }],
    { start: 0, steps: 32, barSteps: 16, num: 4, den: 4, fifths: 0, minor: false, last: true });
  const rests = [...g.svg.matchAll(/class="score-rest" data-bar="(\d+)"/g)].map(x => +x[1]);
  assert.ok(rests.length && !rests.includes(0), 'rests in bars ' + rests);
  ok('an empty voice writes no rest where another plays');
}

// 1. Direct S88ScoreWindow.engrave SVG output: grand staff, notes, fingerings, lyrics, ties, tuplets, accidentals
{
  const made0 = Win.made;
  const third = 4 / 3;
  const rhNotes = [
    { s: 0, n: 60, l: third, fi: 1, w: 'Al-', dy: 'p' },
    { s: third, n: 64, l: third, fi: 3, w: 'le-' },
    { s: 2 * third, n: 67, l: third, fi: 5, w: 'lu-' },
    { s: 4, n: 66, l: 2, w: 'ja' }, // F#4 accidental in C major
    { s: 6, n: 67, l: 6 }, // tied across beat 2
    { s: 12, n: 72, l: 8, vc: 2 }, // tied out across bar boundary
  ];
  const lhNotes = [
    { s: 0, n: 48, l: 8, fi: 5 },
    { s: 8, n: 43, l: 8, fi: 1 },
  ];
  const g = Win.engrave(
    [
      { clef: 'treble', notes: rhNotes },
      { clef: 'bass', below: true, notes: lhNotes },
    ],
    {
      start: 0,
      steps: 16,
      barSteps: 16,
      num: 4,
      den: 4,
      fifths: 0,
      minor: false,
      fingers: true,
      last: true,
    }
  );
  assert.ok(g && typeof g.svg === 'string' && g.svg.includes('<svg'), 'engrave returns valid SVG');
  assert.ok(g.sig && g.sig.includes('score-sig-svg'), 'engrave returns pinned signature SVG');
  assert.ok(Win.made > made0, 'Win.made increments');
  assert.ok(g.width > 0 && g.height > 0 && Array.isArray(g.staves) && g.staves.length === 2, 'returns geometry for 2 staves');
  assert.ok((g.svg.match(/score-note/g) || []).length >= 7, 'renders all visible noteheads');
  assert.ok(Array.isArray(g.bars) && g.bars.length === 1 && g.svg.includes('<line '), 'renders bar geometry and barlines');
  assert.ok((g.svg.match(/score-finger/g) || []).length >= 4, 'renders .score-finger numbers');
  assert.ok(g.svg.includes('Al-') && g.svg.includes('ja'), 'renders lyrics');
  assert.ok(g.svg.includes('score-tie'), 'renders ties');
  assert.ok([...g.ties].some(t => t.side === 'out' && t.n === 72), 'reports tie out at window end');
  ok('S88ScoreWindow.engrave renders grand staff, tuplets, accidentals, fingerings, lyrics, ties without ABC');
}

// 2. Direct ScoreDoc rendering: repeats, 1st/2nd endings (volta roof brackets), navigation marks, chords, hairpins, articulations, ornaments, geom
{
  const scoreDoc = {
    version: '4.0',
    name: 'DIRECT SVG',
    tempos: [{ t: 0, bpm: 120 }],
    meters: [{ t: 0, num: 4, den: 4 }],
    keys: [{ t: 0, fifths: 1, minor: false }],
    marks: [{ t: 0, text: 'A' }],
    bars: [
      { barIndex: 0, number: '1', beatOffset: 0, lenBeats: 4, num: 4, den: 4, fifths: 1, minor: false, repeat: { forward: true }, rehearsal: 'A', nav: { segno: 'S1' } },
      { barIndex: 1, number: '2', beatOffset: 4, lenBeats: 4, ending: { numbers: [1], type: 'start' }, repeat: { backward: true, times: 3 } },
      { barIndex: 2, number: '3', beatOffset: 8, lenBeats: 4, ending: { numbers: [2], type: 'start' }, nav: { fine: true }, barlineRight: 'light-heavy' },
    ],
    parts: [
      {
        id: 'P1',
        name: 'Violin',
        program: 40,
        drums: false,
        staves: 1,
        clefs: [{ staff: 1, sign: 'G', line: 2 }],
        events: [
          { t: 0, d: 1, n: 67, v: 80, voice: 1, staff: 1, barIndex: 0, slur: [{ number: 1, type: 'start' }], dynamics: ['p'], harmony: { root: 'G', kind: 'major' }, articulations: ['staccato'], fi: 1, w: 'Sing' },
          { t: 1, d: 1, n: 69, v: 84, voice: 1, staff: 1, barIndex: 0, wedge: { type: 'crescendo' } },
          { t: 2, d: 2, n: 71, v: 92, voice: 1, staff: 1, barIndex: 0, slur: [{ number: 1, type: 'stop' }], ornaments: ['trill-mark'], wedge: { type: 'stop' } },
          { t: 4, d: 4, n: 74, v: 90, voice: 1, staff: 1, barIndex: 1, dynamics: ['f'] },
          { t: 8, d: 4, n: 79, v: 96, voice: 1, staff: 1, barIndex: 2 },
        ],
        notes: [],
      },
    ],
    end: 12,
    left: [],
  };
  scoreDoc.parts[0].notes = scoreDoc.parts[0].events;

  const out = Eng.engrave(scoreDoc, { fromBar: 0, toBar: 3, showChords: true, fingers: true, embeddedBarNumbers: true, showInitialSigInBody: true, includeSig: true });
  assert.ok(out && typeof out.svg === 'string' && out.svg.includes('<svg'), 'S88ScoreEngrave.engrave renders ScoreDoc SVG');
  assert.ok((out.svg.match(/score-note/g) || []).length >= 5, 'ScoreDoc renders all 5 notes');
  assert.ok(out.svg.includes('class="bn"'), 'ScoreDoc SVG renders .bn bar numbers');
  assert.ok(out.svg.includes('class="chord"'), 'ScoreDoc SVG renders .chord symbol');
  assert.ok(out.svg.includes('score-repeat') && out.svg.includes('×3') && out.svg.includes('<circle'), 'ScoreDoc SVG renders repeat dots and ×3 count');
  assert.ok(out.svg.includes('score-ending'), 'ScoreDoc SVG renders volta ending roof bracket');
  assert.ok(out.svg.includes('score-slur'), 'ScoreDoc SVG renders slur');
  assert.ok(out.svg.includes('score-dyn') && out.svg.includes('score-wedge'), 'ScoreDoc SVG renders dynamics and hairpin wedge');
  assert.ok(out.svg.includes('score-nav') && out.svg.includes('score-rehearsal'), 'ScoreDoc SVG renders navigation and rehearsal marks');
  assert.ok(out.svg.includes('score-lyric') && out.svg.includes('score-finger'), 'ScoreDoc SVG renders lyric and fingering');

  // Verify geom hit-testing & coordinate conversions
  assert.ok(out.geom && out.hits.length >= 5, 'returns geom and hitboxes');
  const firstHit = out.hits[0];
  const barAt = out.geom.barAtX(firstHit.cx);
  assert.equal(barAt.barIndex, 0, 'geom.barAtX resolves bar 0');
  const yC5 = out.geom.pitchToY(0, 72, null, 0);
  const roundPitch = out.geom.yToPitch(0, yC5, 0);
  assert.equal(roundPitch.midi, 72, 'geom.pitchToY -> yToPitch round-trips MIDI pitch');

  // Standalone multi-system SVG & pattern SVG
  const fileSvg = Eng.svgFile(scoreDoc);
  assert.ok(fileSvg.includes('<svg') && fileSvg.includes('score-note'), 'svgFile produces standalone SVG');
  const patSvg = Eng.renderPattern({
    name: 'Test', bpm: 120, key: 0, scale: 'MAJOR', meter: { num: 4, den: 4 },
    tracks: [{ name: 'Lead', mode: 0, div: 1, patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 4, v: 90 }, { s: 4, n: 64, l: 4, v: 90 }] }] }],
  }, 0, 0);
  assert.ok(patSvg && patSvg.svg.includes('score-note'), 'renderPattern renders pattern SVG without ABC');
  ok('S88ScoreEngrave renders ScoreDoc with repeats, endings, chords, slurs, dynamics, hairpins, ornaments, geom');
}

// 3. Virtualized bar-windowing isolation (120-bar score slice renders only requested window)
{
  const bigNotes = Array.from({ length: 120 }, (_, b) => ({ s: b * 16, n: 60 + (b % 12), l: 8 }));
  const slice = Win.engrave([{ clef: 'treble', notes: bigNotes }], {
    start: 80 * 16,
    steps: 4 * 16,
    barSteps: 16,
    num: 4,
    den: 4,
    fifths: 0,
    minor: false,
  });
  const noteCount = (slice.svg.match(/score-note/g) || []).length;
  assert.ok(noteCount >= 4 && noteCount <= 12, 'windowed engrave draws only the 4-bar slice, not 120 bars: ' + noteCount);
  ok('virtualized windowing engraves only requested bar slice on 120-bar score');
}

// The view requests one justified system at a time. All its coordinates
// are in screen pixels, including the repeated signature.
{
  const system = (start, width) => Win.engrave([{
    clef: 'treble', notes: [
      { s: 12, n: 66, l: 8, fi: 2, w: 'Morning', dy: 'mf' },
      { s: 20, n: 66, l: 4, w: 'light' },
    ],
  }], { start, steps: 16, barSteps: 16, barOffset: start / 16,
    num: 4, den: 4, fifths: 1, scale: 1.5, systemWidth: width });
  for (const width of [354, 1404]) for (const start of [0, 16]) {
    const g = system(start, width);
    assert.equal(g.width, width);
    assert.ok(Math.abs(g.bars[0].x1 - width + 15) < .1);
    assert.equal((g.svg.match(/class="slW"/g) || []).length, 1);
    assert.match(g.svg, /class="bn"/);
    assert.match(g.svg, /score-tie/);
    assert.equal(g.sig, '');
    assert.equal(g.geom.barAtX(0).barIndex, start / 16);
  }
  const eighths = Array.from({ length: 6 }, (_, i) => ({ s: 2*i, n: 62+i, l: 2 }));
  const g = Win.engrave([{ clef: 'treble', notes: eighths }], {
    start: 0, steps: 12, barSteps: 12, num: 6, den: 8, systemWidth: 350,
  });
  assert.equal((g.svg.match(/<polygon /g) || []).length, 2, 'two dotted beats');
  ok('one justified system with signature, number, split tie and compound beams');
}

// A window is measured before it is mounted. Use the result exactly as
// the view does, including when the next system has very different ink.
{
  const system = (notes, opts = {}, extra = []) => {
    const staves = [{ clef: 'treble', notes }, ...extra];
    const c = { start: 0, steps: 16, barSteps: 16, systemWidth: 354, ...opts };
    const made = Win.made;
    Object.assign(c, Eng.measureWindow(staves, c));
    assert.equal(Win.made, made);
    const g = Win.engrave(staves, c);
    assert.equal(g.height, c.height);
    assert.deepEqual([...c.tops], Array.from(g.staffBoxes, sb => sb.topY));
    for (const hit of g.hits) {
      assert.ok(hit.y >= 0 && hit.y + hit.h <= c.height);
      assert.equal(g.geom.staffAtY(hit.cy).staffIdx, hit.staffIdx);
    }
    return g;
  };
  const y = (g, cls) => +g.svg.match(new RegExp('class="' + cls + '"[^>]* y="([.0-9-]+)"'))[1];
  const note = { s: 0, l: 4, n: 69 };
  const plain = system([note]);
  const named = { chordNames: [{ s: 0, name: 'Bb' }, { s: 8, name: 'F#dim7/Ab' }] };
  const tune = system([note], named);
  assert.match(tune.svg, />B♭<\/text>/);
  assert.match(tune.svg, />F♯°7\/A♭<\/text>/);
  const names = [...tune.svg.matchAll(/class="chord" x="([.0-9]+)" y="([.0-9]+)"/g)];
  assert.equal(names.length, 2);
  assert.equal(names[0][2], names[1][2]);
  assert.ok(+names[0][1] < +names[1][1]);
  assert.ok(tune.geom.topPad - y(tune, 'chord') < 2 * tune.geom.space);
  assert.ok(tune.height < 70);
  assert.equal(system([note], { ...named, chords: false }).height, plain.height);

  const upper = system([{ ...note, n: 96 }], named);
  assert.ok(upper.height > tune.height + 24);
  assert.ok(y(upper, 'chord') + 6 < upper.hits[0].cy);
  assert.ok(system([{ ...note, n: 36 }]).height > plain.height + 24);
  const below = { clef: 'bass', notes: [{ ...note, n: 48 }] };
  system([{ ...note, n: 30 }], { scale: 1.38 }, [below]);
  const marked = system([{ ...note, n: 84, fi: 5, dy: 'mf', w: 'sing' },
    { ...note, n: 81, fi: 4 }], { ...named,
    barMeta: [{ number: '13', ending: { numbers: [2], type: 'stop' } }] });
  assert.match(marked.svg, /class="bn"[^>]*>13</);
  const x = +marked.svg.match(/class="bn" x="([.0-9]+)"/)[1];
  assert.ok(x < marked.bars[0].x0 && y(marked, 'bn') < marked.geom.topPad);
  const roof = +marked.svg.match(/class="score-ending".*?V([.0-9]+)/)[1];
  assert.ok(y(marked, 'chord') + 4 < roof);
  assert.ok(roof + 12 < y(marked, 'score-finger'));
  assert.ok(marked.staffBoxes[0].botY < y(marked, 'score-dyn'));
  assert.ok(y(marked, 'score-dyn') + 10 < y(marked, 'score-lyric'));
  assert.ok(y(marked, 'score-lyric') < marked.height);
  ok('variable height, ledger hits, chord line and stacked directions');

  const quarters = Array.from({ length: 8 }, (_, i) => ({ ...note, s: i * 4 }));
  const last = { steps: 32, last: true, scale: 1.38 };
  const short = system(quarters, { ...last, systemWidth: 1404 });
  assert.ok(short.bars[1].x1 < 700);
  const phone = system(quarters, last);
  assert.ok(phone.bars[1].x1 > 330);
  phone.hits.forEach((h, i) => {
    assert.equal(phone.geom.barAtX(h.cx).barIndex, i < 4 ? 0 : 1);
    assert.equal(phone.geom.stepToX(i * 4), h.cx);
  });
  ok('two measures keep natural width on a desk and fill a phone');
}

// Fetching is shared, selecting is ordered. A late result may only warm the cache.
{
  /** @type {Map<string, (data:unknown)=>void>} */
  const pending = new Map();
  /** @type {string[]} */
  const warnings = [];
  let requests = 0;
  Object.assign(ctx, {
    console: { ...console, warn: (/** @type {string} */ reason) => warnings.push(reason) },
    fetch(/** @type {string} */ url) {
      ++requests;
      return new Promise(resolve => pending.set(url, data => resolve({ ok: true, json: () => data })));
    },
  });
  const pack = (/** @type {string} */ id) => JSON.parse(readFileSync(new URL('../ui/fonts/smufl/' + id + '.json', import.meta.url), 'utf8'));
  const first = Eng.loadFont('leland'), again = Eng.loadFont('leland'), last = Eng.loadFont('petaluma');
  assert.equal(requests, 2);
  pending.get('fonts/smufl/petaluma.json')?.(pack('petaluma'));
  assert.equal(await last, true);
  pending.get('fonts/smufl/leland.json')?.(pack('leland'));
  await Promise.all([first, again]);
  assert.equal(Eng.getFont(), 'petaluma');
  const slow = Eng.loadFont('leipzig');
  await Eng.loadFont('bravura');
  pending.get('fonts/smufl/leipzig.json')?.(pack('leipzig'));
  await slow;
  assert.equal(Eng.getFont(), 'bravura');
  for (const bad of [{spUnits: 0}, {d: {stemThickness: 'wide'}}, {font: 'Leland'}, {g: {}}]) {
    Eng.setFont('petaluma');
    const result = Eng.loadFont('sebastian');
    pending.get('fonts/smufl/sebastian.json')?.({ ...pack('sebastian'), ...bad });
    assert.equal(await result, false);
    assert.equal(Eng.getFont(), 'bravura');
    assert.equal(Eng.hasFont('sebastian'), false);
    assert.match(warnings.pop() || '', /Bravura.*sebastian.*invalid/i);
  }
  for (const bad of [{b:[0,1,2]}, {b:[0,0,1,Infinity]}, {u:[0]}, {n:[0,null]}, {o:[1,'2']}, {d:'M0 0Z" fill="red'}, {d:'M0 0LZ'}]) {
    const data = pack('sebastian');
    Object.assign(data.g.noteheadBlack, bad);
    assert.equal(Eng.registerFont('sebastian', data), false);
  }
  assert.equal(Eng.registerFont('bravura', pack('leland')), false);
  assert.equal(Eng.hasFont('constructor'), false);
  ok('font requests keep the latest choice and reject malformed packs with a reason');
}

// Multi-font SMuFL support: load every alternate pack, verify distinct glyphs, and verify Bravura fallback.
{
  const expectedIds = ['bravura', 'petaluma', 'leland', 'sebastian', 'leipzig'];
  assert.deepEqual([...Eng.FONTS.map((/** @type {{id:string}} */ f) => f.id)], expectedIds);
  assert.equal(Eng.getFont(), 'bravura');
  assert.equal(Eng.hasFont('bravura'), true);

  const coreGlyphs = [
    'gClef', 'fClef', 'noteheadBlack', 'noteheadHalf', 'noteheadWhole',
    'flag8thUp', 'flag8thDown', 'accidentalSharp', 'accidentalFlat', 'accidentalNatural',
    'restQuarter', 'rest8th', 'timeSig4', 'dynamicMF', 'articStaccatoBelow', 'augmentationDot',
  ];
  const sampleDoc = {
    version: '4.0',
    bars: [{ number: '1', barIndex: 0, beatOffset: 0, lenBeats: 4, num: 4, den: 4, fifths: 1 }],
    parts: [{
      id: 'P1', name: 'Piano', staves: 1, clefs: [{ staff: 1, sign: 'G', line: 2 }],
      events: [
        { t: 0, d: 0.5, n: 66, voice: 1, staff: 1, dy: 'mf', articulations: ['staccato'] },
        { t: 0.5, d: 0.5, n: 69, voice: 1, staff: 1 },
        { t: 1, d: 1, n: 71, voice: 1, staff: 1 },
        { t: 2, d: 1, n: 72, voice: 1, staff: 1 },
        { t: 3, d: 1, n: 67, voice: 1, staff: 1 },
      ],
    }],
  };

  const clefPaths = new Map();
  for (const id of expectedIds.slice(1)) {
    const data = JSON.parse(readFileSync(new URL('../ui/fonts/smufl/' + id + '.json', import.meta.url), 'utf8'));
    assert.ok(data.spUnits > 0, `${id} has spUnits`);
    assert.ok(data.d && typeof data.d.stemThickness === 'number', `${id} has engravingDefaults`);
    for (const g of coreGlyphs) assert.ok(data.g[g]?.d, `${id} has core glyph ${g}`);
    assert.equal(Eng.registerFont(id, data), true);
    assert.equal(Eng.hasFont(id), true);
  }

  for (const id of expectedIds) {
    const out = Eng.engrave(sampleDoc, { font: id, wrapWidth: 600 });
    assert.ok(out && out.svg.includes('<defs>'), `${id} engraves valid SVG with defs`);
    assert.equal(Eng.getFont(), 'bravura', 'opts.font does not leak active font');
    const m = out.svg.match(/id="[^"]*-gClef" d="([^"]+)"/);
    assert.ok(m, `${id} emits gClef path`);
    assert.ok(!clefPaths.has(m[1]), `${id} has distinct gClef outline from ${clefPaths.get(m[1])}`);
    assert.ok(Eng.svgFile(sampleDoc, {font:id}).includes(m[1]), 'SVG embeds the selected clef');
    const staff = [{clef:'treble', notes:[{s:0,n:60,l:4}]}];
    const bars = {font:id, start:0, steps:16, barSteps:16, systemWidth:400};
    const measured = Eng.measureWindow(staff, bars);
    const line = Win.engrave(staff, bars);
    assert.equal(line.height, measured.height);
    assert.ok(line.svg.includes(m[1]), 'window embeds the selected clef');
    assert.equal(Eng.getFont(), 'bravura');
    clefPaths.set(m[1], id);
  }

  // Fallback: a partial pack with only noteheadBlack still falls back to Bravura for gClef, flags, etc.
  const bravuraClef = Eng.engrave(sampleDoc, { font: 'bravura', wrapWidth: 600 }).svg.match(/id="[^"]*-gClef" d="([^"]+)"/)[1];
  Eng.registerFont('tiny-test', {
    font: 'TinyTest', version: '1', spUnits: 250, d: {},
    g: { noteheadBlack: { b: [0, -0.5, 1.2, 0.5], d: 'M0 -125L300 -125L300 125L0 125Z' } },
  });
  const fb = Eng.engrave(sampleDoc, { font: 'tiny-test', wrapWidth: 600 });
  assert.equal(fb.svg.match(/id="[^"]*-gClef" d="([^"]+)"/)[1], bravuraClef, 'missing gClef falls back to Bravura');
  assert.equal(fb.svg.match(/id="[^"]*-noteheadBlack" d="([^"]+)"/)[1], 'M0 -125L300 -125L300 125L0 125Z', 'present glyph uses custom pack');
  assert.equal(Eng.setFont('leland'), 'leland');
  assert.equal(Eng.getFont(), 'leland');
  assert.equal(Eng.setFont('bravura'), 'bravura');
  ok('multi-font SMuFL registry, 5 distinct packs, and Bravura fallback');
}

console.log('score-engrave: all passed');
process.exit(0);
