// VOICE SURVEY: the engine's singers sung on the material the reference recordings hold (docs/VOICE-MEASURED.md), measured
// by tools/voice_measure.mjs, and compared with the references' measures.
//
//   node tools/voice_survey.mjs render REF.json OUT.json [--engines 0,1,2,3] [--types 0,1,2,3] [--jobs 8]
//        every engine and voice type: each vowel held at the reference's low, middle and high pitch for the type (from
//        REF's long tones), straight, soft and loud; a swell (EFFORT by channel pressure); a scale and an arpeggio,
//        straight and with vibrato; breathy, belted and fry scales; a sung phrase with words
//   node tools/voice_survey.mjs compare REF.json ENGINE.json [--md]
//        the tables: each measure's median and spread over the reference's singers, by voice type, against each engine's
//
// REF.json is a batch of the references measured (the VocalSet survey: items with singer, sex, type, kind, tech, vowel
// and summary). The engine's items carry the same fields (singer "E<engine>-<type>").
import { readFileSync, writeFileSync } from 'node:fs';
import { batch, median } from './voice_measure.mjs';

export const ENGINES = ['KLATT', 'TUBE', 'FOF', 'CUBE'];
export const TYPES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO'];
// the reference's voice types as the engine's (the countertenor is left out of the groups)
export const GROUP = { bass: 'BASS', 'bass-baritone': 'BASS', baritone: 'BASS', tenor: 'TENOR', mezzo: 'ALTO', soprano: 'SOPRANO' };
const VOWELS = { a: 'ah', e: 'eh', i: 'ee', o: 'oh', u: 'oo' };
const midi = hz => Math.round(69 + 12 * Math.log2(hz / 440));

/** The reference's held pitches by type: the long tones' notes, low, middle, high (MIDI), medians over the singers. */
export function refPitches(ref) {
  const out = {};
  for (const T of TYPES) {
    const notes = [[], [], []];
    for (const r of ref) {
      if (GROUP[r.type] !== T || r.kind !== 'long_tones' || r.tech !== 'straight' || !r.summary.held) continue;
      const h = r.summary.held.filter(n => n.f0 > 0).sort((a, b) => a.f0 - b.f0);
      if (h.length !== 3) continue;
      h.forEach((n, i) => notes[i].push(midi(n.f0)));
    }
    out[T] = notes.map(n => Math.round(median(n)));
  }
  return out;
}

/** The scale and the arpeggio the reference sings (VocalSet: a major scale up a ninth and down, the arpeggio 1 3 5 8 10 8 5 3 1). */
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 12, 11, 9, 7, 5, 4, 2, 0], ARP = [0, 4, 7, 12, 16, 12, 7, 4, 0];
// "Row, row, row your boat, gently down the stream" (the VocalSet excerpt "row"), a syllable a note: C C C D E, E D E F G
const ROW = { lyric: 'row row row your boat gent- ly down the stream', steps: [0, 0, 0, 2, 4, 4, 2, 4, 5, 7], durs: [0.6, 0.6, 0.45, 0.15, 0.6, 0.45, 0.15, 0.45, 0.15, 1.2] };

export function engineItems(pitches, { engines = [0, 1, 2, 3], types = [0, 1, 2, 3] } = {}) {
  const items = [];
  for (const e of engines) for (const t of types) {
    const T = TYPES[t], [lo, mid, hi] = pitches[T], singer = `E${e}-${T}`;
    const base = { singer, sex: t < 2 ? 'M' : 'F', type: T, engine: ENGINES[e] };
    const set = { engine: e, voiceType: t, choir: 1, harmony: 0 }, opt = { fmin: t < 2 ? 55 : 100, fmax: t < 2 ? 900 : 1500 };
    const S = (extra, o = {}) => ({ preset: 'Lead singer, sung', set: { ...set, ...(extra.set ?? {}) }, ...o });
    // held vowels: straight (no vibrato), pp (soft, the preset's vibrato) and forte (loud)
    for (const [v, word] of Object.entries(VOWELS)) for (const [tech, vel, vib] of [['straight', 100, 0], ['pp', 40, null], ['forte', 127, null]]) {
      const notes = [lo, mid, hi].flatMap((k, i) => [{ key: k, dur: 3 }, ...(i < 2 ? [{ key: null, dur: 0.6 }] : [])]);
      items.push({ ...base, id: `${singer}/long_tones/${tech}/${v}`, kind: 'long_tones', tech, vowel: v, opt, sing: S({}, { lyric: word, notes, vel, vib }) });
    }
    // a swell: EFFORT from 0 to 100 and back by channel pressure over 6 s, held at the middle pitch
    for (const [v, word] of Object.entries(VOWELS))
      items.push({ ...base, id: `${singer}/long_tones/messa/${v}`, kind: 'long_tones', tech: 'messa', vowel: v, opt,
        sing: S({ set: { effort: 0 } }, { lyric: word, notes: [{ key: mid, dur: 6 }], routes: [{ src: 'PRESSURE', dst: 'EFFORT', amt: 100 }], pressure: '0:0,0.1:0,3.1:1,6.1:0' }) });
    // scales and arpeggios on each vowel: straight and with vibrato; breathy, belted and fry on AH and EE
    for (const [kind, pat, d] of [['scales', SCALE, 0.8], ['arpeggios', ARP, 0.9]]) {
      for (const [v, word] of Object.entries(VOWELS)) for (const [tech, vib, extra, vel] of [['straight', 0, {}, 100], ['vibrato', null, {}, 100],
        ['breathy', 0, { set: { breath: 80, effort: 15, rd: 1.8 } }, 70], ['belt', 0, { set: { effort: 100, rd: 0.45 } }, 127], ['vocal_fry', 0, { set: { fry: 85 } }, 80]]) {
        if (!['straight', 'vibrato'].includes(tech) && !['a', 'i'].includes(v)) continue;
        const root = tech === 'vocal_fry' ? lo - 5 : lo;
        items.push({ ...base, id: `${singer}/${kind}/${tech}/${v}`, kind, tech, vowel: v, opt: tech === 'vocal_fry' ? { ...opt, fmin: 35 } : opt,
          sing: S(extra, { lyric: word, notes: pat.map(s => ({ key: root + s, dur: d })), vel, vib }) });
      }
    }
    // the phrase, straight and with vibrato
    for (const [tech, vib] of [['straight', 0], ['vibrato', null]])
      items.push({ ...base, id: `${singer}/excerpts/${tech}/row`, kind: 'excerpts', tech, vowel: null, opt: { ...opt, words: true },
        sing: S({}, { lyric: ROW.lyric, notes: ROW.steps.map((s, i) => ({ key: mid + s, dur: ROW.durs[i] * 1.4 })), vib }) });
  }
  return items;
}

// ---- the comparison

const q = (a, p) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); if (!b.length) return NaN; const i = (b.length - 1) * p, k = Math.floor(i); return b[k] + (b[Math.min(k + 1, b.length - 1)] - b[k]) * (i - k); };
/** Per singer the median of a measure over its items, then over singers: { med, lo (25 %), hi (75 %), n singers }. */
export function across(rows, get) {
  const by = new Map();
  for (const r of rows) { const v = get(r); if (!Number.isFinite(v)) continue; (by.get(r.singer) ?? by.set(r.singer, []).get(r.singer)).push(v); }
  const per = [...by.values()].map(v => median(v));
  return { med: median(per), lo: q(per, 0.25), hi: q(per, 0.75), n: per.length, items: [...by.values()].reduce((s, v) => s + v.length, 0) };
}
const held = r => r.summary?.held ?? [];
const heldMap = (get, pick = () => true) => r => median(held(r).filter(pick).map(get));
// the measures of the tables: [name, unit, rows' filter, the value of a row]
export const MEASURES = [
  ['pitch: wander of a held straight note (SD of the slow contour)', 'cents', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.wanderCents)],
  ['pitch: drift of a held straight note', 'cents/s (abs)', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => Math.abs(h.driftCentsPerS))],
  ['pitch: jitter, local', '%', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.jitterLocalPct)],
  ['pitch: jitter against a 5-period mean', '%', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.jitterPpq5Pct)],
  ['onset: scoop (first 15 ms against the note)', 'cents', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => r.summary?.edges?.scoopCents],
  ['onset: scoop, its size either way', 'cents', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => Math.abs(r.summary?.edges?.scoopCents)],
  ['onset: settles within 15 cents after', 'ms', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => r.summary?.edges?.settleMs],
  ['onset: attack 10..90 %', 'ms', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => r.summary?.edges?.attackMs],
  ['offset: decay 90..10 %', 'ms', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => r.summary?.edges?.decayMs],
  ['offset: pitch in the last 100 ms against the note', 'cents', r => r.kind === 'long_tones' && ['forte', 'pp', 'straight'].includes(r.tech), r => r.summary?.edges?.endCents],
  ['vibrato: rate (held, forte and pp)', 'Hz', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.rateCycles, h => h.vibrato?.present)],
  ['vibrato: extent (half peak to peak)', 'cents', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.extent, h => h.vibrato?.present)],
  ['vibrato: share of held forte/pp notes with one', '%', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), r => held(r).length ? 100 * held(r).filter(h => h.vibrato?.present).length / held(r).length : NaN],
  ['vibrato: rate, cycle-to-cycle CV', '%', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.rateCvPct, h => h.vibrato?.present)],
  ['vibrato: extent, cycle-to-cycle CV', '%', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.extentCvPct, h => h.vibrato?.present)],
  ['vibrato: onset, extent at half (from the note start)', 's', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.onsetHalfS, h => h.vibrato?.present)],
  ['vibrato: level moving with it', 'dB p-p', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.level?.depth, h => h.vibrato?.present)],
  ['vibrato: each harmonic moving with it (median of H1..H12)', 'dB p-p', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.harmAmDb, h => h.vibrato?.present)],
  ['vibrato: harmonics\' phase spread (0 together, 1 every way)', '', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.harmPhaseSpread, h => h.vibrato?.present)],
  ['vibrato: centroid moving with it', 'Hz p-p', r => r.kind === 'long_tones' && ['forte', 'pp'].includes(r.tech), heldMap(h => h.vibrato?.centroid?.depth, h => h.vibrato?.present)],
  ['spectrum: H1-H2 (straight)', 'dB', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.h1h2)],
  ['spectrum: tilt through the harmonics to 5 kHz (straight)', 'dB/oct', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.tiltDbOct)],
  ['spectrum: alpha ratio 1-5 kHz / 0-1 kHz (straight)', 'dB', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.alphaDb)],
  ['spectrum: singer\'s formant, strongest 2.5-3.5 kHz re strongest (forte)', 'dB', r => r.kind === 'long_tones' && r.tech === 'forte', heldMap(h => h.singersFormantDb)],
  ['spectrum: singing power ratio (forte)', 'dB', r => r.kind === 'long_tones' && r.tech === 'forte', heldMap(h => h.sprDb)],
  ['spectrum: centroid (straight)', 'Hz', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.centroidHz)],
  ['noise: HNR (straight)', 'dB', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.hnrDb)],
  ['noise: HNR over max(2 kHz, 4 f0) (straight)', 'dB', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.hnrHighDb)],
  ['noise: aspiration pulse ratio (1 steady .. 4 pulsed)', '', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.noisePulse)],
  ['source: excitation sharpness (high band, periodic part)', '', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.excitation)],
  ['source: shimmer, local', 'dB', r => r.kind === 'long_tones' && r.tech === 'straight', heldMap(h => h.shimmerDb)],
  ['dynamics: level range of the swell', 'dB', r => r.kind === 'long_tones' && r.tech === 'messa', r => r.summary?.dynamics?.levelRangeDb],
  ['dynamics: alpha ratio per 10 dB of level (swell)', 'dB/10 dB', r => r.kind === 'long_tones' && r.tech === 'messa', r => r.summary?.dynamics?.alpha?.per10dB],
  ['dynamics: H1-H2 per 10 dB of level (swell)', 'dB/10 dB', r => r.kind === 'long_tones' && r.tech === 'messa', r => r.summary?.dynamics?.h1h2?.per10dB],
  ['dynamics: SPR per 10 dB of level (swell)', 'dB/10 dB', r => r.kind === 'long_tones' && r.tech === 'messa', r => r.summary?.dynamics?.spr?.per10dB],
  ['dynamics: forte against pp, level', 'dB', r => r.kind === 'long_tones' && r.tech === 'forte', null],
  ['dynamics: forte against pp, alpha ratio', 'dB', r => r.kind === 'long_tones' && r.tech === 'forte', null],
  ['dynamics: forte against pp, H1-H2', 'dB', r => r.kind === 'long_tones' && r.tech === 'forte', null],
  ['transitions: 20..80 % time (straight scales)', 'ms', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.ms],
  ['transitions: up', 'ms', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.msUp],
  ['transitions: down', 'ms', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.msDown],
  ['transitions: tails, 5..95 % over 20..80 % (1.5 straight line, 2.1 S)', '', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.shape],
  ['transitions: overshoot past the new note', 'cents', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.overshootCents],
  ['transitions: preparation against the move', 'cents', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.preparationCents],
  ['transitions: level dip', 'dB', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.dipDb],
  ['transitions: SD of the times within a scale (sameness)', 'ms', r => r.kind === 'scales' && r.tech === 'straight', r => r.summary?.transitions?.msSd],
  ['transitions: 20..80 % time (straight arpeggios)', 'ms', r => r.kind === 'arpeggios' && r.tech === 'straight', r => r.summary?.transitions?.ms],
  ['breathy: HNR', 'dB', r => r.tech === 'breathy', r => r.summary?.steady?.hnrDb],
  ['breathy: H1-H2', 'dB', r => r.tech === 'breathy', r => r.summary?.steady?.h1h2],
  ['breathy: aspiration pulse ratio', '', r => r.tech === 'breathy', r => r.summary?.steady?.noisePulse],
  ['belt: alpha ratio', 'dB', r => r.tech === 'belt', r => r.summary?.steady?.alphaDb],
  ['belt: H1-H2', 'dB', r => r.tech === 'belt', r => r.summary?.steady?.h1h2],
  ['belt: SPR', 'dB', r => r.tech === 'belt', r => r.summary?.steady?.sprDb],
  ['fry: jitter, local', '%', r => r.tech === 'vocal_fry', r => r.summary?.steady?.jitterLocalPct],
  ['fry: share of the sound voiced', '', r => r.tech === 'vocal_fry', r => r.summary?.voicedShare],
  ['words: gaps (consonants, breaths), median', 'ms', r => r.kind === 'excerpts', r => r.summary?.words?.gapMs],
  ['words: share of the phrase in gaps', '', r => r.kind === 'excerpts', r => r.summary?.words?.gapShare],
  ['words: F2 into the vowel, time to within 5 %', 'ms', r => r.kind === 'excerpts', r => r.summary?.words?.f2TransitionMs],
  ['words: transitions 20..80 % in the phrase', 'ms', r => r.kind === 'excerpts', r => r.summary?.transitions?.ms],
];

/** forte against pp: per singer, vowel and note (low, middle, high), the difference of a measure; medians. */
function fortePp(rows, get) {
  const key = r => `${r.singer}|${r.vowel}`, pp = new Map(rows.filter(r => r.kind === 'long_tones' && r.tech === 'pp').map(r => [key(r), r]));
  const out = [];
  for (const f of rows.filter(r => r.kind === 'long_tones' && r.tech === 'forte')) {
    const p = pp.get(key(f)); if (!p) continue;
    const a = held(f).sort((x, y) => x.f0 - y.f0), b = held(p).sort((x, y) => x.f0 - y.f0);
    if (a.length !== b.length) continue;
    const d = a.map((h, i) => get(h) - get(b[i])).filter(Number.isFinite);
    if (d.length) out.push({ singer: f.singer, v: median(d) });
  }
  return out;
}

export function compare(ref, eng) {
  const groups = TYPES.map(T => ({ T, ref: ref.filter(r => GROUP[r.type] === T), eng: ENGINES.map(E => eng.filter(r => r.type === T && r.engine === E)) }));
  const allRef = ref.filter(r => GROUP[r.type]);
  const rows = [];
  for (const [name, unit, pick, get] of MEASURES) {
    const fp = name.startsWith('dynamics: forte against pp');
    const g2 = fp ? (name.endsWith('level') ? h => h.level : name.endsWith('alpha ratio') ? h => h.alphaDb : h => h.h1h2) : null;
    const val = set => fp ? (() => { const d = fortePp(set, g2); return across(d, x => x.v); })() : across(set.filter(pick), get);
    rows.push({ name, unit, all: val(allRef), byType: groups.map(g => ({ T: g.T, ref: val(g.ref), eng: g.eng.map(e => val(e)) })) });
  }
  return rows;
}

const fmt = x => !Number.isFinite(x) ? '-' : Math.abs(x) >= 100 ? String(Math.round(x)) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2);
export function markdown(rows) {
  const L = [];
  for (const r of rows) {
    L.push(`**${r.name}**${r.unit ? ` (${r.unit})` : ''}. All 19 singers: ${fmt(r.all.med)} [${fmt(r.all.lo)}, ${fmt(r.all.hi)}] (${r.all.n} singers)`, '',
      `| type | real singers: median [IQR] (n) | ${ENGINES.join(' | ')} |`, `|---|---|${ENGINES.map(() => '---').join('|')}|`);
    for (const b of r.byType) L.push(`| ${b.T} | ${fmt(b.ref.med)} [${fmt(b.ref.lo)}, ${fmt(b.ref.hi)}] (${b.ref.n}) | ${b.eng.map(e => fmt(e.med)).join(' | ')} |`);
    L.push('');
  }
  return L.join('\n');
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  if (argv[0] === 'render') {
    const ref = JSON.parse(readFileSync(argv[1], 'utf8')), pitches = refPitches(ref);
    console.error('pitches (MIDI, low middle high):', JSON.stringify(pitches));
    const items = engineItems(pitches, { engines: arg('engines', '0,1,2,3').split(',').map(Number), types: arg('types', '0,1,2,3').split(',').map(Number) });
    console.error(items.length + ' renders');
    writeFileSync(argv[2], JSON.stringify(await batch(items, { jobs: +arg('jobs', 0) || undefined })));
  } else if (argv[0] === 'compare') {
    const rows = compare(JSON.parse(readFileSync(argv[1], 'utf8')), JSON.parse(readFileSync(argv[2], 'utf8')));
    console.log(argv.includes('--md') ? markdown(rows) : JSON.stringify(rows, null, 1));
  } else console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n'));
}
if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) await main(process.argv.slice(2));
