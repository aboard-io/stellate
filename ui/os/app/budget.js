// STELLATE 88 core: the memory budget (docs/STELLATE88.md 22.10) (spec 48): the page's logic, no drawing. Moved from os/hires/budget.js, which draws them.
(function () {
'use strict';
const M = window.S88;
const A = window.S88App;
const B = M.BUDGET;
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
  const lim = M.song && M.song.limits, r = mem.r || /** @type {Partial<EngineBudget>} */ ({});
  // a steal since the last look: that track flashes
  (st.stolen || []).forEach((n, i) => { if (flash.seen[i] != null && n > flash.seen[i]) flash.at[i] = t; flash.seen[i] = n; });
  return { slots: (st.slots || 0) | 0, pool: (lim && lim.operators) || B.pool,
    rom: r.rom || B.rom, romUsed: r.romUsed || 0, ram: r.ram || B.ram, ramUsed: r.ramUsed || 0 };
};
// the tally as the engine last gave it, whole (the MEMORY page: items, cards); V.budgetAsk: ask now
/** @returns {Partial<EngineBudget>} */
A.budgetRaw = () => { A.budget(); return mem.r || {}; };
if (window.S88Web) window.S88Web.budgetRaw = A.budgetRaw;
A.budgetAsk = () => { mem.at = 0; };
// the track had a note taken by the budget in the last 300 ms
A.stealFlash = (/** @type {number} */ t) => now() - (flash.at[t] || -1e9) < 300;
const MB = (/** @type {number} */ b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0);
// what a note of a patch takes, said
A.patchCost = (/** @type {Partial<Patch> | null | undefined} */ p) => M.patchCost ? M.patchCost(p) : 0;
// what the page's drawing reads
A.budgetParts = { MB, FREE: B.pool };
})();
