// STELLATE 88: LO-RES PLACE (docs/STELLATE88.md 67, 68; docs/HIG.md 13; HI-RES's PLACE), a card of MORE. The stage,
// HI-RES's own cube (V.placeCube) as LO-RES has every cube (LO.cube): the selected track the point (AZIMUTH round the
// head, DISTANCE, HEIGHT), where it can face a tap away (AHEAD, LEFT, RIGHT, BEHIND), REC (a gesture is its motion) and
// WANDER (once round the head); STILL while it moves. Then its PLACE (OFF, PHONES, SPEAKERS), DOPPLER, AIR, CENTRE;
// the three numbers under a fold; the master's LED filter. The commands: os/app/vintage.js, os/app/mix.js.
(function () {
'use strict';
const V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App;
const U = V.U;
const B = (/** @type {string} */ cmd, /** @type {CommandArgs} */ args, /** @type {string} */ label, /** @type {Partial<ButtonOpts>} */ o = {}) => ({ btn: Object.assign({ cmd, args, label, icon: null }, o) });
LO.opts['place.render'] = () => A.PLACE_RENDERS.slice();
LO.gets['place.render'] = () => Math.max(0, A.PLACE_RENDERS.indexOf(A.placeOf(V.tr()).render));
LO.add({ key: 'place', name: 'PLACE', icon: 'pMix', tab: 'more', hi: 'place', tip: 'Where each track sits around you',
  covers: ['place.render', 'place.value', 'place.doppler', 'place.air', 'place.reset', 'place.orbit', 'place.path', 'place.still', 'cube.rec', 'machine.led'],
  draw(r, p) {
    const b = LO.header(r, p), tr = V.tr(), P = A.placeAxes, desc = V.placeCube(), pl = A.placeOf(tr), y = P.y(pl.dist), z = P.z(pl.el), moves = !!A.placePath(window.S88.song, U.track);
    const col = /** @type {Colour} */ (desc.col);
    /** @type {LoRows} */
    const rows = [
      { text: tr.name + (pl.render === 'OFF' ? ' · WHERE ITS PAN PUTS IT' : ' · ' + pl.render), col: 'g5' },
      ...LO.cube('lo.pl.k', desc, { h: 110, places: [['AHEAD', 0], ['LEFT', -90], ['RIGHT', 90], ['BEHIND', 180]].map(([name, az]) => ({ name: String(name), at: [P.x(+az), y, z] })) }),
      { pick: 'place.render', label: 'PLACE' },
      { row: [B('place.doppler', {}, 'DOPPLER', { col }), B('place.air', {}, 'AIR', { col }), moves ? B('place.still', {}, 'STILL') : B('place.reset', {}, 'CENTRE')] },
      /** @type {any} */ ({ fold: 'lo.pl.k', head: 'BY NUMBER' }),
      ...['az', 'el', 'dist'].map(key => ({ bar: 'place.value', args: { key }, label: A.PLACE_FIELDS[key][0], col, o: { step: key === 'dist' ? 0.5 : 1 } })),
      ...(moves ? [{ row: [B('place.reset', {}, 'CENTRE')] }] : []),
      { head: 'THE OUTPUT' },
      { row: [B('machine.led', {}, 'LED FILTER', { col: 'amber', ink: 'ink' })] },
    ];
    LO.form('lo.pl', b, rows);
  } });
})();
