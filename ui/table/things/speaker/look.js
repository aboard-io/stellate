// A loudspeaker on a stand. Its front looks along x. Its cone goes as the engine says, and its plate has the name of the track it is of.
(function () {
'use strict';
const plates = new Map(), WIDE = 640, HIGH = 112;
/** the plate, painted once for each name */
function plate(slot) {
  const song = window.S88?.song, t = song && slot >= 0 ? window.S88Tabletop.stands.at(song, slot)[0] : null;
  const tr = t == null ? null : song.tracks[t], name = tr ? window.S88Tabletop.stands.named(tr.name) : '';
  let q = plates.get(slot);
  if (!q) plates.set(slot, q = { canvas: Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }), stamp: null });
  if (q.stamp === name) return q;
  const x = q.canvas.getContext('2d');
  q.stamp = name;
  x.fillStyle = '#ece5d6';
  x.fillRect(0, 0, WIDE, HIGH);
  let size = 78;
  do x.font = `700 ${size}px "Avenir Next", Avenir, system-ui, sans-serif`; while (x.measureText(name).width > WIDE - 48 && --size > 30);
  Object.assign(x, { fillStyle: '#17181a', textAlign: 'center', textBaseline: 'middle' });
  x.fillText(name, WIDE / 2, HIGH / 2 + 4, WIDE - 36);
  return q;
}
S88TableLook('speaker', { front: true,
  plate: K => K.sheet((u, v) => [u - .5, v - .5, 0], 1, 1), ends: { in: [], out: [[13, 94, 0]] },
  shapes(K) {
    const { lathe, box, join, tip } = K, front = tip(-Math.PI / 2);
    return {
      foot: lathe([[.01, 0], [15, 0], [15, 1.4], [13.6, 2.4], [3, 3], [.01, 3]], 48),
      pole: lathe([[1.9, 3], [1.9, 67], [2.3, 67.4], [2.3, 68.6], [.01, 68.6]], 28),
      tray: box(20, 1.4, 24, .3),
      box: box(26, 48, 34, .5),
      baffle: box(.8, 45.2, 31.2, .3),
      rim: join([lathe([[12.4, 0], [12.4, .5], [11.9, .9], [11, .9], [10.8, .2]], 56), front]),
      cone: join([lathe([[10.8, .2], [10.2, .75], [9.4, .3], [3.2, -3.4]], 56), front]),
      dust: join([lathe([[3.3, -3.4], [2.8, -2.5], [1.6, -1.8], [.001, -1.6]], 36), front]),
      high: join([lathe([[4.4, 0], [4.4, .4], [4, .6], [2.4, .1], [1.5, .3], [.7, .8], [.001, .9]], 40), front]),
    };
  },
  draw(P, t) {
    const out = (t.told?.[1] || 0) * .7;
    P.part('foot', 'blackLacquer');
    P.part('pole', 'aluminium');
    P.part('tray', 'blackLacquer', null, { y: 69.3 });
    P.part('box', 'walnut', null, { y: 94 });
    P.part('baffle', 'blackLacquer', null, { x: 12.8, y: 94 });
    P.part('rim', 'aluminium', null, { x: 13.2, y: 89 });
    P.part('cone', 'card', [.035, .034, .034], { x: 13.2 + out, y: 89 });
    P.part('dust', 'card', [.05, .05, .05], { x: 13.2 + out, y: 89 });
    P.in({ x: 13.5, y: 74.4, turn: -Math.PI / 2 }, () => P.picture('plate', plate(t.slot), { size: [22, 3.85, 1] }));
    P.part('high', 'aluminium', [.05, .05, .055], { x: 13.2, y: 108 });
  } });
})();
