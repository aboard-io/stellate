// The genres as a source for the picker (ui/kit/picker.js): p_kit("picker", "", {source: "genres", ...}).
// All of it is read from the genre records (ui/genres.json, through S88.band): nothing here is a second list of genres.
//
// A genre's picture is drawn from its record. Above, four seconds of its drums at its own tempo, so a fast one is dense
// and a slow one is open: the bass drum red, snare and clap amber, cymbals blue, the rest violet; the beats are the ticks.
// Below, its first chords, each a step as high as its root in the scale, the home chord in ink. In hand, one bar with
// its lanes named, and the chords' numerals.
(function (root) {
'use strict';
const K = root.S88Kit;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const band = () => root.S88 && root.S88.band;
/** @type {Map<string, any>} */ const records = new Map();
const record = it => { let g = records.get(it.id); if (!g) { g = (band().stellateGenre(it.id)) || {}; records.set(it.id, g); if (records.size > 48) records.delete(records.keys().next().value); } return g; };

// ---- the shelves: 133 traditions grouped across 17 browsable categories (with Yours at the top in Browse)
const SHELVES = [
  ['House and techno', 'HOUSE,TECHNO,TRANCE,RAVE,ELECTRO,ELECTRONIC,FRENCH ELECTRONIC,DANCE ROCK,CHICAGO CLUB,SA CLUB,DISCO,CLUB POP,DANCE-POP,MADCHESTER,INDUSTRIAL'],
  ['Breaks and bass', 'BREAKS,UK BASS,UK GARAGE,DOWNTEMPO,CHILL'],
  ['Ambient and experiment', 'AMBIENT,STUDIO EXPERIMENTS,KRAUTROCK,CHIP,POST-ROCK'],
  ['Hip-hop', 'HIP-HOP,SOUTHERN RAP,TRAP'],
  ['Soul, funk and gospel', 'R&B,SOUL,FUNK,GOSPEL,VOCAL GROUPS'],
  ['Pop', 'SYNTHPOP,SYNTHWAVE,SOFT ROCK,ART POP,TEEN POP,GLOBAL POP,EAST ASIAN POP,SINGER-SONGWRITER,BEAT MUSIC,POPULAR SONG'],
  ['Rock', 'ROCK,ROCK AND ROLL,PROG ROCK,PSYCHEDELIA,INDIE ROCK,FOLK ROCK,HARD-ROCK,GRUNGE,SHOEGAZE'],
  ['Punk, goth and metal', 'PUNK,POST-PUNK,HARDCORE PUNK,GOTH,METAL,EXTREME-METAL'],
  ['Jazz', 'JAZZ,JAZZ FUSION,EARLY JAZZ,RAGTIME,SOCIAL DANCE,BAND MUSIC'],
  ['Blues, country and folk', 'BLUES,PIANO BLUES,COUNTRY,FOLK,STRING BAND,LOUISIANA'],
  ['Latin and Caribbean', 'AFRO-CUBAN,LATIN DANCE,MEXICAN,COLOMBIAN,ANDEAN,RIO DE LA PLATA,BRAZILIAN,JAMAICAN,TRINIDAD,AFRO-URUGUAYAN'],
  ['Africa', 'WEST AFRICAN,CENTRAL AFRICAN,SOUTH AFRICAN,ANGOLAN DANCE,ETHIOPIAN CHANT,ETHIOPIAN JAZZ,IVORIAN DANCE,KENYAN POP,NIGERIAN,ZIMBABWEAN,SWAHILI,SAHARAN'],
  ['Middle East and Maghreb', 'ARAB MAQAM,ARAB POP,MAGHREB,MOROCCAN,PERSIAN,AZERBAIJANI,TURKISH,JEWISH'],
  ['Asia', 'AFGHAN POP,HINDUSTANI,CARNATIC,SOUTH ASIAN,SOUTHEAST ASIAN,INDONESIAN,CHINESE,CHINESE OPERA,JAPANESE COURT,PHILIPPINE'],
  ['Folk of Europe', 'BALKAN,CELTIC DANCE,IRISH,FIDDLE MUSIC,GREEK,GEORGIAN VOCAL,IBERIAN,NORDIC'],
  ['Classical and early', 'ANCIENT,CHANT,MEDIEVAL,RENAISSANCE,SACRED VOCAL,BAROQUE,CLASSICAL,SYMPHONIC,OPERA,BALLET,ART SONG,PIANO MUSIC,MODERN CLASSICAL'],
  ['Screen', 'FILM SCORE,SCREEN MUSIC'],
];
const shelfOf = new Map(SHELVES.flatMap(([name, list]) => list.split(',').map(t => [t, name])));
const order = new Map(SHELVES.map(([name], i) => [name, i]));
const words = s => String(s || '').toLowerCase().replace(/-/g, ' ').replace(/\b(r&b|uk|sa|mc)\b/g, w => w.toUpperCase());
const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const when = y => (y == null || y === '' ? '' : y < 0 ? -y + ' BC' : String(y));

let list = null, from = null;
function items() {
  const B = band(), all = B ? B.genres() : [];
  if (list && from === all) return list;
  from = all; records.clear();
  const quick = (root.S88SplBridge && root.S88SplBridge.meta && root.S88SplBridge.meta.quickGenres) || [];
  const own = g => !B.isFactoryGenre(g.name);
  list = all.map(g => ({
    id: g.name, label: g.name,
    group: own(g) ? 'Yours' : g.name === 'MINUET' ? 'Classical and early' : shelfOf.get(String(g.tradition || '')) || Cap(words(g.tradition || g.family || 'Other')),
    sub: Math.round(g.bpm || 120) + ' BPM' + (when(g.year) ? ', ' + when(g.year) : ''),
    line: [g.place, when(g.year)].filter(Boolean).join(', '),
    words: [g.tradition, g.family, g.place, g.tag, g.practice, ...(Array.isArray(g.tags) ? g.tags : [])].filter(Boolean),
    first: quick.includes(g.name) ? quick.indexOf(g.name) : null, year: Number(g.year) || 0,
  })).sort((a, b) => (order.get(a.group) ?? (a.group === 'Yours' ? -1 : 99)) - (order.get(b.group) ?? (b.group === 'Yours' ? -1 : 99)) || a.group.localeCompare(b.group) || a.year - b.year || a.label.localeCompare(b.label));
  return list;
}

// ---- its picture
const LANES = [['K', '#E52521', 'Bass drum'], ['S', '#D98A00', 'Snare'], ['C', '#D98A00', 'Clap'], ['H', '#0099CC', 'Hi-hat'], ['O', '#0099CC', 'Open hat'], ['R', '#7B2CBF', 'Rim'], ['T', '#7B2CBF', 'Tom'], ['B', '#7B2CBF', 'Bell']];
const isHit = c => c != null && c !== '.' && c !== '-' && c !== ' ';
const scaleOf = g => { const M = band().MODES || {}; return M[g.mode] && M[g.mode].length === 7 ? M[g.mode] : [0, 2, 4, 5, 7, 9, 11]; };
function numeral(g, deg) {
  const sc = scaleOf(g), d = ((deg % 7) + 7) % 7, at = i => sc[(d + i) % 7] + (d + i >= 7 ? 12 : 0) - sc[d], n = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d];
  return at(2) === 3 ? n.toLowerCase() + (at(4) === 6 ? '°' : '') : n;
}
/** a chord cycle as steps: the higher the root, the higher the step */
function chords(g, x, y, w, h, named) {
  const all = (g.cycles && g.cycles[0]) || [], c = all.length ? all.slice(0, 8) : [0], cw = w / c.length;
  return c.map((d, i) => {
    const k = ((d % 7) + 7) % 7, bh = named ? 15 : 5, by = y + (h - bh) * (1 - k / 6), home = k === 0, x0 = x + i * cw;
    return '<rect x="' + (x0 + 0.5).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + (cw - 1).toFixed(1) + '" height="' + bh + '" fill="' + (home ? 'var(--ink)' : 'var(--blue)') + '"/>' +
      (named ? '<text x="' + (x0 + cw / 2).toFixed(1) + '" y="' + (by + 11).toFixed(1) + '" text-anchor="middle" font-family="var(--sans)" font-size="10" font-weight="700" fill="' + (home ? 'var(--surf)' : '#fff') + '">' + esc(numeral(g, d)) + '</text>' : '');
  }).join('');
}
function drumsOf(g) { return LANES.filter(([k]) => g.drums && [...String(g.drums[k] || '')].some(isHit)); }

function picture(it) {
  const g = record(it), W = 120, p = band().pulse(g.meter), step = 60 / (g.bpm || 120) / p.beat, px = W / 4; // (4 seconds across)
  let out = '';
  for (let t = 0; t * step < 4; t += p.beat) out += '<path d="M' + (t * step * px + 0.5).toFixed(1) + ' 1v' + (t % p.steps === 0 ? 22 : 3) + '" stroke="var(--line)"/>';
  for (const [k, col] of drumsOf(g)) {
    const pat = String(g.drums[k]), y = k === 'K' ? 17 : k === 'S' || k === 'C' ? 10 : k === 'H' || k === 'O' ? 3 : 6.5;
    for (let i = 0; i * step < 4; i++) if (isHit(pat[i % pat.length])) out += '<rect x="' + (i * step * px + 0.5).toFixed(1) + '" y="' + y + '" width="' + Math.max(1.4, Math.min(3, step * px - 0.8)).toFixed(1) + '" height="5" fill="' + col + '"/>';
  }
  return '<svg viewBox="0 0 ' + W + ' 42" width="' + W + '" height="42">' + out + chords(g, 0, 26, W, 15, false) + '</svg>';
}
function big(it) {
  const g = record(it), W = 268, p = band().pulse(g.meter), lanes = drumsOf(g), x0 = 62, w = W - x0 - 6, rh = 13;
  let out = '', y = 6;
  if (lanes.length) {
    const n = Math.max(...lanes.map(([k]) => String(g.drums[k]).length)), cw = w / n;
    for (let i = 0; i < n; i += p.beat) out += '<path d="M' + (x0 + i * cw).toFixed(1) + ' 4V' + (6 + lanes.length * rh) + '" stroke="var(--line)"/>';
    for (const [k, col, name] of lanes) {
      out += '<text x="' + (x0 - 6) + '" y="' + (y + 9.5) + '" text-anchor="end" font-family="var(--sans)" font-size="10" fill="var(--mut)">' + name + '</text>';
      [...String(g.drums[k])].forEach((c, i) => { if (isHit(c)) out += '<rect x="' + (x0 + i * cw + 0.8).toFixed(1) + '" y="' + (y + 1.5) + '" width="' + (cw - 1.6).toFixed(1) + '" height="' + (rh - 3) + '" fill="' + col + '"/>'; });
      y += rh;
    }
  } else { out += '<text x="' + (x0 - 6) + '" y="16" text-anchor="end" font-family="var(--sans)" font-size="10" fill="var(--mut)">Drums</text><text x="' + x0 + '" y="16" font-family="var(--sans)" font-size="10" fill="var(--mut)">none</text>'; y += 14; }
  y += 6;
  out += '<path d="M0 ' + y + 'H' + W + '" stroke="var(--line)"/><text x="' + (x0 - 6) + '" y="' + (y + 28) + '" text-anchor="end" font-family="var(--sans)" font-size="10" fill="var(--mut)">Chords</text>' + chords(g, x0, y + 5, w, 40, true);
  return '<svg viewBox="0 0 ' + W + ' ' + (y + 50) + '" width="100%">' + out + '</svg>';
}

function facts(it) {
  const g = record(it), B = band(), p = B.pulse(g.meter), scale = words((B.SCALE_NAME || {})[g.mode] || B.scaleLabel?.(g.mode) || g.mode || 'major');
  const who = (g.who || []).map(words), players = [drumsOf(g).length ? 'drums' : '', ...who].filter(Boolean);
  return [
    ['Tempo', Math.round(g.bpm || 120) + ' BPM, ' + p.name + (g.swing ? ', swung' : '')],
    ['Key', ((root.S88 && root.S88.NOTE_NAMES) || [])[((g.key || 0) % 12 + 12) % 12] + ' ' + scale],
    players.length ? ['Players', Cap(players.join(', '))] : null,
    ['Kind', Cap(words(g.tradition || g.family))],
  ].filter(Boolean);
}

/** its groove sketched for a bar, as the Library does (S88SysPreviews.auditionGenre) */
function hear(it, on) {
  const P = root.S88SysPreviews, g = record(it);
  if (P && P.auditionGenre) P.auditionGenre({ ...g, drums: drumsOf(g).length ? g.drums : { K: '................' } }, 'pick:' + it.id, on); // (a genre with no drums is not given another's)
}

if (K && K.picker) K.picker.source('genres', { items, picture, big, facts, hear, near: it => record(it).kin || [], stop: () => { if (root.S88SysPreviews) root.S88SysPreviews.stopAudition(); } });
root.S88GenrePicks = { SHELVES, items, picture, big, numeral };
})(typeof window !== 'undefined' ? window : globalThis);
