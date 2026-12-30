// THE TABLE THROUGH THE COMMAND GRAPH, with no screen.
// Runs the Room / Table commands directly against tests/headless.js so tools/compose/table.cjs
// and tools/compose/table-guest.cjs verify the real command graph without legacy 2D table DOM.
'use strict';
const { begin } = require('./session.cjs');

/** @param {{ screen?: 'desk' | 'phone', H?: unknown }} [o] */
async function table({ screen = 'desk', H } = {}) {
  const b = H
    ? { H, C: window.S88C, M: window.S88, song: () => window.S88.song }
    : await begin();
  const { C } = b;
  const A = window.S88App;
  const T = window.S88Tabletop;
  const hand = C.hand;
  const state = { screen, t: 0, offers: 0, blank: 0, views: 0 };
  hand.clear();

  const called = (/** @type {any} */ t) => T.called(A.tabletop(), t);
  const thing = (/** @type {string} */ n) => {
    const s = A.tabletop();
    const found = s?.things.find((/** @type {any} */ q) => called(q) === n);
    if (!found) {
      const names = (s?.things || []).map(called).join(', ');
      throw new Error(`There is no ${n} on the table. There is ${names}`);
    }
    return found;
  };
  const run = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ args = {}) => {
    const res = C.exec(id, args, { confirmed: true });
    if (res === false) throw new Error(`${id} refused: ${C.whyNot?.(id, args) || ''}`);
    const next = C.help.next({ most: 3 });
    ++state.offers;
    if (!next.some((/** @type {any} */ h) => /^room\./.test(h.command))) ++state.blank;
    return res;
  };

  return {
    b,
    C,
    song: b.song,
    state,
    hand,
    called,
    thing,
    run,
    table: () => A.tabletop(),
    tape: () => b.song().tapeTable,
    async begin({ bpm = 100 } = {}) {
      await b.H.ready;
      C.exec('song.bpm', { value: bpm }, { confirmed: true });
      await C.exec('track.add', { mode: 0 }, { confirmed: true });
      state.t = b.song().tracks.length - 1;
      A.U.track = state.t;
      hand.clear();
      state.offers = 0;
      state.blank = 0;
      C.help.asked?.splice?.(0);
      return this;
    },
    quiet(/** @type {string} */ id, /** @type {Record<string, unknown>} */ args = {}) {
      const res = C.exec(id, args, { confirmed: true });
      if (res === false) throw new Error(`${id} refused: ${C.whyNot?.(id, args) || ''}`);
      return res;
    },
    fresh() {
      hand.clear();
      state.offers = 0;
      state.blank = 0;
      state.views = 0;
    },
    undo() {
      return run('edit.undo', {});
    },
    weigh() {
      const f = hand.friction();
      return {
        commands: state.offers,
        refused: f.refused,
        'no help': `${state.blank} of ${state.offers}`,
      };
    },
    end() {},
  };
}

module.exports = { table };
