import {render,plugins,copy} from './site-plugins.mjs';
import '../ui/kit/plain.js';
import {layout} from './spl_labs.mjs';
import { cardCopy, cardKey, requireCards } from './site-copy.mjs';
import {ids} from '../apps/gallery.mjs';
// Static directories for the public site. Keep the app's library IDs intact.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
/** @param {string} path */
const file = path => new URL('../' + path, import.meta.url);
/** @param {string} path */
const read = path => readFileSync(file(path), 'utf8');
/** @param {string} path */
const json = path => JSON.parse(read('ui/' + path + '.json'));
const check = process.argv.includes('--check');
/** @param {string} path @param {string|Buffer} data */
function emit(path, data) {
  const target = file('site/' + path);
  if (!check) writeFileSync(target, data);
  else if (!readFileSync(target).equals(Buffer.from(data))) throw Error('Refresh ' + path);
}
const shelfDir = file('ui/kit/shelf');
const shelfFiles = new Set(readdirSync(shelfDir).filter(f => f.endsWith('.webp')));
/** @type {Set<string>} */
const usedShelf = new Set();
/** @param {string} name */
function shelfMedia(name) {
  if (!shelfFiles.has(name)) throw Error('Missing shelf visual: ui/kit/shelf/' + name);
  usedShelf.add(name);
  return 'media/instruments/' + name;
}
/** @param {string} slug @param {string} fallback */
const instOr = (slug, fallback) => shelfFiles.has('inst-' + slug + '.webp') ? 'inst-' + slug + '.webp' : fallback;
const MODEL_ART = {
  'grand-piano': 'preset-piano-prepared.webp',
  'finger-snaps': 'inst-claps-snaps-and-taps.webp',
  handclaps: 'inst-claps-snaps-and-taps.webp',
  'tap-shoes': 'inst-claps-snaps-and-taps.webp',
  'gong-ageng': 'inst-gong.webp',
  guiro: 'inst-scrapers-and-shakers.webp',
  washboard: 'inst-scrapers-and-shakers.webp',
  kenong: 'inst-gamelan-bars.webp',
  saron: 'inst-gamelan-bars.webp',
  marimba: 'preset-marimba-clay.webp',
  'sleigh-bells': 'inst-church-and-hand-bells.webp',
  biwa: 'inst-pipa-and-biwa.webp',
  pipa: 'inst-pipa-and-biwa.webp',
  bouzouki: 'inst-bouzouki-and-saz.webp',
  saz: 'inst-bouzouki-and-saz.webp',
  cavaquinho: 'inst-charango-tres-cavaquinho.webp',
  charango: 'inst-charango-tres-cavaquinho.webp',
  tres: 'inst-charango-tres-cavaquinho.webp',
  guqin: 'inst-guzheng-and-guqin.webp',
  guzheng: 'inst-guzheng-and-guqin.webp',
  'jaw-harp': 'inst-struck-plates-and-tongues.webp',
  'nylon-guitar': 'preset-picks-guitar.webp',
  'plucked-cello': 'inst-pizzicato-strings.webp',
  theorbo: 'inst-lute-and-theorbo.webp',
  tumbi: 'inst-plucked-string.webp',
  cello: 'preset-cello-saw.webp',
  jinghu: 'inst-erhu.webp',
  clarinet: 'preset-clarinet-water.webp',
  kaval: 'inst-end-blown-flutes.webp',
  ney: 'inst-end-blown-flutes.webp',
  quena: 'inst-end-blown-flutes.webp',
  'uilleann-pipes': 'inst-bagpipe.webp',
  khaen: 'inst-sho-and-khaen.webp',
  sho: 'inst-sho-and-khaen.webp',
  cornett: 'preset-cornett.webp',
  'french-horn': 'preset-horn.webp',
  'plunger-trumpet': 'preset-trumpet.webp',
  trumpet: 'preset-trumpet.webp',
  cuica: 'inst-latin-and-brazilian-drums.webp',
  surdo: 'inst-latin-and-brazilian-drums.webp',
  timbales: 'inst-latin-and-brazilian-drums.webp',
  dhol: 'inst-tabla-and-indian-drums.webp',
  mridangam: 'inst-tabla-and-indian-drums.webp',
  pakhawaj: 'inst-tabla-and-indian-drums.webp',
  tabla: 'inst-tabla-and-indian-drums.webp',
  djembe: 'inst-sample-hand-drums.webp',
  kendang: 'inst-taiko-and-kendang.webp',
};
const GROUP_ART = {
  'Bass / Acid bass': 'inst-acid-bass.webp',
  'Bass / Electric bass': 'inst-finger-bass.webp',
  'Bass / Synth bass': 'inst-analog-synth-bass.webp',
  'Bass / Upright bass': 'inst-upright-bass.webp',
  'Brass / Horn': 'preset-horn.webp',
  'Brass / Section': 'inst-brass-section.webp',
  'Brass / Synth brass': 'inst-synth-brass.webp',
  'Brass / Trombone': 'preset-slide-trombone.webp',
  'Brass / Trumpet': 'preset-trumpet.webp',
  'Brass / Tuba': 'preset-tuba.webp',
  'Drums / Acoustic kit': 'inst-standard-drum-kit.webp',
  'Drums / Chip kit': 'inst-chip-drum-kit.webp',
  'Drums / Drum machine': 'rack-boom.webp',
  'Drums / Electronic kit': 'inst-electronic-kit.webp',
  'Drums / Hand percussion': 'inst-sample-hand-drums.webp',
  'Drums / Percussion kit': 'inst-percussion-kits.webp',
  'Drums / Tuned drum': 'inst-toms-and-timpani.webp',
  'Guitar / Acoustic guitar': 'preset-picks-guitar.webp',
  'Guitar / Electric guitar': 'inst-clean-electric-guitar.webp',
  'Guitar / Harps and zithers': 'inst-harp.webp',
  'Guitar / Lutes': 'inst-lute-and-theorbo.webp',
  'Keys / Accordion and reeds': 'inst-accordion.webp',
  'Keys / Electric piano': 'inst-tine-piano.webp',
  'Keys / Harpsichord and clav': 'inst-harpsichord.webp',
  'Keys / Organ': 'inst-tonewheel-organ.webp',
  'Keys / Piano': 'preset-piano-prepared.webp',
  'Keys / Synth keys': 'inst-synth-keys.webp',
  'Mallets / Bells': 'inst-tubular-bells.webp',
  'Mallets / Glass and metal': 'inst-glass-harmonica.webp',
  'Mallets / Mallets': 'preset-marimba-clay.webp',
  'Mallets / Music box': 'inst-celesta.webp',
  'Strings / Cello': 'preset-cello-saw.webp',
  'Strings / Double bass': 'inst-double-bass.webp',
  'Strings / Fiddles': 'inst-fiddle.webp',
  'Strings / Section': 'inst-string-ensemble.webp',
  'Strings / Synth strings': 'inst-string-machine.webp',
  'Strings / Viola': 'inst-viola.webp',
  'Strings / Violin': 'inst-violin.webp',
  'Synth / Chip': 'inst-chip-leads-and-chords.webp',
  'Synth / Lead': 'inst-analog-lead.webp',
  'Synth / Pad': 'inst-analog-pad.webp',
  'Synth / Pluck and stab': 'inst-synth-pluck.webp',
  'Texture / Atmosphere': 'inst-cinematic-atmosphere.webp',
  'Texture / Drone': 'inst-synth-drones.webp',
  'Texture / Hits and sweeps': 'inst-orchestra-and-impact-hits.webp',
  'Texture / Machines': 'inst-industrial-and-telephone.webp',
  'Texture / Nature': 'inst-water-and-weather.webp',
  'Voice / Chant': 'inst-gregorian-chant.webp',
  'Voice / Choir': 'inst-choir.webp',
  'Voice / Solo voice': 'preset-night-watch.webp',
  'Voice / Speech and robot': 'inst-vocoder-and-robot-choir.webp',
  'Woodwind / Clarinet': 'preset-clarinet-water.webp',
  'Woodwind / Flute': 'inst-flute.webp',
  'Woodwind / Oboe and bassoon': 'inst-oboe.webp',
  'Woodwind / Saxophone': 'inst-alto-sax.webp',
  'Operators / Additive': 'inst-wave-cube-harmonics.webp',
  'Operators / Brass': 'inst-synth-brass.webp',
  'Operators / Built': 'inst-lab-rack.webp',
  'Operators / Chaos': 'inst-wave-cube-noise.webp',
  'Operators / Formant': 'inst-synth-vowel-voice.webp',
  'Operators / Guitar': 'inst-wave-cube-guitar.webp',
  'Operators / Hands': 'inst-claps-snaps-and-taps.webp',
  'Operators / Physical': 'inst-lab-analog.webp',
  'Operators / Piano': 'inst-wave-cube-piano.webp',
  'Operators / Shaper': 'inst-lab-cubic.webp',
  'Operators / Spectral': 'inst-spectral-and-grain-textures.webp',
  'Operators / Splice': 'inst-lab-sampler.webp',
  'Operators / Struck': 'inst-struck-plates-and-tongues.webp',
  'Operators / Vector': 'inst-rack-vector-synth.webp',
  'Operators / Wild': 'inst-wave-cube-digital.webp',
  'Operators / Winds': 'inst-wave-cube-winds.webp',
};
/** @type {[RegExp, string][]} */
const NAME_ART = [
  [/grand piano|concert grand|bright grand/i, 'preset-piano-prepared.webp'],
  [/upright piano|felt piano|honky|parlor/i, 'inst-upright-piano.webp'],
  [/electric grand/i, 'inst-electric-grand.webp'],
  [/prepared piano/i, 'inst-prepared-piano.webp'],
  [/toy piano/i, 'inst-toy-piano.webp'],
  [/fm.*piano|bell piano|crystal/i, 'inst-fm-electric-piano.webp'],
  [/reed.*piano|wurl/i, 'inst-reed-piano.webp'],
  [/tine.*piano/i, 'inst-tine-piano.webp'],
  [/harpsichord/i, 'inst-harpsichord.webp'],
  [/clav/i, 'preset-clavkeys-funk.webp'],
  [/pipe organ|church organ/i, 'inst-pipe-organ.webp'],
  [/combo organ|fm organ/i, 'inst-combo-and-fm-organ.webp'],
  [/organ/i, 'inst-tonewheel-organ.webp'],
  [/bandoneon/i, 'inst-bandoneon.webp'],
  [/harmonica/i, 'inst-harmonica.webp'],
  [/harmonium/i, 'inst-harmonium.webp'],
  [/melodica/i, 'inst-melodica.webp'],
  [/accordion/i, 'inst-accordion.webp'],
  [/sho\b|khaen/i, 'inst-sho-and-khaen.webp'],
  [/twelve[- ]string/i, 'inst-twelve-string-guitar.webp'],
  [/resonator guitar/i, 'inst-resonator-guitar.webp'],
  [/pedal steel/i, 'inst-pedal-steel.webp'],
  [/muted.*guitar/i, 'inst-muted-electric-guitar.webp'],
  [/driven|overdrive|distortion|fuzz|guitar wall/i, 'inst-driven-electric-guitar.webp'],
  [/clean.*guitar|jazz guitar|tremolo guitar|wah guitar|electric guitar/i, 'inst-clean-electric-guitar.webp'],
  [/steel guitar|acoustic guitar/i, 'inst-steel-guitar.webp'],
  [/nylon guitar|classical guitar/i, 'preset-picks-guitar.webp'],
  [/banjo/i, 'inst-banjo.webp'],
  [/mandolin/i, 'inst-mandolin.webp'],
  [/ukulele/i, 'inst-ukulele.webp'],
  [/sitar/i, 'inst-sitar.webp'],
  [/shamisen/i, 'inst-shamisen.webp'],
  [/oud/i, 'inst-oud.webp'],
  [/lute|theorbo/i, 'inst-lute-and-theorbo.webp'],
  [/koto/i, 'inst-koto.webp'],
  [/guzheng|guqin/i, 'inst-guzheng-and-guqin.webp'],
  [/qanun/i, 'inst-qanun.webp'],
  [/dulcimer|santur/i, 'inst-dulcimer.webp'],
  [/harp/i, 'inst-harp.webp'],
  [/pipa|biwa/i, 'inst-pipa-and-biwa.webp'],
  [/bouzouki|saz/i, 'inst-bouzouki-and-saz.webp'],
  [/charango|tres|cavaquinho/i, 'inst-charango-tres-cavaquinho.webp'],
  [/acid bass/i, 'inst-acid-bass.webp'],
  [/fretless bass/i, 'inst-fretless-bass.webp'],
  [/slap bass|popped bass/i, 'inst-slap-bass.webp'],
  [/picked bass/i, 'inst-picked-bass.webp'],
  [/upright bass|contrabass|acoustic bass/i, 'inst-upright-bass.webp'],
  [/fm bass|digital bass/i, 'inst-fm-and-digital-bass.webp'],
  [/reese|talking bass/i, 'inst-reese-and-talking-bass.webp'],
  [/sub bass/i, 'inst-sub-bass.webp'],
  [/finger bass|electric bass/i, 'inst-finger-bass.webp'],
  [/pizzicato/i, 'inst-pizzicato-strings.webp'],
  [/chamber strings/i, 'inst-chamber-strings.webp'],
  [/string machine/i, 'inst-string-machine.webp'],
  [/string ensemble|strings/i, 'inst-string-ensemble.webp'],
  [/erhu|jinghu/i, 'inst-erhu.webp'],
  [/sarangi/i, 'inst-sarangi.webp'],
  [/bass viol/i, 'inst-bass-viol.webp'],
  [/double bass/i, 'inst-double-bass.webp'],
  [/viola/i, 'inst-viola.webp'],
  [/violin/i, 'inst-violin.webp'],
  [/fiddle/i, 'inst-fiddle.webp'],
  [/cello/i, 'preset-cello-saw.webp'],
  [/piccolo/i, 'inst-piccolo.webp'],
  [/recorder/i, 'inst-recorder.webp'],
  [/pan flute|pan pipes/i, 'inst-pan-flute.webp'],
  [/shakuhachi/i, 'inst-shakuhachi.webp'],
  [/tin whistle|whistle/i, 'inst-tin-whistle.webp'],
  [/ocarina/i, 'inst-ocarina.webp'],
  [/blown bottle|bottle/i, 'inst-blown-bottle.webp'],
  [/ney|kaval|quena/i, 'inst-end-blown-flutes.webp'],
  [/flute/i, 'inst-flute.webp'],
  [/bass clarinet/i, 'inst-bass-clarinet.webp'],
  [/clarinet/i, 'preset-clarinet-water.webp'],
  [/english horn/i, 'inst-english-horn.webp'],
  [/bassoon/i, 'inst-bassoon.webp'],
  [/shehnai/i, 'inst-shehnai.webp'],
  [/oboe/i, 'inst-oboe.webp'],
  [/bagpipe|uilleann/i, 'inst-bagpipe.webp'],
  [/soprano sax/i, 'inst-soprano-sax.webp'],
  [/tenor sax/i, 'inst-tenor-sax.webp'],
  [/baritone sax/i, 'inst-baritone-sax.webp'],
  [/sax/i, 'inst-alto-sax.webp'],
  [/cornett/i, 'preset-cornett.webp'],
  [/flugelhorn/i, 'preset-flugelhorn.webp'],
  [/french horn|horn/i, 'preset-horn.webp'],
  [/trombone/i, 'preset-slide-trombone.webp'],
  [/tuba/i, 'preset-tuba.webp'],
  [/trumpet/i, 'preset-trumpet.webp'],
  [/celesta/i, 'inst-celesta.webp'],
  [/glockenspiel/i, 'inst-glockenspiel.webp'],
  [/xylophone/i, 'inst-xylophone.webp'],
  [/vibraphone/i, 'inst-vibraphone.webp'],
  [/marimba/i, 'preset-marimba-clay.webp'],
  [/tubular bell/i, 'inst-tubular-bells.webp'],
  [/steel pan/i, 'inst-steel-pan.webp'],
  [/kalimba/i, 'inst-kalimba.webp'],
  [/gong/i, 'inst-gong.webp'],
  [/glass harmonica/i, 'inst-glass-harmonica.webp'],
  [/bell|chime|crotale/i, 'inst-church-and-hand-bells.webp'],
  [/jazz.*kit/i, 'inst-jazz-drum-kit.webp'],
  [/lofi|lo-fi/i, 'inst-lofi-drum-kit.webp'],
  [/chip.*kit|8-bit|retro/i, 'inst-chip-drum-kit.webp'],
  [/room.*kit/i, 'inst-room-drum-kit.webp'],
  [/electronic|electro|synth.*kit|techno|house|trap/i, 'inst-electronic-kit.webp'],
  [/latin|brazil|samba|conga|bongo|timbal|surdo|cuica/i, 'inst-latin-and-brazilian-drums.webp'],
  [/tabla|indian|dhol|mridangam|pakhawaj/i, 'inst-tabla-and-indian-drums.webp'],
  [/taiko|kendang/i, 'inst-taiko-and-kendang.webp'],
  [/timpani|tom|kettle/i, 'inst-toms-and-timpani.webp'],
  [/hat|cymbal/i, 'inst-hi-hats-and-cymbals.webp'],
  [/woodblock|log drum/i, 'inst-woodblock-and-log-drum.webp'],
  [/spring drum/i, 'inst-spring-drum.webp'],
  [/clap|snap|tap/i, 'inst-claps-snaps-and-taps.webp'],
  [/shaker|scraper|guiro|washboard/i, 'inst-scrapers-and-shakers.webp'],
  [/percussion/i, 'inst-percussion-kits.webp'],
  [/kit\b/i, 'inst-standard-drum-kit.webp'],
  [/vocoder|robot/i, 'inst-vocoder-and-robot-choir.webp'],
  [/speech|talk/i, 'inst-speech-synth.webp'],
  [/gregorian/i, 'inst-gregorian-chant.webp'],
  [/organum|drone chant/i, 'inst-organum-and-drone-chant.webp'],
  [/synth choir/i, 'inst-synth-choir.webp'],
  [/choir/i, 'inst-choir.webp'],
  [/ensemble|harmony|group/i, 'inst-vocal-ensembles.webp'],
  [/shout|whisper|laugh|breath/i, 'inst-vocal-shouts-and-character.webp'],
  [/bird|creature|whale|frog/i, 'inst-birds-and-creatures.webp'],
  [/train|engine|motor|machine|car/i, 'inst-engines-and-trains.webp'],
  [/water|rain|weather|wind|storm|thunder|ocean/i, 'inst-water-and-weather.webp'],
  [/telephone|industrial|metal/i, 'inst-industrial-and-telephone.webp'],
  [/shimmer|digital pad/i, 'inst-digital-and-shimmer-pad.webp'],
  [/grain|spectral/i, 'inst-spectral-and-grain-textures.webp'],
  [/drone/i, 'inst-synth-drones.webp'],
  [/fm\b/i, 'inst-lab-fm.webp'],
  [/cubic|wave cube/i, 'inst-lab-cubic.webp'],
];
/** @param {Item} item */
function itemVisual(item) {
  for (const [re, file] of NAME_ART) if (re.test(item.name)) return shelfMedia(file);
  const groupKey = item.family + ' / ' + item.group;
  const hit = Object.entries(GROUP_ART).find(([k]) => k === groupKey)?.[1];
  if (hit) return shelfMedia(hit);
  return shelfMedia('inst-lab-analog.webp');
}
/** @param {string} slug */
function modelVisual(slug) {
  const file = Object.entries(MODEL_ART).find(([k]) => k === slug)?.[1] || instOr(slug, 'inst-lab-analog.webp');
  return shelfMedia(file);
}
const app = 'daw/#';
/** @template T @param {T|undefined} value */
function required(value) {
  if (value === undefined) throw Error('Missing directory entry');
  return value;
}
const repo = 'https://github.com/aboard-io/stellate';
/** @typedef {{name:string;id:string;family:string;kind:string;group:string;about:string;tags:string[];ref?:string}} Item */
/** @type {{items:Item[]}} */
const {items} = json('presets/library');
/** @type {{records:{id:string;title:string;sentence:string}[]}} */
const {records} = json('synthbook/index');
/** @type {{genres:(import("../kits/composition-kit/index.js").Genre & {folder:string;tradition:string;place:string;year:number;voice:string})[]}} */
const {genres} = json('genres');
/** @type {{name:string;bpm:number;drums:{len:number;notes:{n:number;s:number}[]}}[]} */
const grooves = json('presets/grooves');
/** @param {string} group @param {string} name @param {string} about @param {string} id @param {string} [image] @param {string} [tags] @param {boolean} [contain] */
const card = (group, name, about, id, image='', tags='', contain=false) => ({group,name,about,href:app+id,image,tags,contain});
/** @param {string[]} kinds @param {(item:Item)=>string} [group] @param {(item:Item)=>boolean} [include] @param {boolean} [withArt] */
const library = (kinds, group = i=>i.family, include = ()=>true, withArt = true) => items
  .filter(i=>include(i) && kinds.includes(i.kind) && !/:(off|init|init-kit)$/.test(i.id))
  .map(i=>card(group(i), i.name, i.about, i.id, withArt ? itemVisual(i) : '', [i.group,...i.tags].join(' '), withArt));
/** @param {{id:string}} r */
const book = r => 'lab:synthbook/in@' + r.id;
const methods = /** @type {const} */ ([
  ['Subtractive','Start with a bright oscillator. Lower the filter cutoff to take away the buzz.','three-oscillator-mono','media/racks/mono3.webp',true],
  ['FM (frequency modulation)','Let one oscillator change the frequency of another. Increase the modulation to turn a soft tone into a bell.','six-operator-fm','media/racks/sb-fm6.webp',true],
  ['Additive','Build a tone one harmonic at a time. Bring up the odd harmonics first.','sixteen-harmonics','media/racks/sb-additive.webp',true],
  ['Physical modeling','Change the hammer or string and hear how the instrument responds to a strike.','grand-piano','media/model.webp',false],
  ['Wavetable','Move between wave shapes during a held note.','wavetable-and-filter','media/racks/sb-wavetable.webp',true],
  ['Vector','Blend four sources by moving between the corners of a square.','four-corner-vector','media/racks/sb-vector.webp',true],
  ['Phase distortion','Bend the path through a waveform to give each cycle a sharper edge.','phase-distortion','media/racks/sb-phase.webp',true],
  ['Sampling','Record a sound and play it back at different pitches.','sampler','media/racks/sb-sampler.webp',true],
  ['Granular','Cut a recording into tiny overlapping grains and spread them out.','studio:grain-keys/in',shelfMedia('studio-grain-keys.webp'),false],
]).map(([name,about,key,img,contain])=>card('Methods',name,about,key.includes(':')?key:book(required(records.find(r=>r.id.endsWith('/'+key)))),img,'',contain));
const apps = /** @type {const} */ ([
  ['Writing','room:compose','Compose'],
  ['Writing','lab:handwriting','Handwriting'],
  ['Writing','lab:subway','Harmonic Subway'],
  ['Writing','lab:chord-harp','Chord Harp'],
  ['Writing','studio:chord-compass','Chord Compass'],
  ['Writing','studio:tonnetz-lattice','Tonnetz'],
  ['Writing','lab:life','LifeLab'],
  ['Writing','room:score','Notation'],
  ['Instruments','lab:machine-builder','Machine Builder'],
  ['Instruments','lab:drone','Drone Lab'],
  ['Instruments','lab:stellate-85','Stellate 85'],
  ['Instruments','lab:synthbook','Synth Book'],
  ['Tape','lab:radiophonic','Radiophonic Workshop'],
  ['Tape','lab:racks','Tape Racks'],
  ['Tape','lab:third-copy','Third Copy'],
  ['Recording','room:looplab','Looplab'],
  ['Recording','room:sampler','Sampler'],
  ['Video','lab:visuals','Visual Lab'],
  ['Video','room:video','Video'],
  ['Experiments','lab:stoats','Stoats'],
  ['Experiments','lab:frogs','Frogs'],
  ['Experiments','lab:weather','Weather'],
]).map(([group,id,name])=>{
  const image = id.replace(':','-')+'.webp';
  return card(group,name,'',id.startsWith('room:') ? id : id+'/in','media/apps/'+image);
});
const labs = [];
const labCounts = new Map();
for(const key of ['filter','delay','verb','loop','beat','mod','pitch','fuzz','freq','limit']) {
  const id = key+'lab';
  const count=key==='loop'?0:(await layout('use "'+id+'"')).bank.length;
  if(count) labCounts.set('manual.'+id,copy('count',{count}));
  labs.push(card('Lab guides',key.charAt(0).toUpperCase()+key.slice(1)+'lab',
    '','manual.'+id));
}
const singers = library(['patches'],i=>i.group,i=>i.family==='Voice',true);
const allGenres = genres.map(g=>{
  const id = g.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return card(g.folder.replaceAll('-',' '),g.name,[g.bpm+' BPM',g.tradition,g.place,g.year].filter(Boolean).join(' · '),'genre:'+id,'',[g.family,...g.who,g.voice].join(' '));
});
const demos = ids.map(id=>{
  const image = 'media/apps/'+id+'.webp';
  const pictured = existsSync(file('site/'+image));
  if (!pictured) console.warn('Missing screenshot: site/'+image);
  /** @type {import('../apps/contracts.js').Manifest} */
  const {title,about,kits}=JSON.parse(read('apps/'+id+'/app.json'));
  if (!about.trim()) throw Error('Missing description for '+id);
  return {group:'SDK apps',name:title,about,href:'apps/'+id+'/',image:pictured ? image : '',tags:kits.join(' '),contain:false};
});
const sources = /** @type {const} */ ([
  ['Build','Stellate SDK','Start with a kit and run your first example.','blob/next/docs/handbook/start.md'],
  ['Build','AppKit examples','See how the standalone apps connect their controls to the engine.','tree/next/apps'],
  ['Build','SPL','Learn to write songs and build tools inside the studio.','blob/next/ui/docs/spl.md'],
  ['Project','Stellate','Browse the public repository, including its README and build instructions.',''],
  ['Project','License','Read the MIT license for Stellate.','blob/next/LICENSE'],
  ['Project','Architecture','Follow the connections between the interface and the engine.','blob/next/docs/ARCHITECTURE.md'],
  ['Code','Plug-ins',copy('code'),'tree/next/plugins'],
  ['Code','Audio engine','Explore the native source.','tree/next/src'],
  ['Code','Web app','Find the studio interface and browser entry points.','tree/next/ui'],
  ['Code','Instruments','Explore the instrument definitions.','tree/next/instruments'],
  ['Music','Genres','See how the band plays each style.','tree/next/ui/spl/genres'],
  ['Music','Racks','Read the scripts for the instruments and their patches.','tree/next/ui/spl/racks'],
  ['Music','Effects','Explore the signal processing in the Labs.','tree/next/ui/spl/effects'],
  ['Project','Report an issue','Search existing reports or describe a problem.','issues'],
]).map(([group,name,about,path])=>({group,name,about,href:path?repo+'/'+path:repo,image:'',tags:'',contain:false}));
/** @type {[string,string,string,string,{group:string;name:string;about:string;href:string;image?:string;tags?:string;contain?:boolean}[]][]} */
const pages = [
  ['effect','an effect','effects','Start with a Lab guide or open a preset in the studio. Shape each Lab’s front-and-center Main Mix, then chain Final Mix → Reverb → Delay.',[...labs,...library(['fx','inserts','chains'],i=>i.family,()=>true,false)]],
  ['beat','a beat','drop','Read a groove from left to right. Each row is a drum. Choose a pattern to open it in the library, or find a kit to play yourself.',[...library(['grooves'],i=>i.group,()=>true,false),...library(['kits'],()=> 'Drum kits',()=>true,true)]],
  ['synthesis','a synthesis method','drone','Choose a way to build a sound. Try it in the Synth Book or explore individual operators in the library.',[...methods,...library(['ops'],i=>i.group,()=>true,true)]],
  ['voice','a voice','vox','Start with the range of your melody. Try it with one singer, then give the same notes to a choir.',singers],
  ['instrument','an instrument','model','Explore how a model makes sound in the Synth Book, or open a patch or General MIDI program in the library.',[
    ...records.filter(r=>r.id.startsWith('model/')).map(r=>card('Synth Book',r.title,r.sentence,book(r),modelVisual(r.id.split('/').pop()||''),r.id.split('/')[1]||'',true)),
    ...library(['patches','gm'],i=>i.kind==='gm'?'General MIDI':i.family,()=>true,true)]],
  ['composition','a composition tool','score','Start with a line, a chord, a ~280-character One-Line song, or a composer-organized score with clean notation.',[...apps.filter(x=>x.group==='Writing'),...library(['mangles'],()=> 'Transformations',()=>true,false)]],
  ['genre','a genre','genres',`Search ${allGenres.length} genres by style, place or tempo. Open a genre to try it.`,allGenres],
  ['app','an app','room','Play a standalone app built with the redesigned SPL App Builder and SDK, or step into a studio inside Stellate.',[...demos,...apps]],
  ['source','the source code','arrange','Explore Stellate on GitHub. The code links below follow the next branch.',sources],
];
/** @param {string} key @param {string} group @param {string} href */
function sharedCard(key, group, href) {
  return href.startsWith(app) && !href.includes('@') && !(key==='synthesis' && group==='Methods');
}
requireCards([
  ...items.filter(i => i.kind !== 'racks').map(i => i.id),
  ...pages.flatMap(([key,,,,rows]) => rows.filter(r => sharedCard(key,r.group,r.href)).map(r => r.href.slice(app.length)))
]);
if (!check) {
  mkdirSync(file('site/media/apps'), {recursive:true});
  mkdirSync(file('site/media/instruments'), {recursive:true});
}
for (const {image} of apps) emit(image,readFileSync(file('ui/kit/shelf/'+image.slice('media/apps/'.length))));
for (const name of [...usedShelf].sort()) emit('media/instruments/'+name, readFileSync(file('ui/kit/shelf/'+name)));
/** @param {string} href */
const pathKey = href => href.startsWith('index.html#') ? href.slice(11) : href.startsWith('apps/') ? href : href.slice(repo.length).replace(/^\//,'') || 'repository';
/** @param {string} name */
function grid(name) {
  const groove = required(grooves.find(g=>g.name.toLowerCase()===name.toLowerCase()));
  const {notes,len} = groove.drums;
  const lanes = [...new Set(notes.map(n=>n.n))].sort((a,b)=>a-b);
  const cells = lanes.flatMap((n,y)=>Array.from({length:len},(_,s)=>{
    const hit = notes.find(p=>p.n===n && p.s===s);
    const fill = hit ? (y===0?'#ff6136':'#f8f7f1') : s%4===0?'#575751':'#383834';
    return '<rect x="'+s*12+'" y="'+y*9+'" width="10" height="7" rx="1" fill="'+fill+'"/>';
  }));
  return '<svg class="beat" role="img" aria-label="'+len+' steps at '+groove.bpm+' BPM" viewBox="0 0 '+len*12+' '+lanes.length*9+'">'+cells.join('')+'</svg>';
}
/** @param {string} name @param {string} group */
function effectArt(name, group) {
  const s = (name + ' ' + group).toLowerCase();
  const base = '<path d="M12 72H148" stroke="#3c4652" stroke-width="1" stroke-dasharray="3 3"/>';
  let body = '<path d="M12 58C38 58 48 22 80 22s42 36 68 36" fill="none" stroke="#ff6136" stroke-width="3" stroke-linecap="round"/>';
  if (/delay|echo|ping-pong/.test(s)) {
    body = [0,1,2,3,4].map(i=>`<rect x="${18+i*28}" y="${70-(50*Math.pow(.66,i))}" width="12" height="${50*Math.pow(.66,i)}" rx="2" fill="${i===0?'#f8f7f1':'#ff6136'}" opacity="${(1-i*.16).toFixed(2)}"/>`).join('');
  } else if (/verb|hall|room|plate|spring|space/.test(s)) {
    body = '<path d="M16 70L24 18L44 38C68 54 96 62 146 68V70Z" fill="#ff6136" opacity=".28"/><path d="M16 70L24 18L44 38C68 54 96 62 146 68" fill="none" stroke="#ff6136" stroke-width="2.5" stroke-linejoin="round"/>';
  } else if (/filter|wah|resonator/.test(s)) {
    body = '<path d="M12 48H68C84 48 88 18 96 18C104 18 108 66 146 70V72H12Z" fill="#5da9ff" opacity=".22"/><path d="M12 48H68C84 48 88 18 96 18C104 18 108 66 146 70" fill="none" stroke="#5da9ff" stroke-width="2.8" stroke-linecap="round"/>';
  } else if (/fuzz|drive|amp/.test(s)) {
    body = '<path d="M18 68L142 16" stroke="#576270" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M18 60C44 60 58 58 80 42C102 26 116 24 142 24" fill="none" stroke="#ff8248" stroke-width="3" stroke-linecap="round"/>';
  } else if (/limit|comp|dynamics|duck|transient|de-ess/.test(s)) {
    body = '<path d="M12 24H148" stroke="#ff6136" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M16 68L78 24H144" fill="none" stroke="#f8f7f1" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="78" cy="24" r="4" fill="#ff6136"/>';
  } else if (/loop/.test(s)) {
    body = '<circle cx="80" cy="45" r="28" fill="none" stroke="#3c4652" stroke-width="6"/><path d="M80 17A28 28 0 1 1 52 45" fill="none" stroke="#48d597" stroke-width="6" stroke-linecap="round"/><circle cx="80" cy="17" r="4" fill="#f8f7f1"/>';
  } else if (/beat|chop|gate|rhythm|grain/.test(s)) {
    body = [0,1,2,3,4,5,6,7].map(i=>`<rect x="${16+i*16}" y="${[22,52,32,58,20,44,36,56][i]}" width="11" height="${[48,18,38,12,50,26,34,14][i]}" rx="2" fill="${i%2===0?'#f8f7f1':'#ff6136'}"/>`).join('');
  } else if (/mod|chorus|flang|phas|rotary|tremolo|width/.test(s)) {
    body = '<path d="M12 45Q30 16 48 45T84 45T120 45T148 45" fill="none" stroke="#7dd3fc" stroke-width="2.8"/><path d="M12 45Q30 28 48 45T84 45T120 45T148 45" fill="none" stroke="#f8f7f1" stroke-width="1.5" opacity=".55"/>';
  } else if (/pitch|freq|harmony|correction/.test(s)) {
    body = [34,54,78,108,132].map((x,i)=>`<line x1="${x}" y1="70" x2="${x}" y2="${[42,20,34,48,58][i]}" stroke="${i===1?'#ff6136':'#f8f7f1'}" stroke-width="5" stroke-linecap="round"/>`).join('');
  } else if (/chain/.test(s)) {
    body = '<path d="M24 45H136" stroke="#576270" stroke-width="2"/>' + [28,68,108].map((x,i)=>`<rect x="${x}" y="30" width="24" height="30" rx="4" fill="${['#5da9ff','#ff6136','#48d597'][i]}"/>`).join('');
  } else if (/tape|wear/.test(s)) {
    body = '<circle cx="52" cy="45" r="20" fill="none" stroke="#f8f7f1" stroke-width="3"/><circle cx="108" cy="45" r="20" fill="none" stroke="#f8f7f1" stroke-width="3"/><circle cx="52" cy="45" r="6" fill="#ff6136"/><circle cx="108" cy="45" r="6" fill="#ff6136"/><line x1="52" y1="65" x2="108" y2="65" stroke="#ff6136" stroke-width="2"/>';
  }
  return `<svg class="fx-art" aria-hidden="true" viewBox="0 0 160 90">${base}${body}</svg>`;
}
/** @param {string} name */
function mangleArt(name) {
  let seed = 0;
  for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0;
  const cols = Array.from({length: 8}, (_, i) => {
    const y = 18 + ((seed >> (i * 3)) & 7) * 6;
    const h = i % 2 === 0 ? 12 : 8;
    const w = 13 + (i % 3 === 0 ? 3 : 0);
    return `<rect x="${12+i*17}" y="${y}" width="${w}" height="${h}" rx="2" fill="${i%3===0?'#ff6136':'#f8f7f1'}"/>`;
  }).join('');
  return `<svg class="fx-art" aria-hidden="true" viewBox="0 0 160 90"><path d="M8 26H152M8 42H152M8 58H152M8 74H152" stroke="#313942" stroke-width="1"/>${cols}</svg>`;
}
/** @param {string} about @param {string} group */
function genreArt(about, group) {
  const bpm = Number(/(\d+)\s*BPM/.exec(about)?.[1]) || 120;
  const bars = Math.max(4, Math.min(16, Math.round(bpm / 14)));
  let seed = 0;
  for (let i = 0; i < group.length; i++) seed = (seed * 37 + group.charCodeAt(i)) >>> 0;
  const hue = ['#ff6136','#5da9ff','#48d597','#f5b942','#c084fc'][seed % 5];
  const pips = Array.from({length: 12}, (_, i) => {
    const on = i < bars - 1 || i % 4 === 0;
    const h = i % 4 === 0 ? 22 : on ? 14 : 6;
    return `<rect x="${8+i*12}" y="${32-h}" width="8" height="${h}" rx="1.5" fill="${i%4===0?hue:on?'#f8f7f1':'#3c4652'}"/>`;
  }).join('');
  return `<svg class="genre-art" aria-hidden="true" viewBox="0 0 160 40">${pips}</svg>`;
}
/** @param {string} s */
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const directory = pages.map(([key,title,hero],i)=>`<a href="find-${key}.html"><img loading="lazy" decoding="async" src="media/${hero}.webp" width="480" height="300" alt=""><small>0${i+1}</small>Find ${title}</a>`).join('\n');
const directoryPlain = pages.map(([key,title],i)=>`<a href="find-${key}.html"><small>0${i+1}</small>Find ${title}</a>`).join('\n');
const labels = ['Effects','Beats','Synthesis','Voices','Instruments','Composition','Genres','Apps','Source'];
const symbols = ['mixer','drum','curve','voice','keys','rows','audio','whole','link'];
/** @param {string} current */
const shortcuts = current => '<button class="pl-b find-toggle" hidden aria-expanded="false" aria-controls="shortcuts" data-web="find-toggle">Find</button><div id="shortcuts" class="shortcuts wrap" role="group" aria-label="Find">'+pages.map(([key,title],i)=>{
  const icon = Reflect.get(globalThis,'S88Plain').ICONS[required(symbols[i])];
  return `<a class="pl-b" data-kind="${key}" href="find-${key}.html" title="Find ${title}"${key===current?' aria-current="page"':''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${labels[i]}</a>`;
}).join('')+'</div>';
const home=render(read('site/index.html')).replace(/<!-- shortcuts:start -->[\s\S]*?<!-- shortcuts:end -->/,'<!-- shortcuts:start -->'+shortcuts('')+'<!-- shortcuts:end -->');
if (!home.includes('<!-- find:start -->')) throw Error('Missing homepage directory');
const previews = demos.map(({name,about,href,image})=>
  `<a href="${href}">${image ? `<img src="${image}" width="870" height="600" loading="lazy" decoding="async" alt="">` : ''}<h3>${esc(name)}</h3><p>${esc(about)}</p></a>`).join('\n');
emit('index.html',home.replace(/<!-- demos:start -->[\s\S]*?<!-- demos:end -->/, '<!-- demos:start -->'+previews+'<!-- demos:end -->').replace(/<!-- find:start -->[\s\S]*?<!-- find:end -->/,`<!-- find:start -->
<section class="wrap section" id="find"><div class="eyebrow">Explore Stellate</div>
<h2>What do you need<span>?</span></h2>
<div class="directory">${directory}</div></section>
<!-- find:end -->`));
// The plug-in subdirectory has its own link in the collection.
const collection = plugins.map(({id,group,name,about,image})=>({
  group,name,about,image,href:'index.html#plugin-'+id,tags:'plug-ins VST3 Audio Unit AU CLAP Mac',contain:false
}));
for (const {image} of collection) {
  if (!existsSync(file('site/'+image))) throw Error('Missing plug-in picture '+image);
}
const directories = pages.slice();
directories.push(['plugin','a plug-in','room',copy('intro'),collection]);
for (const [key,title,hero,description,rows] of directories) {
  const heading = key==='plugin' ? copy('find') : 'Find '+title;
  const results = rows.map(({group,name,about,href,image,tags,contain})=>{
    if (href===repo+'/tree/next/plugins') tags='Mac AU Audio Unit CLAP VST3 '+plugins.map(p=>p.name).join(' ');
    const id = href.slice(app.length);
    const shared = sharedCard(key,group,href);
    const details = labCounts.get(id) || (key==='genre' ? about : id.startsWith('gm:') ? 'GM '+required(items.find(i=>i.id===id)).ref : '');
    if (shared) about = cardCopy(id);
    const art = image ? `<img loading="lazy" decoding="async"${contain?' class="inst-shot"':''} src="${image}" alt="" width="480" height="300">`
      : href.includes('#grooves:') ? grid(name)
      : key==='effect' ? effectArt(name, group)
      : key==='composition' && id.startsWith('mangles:') ? mangleArt(name)
      : key==='genre' ? genreArt(about, group) : '';
    return `<a class="result" href="${esc(href)}" data-address="${esc(href.startsWith(app)?id:pathKey(href))}" data-tags="${esc(tags||'')}">${art}<small>${esc(group)}</small><h3>${esc(name)}</h3><p${shared?' data-copy="'+cardKey(id)+'"':key==='plugin'?' data-copy="web-plugin-'+href.split('#plugin-')[1]+'"':''}>${esc(about)}</p>${details?'<div class="facts">'+esc(details)+'</div>':''}</a>`;
  });
  const groups = [...new Set(rows.map(r=>r.group))].sort((a,b)=>a.localeCompare(b));
  emit('find-'+key+'.html',`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${heading} — Stellate</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="mark.svg">
<link rel="stylesheet" href="home.css">
<link rel="stylesheet" href="find.css">
<script defer src="lang/fluent.js"></script>
<script defer src="lang/catalog.js"></script>
<script defer src="lang/catalog-en.js"></script>
<script defer src="lang/index.js"></script>
<script defer src="language.js"></script>
<script defer src="find.js"></script>
</head>
<body data-page="${key}">
<div id="top"></div>
<div class="mast pl"><header class="wrap">
<a class="brand" href="index.html"><img src="mark.svg" width="35" height="35" alt="">Stellate</a>
<a class="button small pl-b pl-primary" href="daw/">Open web app <span aria-hidden="true">↗</span></a>
</header>
${shortcuts(key)}
</div>
<main class="wrap">
<section class="lead">
<div><a class="eyebrow" href="index.html#find">← Explore Stellate</a>
<h1>${heading}<span>.</span></h1>
<p>${description}${key==='app'?' <a href="index.html#downloads">View downloads →</a>':''}</p></div>
<img src="media/${hero}.webp" fetchpriority="high" decoding="async" alt="">
</section>
<div class="filters pl" hidden>
<input type="search" placeholder="Search" aria-label="Search results">
<select aria-label="Category"><option value="">All categories</option>${groups.map(g=>'<option>'+esc(g)+'</option>').join('')}</select>
<output aria-live="polite"></output><button class="pl-b" type="button">Reset</button>
</div>
<div class="results">
${results.join('\n')}
</div>
<section class="section"><h2>Keep exploring<span>.</span></h2><div class="directory">${directoryPlain.replace('href="find-'+key+'.html"','aria-current="page" href="#top"')}</div></section>
</main>
<footer class="wrap"><a href="index.html">← Stellate</a><a href="#top">Back to top ↑</a></footer>
</body></html>
`);
  console.log(key,rows.length);
}
