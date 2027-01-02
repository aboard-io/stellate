// STELLATE 88 core: MPE in (src/stellate88/Mpe.h), a controller that sends each finger's bend, pressure and slide on a
// channel of its own. The zones are this machine's, not the song's: a browser keeps them, the plugin's state has its own.
// A controller that says how it is set up (the MPE Configuration Message) sets them by itself. What a finger does is
// recorded on its note: note.x (Schema S.noteX), and is read by the sources PRESSURE, SLIDE and BEND
(function () {
'use strict';
const M = window.S88, C = window.S88C, A = window.S88App, Host = window.S88Host;
const KEY = 's88.mpe', RANGES = [2, 12, 24, 48, 96];
const ZONES = [{ name: 'OFF', lower: 0, upper: 0 }, { name: 'LOWER', lower: 15, upper: 0 }, { name: 'UPPER', lower: 0, upper: 15 }, { name: 'TWO ZONES', lower: 7, upper: 7 }];
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
const now = A.mpe = { lower: 0, upper: 0, bend: 48, masterBend: 2 };
const take = (/** @type {any} */ r) => { if (r && typeof r === 'object') for (const k of /** @type {(keyof typeof now)[]} */ (Object.keys(now))) if (Number.isFinite(r[k])) now[k] = r[k]; };
/** the zones to the machine, and kept in a browser @param {Partial<typeof now>} o */
A.mpeSet = o => {
  take(o);
  if (store && !M.plugin) try { store.setItem(KEY, JSON.stringify(now)); } catch (e) { /* kept for this run */ }
  if (M.call) Promise.resolve(M.call('mpe', Object.assign({}, now))).then(take).catch(() => {});
};
try { take(store && JSON.parse(store.getItem(KEY) || 'null')); } catch (e) { /* the defaults */ }
if (M.ready) M.ready.then(() => (M.plugin ? Promise.resolve(M.call ? M.call('mpe') : null).then(take) : now.lower || now.upper ? A.mpeSet({}) : null)).catch(() => {});
const zone = () => { const i = ZONES.findIndex(z => (z.lower > 0) === (now.lower > 0) && (z.upper > 0) === (now.upper > 0)); return Math.max(0, i); };
C.defs('zones', [
  { id: 'midi.mpe', outside: 'it sets the MIDI of this machine', args: { value: 'int?' }, label: 'MPE', noIcon: 'a choice', tip: 'Each finger bends, presses and slides its own note. The notes go to the track on channel 1, or 16 for the upper zone',
    get: () => zone(), opts: () => ZONES.map(z => z.name), gen: (c, r) => ({ value: Math.floor(r() * ZONES.length) }),
    run: (c, a) => { const z = ZONES[Host.clamp(a.value | 0, 0, ZONES.length - 1)]; A.mpeSet({ lower: z.lower, upper: z.upper }); } },
  { id: 'midi.mpeBend', outside: 'it sets the MIDI of this machine', args: { value: 'int?' }, label: 'BEND RANGE', short: 'BEND', noIcon: 'a choice', tip: 'Semitones a finger bends at most. Set the same on the controller',
    get: () => Math.max(0, RANGES.indexOf(now.bend)), opts: () => RANGES.map(String), gen: (c, r) => ({ value: Math.floor(r() * RANGES.length) }),
    run: (c, a) => A.mpeSet({ bend: RANGES[Host.clamp(a.value | 0, 0, RANGES.length - 1)] }) },
]);
})();
