// STELLATE 88 core: the memory budget (docs/STELLATE88.md 22.10) (spec 48): the page's logic and commands, no drawing. Moved from os/hires/budget.js, which draws them.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const A = window.S88App;
const B = M.BUDGET || { pool: 256, poolExpanded: 512, rom: 16 << 20, ram: 2 << 20, ramExpanded: 8 << 20 };
/** @type {{ at: number, busy: boolean, r: EngineBudget | null }} */
const mem = { at: 0, busy: false, r: null };
/** @type {{ seen: number[], at: number[] }} */
const flash = { seen: [], at: [] };
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
A.budget = () => {
  const st = M.status || /** @type {Partial<EngineStatus>} */ ({}), t = now();
  if (M.call && !mem.busy && t - mem.at > 1000) {
    mem.busy = true; mem.at = t;
    Promise.resolve(M.call('budget')).then(r => { if (r && typeof r === 'object') mem.r = r; }).catch(() => {}).then(() => { mem.busy = false; });
  }
  const lim = M.song && M.song.limits, ex = !!(M.song && M.song.machine && M.song.machine.expanded), r = mem.r && !!mem.r.expanded === ex ? mem.r : /** @type {Partial<EngineBudget>} */ ({}); // (a tally of the other machine: not yet)
  // a steal since the last look: that track flashes
  (st.stolen || []).forEach((n, i) => { if (flash.seen[i] != null && n > flash.seen[i]) flash.at[i] = t; flash.seen[i] = n; });
  // (the status's pool lags a card's change by a block or so: when it is the other machine's, the song's machine says)
  const stPool = lim ? lim.operators || 65535 : st.slotsMax && (st.slotsMax > B.pool) === ex ? st.slotsMax : 0;
  return { slots: (st.slots || 0) | 0, pool: stPool || r.pool || (ex ? B.poolExpanded : B.pool), expanded: ex,
    rom: r.rom || B.rom, romUsed: r.romUsed || 0, ram: r.ram || (ex ? B.ramExpanded : B.ram), ramUsed: r.ramUsed || 0, disk: r.disk || 0, diskUsed: r.diskUsed || 0 };
};
// the tally as the engine last gave it, whole (the MEMORY page: items, cards, what a small machine would hold); V.budgetAsk: ask now
/** @returns {Partial<EngineBudget>} */
A.budgetRaw = () => { A.budget(); return mem.r || {}; };
if (window.S88Web) window.S88Web.budgetRaw = A.budgetRaw;
A.budgetAsk = () => { mem.at = 0; };
// the track had a note taken by the budget in the last 300 ms
A.stealFlash = (/** @type {number} */ t) => now() - (flash.at[t] || -1e9) < 300;
const MB = (/** @type {number} */ b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0);
// what a note of a patch takes, said
A.patchCost = (/** @type {Partial<Patch> | null | undefined} */ p) => M.patchCost ? M.patchCost(p) : 0;
C.defs('global', [
  { id: 'machine.expanded', args: {}, label: 'EXPANDED', noIcon: 'a card: its label', when: c => !c.s.limits, whyNot: 'This song has limits: memory and operators are set there', on: c => !!(c.s.machine && c.s.machine.expanded),
    tip: c => (c.s.machine && c.s.machine.expanded) ? 'EXPANDED is in: twice the slots, 8 MB of RAM and a disk' : 'The EXPANDED card: twice the slots, 8 MB of RAM and a disk',
    gen: () => ({}), run: c => {
      const on = !(c.s.machine && c.s.machine.expanded); mem.at = 0;
      Host.say(on ? 'EXPANDED: ' + B.poolExpanded + ' slots, ' + MB(B.ramExpanded) + ' MB RAM' : 'EXPANDED out: ' + B.pool + ' slots, ' + MB(B.ram) + ' MB RAM');
      return [window.S88Ops.set(['machine'], Object.assign({}, c.s.machine || {}, { expanded: on ? 1 : 0 }))];
    } },
]);
// what the page's drawing reads
A.budgetParts = { MB };
})();
