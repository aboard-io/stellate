// The routes and LFOs of the sound on screen. mod.js supplies the commands to change them.
(function () {
'use strict';
const M = window.S88,
  D = window.S88D,
  A = window.S88App,
  C = window.S88C,
  U = window.S88State.U;
const NL = () => M.NUM_LFOS || 4,
  NR = () => M.MAX_ROUTES || 32;
const GROUPS = () => M.MOD_GROUPS || [];
const groupOf = (/** @type {Route} */ m) => (M.modGroupOf ? M.modGroupOf(m.dst) : -1);
const dstId = (/** @type {Partial<Route>} */ m) =>
  M.destId ? M.destId(m.dst) : /** @type {string} */ (m.dst);
const assigned = (/** @type {Route | null | undefined} */ m) =>
  !!m && (dstId(m) !== 'OFF' || m.src > 0 || m.amt !== 0); // a route in use (an empty one is a free slot)
const SRC_SHORT = [
  'OFF',
  'MENV',
  'LFO1',
  'LFO2',
  'GLFO',
  'VEL',
  'KEY',
  'WHEEL',
  'RAND',
  'AENV',
  'LANE',
  'SING',
  'LFO3',
  'LFO4',
  'RVEL',
  'PRES'
];
const divOf = (/** @type {Partial<Lfo>} */ L) =>
  L.div != null ? L.div : M.lfoDivOfSync ? M.lfoDivOfSync((L.sync || 0) | 0) : 0;
// DRAWN's steps: as drawn, or (none drawn yet) the old drawn curve at 16 steps
const stepsOf = (/** @type {Partial<Lfo>} */ L) =>
  Array.isArray(L.steps) && L.steps.length
    ? L.steps.slice()
    : Array.from({ length: 16 }, (_, i) =>
        Math.round(M.lfoShapeAt(11, (i + 0.5) / 16, { steps: [] }) * 100)
      );
// a route's amount in its unit (section 31: a pitch in cents, the cutoff in semitones, a level in dB)
/** @type {(m: Partial<Route> | null | undefined) => RouteUnit} */
const unitOf = m =>
  M.routeUnit
    ? M.routeUnit(m && m.dst != null ? m.dst : 'OFF')
    : {
        show: a => a,
        unshow: v => v,
        min: -100,
        max: 100,
        step: 1,
        fmt: v => C.fmt.signed(Math.round(v)),
        unit: '%'
      };
// List higher insert destinations only where the insert has that knob.
/** @type {(id: string, t?: number) => boolean} */
const destShown = (id, t) => {
  const m = /^INSERT (\d+) P(\d+)$/.exec(id);
  if (!m || +m[2] <= 4) return true;
  const tr = M.song && M.song.tracks[t != null ? t : U.track],
    x = tr && A.inserts(tr)[+m[1] - 1];
  return (
    !!x && !M.LABS[x.type]?.fields[+m[2] - 1]?.[3] && D.insertParams(x, M.song).length >= +m[2]
  );
};
A.destShown = destShown;
const groupDests = (/** @type {number} */ g) =>
  (GROUPS()[g] || { dsts: [] }).dsts
    .filter(id => destShown(id))
    .concat(GROUPS()[g]?.id === 'INSERTS' ? M.furtherDests(M.song?.tracks[U.track]) : []);
/** @type {Record<string, string>} */
const GSHORT = {
  'OP A': 'OP A',
  'OP B': 'OP B',
  'OP C': 'OP C',
  'OP D': 'OP D',
  VOICE: 'VOICE',
  FILTER: 'FILTER',
  AMP: 'AMP',
  ENVELOPES: 'ENVS',
  LFOS: 'LFOS',
  DAC: 'DAC',
  SPEECH: 'SING',
  'TRACK/MIX': 'MIX',
  INSERTS: 'INS',
  EFFECTS: 'FX',
  VIDEO: 'VID'
};
A.lfoRuns = L => (L.once ? 'once' : L.retrig ? 'note' : L.share ? 'shared' : 'free');
A.modLo = {
  GROUPS,
  groupOf,
  groupDests,
  assigned,
  dstId,
  SRC_SHORT,
  GSHORT,
  NL,
  NR,
  stepsOf,
  divOf,
  unitOf
};
})();
