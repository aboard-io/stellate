// STELLATE 88 system software: the budget (docs/STELLATE88.md section 22). The ISD-88's pool of operator slots in use
// (live, from the engine's status), the ROM and the RAM from the engine's memory tally
// (Studio::memory, the command 'budget'); a small gauge HI-RES and LO-RES both draw (HI-RES's opens MEMORY, section 45); a track flashes when the budget
// takes one of its notes. Defines V.budget, V.budgetGauge,
// V.stealFlash.
(function () {
'use strict';
const Host = window.S88Host;
/** @type {S88Model} */
const M = window.S88;
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const { MB, FREE } = /** @type {any} */ (window.S88App).budgetParts; // (os/app/budget.js)
 // the engine's tally, asked for once a second at most
          // the budget's steals per track as last seen, and when each was last flashed
 // (the web engine asks it, SMART MIX off the audio thread)
// three thin bars: the slots, the ROM, the RAM; red when the slots run out
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {{ tell?: boolean }} [o] */
V.budgetGauge = (id, x, y, w, h, o = {}) => {
  const b = V.budget();
  /** @type {[number, string][]} */
  const rows = [[b.slots / Math.max(1, b.pool), 'play'], [b.romUsed / b.rom, 'g5'], [b.ramUsed / b.ram, 'select']];
  G.fill(x, y, w, h, 'well');
  const rh = Math.max(2, Math.floor((h - 2) / rows.length) - 1), stolen = (M.status && M.status.stolen || []).some((_, i) => V.stealFlash(i));
  rows.forEach(([f, col], i) => {
    const ry = y + 1 + i * (rh + 1), fw = Math.round((w - 2) * Math.min(1, Math.max(0, f)));
    G.fill(x + 1, ry, w - 2, rh, 'g8');
    G.fill(x + 1, ry, fw, rh, i === 0 ? (stolen || f >= 1 ? 'rec' : f > 0.8 ? 'amber' : col) : i >= 2 && f > 0.95 ? 'amber' : col);
  });
  const tip = 'Slots ' + b.slots + (b.pool >= FREE ? '' : ' of ' + b.pool) + ', ROM ' + MB(b.romUsed) + ' of ' + MB(b.rom) + ' MB, RAM ' + MB(b.ramUsed) + ' of ' + MB(b.ram) + ' MB';
  // (LO-RES: too small for a finger, so it only tells)
  if (o.tell) K.region(x, y, w, h, { id, tip });
  else K.region(x, y, w, h, { id, cursor: 'finger', cmd: 'go.memory', tip, click: () => C.exec('go.memory') }); // (the MEMORY page: what is where)
};
})();
