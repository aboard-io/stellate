// The Drone Lab's tunings: the pitches its voices can stand on, each against the root. What each is, and four-note examples to
// try. They are written in ui/spl/rooms/tunings.spl. A tuning is a list of [name, ratio], low to high: written for one period (an octave,
// or its own) and carried over the lab's range, or written whole. Defines window.S88DroneTunings.
'use strict';
(function (/** @type {typeof globalThis} */ root) {
/** @param {unknown} v @returns {v is { t(id: string, vars?: Record<string, string | number>): string }} */
const hasT = v => typeof v === 'object' && v !== null && 't' in v && typeof v.t === 'function';
const l10n = root.S88L10n || (typeof require === 'function' ? require('./lib/l10n/index.js') : null);
/** @param {string} id @returns {string} */
const msg = id => (hasT(l10n) ? l10n.t(id) : id);
/** @param {number} c */
const cents = c => Math.pow(2, c / 1200);
/** @param {string | number} s */
const value = s => { const [a = 0, b] = String(s).split('/').map(Number); return b ? a / b : a; };
const LOW = 1 / 4, HIGH = 8.001;
/** one period's degrees over the range: a degree's name, with a mark for each period above or below
 * @param {readonly DroneTuningRatio[]} steps @param {number} [period] @returns {DroneTuningRatio[]} */
const carry = (steps, period = 2) => {
  /** @type {DroneTuningRatio[]} */ const out = [];
  for (let k = -4; k <= 5; ++k) {
    const by = Math.pow(period, k);
    for (const [name, r] of steps) {
      const v = r * by;
      if (v >= LOW - 1e-9 && v <= HIGH) out.push([k ? name + (k > 0 ? '+' : '−') + Math.abs(k) : name, v]);
    }
  }
  return out.sort((a, b) => a[1] - b[1]);
};
/** @param {string} text @returns {DroneTuningRatio[]} */
const ratios = text => text.split(' ').map(s => [s, value(s)]);
/** @typedef {{ name: string, readonly about: string, group: string, whole?: string, ratios?: string, pitches?: DroneTuningRatio[], cents?: number[], equal?: number, names?: string | string[], period?: number, tries: [string, string, string][] }} RawDroneTuning */
/** a tuning's pitches from the way it is written (ui/spl/rooms/tunings.spl)
 * @param {RawDroneTuning} o @returns {DroneTuningRatio[]} */
const pitches = o => {
  if (o.pitches) return o.pitches;
  if (o.whole) return ratios(o.whole);
  const names = o.names && (Array.isArray(o.names) ? o.names : o.names.split(' '));
  if (o.ratios) return carry(ratios(o.ratios), o.period);
  if (o.equal) {
    const eq = o.equal;
    return carry(Array.from({ length: eq }, (_, i) => [names ? (names[i] ?? String(i)) : i + '\\' + eq, cents(1200 * i / eq)]), o.period);
  }
  return carry((o.cents ?? []).map((c, i) => [names ? (names[i] ?? String(i)) : Math.round(c) + 'ct', cents(c)]), o.period);
};

/** @type {Record<string, RawDroneTuning>} */
// <spl tunings> made by tools/content.mjs from ui/spl/rooms/tunings.spl: change it there
const TUNINGS = {
  just: { name: 'JUST', get about() { return msg('tuning-about-just'); }, group: 'Whole-number ratios', whole: '1/4 1/2 3/4 7/8 1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 7/4 15/8 2 9/4 5/2 3 7/2 4 5 6 7 8', tries: [['ROOT AND FIFTH', '1 3/2 1/2 2', 'The oldest drone there is'], ['MAJOR', '1 5/4 3/2 1/2', '4:5:6. Every note is a harmonic of one low note'], ['MINOR', '1 6/5 3/2 1/2', '10:12:15'], ['SEVENTH', '1 5/4 3/2 7/4', '4:5:6:7. The seventh sits still, 31 cents under the piano\'s']] },
  ptolemy: { name: 'FIVE-LIMIT', get about() { return msg('tuning-about-ptolemy'); }, group: 'Whole-number ratios', ratios: '1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8', tries: [['MAJOR SEVENTH', '1 5/4 3/2 15/8', '8:10:12:15'], ['MINOR SIXTH', '1 6/5 3/2 8/5', 'A close, dark cluster at the top'], ['SIXTH', '1 5/4 3/2 5/3', 'Two chords in one: the root\'s major and the sixth\'s minor']] },
  pythagoras: { name: 'PYTHAGOREAN', get about() { return msg('tuning-about-pythagoras'); }, group: 'Whole-number ratios', ratios: '1 256/243 9/8 32/27 81/64 4/3 729/512 3/2 128/81 27/16 16/9 243/128', tries: [['STACKED FIFTHS', '1 3/2 9/8 27/16', 'Open, and quite still'], ['WIDE THIRD', '1 81/64 3/2 1/2', 'Against 5/4 it is 22 cents wide: hear it beat'], ['FOURTHS', '1 4/3 16/9 32/27', 'The same stack, downward']] },
  septimal: { name: 'SEVENS', get about() { return msg('tuning-about-septimal'); }, group: 'Whole-number ratios', ratios: '1 21/20 9/8 7/6 5/4 4/3 7/5 3/2 14/9 5/3 7/4 15/8', tries: [['LOW MINOR', '1 7/6 3/2 7/4', '12:14:18:21. Darker than minor'], ['LOCKED TRITONE', '1 7/5 2 1/2', 'A tritone that holds still'], ['BLUES', '1 5/4 3/2 7/6', 'Both thirds at once']] },
  harmonic: { name: 'OVERTONES', get about() { return msg('tuning-about-harmonic'); }, group: 'Whole-number ratios', pitches: [['H2', 0.25], ['H3', 0.375], ['H4', 0.5], ['H5', 0.625], ['H6', 0.75], ['H7', 0.875], ['H8', 1], ['H9', 1.125], ['H10', 1.25], ['H11', 1.375], ['H12', 1.5], ['H13', 1.625], ['H14', 1.75], ['H15', 1.875], ['H16', 2], ['H17', 2.125], ['H18', 2.25], ['H19', 2.375], ['H20', 2.5], ['H21', 2.625], ['H22', 2.75], ['H23', 2.875], ['H24', 3], ['H25', 3.125], ['H26', 3.25], ['H27', 3.375], ['H28', 3.5], ['H29', 3.625], ['H30', 3.75], ['H31', 3.875], ['H32', 4], ['H36', 4.5], ['H40', 5], ['H44', 5.5], ['H48', 6], ['H52', 6.5], ['H56', 7], ['H60', 7.5]], tries: [['8 TO 11', '8/8 9/8 10/8 11/8', 'Four neighbours on one string'], ['ODD ONES', '8/8 10/8 14/8 22/8', '4:5:7:11'], ['HIGH CLUSTER', '16/8 17/8 18/8 19/8', 'It makes a low note of its own, the difference between them'], ['7, 9, 11, 13', '7/8 9/8 11/8 13/8', 'No octave, no fifth']] },
  undertone: { name: 'UNDERTONES', get about() { return msg('tuning-about-undertone'); }, group: 'Whole-number ratios', pitches: [['8/32', 0.25], ['8/31', 0.25806451612903225], ['8/30', 0.26666666666666666], ['8/29', 0.27586206896551724], ['8/28', 0.2857142857142857], ['8/27', 0.2962962962962963], ['8/26', 0.3076923076923077], ['8/25', 0.32], ['8/24', 0.3333333333333333], ['8/23', 0.34782608695652173], ['8/22', 0.36363636363636365], ['8/21', 0.38095238095238093], ['8/20', 0.4], ['8/19', 0.42105263157894735], ['8/18', 0.4444444444444444], ['8/17', 0.47058823529411764], ['8/16', 0.5], ['8/15', 0.5333333333333333], ['8/14', 0.5714285714285714], ['8/13', 0.6153846153846154], ['8/12', 0.6666666666666666], ['8/11', 0.7272727272727273], ['8/10', 0.8], ['8/9', 0.8888888888888888], ['8/8', 1], ['8/7', 1.1428571428571428], ['8/6', 1.3333333333333333], ['8/5', 1.6], ['8/4', 2], ['8/3', 2.6666666666666665], ['8/2', 4], ['8/1', 8]], tries: [['MINOR FROM ABOVE', '8/8 8/6 8/5 8/4', '1/4 : 1/5 : 1/6, the mirror of major'], ['FOUR NEIGHBOURS', '8/8 8/9 8/10 8/11', 'Dark and close'], ['SEVENS BELOW', '8/7 8/6 8/9 8/4', '']] },
  primes: { name: 'PRIMES', get about() { return msg('tuning-about-primes'); }, group: 'Whole-number ratios', ratios: '1 17/16 9/8 19/16 5/4 21/16 11/8 23/16 3/2 13/8 27/16 7/4 29/16 15/8 31/16', tries: [['SEVEN, NINE, SEVENTEEN', '1 7/4 9/8 17/16', ''], ['THE THIRTIES', '29/16 31/16 2 1', 'Two and four harmonics apart, high up'], ['ELEVEN AND THIRTEEN', '1 11/8 13/8 1/2', 'Halfway between the piano\'s keys']] },
  welltuned: { name: 'YOUNG\'S PIANO', get about() { return msg('tuning-about-welltuned'); }, group: 'Whole-number ratios', ratios: '1 567/512 9/8 147/128 21/16 1323/1024 189/128 3/2 49/32 7/4 441/256 63/32', tries: [['OPENING', '1 3/2 7/4 9/8', '8:9:12:14'], ['BETWEEN THE KEYS', '1 21/16 3/2 63/32', ''], ['CLOUD', '7/4 441/256 1 3/2', 'Two notes 27 cents apart, over a fifth']] },
  partch: { name: 'PARTCH, 43', get about() { return msg('tuning-about-partch'); }, group: 'Whole-number ratios', ratios: '1 81/80 33/32 21/20 16/15 12/11 11/10 10/9 9/8 8/7 7/6 32/27 6/5 11/9 5/4 14/11 9/7 21/16 4/3 27/20 11/8 7/5 10/7 16/11 40/27 3/2 32/21 14/9 11/7 8/5 18/11 5/3 27/16 12/7 7/4 16/9 9/5 20/11 11/6 15/8 40/21 64/33 160/81', tries: [['OTONALITY', '1 5/4 7/4 11/8', 'Four of the six notes of his major'], ['UTONALITY', '1 8/5 8/7 16/11', 'And of his minor'], ['NEUTRAL', '1 11/9 3/2 11/6', 'Neither major nor minor']] },
  shruti: { name: 'TWENTY-TWO SHRUTI', get about() { return msg('tuning-about-shruti'); }, group: 'Around the world', ratios: '1 256/243 16/15 10/9 9/8 32/27 6/5 5/4 81/64 4/3 27/20 45/32 729/512 3/2 128/81 8/5 5/3 27/16 16/9 9/5 15/8 243/128', tries: [['SA PA', '1 3/2 1/2 2', 'The tanpura\'s own tuning'], ['SA MA', '1 4/3 1/2 2', 'For ragas that leave Pa out'], ['BHAIRAV\'S EDGE', '1 16/15 3/2 8/5', 'The low second and sixth lean on their neighbours']] },
  rast: { name: 'NEUTRAL SECONDS', get about() { return msg('tuning-about-rast'); }, group: 'Around the world', cents: [0, 204, 355, 498, 702, 906, 1057], names: ['1', '2', '3 neutral', '4', '5', '6', '7 neutral'], tries: [['NEUTRAL TRIAD', '1 1.2276 3/2 1/2', 'The third will not settle'], ['FIFTHS AND SEVENTH', '1 3/2 1.8415 1/2', '']] },
  slendro: { name: 'SLENDRO', get about() { return msg('tuning-about-slendro'); }, group: 'Around the world', cents: [0, 231, 474, 717, 955], names: '1 2 3 5 6', tries: [['OPEN', '1 1.513 1.1427 2', ''], ['CLUSTER', '1 1.1427 1.3149 1.7362', 'Even steps: no note asks to be the root']] },
  pelog: { name: 'PELOG', get about() { return msg('tuning-about-pelog'); }, group: 'Around the world', cents: [0, 120, 270, 540, 670, 785, 950], tries: [['SMALL STEP', '1 1.0718 1.4727 1/2', ''], ['BELLS', '1 1.3660 1.7311 2.1435', '']] },
  et12: { name: 'TWELVE EQUAL', get about() { return msg('tuning-about-et12'); }, group: 'Even steps', equal: 12, names: '1 b2 2 b3 3 4 b5 5 b6 6 b7 7', tries: [['MAJOR', '1 1.25992 1.49831 1/2', 'The third is 14 cents wide of 5/4'], ['FIFTHS', '1 1.49831 1.12246 1/2', 'Two cents narrow: one slow beat every few seconds'], ['WHOLE TONES', '1 1.12246 1.25992 1.41421', '']] },
  meantone: { name: 'MEANTONE', get about() { return msg('tuning-about-meantone'); }, group: 'Even steps', cents: [0, 76, 193, 310, 386, 503, 579, 697, 773, 890, 1007, 1083], names: '1 b2 2 b3 3 4 b5 5 b6 6 b7 7', tries: [['SWEET MAJOR', '1 1.25 1.4953 1/2', ''], ['THE WOLF', '1.5630 2.3921 1.5630 1', 'A fifth 35 cents wide']] },
  et19: { name: 'NINETEEN EQUAL', get about() { return msg('tuning-about-et19'); }, group: 'Even steps', equal: 19, tries: [['MINOR', '1 1.2001 1.4938 1/2', ''], ['THIRD TONES', '1 1.0757 1.1571 1.2447', '']] },
  et24: { name: 'QUARTER TONES', get about() { return msg('tuning-about-et24'); }, group: 'Even steps', equal: 24, tries: [['BETWEEN', '1 1.2241 1.4983 1/2', 'A third halfway'], ['ELEVENTH', '1 1.3740 1.4983 2', 'Close to the eleventh harmonic'], ['CRUSHED', '1 1.0293 1.0595 1.0905', 'Quarter tones side by side']] },
  et31: { name: 'THIRTY-ONE EQUAL', get about() { return msg('tuning-about-et31'); }, group: 'Even steps', equal: 31, tries: [['SEVENTH CHORD', '1 1.25060 1.49552 1.74895', 'Nearly 4:5:6:7'], ['FIFTH TONES', '1 1.0226 1.0457 1.0693', '']] },
  et7: { name: 'SEVEN EQUAL', get about() { return msg('tuning-about-et7'); }, group: 'Even steps', equal: 7, tries: [['ANY CHORD', '1 1.2190 1.4860 1.8114', 'They are all the same chord'], ['FIFTHS', '1 1.4860 1.1041 1/2', '16 cents narrow: they churn']] },
  bohlen: { name: 'BOHLEN-PIERCE', get about() { return msg('tuning-about-bohlen'); }, group: 'No octave', ratios: '1 27/25 25/21 9/7 7/5 75/49 5/3 9/5 49/25 15/7 7/3 63/25 25/9', period: 3, tries: [['3:5:7', '1 5/3 7/3 3', 'Its major chord'], ['5:7:9', '1 7/5 9/5 3', 'And its minor'], ['STRANGE HOME', '1 9/7 5/3 1/3', '']] },
  alpha: { name: 'CARLOS ALPHA', get about() { return msg('tuning-about-alpha'); }, group: 'No octave', pitches: [['-30α', 0.2589732515955123], ['-29α', 0.2709025414672645], ['-28α', 0.2833813396606968], ['-27α', 0.29643495861257957], ['-26α', 0.3100898767464939], ['-25α', 0.32437379218260426], ['-24α', 0.33931567892150805], ['-23α', 0.35494584561612585], ['-22α', 0.37129599705084776], ['-21α', 0.38839929845264215], ['-20α', 0.4062904427645786], ['-19α', 0.4250057210182235], ['-18α', 0.4445830959476553], ['-17α', 0.46506227899442093], ['-16α', 0.48648481085963174], ['-15α', 0.5088941457665949], ['-14α', 0.5323357396049008], ['-13α', 0.5568571421347615], ['-12α', 0.5825080934386303], ['-11α', 0.6093406248157494], ['-10α', 0.6374091643242813], ['-9α', 0.6667706471851137], ['-8α', 0.6974846312712788], ['-7α', 0.7296134179172562], ['-6α', 0.7632221782932086], ['-5α', 0.7983790856004942], ['-4α', 0.8351554533566063], ['-3α', 0.8736258800500409], ['-2α', 0.9138684004585159], ['-1α', 0.9559646439374816], ['0α', 1], ['1α', 1.0460637915238613], ['2α', 1.0942494559372764], ['3α', 1.1446547347506697], ['4α', 1.1973818718190252], ['5α', 1.2525378207369475], ['6α', 1.310234461787126], ['7α', 1.3705888288822665], ['8α', 1.4337233469608326], ['9α', 1.499766080318129], ['10α', 1.568850992376462], ['11α', 1.641118217421294], ['12α', 1.7167143448545996], ['13α', 1.7957927165420038], ['14α', 1.8785137378568633], ['15α', 1.9650452030522112], ['16α', 2.055562635620572], ['17α', 2.1502496443320367], ['18α', 2.2492982956728045], ['19α', 2.352909503439653], ['20α', 2.4612934362806094], ['21α', 2.5746699440084875], ['22α', 2.6932690035520457], ['23α', 2.817331185449345], ['24α', 2.9471081418295566], ['25α', 3.0828631168730674], ['26α', 3.2248714807853096], ['27α', 3.3734212883674504], ['28α', 3.5288138633169637], ['29α', 3.691364409443308], ['30α', 3.861402650038506], ['31α', 4.039273496699565], ['32α', 4.225337748959392], ['33α', 4.419972826145359], ['34α', 4.62357353295005], ['35α', 4.836552860267105], ['36α', 5.059342822916583], ['37α', 5.2923953359591565], ['38α', 5.536183131376635], ['39α', 5.7912007169782855], ['40α', 6.057965379478011], ['41α', 6.337018233777052], ['42α', 6.6289253205806675], ['43α', 6.934278754575143], ['44α', 7.2536979254942295], ['45α', 7.587830754511262], ['46α', 7.937355008505411]], tries: [['NEAR MAJOR', '1 1.1973 1.4997 1.2525', ''], ['MISSED OCTAVE', '1 1.9646 1.4997 0.5090', 'Fifteen steps: 30 cents short']] },
  golden: { name: 'GOLDEN', get about() { return msg('tuning-about-golden'); }, group: 'No octave', cents: [0, 99.27, 235.77, 366.91, 466.18, 597.32, 733.82], names: '1 2 3 4 5 6 7', period: 1.618033711771032, tries: [['PHI', '1 1.6180 2.6180 0.6180', 'Each is the sum of the two below it'], ['INSIDE', '1 1.2360 1.6180 1.3090', '']] },
  unisons: { name: 'NEAR UNISONS', get about() { return msg('tuning-about-unisons'); }, group: 'No octave', pitches: [['1/4−40', 0.24428999210856148], ['1/4−25', 0.2464157996600469], ['1/4−12', 0.24827312385925898], ['1/4−5', 0.2492790133336473], ['1/4−2', 0.24971135543450754], ['1/4', 0.25], ['1/4+2', 0.2502889782134559], ['1/4+5', 0.2507230719673418], ['1/4+12', 0.2517388875141797], ['1/4+25', 0.25363633373438094], ['1/4+40', 0.25584347299919374], ['1/2−40', 0.48857998421712295], ['1/2−25', 0.4928315993200938], ['1/2−12', 0.49654624771851796], ['1/2−5', 0.4985580266672946], ['1/2−2', 0.4994227108690151], ['1/2', 0.5], ['1/2+2', 0.5005779564269118], ['1/2+5', 0.5014461439346836], ['1/2+12', 0.5034777750283594], ['1/2+25', 0.5072726674687619], ['1/2+40', 0.5116869459983875], ['1−40', 0.9771599684342459], ['1−25', 0.9856631986401876], ['1−12', 0.9930924954370359], ['1−5', 0.9971160533345892], ['1−2', 0.9988454217380301], ['1', 1], ['1+2', 1.0011559128538237], ['1+5', 1.0028922878693671], ['1+12', 1.0069555500567189], ['1+25', 1.0145453349375237], ['1+40', 1.023373891996775], ['3/2−40', 1.4657399526513688], ['3/2−25', 1.4784947979602814], ['3/2−12', 1.4896387431555538], ['3/2−5', 1.4956740800018837], ['3/2−2', 1.4982681326070453], ['3/2', 1.5], ['3/2+2', 1.5017338692807356], ['3/2+5', 1.5043384318040507], ['3/2+12', 1.5104333250850783], ['3/2+25', 1.5218180024062855], ['3/2+40', 1.5350608379951625], ['2−40', 1.9543199368684918], ['2−25', 1.9713263972803752], ['2−12', 1.9861849908740719], ['2−5', 1.9942321066691784], ['2−2', 1.9976908434760603], ['2', 2], ['2+2', 2.0023118257076473], ['2+5', 2.0057845757387343], ['2+12', 2.0139111001134378], ['2+25', 2.0290906698750475], ['2+40', 2.04674778399355], ['3−40', 2.9314799053027376], ['3−25', 2.9569895959205628], ['3−12', 2.9792774863111076], ['3−5', 2.9913481600037675], ['3−2', 2.9965362652140906], ['3', 3], ['3+2', 3.003467738561471], ['3+5', 3.0086768636081014], ['3+12', 3.0208666501701567], ['3+25', 3.043636004812571], ['3+40', 3.070121675990325], ['4−40', 3.9086398737369836], ['4−25', 3.9426527945607504], ['4−12', 3.9723699817481437], ['4−5', 3.9884642133383568], ['4−2', 3.9953816869521206], ['4', 4], ['4+2', 4.004623651415295], ['4+5', 4.0115691514774685], ['4+12', 4.0278222002268755], ['4+25', 4.058181339750095], ['4+40', 4.0934955679871]], tries: [['SLOW', '1 1.00116 0.99885 1/2', 'A beat every few seconds'], ['CHORUS', '1 1.00696 0.99309 1.00289', ''], ['ROUGH', '1 1.0234 0.97716 1/2', 'Too fast to count']] },
};
// </spl>
/** @type {DroneTuning[]} */
const LIST = Object.entries(TUNINGS).map(([id, o]) => {
  const ps = pitches(o);
  const home = ps.reduce((b, [, v], i) => {
    const bv = ps[b]?.[1] ?? 1;
    return Math.abs(Math.log2(v)) < Math.abs(Math.log2(bv)) ? i : b;
  }, 0);
  return {
    id, name: o.name, group: o.group,
    get about() { return o.about; },
    pitches: ps,
    tries: o.tries.map(([name, r, says]) => ({ name, ratios: r.split(' ').map(value), about: says })),
    home,
  };
});
const GROUPS = [...new Set(LIST.map(x => x.group))];
const FIRST = LIST[0];
if (!FIRST) throw new Error('No drone tunings defined');
/** @type {S88DroneTuningsApi} */
const T = {
  LIST,
  GROUPS,
  get: id => LIST.find(x => x.id === id) || FIRST,
  /** the pitch of a tuning nearest a ratio */
  nearest: (tn, r) => { let best = 0, d = 9; tn.pitches.forEach(([, v], i) => { const x = Math.abs(Math.log2(v / r)); if (x < d - 1e-9) { d = x; best = i; } }); return best; },
  /** how far a ratio is from the piano's nearest key: { cents: from the root, key: semitones, off } */
  beside: r => { const c = 1200 * Math.log2(r), key = Math.round(c / 100); return { cents: c, key, off: c - key * 100 }; },
};
if (typeof module !== 'undefined' && module.exports) module.exports = T;
root.S88DroneTunings = T;
})(typeof window !== 'undefined' ? window : globalThis);
