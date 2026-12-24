// The Tape Mountain's cut-outs (docs/TAPE-MOUNTAIN.md): the rabbits that carry the tape, stand at its heads and hold its
// microphones, and the trees and flowers round them, each drawn once in ui/tape-ink.js's inks and stood up in the scene
// (ui/tape-hill.js) as a card. A rabbit's card is 190 units square with its feet at 95, 178; a unit is 0.42 cm, so with its
// ears up it is some 60 cm tall and the tape goes by at its chest, 57 units up.
//   await S88TapeRabbits.draw(size) -> { names: { carry0: 0, ... }, layers: [canvas, ...] }      Defines window.S88TapeRabbits.
(function (root) {
'use strict';
const I = root.S88TapeInk, { C, INK } = I, UNIT = 0.42, CARD = 190, TAPE = -57;
const all = r => I.draw(r), oval = (x, y, a, b = a, c = 0) => I.oval(x, y, a, b, c, 9);
const paw = (x, y, coat = C.cream) => I.shape(oval(x, y, 7.4, 6.4), coat, { line: 2.3, seed: x + 50 });
/** a tube that opens out */
const horn = (a, b, wa, wb, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, at = (t, w) => [a[0] + dx * t + nx * w / 2, a[1] + dy * t + ny * w / 2], w = [[0, wa], [0.5, wa + (wb - wa) * 0.16], [0.8, wa + (wb - wa) * 0.48], [1, wb]]; return I.shape([...w.map(q => at(...q)), ...w.reverse().map(q => at(q[0], -q[1]))], c, { raw: true, line: 2.4 }) + I.line([at(1, wb), at(1.04, 0), at(1, -wb)], 3.6); };
const zz = () => ['M40 -112h9l-9 10h9', 'M55 -130h7l-7 8h7'].map(d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.4"/>`).join('');
const WHO = [{ coat: C.cream, cloth: C.red, wear: 'dress' }, { coat: C.fawn, cloth: C.teal, wear: 'jersey' }, { coat: C.grey, cloth: C.gold, wear: 'smock' }, { coat: C.cream, cloth: C.plum, wear: 'dress' }];
const PORTERS = [{ coat: C.cream, cloth: C.teal, shirt: C.gold, wear: 'overall' }, { coat: C.fawn, cloth: C.red, wear: 'jersey' }, { coat: C.grey, cloth: C.moss, shirt: C.pink, wear: 'overall' }];
const hold = [[-17, -60], [17, -60]];
const fir = c => I.line([[0, 0], [1, -30], [0, -60]], 11, { ink: C.bark, seed: 4 }) + [0, 1, 2, 3].map(i => I.shape([[0, -168 + i * 30], [22 + i * 9, -112 + i * 30], [0, -106 + i * 30], [-22 - i * 9, -112 + i * 30]], c, { line: 2.4, per: 5, seed: i + 2 })).reverse().join('') + I.strokes([[-8, -128, -14, -116], [10, -96, 17, -84], [-16, -66, -26, -54], [18, -60, 30, -48]], 2, INK);
const round = (c, fruit) => I.line([[0, 0], [3, -40], [-2, -84]], 13, { ink: C.bark, seed: 9 }) + I.shape(oval(-2, -108, 54, 56).map((q, i) => [q[0] + I.wob(i, 4) * 7, q[1]]), c, { line: 2.6, seed: 8 }) + I.strokes([[-26, -132, -14, -112], [18, -146, 8, -124], [28, -104, 14, -86], [-34, -96, -22, -80]], 2.4) + (fruit ? [[-28, -112], [6, -128], [26, -100], [-6, -88], [-16, -146], [34, -126]].map(q => I.dot(q[0], q[1], 6, C.red)).join('') : '');

/** each card: its name and its picture */
const cards = () => {
  /** @type {[string, string][]} */ const l = [];
  PORTERS.forEach((who, k) => [0, 1].forEach(b => l.push(['carry' + (k * 2 + b), all(I.rabbit({ ...who, seed: k + 3, hands: hold, lean: b ? 4 : -4, ears: b ? [-0.5, 0.15] : [-0.15, 0.5], step: b ? 17 : 11, look: [b ? 0.5 : -0.5, 0.2], mouth: k === 1 ? 'grit' : 'smile' }))])));
  l.push(['paws', paw(-19, -65) + paw(19, -65)]);
  l.push(['stand', all(I.rabbit({ coat: C.grey, cloth: C.red, shirt: C.gold, wear: 'overall', seed: 4, hands: [[-24, -58], [24, -58]], ears: [-0.35, 0.3], look: [0, 0.4] }))]);
  l.push(['log', all(I.rabbit({ coat: C.fawn, cloth: C.moss, shirt: C.pink, wear: 'overall', seed: 6, lean: 7, mouth: 'grit', hands: [[26, -62], [30, -44]], ears: [-0.5, -0.1], look: [0.9, 0.1] }))]);
  // at the heads: ears down, half way, up, by how loud it is
  WHO.forEach((who, k) => [0, 1, 2].forEach(e => { const a = [1.65, 0.95, 0.16][e]; l.push(['head' + k + e, all(I.rabbit({ ...who, seed: k + 2, ears: [-a, a], hands: hold, eyes: e === 2 ? 'wide' : 'open', mouth: e === 2 ? 'o' : 'smile', look: [0, 0.3] }))]); }));
  l.push(['asleep', all(I.rabbit({ coat: C.grey, cloth: C.sky, wear: 'smock', seed: 7, eyes: 'shut', ears: [-1.75, 1.75], bend: 0.7, lean: 5, hands: [[-15, -24], [15, -24]] })) + zz()]);
  l.push(['PLAY', horn([64, -108], [22, TAPE], 8, 40, C.gold) + paw(47, -80) + paw(-20, -65)]);
  l.push(['RECORD', horn([-66, -106], [-20, TAPE], 9, 46, C.red) + paw(-49, -78) + paw(22, -65)]);
  l.push(['ERASE', I.shape([[-24, TAPE - 13], [23, TAPE - 14], [25, TAPE + 12], [-22, TAPE + 13]], C.pink, { raw: true, line: 2.6 }) + I.shape([[-24, TAPE - 13], [-8, TAPE - 13.4], [-7, TAPE + 12.6], [-22, TAPE + 13]], C.teal, { raw: true, line: 2 }) + paw(-20, -72) + paw(20, -72)]);
  l.push(['LOSS', I.shape([[-34, -40], [34, -40], [25, -10], [-25, -10]], C.wood, { raw: true, line: 2.6 }) + I.strokes([[-30, -31, 30, -31], [-27, -21, 27, -21]], 2, C.rust) + I.shape([[-29, -40], [-10, -47], [4, -44], [29, -40]], C.gold, { line: 2, per: 5 }) + paw(-32, -34) + paw(32, -34)]);
  l.push(['MAGNET', I.line([[52, -20], [34, -140], [0, -128]], 5.5) + I.line([[0, -128], [0, -104]], 1.9) + I.shape([[-17, -72], [-17, -90], [-9, -103], [9, -103], [17, -90], [17, -72], [8, -72], [8, -88], [0, -93], [-8, -88], [-8, -72]], C.red, { raw: true, line: 2.4 }) + [-12.5, 12.5].map(x => I.shape([[x - 4.5, -80], [x + 4.5, -80], [x + 4.5, -71], [x - 4.5, -71]], C.cream, { raw: true, line: 2 })).join('')]);
  // a microphone held up on its pole, and what its rabbit thinks of a howl
  const pole = (x, y) => I.line([[x, 0], [x, y + 14]], 4.6) + I.shape([[x - 8, y + 18], [x + 8, y + 18], [x + 11, y - 2], [x - 11, y - 2]], INK, { raw: true, line: 1 }) + I.shape(oval(x, y - 10, 15, 16), C.grey, { line: 2.8, off: [0, 0] }) + I.strokes([[x - 11, y - 14, x + 11, y - 14], [x - 13, y - 6, x + 13, y - 6], [x - 5, y - 23, x - 5, y + 3], [x + 5, y - 23, x + 5, y + 3]], 1.4);
  const miked = { coat: C.fawn, cloth: C.gold, wear: 'jersey', seed: 5 }; l.push(['mic0', pole(34, -100) + all(I.rabbit({ ...miked, hands: [[-24, -34], [33, -56]], ears: [-0.3, 0.1], look: [0.7, -0.4] }))]);
  l.push(['mic1', pole(48, -100) + all(I.rabbit({ ...miked, hands: [[-25, -86], [25, -86]], ears: [-1.5, 1.5], bend: 0.6, eyes: 'shut', mouth: 'o', lean: -5 }))]);
  l.push(['dj0', all(I.rabbit({ coat: C.cream, cloth: C.red, wear: 'jersey', hat: 'cap', seed: 8, hands: [[-32, -46], [28, -30]], ears: [-0.25, 0.3], look: [-0.7, 0] }))]);
  l.push(['dj1', all(I.rabbit({ coat: C.cream, cloth: C.red, wear: 'jersey', hat: 'cap', seed: 8, hands: [[-25, -86], [25, -86]], ears: [-1.4, 1.4], eyes: 'wide', mouth: 'o', lean: 4 }))]);
  l.push(['fir0', fir(C.moss)], ['fir1', fir(C.teal)], ['tree0', round(C.leaf)], ['tree1', round('#b5a53c', 1)]);
  l.push(['grass', I.strokes([[-30, 0, -38, -34, -4], [-12, 0, -14, -52, 3], [4, 0, 10, -44, -3], [20, 0, 32, -58, 4], [36, 0, 52, -30, 3]], 6, C.moss)]);
  l.push(['flower', I.line([[0, 0], [4, -50], [0, -92]], 5, { ink: C.moss }) + I.shape([[2, -30], [24, -46], [34, -40], [20, -26]], C.leaf, { line: 2 }) + [0, 1, 2, 3, 4].map(i => { const a = i / 5 * 6.283; return I.shape(oval(Math.sin(a) * 18, -104 - Math.cos(a) * 18, 13, 13), C.cream, { line: 2.6, seed: i }); }).join('') + I.shape(oval(0, -104, 11, 11), C.gold, { line: 2.4 })]);
  l.push(['rock', I.shape([[-62, 2], [-58, -30], [-28, -56], [14, -50], [50, -28], [64, 2]], C.grey, { line: 3, per: 4 }) + I.strokes([[-30, -46, -20, -18], [12, -44, 22, -14], [38, -24, 44, -8]], 2.6)]);
  return l;
};

let made = {};
/** the cards at so many pixels a side */
function draw(size) {
  return made[size] || (made[size] = Promise.all(cards().map(([name, art]) => new Promise((ok, no) => {
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.drawImage(img, 0, 0, size, size); ok({ name, canvas: c }); }; img.onerror = () => no(new Error('no picture of ' + name));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-95 -178 190 190">${art}</svg>`);
  }))).then(l => { const names = {}; l.forEach((x, i) => { names[x.name] = i; }); return { names, layers: l.map(x => x.canvas) }; }));
}
root.S88TapeRabbits = { draw, UNIT, CARD, PORTERS: PORTERS.length };
})(window);
