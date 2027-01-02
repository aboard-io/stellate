// Property tests and Minuet -> Jazz+Dastgah case table for the Genre Slider (docs/GENRE-SLIDER.md).
// Run: node tests/genre-slider.test.mjs
// Optional: node tests/genre-slider.test.mjs --write-case (writes docs/GENRE-SLIDER-CASE.md)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { boot } = require('./headless.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mod = (a, n) => ((a % n) + n) % n;

function pitchedNoteCount(song) {
  return song.tracks.map(t =>
    t.mode === 4 ? -1 : (t.patterns || []).reduce((a, p) => a + (p.notes || []).length, 0)
  );
}

function outOfScaleNotes(song, M) {
  const steps = M.SCALES[song.scale || 'MAJOR'] || M.SCALES.MAJOR;
  const key = song.key || 0;
  let bad = 0;
  for (const tr of song.tracks || []) {
    if (tr.mode === 3 || tr.mode === 4) continue;
    for (const pat of tr.patterns || []) {
      for (const nt of pat.notes || []) {
        if (!steps.includes(mod(nt.n - key, 12))) bad++;
      }
    }
  }
  return bad;
}

function songSignatureForLayerCheck(song) {
  return {
    feel: JSON.stringify([song.bpm, song.swing, song.swingDiv, song.meter]),
    scale: JSON.stringify([song.scale, song.tuning]),
    progs: JSON.stringify(song.progs),
    fxMix: JSON.stringify([song.buses, song.mix, song.tracks.map(t => [t.sends, t.pan, t.eq, t.inserts])]),
    instruments: JSON.stringify(song.tracks.map(t => [t.patch, t.kit, t.sound, t.sounds])),
    tempo: JSON.stringify(song.tempo || []),
  };
}

async function loadSplSong(H, relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const r = await H.runSpl(src);
  assert.equal(r.ok, true, `Failed to load ${relPath}: ${r.error}`);
  return JSON.parse(JSON.stringify(H.M.song));
}

async function roundTripSpl(H, song) {
  const text = window.S88SongSpl.write(song);
  const r = await H.runSpl(text);
  assert.equal(r.ok, true, `SPL round-trip failed: ${r.error}`);
  const errs = window.S88Schema.validate(H.M.song);
  assert.equal(errs.length, 0, `Round-tripped song invalid: ${errs.join('; ')}`);
  return H.M.song;
}

async function main() {
  const H = boot();
  await H.ready;
  const M = H.M, C = window.S88C, Doc = window.S88Doc;
  const S = window.S88Schema, GS = window.S88GenreSlider;
  const band = M.band;
  assert.ok(GS, 'S88GenreSlider loaded');

  // Run SPL through the real command-layer SPL runner
  H.runSpl = async src => window.S88App.splRun(src);

  // Load repertoire / score Minuet in G (Petzold, 3/4) + diverse built songs
  const petzoldMinuet = await loadSplSong(H, 'ui/spl/scores/bach-menuet-g.spl');
  const builtMinuet = band.build(null, { genre: 'MINUET', seed: 1 });
  const builtHouse = band.build(null, { genre: 'HOUSE', seed: 3 });
  const builtWaltz = band.build(null, { genre: 'WALTZ', seed: 11 });
  const builtIranPop = band.build(null, { genre: 'IRANIAN POP', seed: 5 });
  const builtMarabi = band.build(null, { genre: 'MARABI', seed: 19 });

  const songs = [
    { name: 'Menuet in G (Petzold)', song: petzoldMinuet },
    { name: 'MINUET (seed 1)', song: builtMinuet },
    { name: 'HOUSE (seed 3)', song: builtHouse },
    { name: 'WALTZ (seed 11)', song: builtWaltz },
    { name: 'IRANIAN POP (seed 5)', song: builtIranPop },
    { name: 'MARABI (seed 19)', song: builtMarabi },
  ];

  const targets = [
    { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 },
    { genre: 'JAZZ' },
    { genre: 'DASTGAH' },
    { genre: 'IRANIAN POP' },
    { genre: 'TARAB' },
    { genre: 'MARABI' },
    { genre: 'JAZZ', blendGenre: 'IRANIAN POP', blendAmount: 40 },
  ];

  const seeds = [1, 7, 42];
  const stops = [0, 25, 50, 75, 100];
  let checks = 0;

  // Expectations from the score, independent of the slider's pulse and contour helpers.
  const score = petzoldMinuet;
  const lead = score.tracks[0];
  const jazz = GS.makeTarget({ M, band }, 'JAZZ');
  const mixed = { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 };
  // every genre as it is built has its own tuning, or none; one that shares a scale's name must not borrow that scale's
  for (const { name } of band.genres()) {
    const built = band.build(null, { genre: name, seed: 1 });
    assert.deepEqual(GS.makeTarget({ M, band }, name).tuning, built.tuning || null, name + ': its own tuning');
  }
  const exact = JSON.stringify(score);
  for (const overrides of [{ held: { feel: 90 } }, { layers: { drums: 100 } }]) {
    assert.equal(JSON.stringify(GS.slide(score, jazz, { position: 0, ...overrides }).song), exact);
  }
  const onsets = p => p.notes.map(n => n.s);
  const early = GS.slide(score, jazz, { layers: { harmony: 50 } }).song;
  assert.equal(early.progs[0].chords.length, score.progs[0].chords.length);
  assert.equal(early.progs[0].chords[0].deg, score.progs[0].chords[0].deg);
  const four = GS.slide(score, jazz, { layers: { feel: 100 } }).song;
  assert.deepEqual(four.meter, { num: 4, den: 4 });
  assert.equal(four.sections[0].bars, 8);
  for (const [i, p] of lead.patterns.entries()) {
    const after = four.tracks[0].patterns[i];
    assert.deepEqual(onsets(after), onsets(p).map(step => {
      const s = step % 12;
      return 16 * Math.floor(step / 12) + (s < 4 ? 2 * s : s + 4);
    }));
    assert.deepEqual(after.notes.map(n => n.n), p.notes.map(n => n.n));
  }
  const broken = structuredClone(score);
  const first = broken.tracks[0].patterns[0];
  first.notes = first.notes.filter(n => n.s < 36);
  assert.equal(GS.measureContour(score, broken, band).phraseEndsKept, false);
  first.notes = [];
  assert.ok(GS.measureContour(score, broken, band).ratio < 1);
  const top = (p, s) => Math.max(...p.notes.filter(n => n.s === s).map(n => n.n));
  const shur = GS.slide(score, mixed, { position: 100 }).song;
  for (const [i, p] of lead.patterns.entries()) {
    const after = shur.tracks[0].patterns[i];
    let prev, now;
    for (let s = 0; s < p.len; s += 4) {
      const a = top(p, s);
      if (!Number.isFinite(a)) continue;
      const b = top(after, 16 * Math.floor(s / 12) + [0, 8, 12][s % 12 / 4]);
      assert.ok(Math.abs(a - b) <= 2);
      if (prev != null) assert.equal(Math.sign(b - now), Math.sign(a - prev));
      prev = a;
      now = b;
    }
  }
  const long = structuredClone(score);
  long.tracks[0].patterns[0].len = 256;
  long.tracks[0].patterns[0].notes.at(-1).s = 255;
  const safe = GS.slide(long, jazz, { layers: { feel: 100 } }).song;
  assert.deepEqual(safe.tracks[0].patterns, long.tracks[0].patterns);
  assert.equal(GS.makeTarget({ M, band }, { ...mixed, blendAmount: 24 }).tuning, null);
  const own = structuredClone(score);
  own.tracks[0].tuning = { name: 'OWN', scale: [1200] };
  const tuned = GS.slide(own, mixed, { position: 100 }).song;
  const rebuilt = await roundTripSpl(H, tuned);
  const wire = JSON.parse(M.songForEngine(rebuilt));
  assert.equal(wire.tracks[0].tuning, undefined);
  assert.equal(wire.tuning.keyed, 1);
  assert.equal(wire.tuning.scale[0], 150);
  assert.equal(wire.key, score.key);
  assert.ok(wire.tracks[0].patterns.some(p => p.notes.some(n => (n.n - wire.key) % 12 === 1)));
  const engineDir = path.resolve(process.env.S88_ENGINE_DIR || path.join(ROOT, 'ui'));
  const createEngine = require(path.join(engineDir, 's88engine.js'));
  const wasmBinary = fs.readFileSync(path.join(engineDir, 's88engine.wasm'));
  const engine = await createEngine({ wasmBinary });
  engine._s88_init(48000, 128);
  const str = s => {
    const size = engine.lengthBytesUTF8(s) + 1, ptr = engine._malloc(size);
    engine.stringToUTF8(s, ptr, size);
    return ptr;
  };
  const cmd = str('scala'), data = str(JSON.stringify([{ key: wire.key, tuning: wire.tuning }]));
  const table = JSON.parse(engine.UTF8ToString(engine._s88_call(cmd, data)));
  engine._free(cmd);
  engine._free(data);
  const home = 60 + wire.key;
  assert.ok(Math.abs(table.notes[home + 1] - table.notes[home] - 1.5) < 0.001);
  console.log('PASS score accents, cadence, zero, SPL and engine pitch table');

  // 1. Core property matrix over songs x targets x seeds x stops
  for (const { name, song } of songs) {
    const baseCounts = pitchedNoteCount(song);
    const origJson = JSON.stringify(song);

    for (const targetSpec of targets) {
      for (const seed of seeds) {
        const target = GS.makeTarget({ M, band, S }, targetSpec, seed);

        // Determinism check at 50 and 100
        const r50a = GS.slide(song, target, { position: 50, seed, deps: { M, band, S } });
        const r50b = GS.slide(song, target, { position: 50, seed, deps: { M, band, S } });
        assert.equal(JSON.stringify(r50a.song), JSON.stringify(r50b.song),
          `Non-deterministic at 50 for ${name} -> ${target.name} (seed ${seed})`);
        assert.deepEqual(r50a.account, r50b.account);

        for (const pos of stops) {
          const res = GS.slide(song, target, { position: pos, seed, deps: { M, band, S } });
          checks++;

          // Property A: 0 is exact bit-for-bit identity
          if (pos === 0) {
            assert.equal(JSON.stringify(res.song), origJson,
              `0 is not identity for ${name} -> ${target.name}`);
            continue;
          }

          // Property B: valid song schema + invariants
          const vErrs = S.validate(res.song);
          const iErrs = S.invariants(res.song);
          assert.equal(vErrs.length, 0,
            `Schema errors (${name} -> ${target.name} @ ${pos}): ${vErrs.join('; ')}`);
          assert.equal(iErrs.length, 0,
            `Invariant errors (${name} -> ${target.name} @ ${pos}): ${iErrs.join('; ')}`);

          // Property C: no part empties
          const nowCounts = pitchedNoteCount(res.song);
          baseCounts.forEach((cnt, ti) => {
            if (cnt > 0) {
              assert.ok(nowCounts[ti] > 0,
                `Track ${ti} (${res.song.tracks[ti].name}) emptied for ${name} -> ${target.name} @ ${pos}`);
            }
          });
          for (let ti = baseCounts.length; ti < nowCounts.length; ++ti) {
            assert.ok(nowCounts[ti] > 0, `Added track ${ti} is empty`);
          }

          // Property D: strong-beat contour kept (>= 0.80) and phrase ends kept
          const contour = GS.measureContour(song, res.song, band);
          assert.ok(contour.ratio >= 0.8,
            `Contour dropped to ${contour.ratio.toFixed(2)} for ${name} -> ${target.name} @ ${pos}`);
          assert.equal(contour.phraseEndsKept, true,
            `Phrase ends lost for ${name} -> ${target.name} @ ${pos}`);

          // Property E: at 100, zero notes outside target scale and target tuning installed
          if (pos === 100) {
            assert.equal(res.song.scale, target.scale,
              `Scale mismatch at 100 for ${name} -> ${target.name}`);
            assert.equal(res.song.tuning?.name || null, target.tuning?.name || null,
              `Tuning mismatch at 100 for ${name} -> ${target.name}`);
            const bad = outOfScaleNotes(res.song, M);
            assert.equal(bad, 0,
              `${bad} out-of-scale notes at 100 for ${name} -> ${target.name}`);
          }
        }
      }
    }
  }
  console.log(`PASS property matrix (${checks} song transforms across ${songs.length} songs x ${targets.length} targets x ${seeds.length} seeds)`);

  // 2. Layer isolation: moving ONLY one layer from 0 -> 100 leaves all other layers untouched
  const isoTarget = GS.makeTarget({ M, band, S }, { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 }, 7);
  const isoSongs = [builtMinuet, petzoldMinuet, builtHouse];
  for (const base of isoSongs) {
    const sig0 = songSignatureForLayerCheck(base);
    for (const layerId of GS.LAYER_IDS) {
      const layers = Object.fromEntries(GS.LAYER_IDS.map(id => [id, id === layerId ? 100 : 0]));
      const res = GS.slide(base, isoTarget, { layers, seed: 7, deps: { M, band, S } });
      const sig1 = songSignatureForLayerCheck(res.song);

      if (layerId !== 'feel') assert.equal(sig1.feel, sig0.feel, `${layerId} mutated feel`);
      if (layerId !== 'scale') assert.equal(sig1.scale, sig0.scale, `${layerId} mutated scale/tuning`);
      if (layerId !== 'harmony') assert.equal(sig1.progs, sig0.progs, `${layerId} mutated progs`);
      if (layerId !== 'formMix' && layerId !== 'drums') {
        assert.equal(sig1.fxMix, sig0.fxMix, `${layerId} mutated fx/mix`);
      }
      if (layerId !== 'instruments' && layerId !== 'drums') {
        assert.equal(sig1.instruments, sig0.instruments, `${layerId} mutated instruments`);
      }
      if (layerId !== 'ornament') assert.equal(sig1.tempo, sig0.tempo, `${layerId} mutated tempo curve`);
      assert.equal(S.validate(res.song).length, 0, `Isolated ${layerId} failed schema check`);
    }
  }
  // Compare the actual notes and their controls, including tracks with no band role.
  const writtenNotes = song => song.tracks.map(t => t.patterns.map(p => p.notes));
  // Keep a triple-time score, including its instruments, but print it like a later record.
  const printed = GS.slide(builtMinuet, { genre: 'MINUET', blendGenre: 'LO-FI', blendAmount: 50 }, { layers: { formMix: 79 } }).song;
  assert.deepEqual(writtenNotes(printed), writtenNotes(builtMinuet));
  assert.deepEqual(printed.meter, builtMinuet.meter);
  assert.deepEqual(printed.sections, builtMinuet.sections);
  assert(printed.mix.inserts.some((/** @type {StageInsert} */ x) => x.type === 'FILTERLAB'));
  assert.equal(printed.micro[printed.mix.inserts.find((/** @type {StageInsert} */ x) => x.type === 'USER').prog].name, 'VINYL');
  assert.deepEqual(S.validate(printed), []);
  for (const [genre, blendGenre] of [['MINUET', 'TECHNO'], ['TECHNO', 'MINUET'], ['YAYUE', 'TECHNO']]) {
    const target = GS.makeTarget({ M, band, S }, { genre, blendGenre, mix: 50 });
    assert.equal(target.producer.name, 'TECHNO');
  }
  const routed = JSON.parse(JSON.stringify(builtHouse));
  routed.tracks[1].playsInto = 2;
  const nothingYet = { instruments: 19, bass: 30, harmony: 24, scale: 34, formMix: 64 };
  assert.deepEqual(GS.slide(routed, jazz, { layers: nothingYet }).song, routed);
  const isolated = layers => GS.slide(routed, jazz, { layers }).song;
  const dressed = isolated({ instruments: 100 });
  assert.equal(dressed.tracks[1].playsInto, 2);
  assert.deepEqual(writtenNotes(dressed), writtenNotes(routed));
  const mixOnly = isolated({ formMix: 100 });
  assert.deepEqual(writtenNotes(mixOnly), writtenNotes(routed));
  const voices = band.build(null, { genre: 'JIAHU', seed: 3 });   // (flutes alone: no bass)
  const withoutBass = GS.slide(voices, jazz, { layers: { bass: 100 } });
  assert.deepEqual(writtenNotes(withoutBass.song), writtenNotes(voices));
  for (const [id, role] of [['drums', 0], ['bass', 1], ['harmony', 2], ['ornament', 3]]) {
    const parts = band.membersOf(builtMinuet);
    const next = GS.slide(builtMinuet, isoTarget, { layers: { [id]: 100 } }).song;
    for (const [i, tr] of builtMinuet.tracks.entries()) {
      if (parts[i] !== role) {
        assert.deepEqual(next.tracks[i].patterns, tr.patterns, id + ' touched ' + tr.name);
      }
    }
  }
  console.log('PASS layer isolation (all 8 layers verified independently)');

  // 3. SPL round-trip across representative stops & targets
  const rtCases = [
    [petzoldMinuet, { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 }, [0, 25, 50, 75, 100]],
    [builtMinuet, { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 }, [25, 50, 75, 100]],
    [builtMinuet, { genre: 'IRANIAN POP' }, [50, 100]],
    [builtHouse, { genre: 'DASTGAH' }, [50, 100]],
  ];
  let rtCount = 0;
  for (const [song, spec, ps] of rtCases) {
    for (const pos of ps) {
      const res = GS.slide(song, spec, { position: pos, seed: 1, deps: { M, band, S } });
      await roundTripSpl(H, res.song);
      rtCount++;
    }
  }
  console.log(`PASS SPL round-trip (${rtCount} songs written to SPL and rebuilt cleanly)`);

  // 4. Command graph, drag-merged single undo step, hold/release, and SPL library functions
  Doc.load(JSON.parse(JSON.stringify(petzoldMinuet)));
  const startJson = JSON.stringify(M.song);

  assert.equal(C.exec('band.sliderTarget', { genre: 'JAZZ', blend: 'DASTGAH', mix: 50 }), true);
  const hist0 = Doc.history.length;
  // Simulate a continuous drag across 4 values with the same merge key -> ONE undo step
  for (const v of [20, 45, 70, 90]) {
    assert.equal(C.exec('band.slider', { value: v }, { merge: 'drag-test-1' }), true);
  }
  assert.equal(Doc.history.length, hist0 + 1, 'Slider drag must merge into a single undo step');
  assert.notEqual(JSON.stringify(M.song), startJson, 'Song changed after drag');

  // Undo restores original song bit-for-bit in one step
  assert.equal(C.exec('edit.undo'), true);
  assert.equal(JSON.stringify(M.song), startJson, 'Single undo must restore original song');

  // Hold harmony at 0 while moving master slider to 100 -> original chords kept, drums/scale moved
  assert.equal(C.exec('band.sliderTarget', { genre: 'JAZZ', blend: 'DASTGAH', mix: 50 }), true);
  assert.equal(C.exec('band.sliderHold', { layer: 'harmony', on: true }), true);
  assert.equal(C.exec('band.slider', { value: 100 }), true);
  assert.equal(JSON.stringify(M.song.progs), JSON.stringify(petzoldMinuet.progs),
    'Held harmony must stay unchanged when master slider reaches 100');
  assert.equal(M.song.scale, 'SHUR', 'Unheld scale must still reach target SHUR');

  // Moving back to 0 / reset restores exact original song
  assert.equal(C.exec('band.sliderReset'), true);
  assert.equal(JSON.stringify(M.song), startJson, 'band.sliderReset must restore exact original song');

  const app = window.S88App.slider;
  assert.equal(app.source().name, band.inferGenre(score).name);
  assert.equal(app.source().inferred, true);
  const move = value => assert.equal(C.exec('band.slider', { value }), true);
  move(60);
  assert.equal(app.source().name, band.inferGenre(score).name);
  const middle = JSON.stringify(M.song);
  C.exec('band.sliderHold', { layer: 'feel' });
  move(85);
  move(0);
  assert.equal(JSON.stringify(M.song), startJson);
  C.exec('edit.undo');
  assert.equal(app.state().position, 85);
  assert.equal(app.state().held.feel, 100);
  C.exec('edit.undo');
  assert.equal(JSON.stringify(M.song), middle);
  assert.equal(app.state().position, 60);
  C.exec('edit.redo');
  move(0);
  assert.equal(JSON.stringify(M.song), startJson);
  const cross = await H.runSpl('band.sliderCross layer="feel" value=70\nband.slider value=70');
  assert.ok(cross.ok, cross.error);
  assert.equal(app.state().layers.feel, 50);
  const changed = JSON.stringify(M.song);
  C.exec('band.sliderCompare');
  M.flush();
  const latest = () => H.calls.filter(([cmd]) => cmd === 'replaceSong').at(-1)?.[1];
  assert.equal(latest(), M.songForEngine(score));
  assert.equal(JSON.stringify(app.monitor()), startJson);
  assert.equal(JSON.stringify(M.song), changed);
  C.exec('band.sliderCompare');
  M.flush();
  assert.equal(latest(), M.songForEngine());
  assert.equal(app.monitor(), null);
  C.exec('band.sliderCommit');
  move(100);
  move(0);
  assert.equal(JSON.stringify(M.song), changed);
  C.exec('edit.undo');
  C.exec('edit.undo');
  C.exec('edit.undo');
  assert.equal(app.state().position, 70);
  move(0);
  assert.equal(JSON.stringify(M.song), startJson);

  const large = structuredClone(score);
  large.sections = Array.from({ length: 256 }, (_, i) => score.sections[i % 5]);
  for (const tr of large.tracks) {
    tr.patterns = Array.from({ length: 64 }, (_, i) => tr.patterns[i % 5]);
  }
  Doc.load(builtMinuet);
  assert.deepEqual(app.source(), { name: 'MINUET', inferred: false });
  Doc.load(large);
  const begin = process.hrtime.bigint();
  move(85);
  console.log('256 sections, 128 patterns, one command in',
    Math.round(Number(process.hrtime.bigint() - begin) / 1e6), 'ms (pointer moves wait for rest)');
  Doc.load(score);
  // SPL library script test
  const splScript = [
    'use "genres"',
    'slide_blend("JAZZ", "DASTGAH", 50, 75)',
    'slide_layer("drums", 100)',
    'slide_hold("harmony", true)',
    'slide_reset()',
  ].join('\n');
  const splRes = await H.runSpl(splScript);
  assert.equal(splRes.ok, true, `SPL genre slider script failed: ${splRes.error}`);
  assert.equal(JSON.stringify(M.song), startJson, 'SPL slide_reset restores original song');

  {
  // the tune kept, a note changed on the way, and layers picked
  const lineNow = () => JSON.stringify(M.song.tracks[GS.extractTune(M.song, band).leadTrack].patterns.map(p => p.notes.map(n => [n.s, n.o || 0, n.n])));
  const tuneWas = lineNow();
  for (const genre of ['HOUSE', 'WALTZ']) {
    C.exec('band.sliderTarget', { genre, blend: '', mix: 0 }); if (genre === 'HOUSE') C.exec('band.sliderTune', { on: true });
    for (const value of [100, 50, 0, 70]) { C.exec('band.slider', { value }); assert.equal(lineNow(), tuneWas, `the tune is kept, ${genre} at ${value}`); }
  }
  C.exec('band.sliderReset');
  C.exec('band.sliderTarget', { genre: 'HOUSE', blend: '', mix: 0 }); C.exec('band.slider', { value: 70 });
  const drums70 = JSON.stringify(M.song.tracks.filter(t => t.mode === 3).map(t => t.patterns)), leadAt = GS.extractTune(M.song, band).leadTrack;
  const pi = M.song.tracks[leadAt].patterns.findIndex(p => p.notes.length), first = M.song.tracks[leadAt].patterns[pi].notes[0];
  Doc.dispatch([window.S88Ops.set(['tracks', leadAt, 'patterns', pi, 'notes', 0, 'n'], first.n + 7)], { label: 'BY HAND' });
  assert.equal(window.S88App.slider.state().position, 70, 'a note changed does not take the slider back');
  C.exec('band.slider', { value: 35 });
  assert(M.song.tracks[leadAt].patterns[pi].notes.some(n => n.s === first.s && n.n === first.n + 7), 'and stays as it was left');
  C.exec('band.slider', { value: 70 });
  assert.equal(JSON.stringify(M.song.tracks.filter(t => t.mode === 3).map(t => t.patterns)), drums70);
  C.exec('band.sliderReset'); assert.equal(JSON.stringify(M.song), startJson, 'Reset gives the original, without it');
  C.exec('band.sliderPick'); C.exec('band.sliderHold', { layer: 'drums', on: false }); C.exec('band.slider', { value: 100 });
  const at = window.S88App.slider.state().layers; assert.deepEqual([at.drums, at.bass, at.harmony], [100, 0, 0]);
  C.exec('band.sliderCross', { layer: 'bass', value: 50 }); assert(window.S88App.slider.state().layers.bass > 0, 'a crossing moved lets a held layer go');
  C.exec('band.sliderReset');
  C.exec('band.sliderTarget', { genre: 'HOUSE', blend: '', mix: 0 }); C.exec('band.sliderTune', { on: true }); C.exec('band.slider', { value: 60 }); C.exec('band.sliderCommit');
  C.exec('band.sliderTarget', { genre: 'FUNK', blend: '', mix: 0 }); C.exec('band.slider', { value: 100 }); assert.equal(lineNow(), tuneWas, 'the tune is kept toward a third genre too');
  C.exec('band.sliderReset');
  }
  console.log('PASS commands, single-step drag undo, layer hold, and SPL library');

  // 5. Case study table: Menuet in G (Petzold) + Built MINUET -> JAZZ + DASTGAH (50%) at 0, 25, 50, 75, 100
  const caseTarget = GS.makeTarget({ M, band, S }, { genre: 'JAZZ', blendGenre: 'DASTGAH', blendAmount: 50 }, 1);
  const caseLines = [
    '# Genre Slider Case: Minuet to Jazz + Dastgah (50%)',
    '',
    'Generated by `node tests/genre-slider.test.mjs --write-case` (seed `1`). Nobody has listened',
    'to these renders yet; this table records what changed in the notes, harmony, scale, tuning,',
    'instruments, and mix so a player can audition each stop.',
    '',
  ];
  for (const [title, song] of [
    ['Petzold Menuet in G (`ui/spl/scores/bach-menuet-g.spl`)', petzoldMinuet],
    ['Generated Minuet (`MINUET`, seed 1)', builtMinuet],
  ]) {
    caseLines.push(`## ${title}`, '');
    caseLines.push(
      '| Stop | BPM / Swing / Meter | Scale & Tuning | Chords | Contour | Out-of-scale | What changed |',
      '| ---: | --- | --- | --- | ---: | ---: | --- |'
    );
    for (const pos of stops) {
      const res = GS.slide(song, caseTarget, { position: pos, seed: 1, deps: { M, band, S } });
      const s = res.song;
      const m = s.meter ? `${s.meter.num}/${s.meter.den}` : (s.band?.meter === '34' ? '3/4' : '4/4');
      const sc = `${s.scale}${s.tuning ? ' (' + s.tuning.name + ')' : ''}`;
      const ch = (s.progs?.[0]?.chords || []).slice(0, 6)
        .map(c => (c.root || c.deg || 'I') + (c.q === 'MAJ' ? '' : ':' + c.q)).join(' ');
      const contour = GS.measureContour(song, s, band);
      const oos = outOfScaleNotes(s, M);
      const changed = res.account.filter(a => a.changed).map(a => `${a.name}: ${a.summary}`).join(' / ') || 'Unchanged (exact identity)';
      caseLines.push(
        `| ${pos}% | ${s.bpm} BPM, ${s.swing}% (1/${s.swingDiv}), ${m} | ${sc} | ${ch} | ${(contour.ratio * 100).toFixed(0)}% | ${oos} | ${changed} |`
      );
    }
    caseLines.push('');
  }

  if (process.argv.includes('--write-case')) {
    fs.writeFileSync(path.join(ROOT, 'docs/GENRE-SLIDER-CASE.md'), caseLines.join('\n'));
    console.log('Wrote docs/GENRE-SLIDER-CASE.md');
  }
  console.log('ALL GENRE SLIDER TESTS PASSED');
  process.exit(0);
}

main().catch(err => {
  process.stderr.write(String(err && err.stack || err) + '\n');
  process.exit(1);
});
