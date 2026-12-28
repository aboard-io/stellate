// STELLATE 88 core: THE PICTURES A FILM IS MADE OF, as words and numbers: what is in each clip, photo and moving pattern, how light
// its middle is (0 to 1, for the words that stand on it), and what somebody would call it. The files are ui/clips and ui/photos.
// Defines A.filmStock: { all, of(key), key(thing), thing(key), lightOf(scene, thing), find(typed, list) }. A key is c. (a clip),
// p. (a photo) or g. (a pattern) and its name.
(function () {
'use strict';
const A = /** @type {any} */ (window.S88App);
/** key | light | words */
const LIST = `
c.f-clock|.92|studio clock time hands seconds waiting late white blue
c.f-rain|.15|rain window glass drops city lights blur night sad calm slow lonely
c.f-fire|.15|fire flames fireplace burning warm winter orange hot cosy
c.f-countdown|.58|countdown numbers leader film start cinema reel retro
c.f-flag|.43|flag waving teal star wind country proud
c.f-ident|.24|station ident television rings atom 88 purple logo spinning retro neon
c.f-weather|.4|weather map television clouds forecast rain news blue green
c.f-pool|.47|pool water light ripples summer blue swimming calm hypnotic wet
c.f-road|.13|road night driving lights lines car dark fast highway lonely
c.marketst|.45|street old city tram crowd 1906 people black white history busy
c.dancer|.35|dancer dancing dance kitchen dress woman party people retro fifties
c.citynight|.3|city night lights windows buildings skyscraper dark blue lonely
c.balance|.29|watch wheel spring ticking machine clockwork close metal time hypnotic
c.gears|.46|gears machine cogs clockwork turning metal industrial factory wheels time
c.phone|.41|telephone phone call kitchen woman future sixties retro talking
c.bert|.52|cartoon turtle drawing funny animal tree children black white
c.tvad|.38|face woman beauty portrait eyes lips red glamour advert sixties love
c.sedan|.41|car sedan sunset classic fifties road parked warm retro
c.openroad|.4|road car driving country bend travel holiday sixties open
c.splash|.6|splash water car fast action river wet spray
c.cat|.35|cat face animal eyes whiskers pet black white cute
c.singalong|.26|words singing old film cinema black white couple song karaoke
c.devils|.35|shop sign street devil bread funny supermarket people fifties
c.tomorrow|.45|model city future highways above expo thirties modern roads
c.goldengate|.4|bridge golden gate san francisco sea water travel
c.citydrive|.31|city street driving traffic cars daytime downtown busy fifties
p.handshake|.38|handshake business meeting deal office people coffee
p.staff-meeting|.4|meeting office people table boring work business
p.office-cubicle|.39|office desk cubicle work computer empty boring
p.desk-computer|.67|computer desk old monitor nineties retro internet work
p.keyboard|.17|keyboard keys computer typing black code hacker close
p.city-skyline|.42|city skyline river buildings daytime towers downtown
p.city-at-night|.6|city night skyline lights purple towers dark party downtown
p.golden-gate-bridge|.24|bridge night lights golden gate san francisco orange blue sea
p.rush-hour-traffic|.27|traffic cars night headlights motorway city busy red rush
p.tropical-beach|.5|beach island tropical sea sand holiday summer paradise green
p.ocean-sunset|.39|sunset sea ocean evening red sky calm romantic warm horizon
p.mountain-lake|.66|mountain lake sky clouds nature quiet wide cold landscape
p.sunflowers|.38|flowers sunflowers yellow field summer happy nature bright garden
p.forest-trail|.14|forest woods path trees dark nature quiet walk mysterious
p.sand-dunes|.32|desert sand dunes blue dry empty mountains landscape
p.fruit|.43|fruit food juice strawberry colourful healthy red fresh
p.vegetables|.46|vegetables food salad green kitchen healthy fresh colourful
p.bread-basket|.32|bread food bakery basket warm brown
p.dinner-plate|.64|dinner food plate table yellow lunch meal
p.coffee-cup|.22|coffee cup morning cafe brown warm drink quiet
p.earth-from-space|.26|earth planet space world blue round globe stars
p.shuttle-launch|.72|rocket launch space shuttle fire smoke take off power
p.astronaut|.21|astronaut space floating man stars alone lonely
p.the-moon|.35|moon space night sky blue horizon calm quiet
p.galaxy|.18|galaxy stars space spiral dark cosmos universe dreamy
p.kids-soccer|.3|football soccer children kids ball grass sport play
p.family-picnic|.33|picnic family lake shade people summer afternoon
p.family-hike|.46|walk hike hills green family nature path
p.hiker-and-child|.68|hiker mountain top view child sky far freedom
p.cars-on-road|.48|road cars trees green forest drive country
p.jumbo-jet|.44|plane jet airport flying sky travel blue holiday
p.mountain-train|.32|train railway mountain travel old cliff steam journey
p.ship-at-sea|.45|ship sea boat ocean waves travel sailing
p.labrador-dog|.37|dog labrador animal pet golden friendly cute
p.tabby-cat|.37|cat tabby animal pet fence cute
p.white-horse|.54|horse white animal field running green free
p.bald-eagle|.74|eagle bird flying sky free animal
p.dolphin|.45|dolphin sea animal jump water ocean
g.BARS|.4|test card colour bars television signal
g.PLASMA|.35|plasma colours liquid waves psychedelic hypnotic lava trippy
g.CYCLE|.35|colours cycling gradient slow hypnotic calm rainbow
g.TUNNEL|.2|tunnel flying forward hypnotic endless speed trippy spiral deep
g.STARS|.08|stars space flying night dark dreamy speed
g.NOISE|.3|noise static snow television broken glitch grain
g.CUBE|.2|cube block solid turning geometry computer
g.WORDS|.2|words letters text type
g.GRID|.15|grid lines horizon eighties synthwave neon computer retro
g.SWOOP|.25|ribbon swoop curve logo eighties shiny smooth
g.GLOBE|.15|globe world wire lines turning planet computer
g.FLARE|.25|light flare sun glow lens bright dreamy
g.LASER|.18|laser light beams club rave party show`.trim().split('\n').map(l => { const [key, light, words] = l.split('|'); return { key, light: +light, words: words.split(' ') }; });
const by = new Map(LIST.map(q => [q.key, q]));
/** what goes with what: pictures of one subject or one shape can follow one another. A picture can be in two */
const KIN = Object.entries({
  round: 'c.f-clock c.f-countdown c.balance c.gears g.TUNNEL g.GLOBE p.the-moon p.earth-from-space c.f-ident',
  car: 'c.f-road c.sedan c.openroad c.splash c.citydrive p.cars-on-road p.rush-hour-traffic c.tomorrow',
  city: 'c.citynight c.citydrive c.marketst c.f-rain p.city-skyline p.city-at-night p.rush-hour-traffic c.dancer c.tomorrow',
  bridge: 'c.goldengate p.golden-gate-bridge p.city-skyline p.city-at-night',
  water: 'c.f-pool c.splash c.f-rain p.ocean-sunset p.tropical-beach p.ship-at-sea p.dolphin p.mountain-lake c.goldengate',
  people: 'c.dancer c.tvad c.phone c.devils c.singalong c.marketst p.handshake p.staff-meeting p.kids-soccer p.family-picnic p.family-hike p.hiker-and-child',
  desk: 'p.office-cubicle p.desk-computer p.keyboard c.phone g.GRID g.CUBE',
  animal: 'c.cat c.bert p.labrador-dog p.tabby-cat p.white-horse p.bald-eagle p.dolphin',
  land: 'p.sunflowers p.forest-trail p.sand-dunes p.mountain-lake p.mountain-train p.white-horse p.family-hike p.cars-on-road p.hiker-and-child',
  sky: 'p.ocean-sunset p.jumbo-jet p.bald-eagle p.the-moon p.sand-dunes',
  space: 'p.earth-from-space p.shuttle-launch p.astronaut p.the-moon p.galaxy g.STARS g.TUNNEL g.GLOBE',
  food: 'p.fruit p.vegetables p.bread-basket p.dinner-plate p.coffee-cup',
  light: 'g.PLASMA g.CYCLE g.TUNNEL g.STARS g.NOISE g.CUBE g.GRID g.SWOOP g.GLOBE g.FLARE g.LASER c.f-fire',
  channel: 'c.f-ident c.f-weather c.f-flag c.f-countdown c.tvad g.BARS g.NOISE',
}).map(([, l]) => new Set(l.split(' ')));
const kin = (/** @type {string} */ a, /** @type {string} */ b) => KIN.some(q => q.has(a) && q.has(b));
/** pictures with words or numbers of their own: nothing is written over them */
const WRITTEN = new Set('c.tvad c.devils c.singalong c.f-countdown c.f-ident c.f-weather g.WORDS g.BARS'.split(' '));
/** how many seconds a clip lasts, where that is not eight */
const SECS = /** @type {Record<string, number>} */ ({ citynight: 5.4, splash: 5.9, tvad: 5.3, tomorrow: 4.8, sedan: 6.9, dancer: 7.4 });
/** the beats a clip is given, so that it goes round with the bars of the song: 4, 8, 16 or 32, whichever is nearest its own time. The countdown has a number for each beat @param {string} clip @param {number} bpm */
const beatsOf = (clip, bpm) => { if (clip === 'f-countdown') return 8; const own = (SECS[clip] || (clip.startsWith('f-') ? 5.33 : 8)) * bpm / 60; return [4, 8, 16, 32].sort((a, b) => Math.abs(Math.log(a / own)) - Math.abs(Math.log(b / own)))[0]; };
/** what a thing in a film shows, as a key, or '' @param {any} o */
const key = o => o?.kind === 'CLIP' && !o.tapePrint ? 'c.' + o.clip : o?.kind === 'PHOTO' ? 'p.' + String(o.photo).replace(/\.\w+$/, '') : o?.kind === 'VSE' ? 'g.' + o.gen : '';
/** the thing that shows a key, without where it stands @param {string} k */
const thing = k => { const name = k.slice(2); return k[0] === 'c' ? { kind: 'CLIP', clip: name } : k[0] === 'p' ? { kind: 'PHOTO', photo: name + '.png' } : { kind: 'VSE', gen: name }; };

/** a colour as three numbers, 0 to 1 @param {string} hex */
const rgb = hex => { const n = parseInt(String(hex || '#000').slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); };
const luma = (/** @type {number[]} */ [r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
/** how light what words stand on is, as light and not as a screen's number: the picture, its colour, and any shade over it. null: nobody knows
 * @param {any} sc @param {any} o */
function lightOf(sc, o) {
  const known = o && by.get(key(o)); if (!known) return null;
  const under = luma(rgb(sc.bg)), part = (o.start?.opacity ?? 100) / 100;
  let v = known.light * (o.clipLook === 'DUOTONE' ? luma(rgb(o.color)) : 1);
  v = v * part + under * (1 - part);
  for (const x of sc.objects) if (x.kind === 'BOX' && x.visible !== false && x.layer < o.layer && !x.len && x.start.w >= 90 && x.start.h >= 90) { const a = Math.min(x.start.opacity, x.end.opacity) / 100; v = v * (1 - a) + luma(rgb(x.color)) * a; }
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
}

/** what a thing can be, and the changes a scene can come in by that are not a glitch (those have small letters, and a library of their own) */
const KINDS = 'VSE CLIP SOLID3D LYRICS TEXT BOX CIRCLE RING STAR POLY LINE CUBE3D TORUS3D SPHERE3D PYRAMID3D WAVE BARSEQ PHOTO MOVING SCENE'.split(' ');
const MODES = 'CUT,CROSSFADE,DIP BLACK,DIP WHITE,JPEG,JPEG TABLES,JPEG FLOOD,JPEG TEAR,MOSH,WIPE L,WIPE R,WIPE U,WIPE D,WIPE DIAG,IRIS IN,IRIS OUT,DIAMOND,CLOCK,BARN DOOR,BLINDS H,BLINDS V,CHECKER,STAR,SPIRAL,SLIDE L,ZOOM,ROW TEAR,BLOCK HOLD,SIGNAL SMEAR'.split(',');
const FONTS = ['SANS', 'WIDE', 'SERIF', 'MONO', 'TECH', 'STENCIL', 'ROUND'], LETTERS = ['CHROME', 'NEON', 'SOLID', 'SHADOW', 'OUTLINE'], TONES = ['RAW', 'TINT', 'VHS', 'KALEID', 'DUOTONE'];
/** why there is no such picture, or '' @param {any} o a thing, or some of its settings */
function unknown(o) {
  if (o.kind != null && !KINDS.includes(o.kind)) return `There is no kind ${o.kind}. A thing is ${KINDS.join(', ')}`;
  for (const [k, l, what] of /** @type {[string, string[], string][]} */ ([['font', FONTS, 'letters'], ['look', LETTERS, 'look for words'], ['clipLook', TONES, 'look for a picture']])) if (o[k] != null && !l.includes(o[k])) return `There is no ${what} ${o[k]}. There are ${l.join(', ')}`;
  const names = (/** @type {string} */ c) => [...by.keys()].filter(k => k.startsWith(c)).map(k => k.slice(2));
  if (o.clip && !/^((?:own|camera):|(?:scope|synth):\d+$)/.test(o.clip) && !by.has('c.' + o.clip)) return `There is no clip ${o.clip}. There are ${names('c.').join(', ')}`;
  if (o.photo && !by.has('p.' + String(o.photo).replace(/\.\w+$/, ''))) return `There is no photo ${o.photo}. There are ${names('p.').join(', ')}`;
  return '';
}

/** words that say nothing of a picture */
const SMALL = new Set('a an the of at in on to and or with some something someone thing picture pictures video clip photo like for my very really that is it'.split(' '));
/** the things of a list that go with what was typed, the nearest first: [{ label, group, words }]. A name beats a word, and all that was
 * asked for beats some of it @param {string} typed @param {any[]} list */
function find(typed, list) {
  const asked = typed.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean), want = asked.filter(x => !SMALL.has(x)); if (!asked.length) return list;
  const terms = want.length ? want : asked, stem = (/** @type {string} */ x) => x.length > 4 ? x.replace(/(ies|ing|es|s|y)$/, '') : x;
  const found = list.map((t, i) => {
    const name = String(t.label).toLowerCase(), more = [String(t.group).toLowerCase(), ...(t.words || []).map((/** @type {string} */ x) => String(x).toLowerCase())].join(' ');
    let got = 0, high = 0;
    for (const q of terms) { const s = stem(q), at = (/** @type {string} */ x) => x.split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(s)); if (at(name)) { ++got; high += 2; } else if (at(more)) { ++got; high += 1; } }
    return { t, i, got, high };
  }).filter(q => q.got), most = Math.max(0, ...found.map(q => q.got));
  return found.filter(q => q.got === most || q.got * 2 > terms.length).sort((a, b) => b.got - a.got || b.high - a.high || a.i - b.i).map(q => q.t);
}
A.filmStock = { all: LIST, of: (/** @type {string} */ k) => by.get(k), key, thing, kin, written: (/** @type {string} */ k) => WRITTEN.has(k), beatsOf, lightOf, find, unknown, KINDS, MODES };
})();
