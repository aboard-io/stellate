// Generalized Sticky Notes runtime for the Handwriting Canvas (docs/HANDWRITING.md).
// All definitions (kinds, chord moods, quality groups, classical/dance/jazz progressions,
// transition families, and effect/modulation sticky recipes) live in SPL at
// ui/spl/libraries/sticky.spl and are baked into ui/sticky-data.js by tools/spl_sticky.mjs.
// This thin runtime only computes live song-dependent projections (Roman numerals, S88ChordWhy
// analysis, chord/transition spans) and exposes one extensible API for every sticky-note kind.
(function (root) {
'use strict';
const msg = root.S88L10n ? root.S88L10n.t : (k => k);
const mod = (n, m = 12) => ((n % m) + m) % m;
const D = root.S88StickyData || { kinds: [], moods: [], qualGroups: [], progressions: [], txGroups: [], fxStickies: [], modStickies: [] };

// Literal message lookup tables for l10n static checks
const MOOD_LABEL = {
  happy:   () => msg('sticky-mood-happy'),
  sad:     () => msg('sticky-mood-sad'),
  dreamy:  () => msg('sticky-mood-dreamy'),
  complex: () => msg('sticky-mood-complex'),
  open:    () => msg('sticky-mood-open'),
  pull:    () => msg('sticky-mood-pull'),
  twist:   () => msg('sticky-mood-twist'),
  dark:    () => msg('sticky-mood-dark'),
};
const TX_LABEL = {
  'sticky-tx-rise':  () => msg('sticky-tx-rise'),
  'sticky-tx-cut':   () => msg('sticky-tx-cut'),
  'sticky-tx-space': () => msg('sticky-tx-space'),
  'sticky-tx-warp':  () => msg('sticky-tx-warp'),
};

const KINDS = D.kinds;
const MOODS = Object.fromEntries(D.moods.map(m => [m.key, m]));
const MOOD_LIST = D.moods.map(m => m.key);
const quality = { Triads: 'sticky-triads', '7ths': 'sticky-sevenths', Complex: 'sticky-mood-complex' };
const QUAL_GROUPS = D.qualGroups.map(g => [msg(quality[g.name]), g.list]);
const labelKey = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const modeName = mode => msg('sticky-mode-' + labelKey(mode));
const PROGRESSIONS = D.progressions.map(p => ({ ...p, name: msg('sticky-prog-' + labelKey(p.name)) }));
const TX_GROUPS = D.txGroups.map(g => ({ ...g, tag: msg('sticky-tag-' + g.id), label: TX_LABEL[g.labelKey] || (() => g.tag) }));
const FX_STICKIES = D.fxStickies;
const MOD_STICKIES = D.modStickies;

/** Extensible lookup for any sticky-note kind defined in sticky.spl (chord, transition, effect, mod, ...). */
function stickiesOf(kind) {
  if (kind === 'chord') return D.moods;
  if (kind === 'transition') return TX_GROUPS;
  if (kind === 'effect') return FX_STICKIES;
  if (kind === 'mod') return MOD_STICKIES;
  return [];
}

function txFeel(mode) {
  const m = String(mode || '').toUpperCase();
  return TX_GROUPS.find(g => g.modes.includes(m)) || TX_GROUPS[3];
}

// ---------------------------------------------------------------- Roman numeral helper
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function romanOf(ch, s) {
  const M = root.S88, H = root.S88Chords;
  if (!ch || !M) return '';
  const pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR');
  if (!pcs) return ch.deg || '';
  const rel = mod(pcs.root - (s.key || 0));
  const steps = M.scaleSteps?.(s.scale || 'MAJOR') || M.SCALES.MAJOR;
  const diat = steps.length === 7 ? steps : M.SCALES.MAJOR;
  let idx = diat.indexOf(rel), acc = '';
  if (idx < 0) {
    idx = diat.indexOf(mod(rel + 1));
    if (idx >= 0) acc = '♭';
    else { idx = diat.indexOf(mod(rel - 1)); acc = idx >= 0 ? '♯' : ''; }
  }
  const fam = H?.family ? H.family(pcs.q).name : '';
  const minor = fam === 'minor' || fam === 'dim';
  let sym = acc + (idx >= 0 ? (minor ? ROMANS[idx].toLowerCase() : ROMANS[idx]) : '?');
  const q = String(pcs.q || 'MAJ').toUpperCase();
  if (q === 'DIM') sym += '°';
  else if (q === 'M7B5') sym += 'ø7';
  else if (q === 'AUG') sym += '+';
  else if (q === 'MAJ7') sym += '△7';
  else if (q === 'M7' || q === '7') sym += '7';
  else if (q === '9' || q === 'MIN9') sym += '9';
  else if (q === '11') sym += '11';
  else if (q === '13') sym += '13';
  else if (q === 'SUS2') sym += 'sus2';
  else if (q === 'SUS4') sym += 'sus4';
  else if (q === 'ADD9') sym += 'add9';
  else if (q === '6' || q === 'M6') sym += '6';
  else if (q === '5') sym += '5';
  if (ch.inv === 1) sym += '⁶';
  else if (ch.inv === 2) sym += '⁶₄';
  return sym;
}

// ---------------------------------------------------------------- emotional + functional classification
function classify(ch, list, s, i = 0, turns = true) {
  const M = root.S88, H = root.S88Chords, Why = root.S88ChordWhy;
  const pcs = M?.chordPcs?.(ch, s.key || 0, s.scale || 'MAJOR');
  const rel = pcs ? mod(pcs.root - (s.key || 0)) : 0;
  const q = String(pcs?.q || ch?.q || 'MAJ').toUpperCase();
  const fam = H?.family ? H.family(q).name : (q.startsWith('M') && q !== 'MAJ' && q !== 'MAJ7' ? 'minor' : 'major');
  const inKey = pcs ? pcs.tones.every(t => M.inScale(mod(pcs.root + t), { key: s.key || 0, scale: s.scale || 'MAJOR' })) : true;
  const roman = romanOf(ch, s);

  let why = null;
  try { if (Why?.at && list?.length) why = Why.at(list, s, i, { turns }); } catch { /* pure fallback */ }

  let key = 'open';
  const isComplex = ['9', 'MIN9', '11', '13', 'M7B5', 'AUG'].includes(q);
  const isDreamy = ['MAJ7', 'ADD9', '6'].includes(q);
  const isSus = ['SUS2', 'SUS4'].includes(q);
  const isDom = q === '7' || (fam === 'major' && rel === 7) || q === '9' || q === '11' || q === '13';

  if (q === 'DIM' || q === 'M7B5' || q === 'AUG') key = 'dark';
  else if (why?.kind === 'surprise' || (!inKey && rel !== 7 && !isComplex)) key = 'twist';
  else if (rel === 0 && (q === 'MAJ' || q === 'ADD9' || q === '6' || q === '5')) key = 'happy';
  else if (rel === 0 && fam === 'minor' && q !== 'MIN9') key = 'sad';
  else if (rel === 7 && (fam === 'major' || q === '7' || q === '9' || q === '13')) key = 'pull';
  else if (isComplex) key = 'complex';
  else if (isDreamy) key = 'dreamy';
  else if (isSus) key = 'open';
  else if (isDom && why?.kind === 'tension') key = 'pull';
  else if (fam === 'minor') key = 'sad';
  else if (rel === 5 || rel === 4) key = 'open';
  else if (fam === 'major') key = 'happy';

  const m = MOODS[key] || D.moods[0];
  const roleMap = { home: 'Home', away: 'Away', tension: 'Pull', colour: 'Color', surprise: 'Twist' };
  const role = why?.kind ? (roleMap[why.kind] || m.role) : m.role;
  const moodLabel = MOOD_LABEL[key]?.() || m.label;
  return { ...m, label: moodLabel, role: msg('sticky-role-' + labelKey(role)), roman, why, inKey, rel, q, fam };
}

/** Transform a chord using the declarative rule from sticky.spl chord_moods(). */
function applyMood(ch, moodKey, s) {
  const M = root.S88;
  const scaleSteps = M?.scaleSteps?.(s.scale || 'MAJOR') || M?.SCALES?.MAJOR || [0, 2, 4, 5, 7, 9, 11];
  const isMinorKey = scaleSteps.includes(3) && !scaleSteps.includes(4);
  const m = MOODS[moodKey];
  if (!m) return ch;
  const next = { ...ch };
  if (moodKey === 'dreamy') next.q = isMinorKey ? m.minorQ : m.majorQ;
  else if (moodKey === 'complex') next.q = ['MIN', 'M7', 'MIN9', 'M6'].includes(ch.q) ? m.fromMinorQ : m.defaultQ;
  else if (moodKey === 'twist') { next.deg = isMinorKey ? m.minorDeg : m.majorDeg; next.q = m.q; delete next.root; }
  else if (m.q) next.q = m.q;
  return next;
}

/** Flatten the song's chord spans with editable prog index `p` and chord index `i` for the canvas sticky-note lane. */
function chordSpans(s, maxStep = 4096) {
  const out = [];
  let start = 0;
  const parts = s.sections?.length ? s.sections : [{ scene: s.scenes?.[0]?.id, bars: 1 }];
  for (let k = 0; k < parts.length; k++) {
    const sec = parts[k];
    const spanSteps = (sec.bars || 1) * (sec.repeat || 1) * 16;
    const end = Math.min(maxStep, start + spanSteps);
    const sc = s.scenes?.find(x => x.id === sec.scene);
    const pIdx = Math.max(0, (s.progs || []).findIndex(pr => pr.id === sc?.prog));
    const prog = (s.progs || [])[pIdx] || (s.progs || [])[0];
    const list = prog?.chords || [];
    if (list.length) {
      let at = start, ci = 0;
      while (at < end && out.length < 256) {
        const ch = list[ci % list.length];
        const w = Math.max(1, (ch.beats || 4) * 4);
        const to = Math.min(end, at + w);
        const i = ci % list.length;
        const name = root.S88ChordWhy?.name ? root.S88ChordWhy.name(ch, s) : (ch.root || ch.deg || '');
        const info = classify(ch, list, s, i, true);
        out.push({ from: at, to, p: pIdx, i, k, ch, list, name, info, first: ci < list.length });
        at = to;
        ci++;
      }
    }
    start += spanSteps;
    if (start >= maxStep) break;
  }
  return out;
}

/** Return section boundaries with their active transition (if any) for transition sticky notes. */
function txSpans(s) {
  const M = root.S88;
  const out = [];
  let bar = 0;
  (s.sections || []).forEach((sec, k) => {
    const secBars = (sec.bars || 1) * (sec.repeat || 1);
    const endBar = bar + secBars;
    const tr = sec.transition && sec.transition.mode ? sec.transition : null;
    const lenBars = tr
      ? (tr.beat != null && tr.beats ? tr.beats / 4 : (M?.REMIX_BARS?.[Math.max(0, M.REMIX_LENGTHS.indexOf(tr.length || '1 BAR'))] || 1))
      : 0;
    const sc = s.scenes?.find(x => x.id === sec.scene);
    out.push({
      k, startBar: bar, endBar, secBars, name: sc?.name || msg('sticky-section', { number: k + 1 }),
      transition: tr, lenBars, feel: tr ? txFeel(tr.mode) : null,
      fromStep: Math.max(bar * 16, (endBar - lenBars) * 16), toStep: endBar * 16,
    });
    bar = endBar;
  });
  return out;
}

// Use the LFO card's small picture, with the same samples the song plays.
function trace(note) {
  const S = root.S88App.sticky, r = S.recipe(note.id);
  const values = S.picture(note).map(y => .5 + (y - .5) * .88 * note.amount / 100);
  return root.S88Moving.tile(S.wave(r), values);
}

root.S88HandSticky = { trace, modeName,
  KINDS, MOODS, MOOD_LIST, MOOD_LABEL, TX_GROUPS, FX_STICKIES, MOD_STICKIES,
  QUAL_GROUPS, PROGRESSIONS, stickiesOf, txFeel, romanOf, classify, applyMood, chordSpans, txSpans,
};
})(window);
