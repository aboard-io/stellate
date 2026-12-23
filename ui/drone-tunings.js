// The Drone Lab's tunings: the pitches its voices can stand on, each against the root. What each is, and four-note examples to
// try. A tuning is a list of [name, ratio], low to high: written for one period (an octave, or its own) and carried over the
// lab's range, or written whole. Defines window.S88DroneTunings.
'use strict';
(function (root) {
const T = {};
const cents = c => Math.pow(2, c / 1200), value = s => { const [a, b] = String(s).split('/').map(Number); return b ? a / b : a; };
const LOW = 1 / 4, HIGH = 8.001;
/** one period's degrees over the range: a degree's name, with a mark for each period above or below */
const carry = (steps, period = 2) => { const out = []; for (let k = -4; k <= 5; ++k) { const by = Math.pow(period, k); for (const [name, r] of steps) { const v = r * by; if (v >= LOW - 1e-9 && v <= HIGH) out.push([k ? name + (k > 0 ? '+' : '−') + Math.abs(k) : name, v]); } } return out.sort((a, b) => a[1] - b[1]); };
const just = text => carry(text.trim().split(/\s+/).map(s => [s, value(s)]));
const equal = (n, period = 1200, name = i => i + '\\' + n) => carry(Array.from({ length: n }, (_, i) => [name(i), cents(period * i / n)]), cents(period));
const inCents = (list, names) => carry(list.map((c, i) => [names ? names[i] : Math.round(c) + 'ct', cents(c)]));
const NOTES = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
// an example: [name, four ratios to the root, what to listen for]
const t = (id, name, group, about, pitches, tries) => ({ id, name, group, about, pitches, tries: tries.map(([n, r, says]) => ({ name: n, ratios: r.map(value), about: says })) });

T.LIST = [
  t('just', 'JUST', 'Whole-number ratios', 'The simplest ratios in reach, mixed: threes, fives and sevens. Two voices a simple ratio apart share harmonics, so they lock and stop beating.',
    '1/4 1/2 3/4 7/8 1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 7/4 15/8 2 9/4 5/2 3 7/2 4 5 6 7 8'.split(' ').map(s => [s, value(s)]),
    [['ROOT AND FIFTH', ['1', '3/2', '1/2', '2'], 'The oldest drone there is'], ['MAJOR', ['1', '5/4', '3/2', '1/2'], '4:5:6. Every note is a harmonic of one low note'], ['MINOR', ['1', '6/5', '3/2', '1/2'], '10:12:15'], ['SEVENTH', ['1', '5/4', '3/2', '7/4'], '4:5:6:7. The seventh sits still, 31 cents under the piano\'s']]),
  t('ptolemy', 'FIVE-LIMIT', 'Whole-number ratios', 'Twelve notes from twos, threes and fives. The thirds and sixths are smooth; other keys would not be.',
    just('1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8'), [['MAJOR SEVENTH', ['1', '5/4', '3/2', '15/8'], '8:10:12:15'], ['MINOR SIXTH', ['1', '6/5', '3/2', '8/5'], 'A close, dark cluster at the top'], ['SIXTH', ['1', '5/4', '3/2', '5/3'], 'Two chords in one: the root\'s major and the sixth\'s minor']]),
  t('pythagoras', 'PYTHAGOREAN', 'Whole-number ratios', 'Nothing but pure fifths, stacked. The fifths are still; the thirds are wide and beat.',
    just('1 256/243 9/8 32/27 81/64 4/3 729/512 3/2 128/81 27/16 16/9 243/128'), [['STACKED FIFTHS', ['1', '3/2', '9/8', '27/16'], 'Open, and quite still'], ['WIDE THIRD', ['1', '81/64', '3/2', '1/2'], 'Against 5/4 it is 22 cents wide: hear it beat'], ['FOURTHS', ['1', '4/3', '16/9', '32/27'], 'The same stack, downward']]),
  t('septimal', 'SEVENS', 'Whole-number ratios', 'Twelve notes with sevens in them: a low third, a low seventh and a wide second that no piano has.',
    just('1 21/20 9/8 7/6 5/4 4/3 7/5 3/2 14/9 5/3 7/4 15/8'), [['LOW MINOR', ['1', '7/6', '3/2', '7/4'], '12:14:18:21. Darker than minor'], ['LOCKED TRITONE', ['1', '7/5', '2', '1/2'], 'A tritone that holds still'], ['BLUES', ['1', '5/4', '3/2', '7/6'], 'Both thirds at once']]),
  t('harmonic', 'OVERTONES', 'Whole-number ratios', 'The harmonics of one string, 1 to 32 of them, over a root three octaves down. Any set of them fuses into one sound.',
    Array.from({ length: 61 }, (_, i) => i + 2).filter(n => n <= 32 || n % 4 === 0).map(n => ['H' + n, n / 8]), [['8 TO 11', ['8/8', '9/8', '10/8', '11/8'], 'Four neighbours on one string'], ['ODD ONES', ['8/8', '10/8', '14/8', '22/8'], '4:5:7:11'], ['HIGH CLUSTER', ['16/8', '17/8', '18/8', '19/8'], 'It makes a low note of its own, the difference between them'], ['7, 9, 11, 13', ['7/8', '9/8', '11/8', '13/8'], 'No octave, no fifth']]),
  t('undertone', 'UNDERTONES', 'Whole-number ratios', 'Overtones upside down: one high note divided by 1, 2, 3 and on. The voices share a harmonic, not a root.',
    Array.from({ length: 32 }, (_, i) => 32 - i).map(n => ['8/' + n, 8 / n]), [['MINOR FROM ABOVE', ['8/8', '8/6', '8/5', '8/4'], '1/4 : 1/5 : 1/6, the mirror of major'], ['FOUR NEIGHBOURS', ['8/8', '8/9', '8/10', '8/11'], 'Dark and close'], ['SEVENS BELOW', ['8/7', '8/6', '8/9', '8/4'], '']]),
  t('primes', 'PRIMES', 'Whole-number ratios', 'Harmonics 17, 19, 23, 29 and 31 brought down into one octave. With plain waves it is a slow crowd of beats that changes as you move your head.',
    just('1 17/16 9/8 19/16 5/4 21/16 11/8 23/16 3/2 13/8 27/16 7/4 29/16 15/8 31/16'), [['SEVEN, NINE, SEVENTEEN', ['1', '7/4', '9/8', '17/16'], ''], ['THE THIRTIES', ['29/16', '31/16', '2', '1'], 'Two and four harmonics apart, high up'], ['ELEVEN AND THIRTEEN', ['1', '11/8', '13/8', '1/2'], 'Halfway between the piano\'s keys']]),
  t('welltuned', 'YOUNG\'S PIANO', 'Whole-number ratios', 'The twelve notes La Monte Young tuned a piano to in 1964: threes and sevens and nothing else. No fives, so no ordinary thirds.',
    just('1 567/512 9/8 147/128 21/16 1323/1024 189/128 3/2 49/32 7/4 441/256 63/32'), [['OPENING', ['1', '3/2', '7/4', '9/8'], '8:9:12:14'], ['BETWEEN THE KEYS', ['1', '21/16', '3/2', '63/32'], ''], ['CLOUD', ['7/4', '441/256', '1', '3/2'], 'Two notes 27 cents apart, over a fifth']]),
  t('partch', 'PARTCH, 43', 'Whole-number ratios', 'Harry Partch\'s forty-three steps to the octave, from ratios up to eleven. He built instruments to play them.',
    just('1 81/80 33/32 21/20 16/15 12/11 11/10 10/9 9/8 8/7 7/6 32/27 6/5 11/9 5/4 14/11 9/7 21/16 4/3 27/20 11/8 7/5 10/7 16/11 40/27 3/2 32/21 14/9 11/7 8/5 18/11 5/3 27/16 12/7 7/4 16/9 9/5 20/11 11/6 15/8 40/21 64/33 160/81'), [['OTONALITY', ['1', '5/4', '7/4', '11/8'], 'Four of the six notes of his major'], ['UTONALITY', ['1', '8/5', '8/7', '16/11'], 'And of his minor'], ['NEUTRAL', ['1', '11/9', '3/2', '11/6'], 'Neither major nor minor']]),
  t('shruti', 'TWENTY-TWO SHRUTI', 'Around the world', 'The twenty-two places in the octave of North Indian theory, as whole-number ratios. A raga takes five to seven. Players do not all agree on the figures.',
    just('1 256/243 16/15 10/9 9/8 32/27 6/5 5/4 81/64 4/3 27/20 45/32 729/512 3/2 128/81 8/5 5/3 27/16 16/9 9/5 15/8 243/128'), [['SA PA', ['1', '3/2', '1/2', '2'], 'The tanpura\'s own tuning'], ['SA MA', ['1', '4/3', '1/2', '2'], 'For ragas that leave Pa out'], ['BHAIRAV\'S EDGE', ['1', '16/15', '3/2', '8/5'], 'The low second and sixth lean on their neighbours']]),
  t('rast', 'NEUTRAL SECONDS', 'Around the world', 'A scale with thirds and sevenths halfway between major and minor, near the Arabic rast. Players place them by ear, and by city.',
    inCents([0, 204, 355, 498, 702, 906, 1057], ['1', '2', '3 neutral', '4', '5', '6', '7 neutral']), [['NEUTRAL TRIAD', ['1', '1.2276', '3/2', '1/2'], 'The third will not settle'], ['FIFTHS AND SEVENTH', ['1', '3/2', '1.8415', '1/2'], '']]),
  t('slendro', 'SLENDRO', 'Around the world', 'Five nearly even steps, one of the two gamelan scales of Java and Bali. No two gamelans are tuned alike; this is one of them, roughly.',
    inCents([0, 231, 474, 717, 955], ['1', '2', '3', '5', '6']), [['OPEN', ['1', '1.513', '1.1427', '2'], ''], ['CLUSTER', ['1', '1.1427', '1.3149', '1.7362'], 'Even steps: no note asks to be the root']]),
  t('pelog', 'PELOG', 'Around the world', 'The other gamelan scale: seven uneven steps, small ones beside large. Roughly, as one set has it.',
    inCents([0, 120, 270, 540, 670, 785, 950]), [['SMALL STEP', ['1', '1.0718', '1.4727', '1/2'], ''], ['BELLS', ['1', '1.3660', '1.7311', '2.1435'], '']]),
  t('et12', 'TWELVE EQUAL', 'Even steps', 'The piano\'s. Every interval but the octave is a little out: listen for the slow beating in the thirds.',
    equal(12, 1200, i => NOTES[i]), [['MAJOR', ['1', '1.25992', '1.49831', '1/2'], 'The third is 14 cents wide of 5/4'], ['FIFTHS', ['1', '1.49831', '1.12246', '1/2'], 'Two cents narrow: one slow beat every few seconds'], ['WHOLE TONES', ['1', '1.12246', '1.25992', '1.41421'], '']]),
  t('meantone', 'MEANTONE', 'Even steps', 'The keyboard of the 1500s and 1600s. Its major thirds are pure and its fifths give way a little, but one, the wolf, howls.',
    inCents([0, 76, 193, 310, 386, 503, 579, 697, 773, 890, 1007, 1083], NOTES), [['SWEET MAJOR', ['1', '1.25', '1.4953', '1/2'], ''], ['THE WOLF', ['1.5630', '2.3921', '1.5630', '1'], 'A fifth 35 cents wide']]),
  t('et19', 'NINETEEN EQUAL', 'Even steps', 'Nineteen even steps. Its minor third is almost pure, and the black keys come in twos.',
    equal(19), [['MINOR', ['1', '1.2001', '1.4938', '1/2'], ''], ['THIRD TONES', ['1', '1.0757', '1.1571', '1.2447'], '']]),
  t('et24', 'QUARTER TONES', 'Even steps', 'The piano\'s twelve and the twelve between them.',
    equal(24), [['BETWEEN', ['1', '1.2241', '1.4983', '1/2'], 'A third halfway'], ['ELEVENTH', ['1', '1.3740', '1.4983', '2'], 'Close to the eleventh harmonic'], ['CRUSHED', ['1', '1.0293', '1.0595', '1.0905'], 'Quarter tones side by side']]),
  t('et31', 'THIRTY-ONE EQUAL', 'Even steps', 'Thirty-one even steps: fine thirds and a true-sounding seventh, in every key. Huygens worked it out in the 1600s.',
    equal(31), [['SEVENTH CHORD', ['1', '1.25060', '1.49552', '1.74895'], 'Nearly 4:5:6:7'], ['FIFTH TONES', ['1', '1.0226', '1.0457', '1.0693'], '']]),
  t('et7', 'SEVEN EQUAL', 'Even steps', 'Seven even steps, near some Thai and West African tunings. Every third is neutral.',
    equal(7), [['ANY CHORD', ['1', '1.2190', '1.4860', '1.8114'], 'They are all the same chord'], ['FIFTHS', ['1', '1.4860', '1.1041', '1/2'], '16 cents narrow: they churn']]),
  t('bohlen', 'BOHLEN-PIERCE', 'No octave', 'Thirteen steps to a twelfth, 3/1, instead of an octave. It is made of odd harmonics: try it with hollow waves.',
    carry('1 27/25 25/21 9/7 7/5 75/49 5/3 9/5 49/25 15/7 7/3 63/25 25/9'.split(' ').map(s => [s, value(s)]), 3), [['3:5:7', ['1', '5/3', '7/3', '3'], 'Its major chord'], ['5:7:9', ['1', '7/5', '9/5', '3'], 'And its minor'], ['STRANGE HOME', ['1', '9/7', '5/3', '1/3'], '']]),
  t('alpha', 'CARLOS ALPHA', 'No octave', 'Wendy Carlos\'s steps of 78 cents: good thirds and fifths, and no octave anywhere.',
    Array.from({ length: 78 }, (_, i) => i - 30).map(i => [i + 'α', cents(i * 77.965)]).filter(([, v]) => v >= LOW && v <= HIGH), [['NEAR MAJOR', ['1', '1.1973', '1.4997', '1.2525'], ''], ['MISSED OCTAVE', ['1', '1.9646', '1.4997', '0.5090'], 'Fifteen steps: 30 cents short']]),
  t('golden', 'GOLDEN', 'No octave', 'Everything from the golden ratio, 833 cents. Its sums and differences are its own notes again, so ring modulation stays in tune.',
    carry([0, 99.27, 235.77, 366.91, 466.18, 597.32, 733.82].map((c, i) => [String(i + 1), cents(c)]), cents(833.09)), [['PHI', ['1', '1.6180', '2.6180', '0.6180'], 'Each is the sum of the two below it'], ['INSIDE', ['1', '1.2360', '1.6180', '1.3090'], '']]),
  t('unisons', 'NEAR UNISONS', 'No octave', 'One note, and that note a few cents off, over again at the fifth and the octaves. All the movement is beating.',
    [1 / 4, 1 / 2, 1, 3 / 2, 2, 3, 4].flatMap(r => [-40, -25, -12, -5, -2, 0, 2, 5, 12, 25, 40].map(c => [(r === 1 / 4 ? '1/4' : r === 1 / 2 ? '1/2' : r === 3 / 2 ? '3/2' : String(r)) + (c ? (c > 0 ? '+' : '−') + Math.abs(c) : ''), r * cents(c)])), [['SLOW', ['1', '1.00116', '0.99885', '1/2'], 'A beat every few seconds'], ['CHORUS', ['1', '1.00696', '0.99309', '1.00289'], ''], ['ROUGH', ['1', '1.0234', '0.97716', '1/2'], 'Too fast to count']]),
];
T.GROUPS = [...new Set(T.LIST.map(x => x.group))];
for (const x of T.LIST) x.home = x.pitches.reduce((b, [, v], i) => (Math.abs(Math.log2(v)) < Math.abs(Math.log2(x.pitches[b][1])) ? i : b), 0);
T.get = id => T.LIST.find(x => x.id === id) || T.LIST[0];
/** the pitch of a tuning nearest a ratio */
T.nearest = (tn, r) => { let best = 0, d = 9; tn.pitches.forEach(([, v], i) => { const x = Math.abs(Math.log2(v / r)); if (x < d - 1e-9) { d = x; best = i; } }); return best; };
/** how far a ratio is from the piano's nearest key: { cents: from the root, key: semitones, off } */
T.beside = r => { const c = 1200 * Math.log2(r), key = Math.round(c / 100); return { cents: c, key, off: c - key * 100 }; };
if (typeof module !== 'undefined' && module.exports) module.exports = T;
root.S88DroneTunings = T;
})(typeof window !== 'undefined' ? window : globalThis);
