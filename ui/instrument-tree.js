// STELLATE 88: THE INSTRUMENT CATALOG (build/PICK.md).
// Gathers every factory patch, drum kit, drum machine, synth rack, wave cube, voice engine, General MIDI program,
// drone preset, surreal hybrid, song studio, recording, playable Room instrument, and personal saved
// sound into 13 musical families with taxonomic kinds, fast accent- and typo-tolerant search, and track identification.
// Defines window.S88Instruments (and module.exports in Node). Nothing runs at load; call ready() first.
/** @param {Window} root */
(function (root) {
'use strict';

const msg = root.S88L10n?.t || ((/** @type {string} */ key) => key);
const fromKey = root.S88L10n?.fromKey || msg;

// ======================================================================= FAMILIES & KINDS (canonical order)
// Stored as tuples [id, labelFn, color, picture, kindTuples[]] so every message ID is statically analyzable.
/** @type {readonly [string, () => string, string, string, readonly [string, () => string][]][]} */
const FAMILY_DEFS = [
  ['keyboards', () => msg('inst-fam-keyboards'), '#d49b4b', 'kit/shelf/preset-piano-prepared.webp', [
    ['acoustic-pianos', () => msg('inst-kind-acoustic-pianos')],
    ['electric-pianos', () => msg('inst-kind-electric-pianos')],
    ['harpsichords-clavs', () => msg('inst-kind-harpsichords-clavs')],
    ['synth-tape-keys', () => msg('inst-kind-synth-tape-keys')],
  ]],
  ['guitars', () => msg('inst-fam-guitars'), '#c97b4b', 'kit/shelf/preset-guitar-screw.webp', [
    ['acoustic-guitars', () => msg('inst-kind-acoustic-guitars')],
    ['electric-guitars', () => msg('inst-kind-electric-guitars')],
    ['lutes-folk', () => msg('inst-kind-lutes-folk')],
    ['harps-zithers', () => msg('inst-kind-harps-zithers')],
  ]],
  ['basses', () => msg('inst-fam-basses'), '#5b7fa6', 'kit/shelf/rack-east.webp', [
    ['plucked-basses', () => msg('inst-kind-plucked-basses')],
    ['synth-basses', () => msg('inst-kind-synth-basses')],
    ['acid-basses', () => msg('inst-kind-acid-basses')],
  ]],
  ['strings', () => msg('inst-fam-strings'), '#b86552', 'kit/shelf/preset-cello-saw.webp', [
    ['solo-strings', () => msg('inst-kind-solo-strings')],
    ['folk-fiddles', () => msg('inst-kind-folk-fiddles')],
    ['string-sections', () => msg('inst-kind-string-sections')],
    ['synth-strings', () => msg('inst-kind-synth-strings')],
  ]],
  ['woodwinds', () => msg('inst-fam-woodwinds'), '#5ea88a', 'kit/shelf/preset-clarinet-water.webp', [
    ['flutes', () => msg('inst-kind-flutes')],
    ['clarinets', () => msg('inst-kind-clarinets')],
    ['double-reeds', () => msg('inst-kind-double-reeds')],
    ['saxophones', () => msg('inst-kind-saxophones')],
  ]],
  ['brass', () => msg('inst-fam-brass'), '#d19a38', 'kit/shelf/preset-trumpet.webp', [
    ['high-brass', () => msg('inst-kind-high-brass')],
    ['low-brass', () => msg('inst-kind-low-brass')],
    ['brass-sections', () => msg('inst-kind-brass-sections')],
  ]],
  ['organs', () => msg('inst-fam-organs'), '#a67494', 'kit/shelf/rack-sb-tonewheel.webp', [
    ['pipe-reed-organs', () => msg('inst-kind-pipe-reed-organs')],
    ['electric-organs', () => msg('inst-kind-electric-organs')],
    ['free-reeds', () => msg('inst-kind-free-reeds')],
  ]],
  ['mallets', () => msg('inst-fam-mallets'), '#58a0b5', 'kit/shelf/preset-marimba-clay.webp', [
    ['barred-mallets', () => msg('inst-kind-barred-mallets')],
    ['bells-chimes', () => msg('inst-kind-bells-chimes')],
    ['gongs-glass-plates', () => msg('inst-kind-gongs-glass-plates')],
    ['music-boxes-celestas', () => msg('inst-kind-music-boxes-celestas')],
  ]],
  ['drums', () => msg('inst-fam-drums'), '#c9624f', 'kit/shelf/rack-boom.webp', [
    ['drum-machines', () => msg('inst-kind-drum-machines')],
    ['acoustic-kits', () => msg('inst-kind-acoustic-kits')],
    ['electronic-kits', () => msg('inst-kind-electronic-kits')],
    ['single-drums', () => msg('inst-kind-single-drums')],
    ['world-drums', () => msg('inst-kind-world-drums')],
    ['hand-percussion', () => msg('inst-kind-hand-percussion')],
  ]],
  ['voices', () => msg('inst-fam-voices'), '#c4708f', 'kit/shelf/preset-night-watch.webp', [
    ['solo-voices', () => msg('inst-kind-solo-voices')],
    ['choirs', () => msg('inst-kind-choirs')],
    ['chant', () => msg('inst-kind-chant')],
    ['speech-mechanical', () => msg('inst-kind-speech-mechanical')],
  ]],
  ['synths', () => msg('inst-fam-synths'), '#6e78c7', 'kit/shelf/rack-cabinet-55.webp', [
    ['synth-labs', () => msg('inst-kind-synth-labs')],
    ['whole-synths', () => msg('inst-kind-whole-synths')],
    ['character-racks', () => msg('inst-kind-character-racks')],
    ['modular-cabinets', () => msg('inst-kind-modular-cabinets')],
    ['wave-cubes', () => msg('inst-kind-wave-cubes')],
    ['leads-plucks', () => msg('inst-kind-leads-plucks')],
    ['synth-pads', () => msg('inst-kind-synth-pads')],
    ['chip-synths', () => msg('inst-kind-chip-synths')],
    ['song-studios', () => msg('inst-kind-song-studios')],
  ]],
  ['textures', () => msg('inst-fam-textures'), '#6b8f8c', 'kit/shelf/rack-drone-lab.webp', [
    ['drones', () => msg('inst-kind-drones')],
    ['atmospheres', () => msg('inst-kind-atmospheres')],
    ['nature', () => msg('inst-kind-nature')],
    ['machines', () => msg('inst-kind-machines')],
    ['hits-sweeps', () => msg('inst-kind-hits-sweeps')],
    ['room-curiosities', () => msg('inst-kind-room-curiosities')],
  ]],
  ['samples', () => msg('inst-fam-samples'), '#8c7d65', 'kit/shelf/room-sampler.webp', [
    ['samplers', () => msg('inst-kind-samplers')],
    ['sample-keys', () => msg('inst-kind-sample-keys')],
    ['sample-strings', () => msg('inst-kind-sample-strings')],
    ['sample-winds-brass', () => msg('inst-kind-sample-winds-brass')],
    ['sample-drums', () => msg('inst-kind-sample-drums')],
    ['sample-percussion', () => msg('inst-kind-sample-percussion')],
    ['sample-voices-synths', () => msg('inst-kind-sample-voices-synths')],
    ['sample-found', () => msg('inst-kind-sample-found')],
    ['saved-sounds', () => msg('inst-kind-saved-sounds')],
  ]],
];

// ======================================================================= HAND-MADE INSTRUMENT METADATA TABLE
// Compact tuples: [id, family, kind, name, plainAbout, extraWordsCsv, pictureOrNull, fromOrNull]
// Plain facts in American English; zero brand names anywhere.
/** @type {readonly [string, string, string, string, string, string, string | null, string | null][]} */
const META_ROWS = [
  // ---- Keyboards
  ['grand-piano', 'keyboards', 'acoustic-pianos', 'Grand piano',
    'Horizontal acoustic piano with felt hammers striking steel strings across a wooden soundboard.',
    'piano,concert grand,acoustic piano,bright piano,felt hammer,steel strings,soundboard,keys,ivory',
    'kit/shelf/preset-piano-prepared.webp', 'Italy'],
  ['upright-piano', 'keyboards', 'acoustic-pianos', 'Upright piano',
    'Vertical acoustic piano with an intimate frame, including felt-damped and detuned parlor voices.',
    'piano,vertical piano,felt piano,honky tonk,parlor piano,saloon piano,tack piano,felt,wood',
    null, 'Europe'],
  ['prepared-piano', 'keyboards', 'acoustic-pianos', 'Prepared piano',
    'Piano strings modified with bolts, rubber, wood, suspended frames, and mechanical key players.',
    'piano,prepared,bolts,screws,muted strings,percussive piano,the drop,piano robot,experimental',
    null, 'United States'],
  ['electric-grand', 'keyboards', 'electric-pianos', 'Electric grand',
    'Compact acoustic grand piano with magnetic string pickups and a bright, punchy attack.',
    'piano,electric grand,stage grand,magnetic pickup,strings,keys',
    null, null],
  ['tine-piano', 'keyboards', 'electric-pianos', 'Tine electric piano',
    'Electromechanical piano where hammers strike tuned steel tines beside tonebars and pickups.',
    'electric piano,ep,tine,tonebar,bell-like keys,warm ep,suitcased keys,metal tines,soul keys',
    null, 'United States'],
  ['reed-piano', 'keyboards', 'electric-pianos', 'Reed electric piano',
    'Electromechanical piano with hammered flat steel reeds that bark cleanly when played hard.',
    'electric piano,ep,reed piano,steel reeds,barking keys,vintage ep,electrostatic pickup',
    null, 'United States'],
  ['fm-electric-piano', 'keyboards', 'electric-pianos', 'FM electric piano',
    'Frequency-modulated crystalline electric piano with glassy chime attack and warm sustain.',
    'electric piano,ep,fm piano,crystal piano,bell piano,glassy keys,digital ep',
    null, null],
  ['harpsichord', 'keyboards', 'harpsichords-clavs', 'Harpsichord',
    'Early plucked keyboard whose quills pluck taut wire strings for a crisp, bright chime.',
    'baroque keyboard,quill,plucked strings,spinet,virginal,clavecin,cembalo,early music',
    null, 'Europe'],
  ['clav', 'keyboards', 'harpsichords-clavs', 'Clav',
    'Amplified tangent keyboard whose metal blades strike short strings for tight, funky percussion.',
    'tangent keyboard,funk keys,clavi,plucked clav,amplified clavichord,percussive keys,strings',
    'kit/shelf/preset-clavkeys-funk.webp', 'Germany'],
  ['toy-piano', 'keyboards', 'harpsichords-clavs', 'Toy piano',
    'Miniature keyboard striking short metal rods for a delicate, slightly inharmonic chime.',
    'miniature piano,metal rods,chime keyboard,tiny piano,bell keys',
    null, 'Germany'],
  ['synth-keys', 'keyboards', 'synth-tape-keys', 'Synth keys',
    'Electronic keyboard voices built from phase distortion, grains, waves, and hybrid soundboards.',
    'keyboard,digital keys,phase distortion piano,grain piano,wave sequence,twelve bit keys,supersaw soundboard',
    null, null],
  ['tape-keyboard', 'keyboards', 'synth-tape-keys', 'Tape keyboard',
    'Polyphonic playback keyboard triggering eight-second magnetic tape strips of flute, strings, and choir.',
    'tape strips,magnetic tape,replay keyboard,vintage strings,tape flute,tape choir,analog tape',
    'kit/shelf/rack-sb-tapekeys.webp', 'United Kingdom'],

  // ---- Guitars and plucked strings
  ['nylon-guitar', 'guitars', 'acoustic-guitars', 'Nylon-string guitar',
    'Classical acoustic guitar strung with warm nylon strings over a resonant hollow spruce body.',
    'classical guitar,spanish guitar,acoustic guitar,fingerstyle,nylon strings,wood,spruce',
    'kit/shelf/preset-guitar-screw.webp', 'Spain'],
  ['steel-guitar', 'guitars', 'acoustic-guitars', 'Steel-string guitar',
    'Flat-top acoustic guitar strung with steel strings for bright strumming, picking, and harmonics.',
    'acoustic guitar,folk guitar,western guitar,flat top,guitar harmonics,steel strings,wood',
    null, 'United States'],
  ['twelve-string-guitar', 'guitars', 'acoustic-guitars', 'Twelve-string guitar',
    'Acoustic guitar with six paired courses tuned in octaves and unisons for natural chorus shimmer.',
    '12 string,paired strings,shimmering guitar,acoustic guitar,folk guitar,steel strings',
    null, 'United States'],
  ['resonator-guitar', 'guitars', 'acoustic-guitars', 'Resonator guitar',
    'Acoustic guitar using spun metal cones instead of a wooden top for loud, metallic slide projection.',
    'resophonic guitar,metal cone,slide guitar,blues guitar,acoustic guitar,metal',
    null, 'United States'],
  ['clean-electric-guitar', 'guitars', 'electric-guitars', 'Clean electric guitar',
    'Amplified solid- and hollow-body electric guitar spanning warm jazz, clean chords, tremolo, and wah.',
    'electric guitar,jazz guitar,clean guitar,hollowbody,tremolo guitar,wah guitar,magnetic pickup',
    null, 'United States'],
  ['muted-electric-guitar', 'guitars', 'electric-guitars', 'Muted electric guitar',
    'Palm-muted electric guitar with short, tight percussive chugs suited to rhythmic funk and rock lines.',
    'electric guitar,palm mute,funk guitar,chug,muted strings,rhythmic guitar',
    null, 'United States'],
  ['driven-electric-guitar', 'guitars', 'electric-guitars', 'Overdriven and distorted guitar',
    'Saturated electric guitar pushed through tube overdrive, crunch, heavy distortion, and thick fuzz.',
    'electric guitar,overdrive,distortion,crunch,fuzz,lead guitar,rock guitar,metal guitar,high gain',
    null, 'United States'],
  ['pedal-steel', 'guitars', 'electric-guitars', 'Pedal steel guitar',
    'Console electric guitar played with a steel tone bar and foot pedals for smooth crying chord bends.',
    'steel guitar,slide guitar,country guitar,hawaiian guitar,lap steel,gliding chords',
    null, 'United States'],
  ['ukulele', 'guitars', 'lutes-folk', 'Ukulele',
    'Small four-string plucked lute with bright nylon strings and a cheerful, intimate strum.',
    'uke,four strings,nylon strings,small guitar,island lute,reentrant tuning,wood',
    null, 'Hawaii'],
  ['banjo', 'guitars', 'lutes-folk', 'Banjo',
    'Long-necked plucked lute with strings stretched across a taut drumhead resonator for crisp twang.',
    'five string,drumhead,bluegrass,folk,twang,plucked strings,membrane',
    null, 'West Africa and United States'],
  ['mandolin', 'guitars', 'lutes-folk', 'Mandolin',
    'Small teardrop lute with four double courses of steel strings, bright for rapid tremolos and chops.',
    'double strings,tremolo,folk lute,bluegrass,italian lute,steel strings,wood',
    null, 'Italy'],
  ['sitar', 'guitars', 'lutes-folk', 'Sitar',
    'Long-necked fretted lute with curved frets, buzzing bridge, and shimmering sympathetic strings.',
    'sympathetic strings,jawari,tanpura,drone strings,hindustani,plucked lute,gourd',
    null, 'India'],
  ['oud', 'guitars', 'lutes-folk', 'Oud',
    'Pear-shaped fretless lute with warm paired courses, central to Arabic, Turkish, and Persian music.',
    'fretless lute,arabic lute,maqam,middle eastern lute,wood,paired strings',
    null, 'Middle East'],
  ['shamisen', 'guitars', 'lutes-folk', 'Shamisen',
    'Three-string fretless Japanese lute with a skin-covered square body struck with a large plectrum.',
    'three strings,bachi,skin body,japanese lute,plucked strings,buzzing sawari',
    null, 'Japan'],
  ['lute-and-theorbo', 'guitars', 'lutes-folk', 'Lute, theorbo, and lyre',
    'Historical European plucked instruments including Renaissance lute, long-necked bass theorbo, and lyre.',
    'renaissance lute,baroque lute,theorbo,lyre,early music,gut strings,plucked',
    null, 'Europe'],
  ['pipa-and-biwa', 'guitars', 'lutes-folk', 'Pipa and biwa',
    'East Asian pear-shaped short-necked lutes known for dramatic tremolos, bends, and percussive slaps.',
    'pipa,biwa,chinese lute,japanese lute,pear shaped lute,plucked strings',
    null, 'China and Japan'],
  ['bouzouki-and-saz', 'guitars', 'lutes-folk', 'Bouzouki, saz, and tumbi',
    'Long-necked folk lutes from Greece, Anatolia, and Punjab with bright, ringing metallic courses.',
    'bouzouki,saz,baglama,tumbi,greek lute,turkish lute,punjabi lute,folk strings',
    null, 'Greece, Turkey, and India'],
  ['charango-tres-cavaquinho', 'guitars', 'lutes-folk', 'Charango, tres, and cavaquinho',
    'Small bright folk guitars and lutes from the Andes, Cuba, and Brazil with lively rhythmic sparkle.',
    'charango,tres,cuban tres,cavaquinho,andean,cuban,brazilian,small guitar,folk strings',
    null, 'Latin America'],
  ['harp', 'guitars', 'harps-zithers', 'Concert harp',
    'Large triangular frame harp with forty-seven strings plucked by both hands for flowing arpeggios.',
    'orchestral harp,pedal harp,concert harp,celtic harp,plucked strings,glissando,wood',
    null, 'Europe'],
  ['koto', 'guitars', 'harps-zithers', 'Koto',
    'Thirteen-string Japanese floor zither with movable bridges, plucked with ivory-style finger picks.',
    'gayageum,kayagum,korean zither,japanese zither,thirteen strings,movable bridges,plucked zither,wood,silk strings',
    null, 'Japan'],
  ['dulcimer', 'guitars', 'harps-zithers', 'Hammered dulcimer',
    'Trapezoidal wooden zither whose courses of wire strings are struck with light wooden hammers.',
    'cimbalom,santoor,santur,hammered zither,wire strings,folk zither,wood',
    null, 'Middle East and Europe'],
  ['guzheng-and-guqin', 'guitars', 'harps-zithers', 'Guzheng and guqin',
    'Traditional Chinese plucked zithers: the sweeping bridged guzheng and the meditative seven-string guqin.',
    'guzheng,guqin,chinese zither,bridged zither,silk strings,plucked zither',
    null, 'China'],
  ['qanun', 'guitars', 'harps-zithers', 'Qanun',
    'Trapezoidal Middle Eastern zither with fine pitch levers on each course for expressive microtonal runs.',
    'kanun,arabic zither,turkish zither,microtonal zither,plucked strings,wood',
    null, 'Middle East'],

  // ---- Basses
  ['upright-bass', 'basses', 'plucked-basses', 'Upright bass',
    'Large acoustic bass plucked pizzicato for deep, woody jazz walking lines and folk roots.',
    'acoustic bass,double bass,contrabass,standup bass,jazz bass,wood bass,pizzicato bass',
    null, 'Europe'],
  ['finger-bass', 'basses', 'plucked-basses', 'Fingered electric bass',
    'Solid-body four-string electric bass plucked with fingertips for round, warm low-end groove.',
    'electric bass,finger bass,bass guitar,pickup bass,four string bass,groove bass',
    null, 'United States'],
  ['picked-bass', 'basses', 'plucked-basses', 'Picked electric bass',
    'Electric bass played with a plectrum for crisp attack and punchy rock or post-punk definition.',
    'electric bass,pick bass,plectrum bass,bass guitar,rock bass,bright bass',
    null, 'United States'],
  ['fretless-bass', 'basses', 'plucked-basses', 'Fretless bass',
    'Electric bass with a smooth unfretted fingerboard that sings with vocal sustain and microtonal slides.',
    'electric bass,unfretted bass,singing bass,mwah,gliding bass,jazz fusion bass',
    null, 'United States'],
  ['slap-bass', 'basses', 'plucked-basses', 'Slap and popped bass',
    'Electric bass struck with the thumb and snapped with the fingers for percussive funk attack.',
    'electric bass,slap,popped bass,funk bass,thumb bass,percussive bass',
    null, 'United States'],
  ['sub-bass', 'basses', 'synth-basses', 'Sub bass',
    'Pure, deep low-frequency sine and filtered sub bass built to anchor heavy club and electronic mixes.',
    'sub,boom sub,sine bass,low end,deep bass,ladder sub,shaped sine bass,heavy bass',
    null, null],
  ['analog-synth-bass', 'basses', 'synth-basses', 'Analog synth bass',
    'Subtractive synthesizer basses built from saws, squares, ladder filters, and snappy envelopes.',
    'synth bass,fat saw bass,square bass,ladder bass,analog bass,monosynth bass,string bass synth',
    null, null],
  ['fm-and-digital-bass', 'basses', 'synth-basses', 'FM and digital bass',
    'Punchy frequency-modulated, wavetable, and phase-distortion electronic basses with crisp harmonic bite.',
    'fm bass,solid bass,digital bass,phase distortion bass,wave bass,ratchet bass,gear train',
    null, null],
  ['reese-and-talking-bass', 'basses', 'synth-basses', 'Reese and formant bass',
    'Detuned growling bass waves and vocal-filtered talking basses suited to drum-and-bass and club tracks.',
    'reese bass,talking bass,throat bass,muttering bass,detuned bass,formant bass,growl bass',
    null, null],
  ['acid-bass', 'basses', 'acid-basses', 'Acid bass',
    'Resonant squelching monophonic bass lines with sliding pitch, accented envelopes, and liquid bite.',
    'acid,squelch bass,rubber bass,resonant filter bass,diode filter,sliding bass,acid house',
    null, null],
  ['acid-studio', 'synths', 'song-studios', 'Acid studio',
    'Self-contained acid bass and drum studio with two resonant lines and a beat played straight from the track.',
    'acid,bass studio,squelch,two bass lines,resonant bass,loop studio',
    'kit/shelf/studio-acid.webp', null],

  // ---- Bowed strings
  ['violin', 'strings', 'solo-strings', 'Violin',
    'Highest orchestral bowed string instrument, singing clearly across lyrical melodies and agile runs.',
    'fiddle,bowed string,orchestral violin,solo violin,horsehair bow,spruce,maple',
    null, 'Italy'],
  ['viola', 'strings', 'solo-strings', 'Viola',
    'Alto member of the violin family with a darker, warmer, woody middle-register voice.',
    'alto string,bowed string,orchestral viola,solo viola,warm string,wood',
    null, 'Italy'],
  ['cello', 'strings', 'solo-strings', 'Cello',
    'Expressive tenor and bass orchestral bowed string with a rich singing tone and warm pizzicato pluck.',
    'violoncello,bowed string,orchestral cello,solo cello,plucked cello,wood,horsehair bow',
    'kit/shelf/preset-cello-saw.webp', 'Italy'],
  ['double-bass', 'strings', 'solo-strings', 'Double bass',
    'Largest and lowest orchestral bowed string instrument providing deep arco weight and foundation.',
    'contrabass,string bass,arco bass,bowed bass,orchestral bass,upright bass,wood',
    null, 'Europe'],
  ['bass-viol', 'strings', 'solo-strings', 'Bass viol',
    'Six-string fretted Renaissance and Baroque bowed string held between the knees with a reedy, clear tone.',
    'viola da gamba,gamba,viol,early string,fretted bowed string,baroque string',
    null, 'Europe'],
  ['fiddle', 'strings', 'folk-fiddles', 'Fiddle',
    'Folk-styled bowed violin played with crisp double-stops, lively bow bite, and dance-tune drive.',
    'violin,folk violin,country fiddle,irish fiddle,bluegrass fiddle,celtic fiddle,bowed string',
    null, 'Europe and North America'],
  ['erhu', 'strings', 'folk-fiddles', 'Erhu and jinghu',
    'Two-string Chinese spike fiddles with a python-skin resonator and vocal, sliding bowed expression.',
    'haegeum,korean fiddle,erhu,jinghu,chinese fiddle,two string fiddle,spike fiddle,bowed lute',
    null, 'China'],
  ['sarangi', 'strings', 'folk-fiddles', 'Sarangi',
    'Short-necked Indian bowed fiddle with dozens of sympathetic strings prized for closely mirroring the human voice.',
    'indian fiddle,bowed string,sympathetic strings,hindustani fiddle,vocal string',
    null, 'India'],
  ['string-ensemble', 'strings', 'string-sections', 'String ensemble',
    'Full orchestral string section spanning lush sustained bows, slow swells, and shimmering tremolo.',
    'orchestra strings,string section,slow strings,tremolo strings,cinematic strings,bowed ensemble',
    null, 'Europe'],
  ['chamber-strings', 'strings', 'string-sections', 'Chamber strings and sections',
    'Intimate string quartet and individual violin, viola, cello, and bass orchestral sections.',
    'string quartet,chamber strings,violin section,viola section,cello section,bass section,ensemble',
    null, 'Europe'],
  ['pizzicato-strings', 'strings', 'string-sections', 'Pizzicato strings',
    'Orchestral string section plucked with fingertips for playful, buoyant, rhythmic accents.',
    'pizz,plucked strings,string section,orchestral pluck,staccato strings',
    null, 'Europe'],
  ['string-machine', 'strings', 'synth-strings', 'String machine',
    'Electronic divide-down and pulse-width synthesizer strings bathed in rich ensemble chorus.',
    'synth strings,analog strings,divide down strings,chorus strings,vintage string synth',
    null, null],

  // ---- Woodwinds
  ['flute', 'woodwinds', 'flutes', 'Concert flute',
    'Side-blown silver or wooden flute with an airy, agile, crystalline melodic tone.',
    'transverse flute,western flute,orchestral flute,silver flute,breathy flute,woodwind',
    null, 'Europe'],
  ['piccolo', 'woodwinds', 'flutes', 'Piccolo',
    'Half-size transverse flute sounding an octave above the concert flute with sparkling high projection.',
    'small flute,high flute,orchestral piccolo,bright woodwind,fife',
    null, 'Europe'],
  ['recorder', 'woodwinds', 'flutes', 'Recorder',
    'Wooden end-blown fipple flute with a pure, sweet tone common to Renaissance and Baroque music.',
    'fipple flute,early woodwind,baroque flute,blockflote,wooden flute',
    null, 'Europe'],
  ['pan-flute', 'woodwinds', 'flutes', 'Pan flute',
    'Row of stopped bamboo or reed pipes blown across the top for breathy, haunting melodies.',
    'pan pipes,panpipes,zampona,syrinx,nai,bamboo pipes,breath flute',
    null, 'Andes and Balkans'],
  ['shakuhachi', 'woodwinds', 'flutes', 'Shakuhachi',
    'End-blown Japanese bamboo flute famed for dramatic breath noise, pitch bends, and meditative stillness.',
    'japanese flute,bamboo flute,zen flute,breath flute,end blown flute',
    null, 'Japan'],
  ['end-blown-flutes', 'woodwinds', 'flutes', 'Ney, kaval, and quena',
    'Traditional rim-blown reed and wooden flutes from the Middle East, the Balkans, and the Andes.',
    'ney,kaval,quena,rim blown flute,arabic flute,turkish flute,balkan flute,andean flute,bamboo,reed',
    null, 'Middle East, Balkans, and Andes'],
  ['tin-whistle', 'woodwinds', 'flutes', 'Tin whistle and whistle',
    'Six-hole metal fipple whistle and human-style melodic whistle for nimble Celtic and folk tunes.',
    'penny whistle,irish whistle,celtic whistle,whistle,fipple flute,metal whistle',
    null, 'Ireland and United Kingdom'],
  ['ocarina', 'woodwinds', 'flutes', 'Ocarina',
    'Enclosed clay or ceramic vessel flute producing a round, pure, hollow tone.',
    'vessel flute,clay flute,ceramic flute,sweet potato flute,folk wind',
    null, 'Italy and Mesoamerica'],
  ['blown-bottle', 'woodwinds', 'flutes', 'Blown bottle',
    'Hollow glass bottle blown across its neck for a breathy, resonant Helmholtz pitch.',
    'glass bottle,jug,vessel wind,breath tone,helmholtz,hollow blow',
    null, null],
  ['clarinet', 'woodwinds', 'clarinets', 'Clarinet',
    'Single-reed cylindrical woodwind with a warm, woody low chalumeau register and clear upper voice.',
    'single reed,woodwind,chalumeau,reed pipe,ebony wood,grenadilla,orchestral clarinet',
    'kit/shelf/preset-clarinet-water.webp', 'Germany'],
  ['bass-clarinet', 'woodwinds', 'clarinets', 'Bass clarinet',
    'Large bent-bell single-reed clarinet sounding an octave lower with a deep, velvet woody tone.',
    'low clarinet,single reed,deep woodwind,bass reed,dark clarinet',
    null, 'Belgium'],
  ['oboe', 'woodwinds', 'double-reeds', 'Oboe',
    'Conical double-reed woodwind with a focused, poignant, penetrating orchestral voice.',
    'double reed,orchestral oboe,conical woodwind,wood,plaintive wind',
    null, 'France'],
  ['english-horn', 'woodwinds', 'double-reeds', 'English horn',
    'Alto double-reed oboe with a pear-shaped bell giving a dark, melancholic, pastoral tone.',
    'cor anglais,alto oboe,double reed,orchestral wind,dark reed',
    null, 'Europe'],
  ['bassoon', 'woodwinds', 'double-reeds', 'Bassoon and contrabassoon',
    'Low double-reed orchestral woodwinds spanning agile, reedy tenor lines down to rumbling sub-bass.',
    'bassoon,contrabassoon,double reed,low woodwind,fagotto,deep reed',
    null, 'Europe'],
  ['shehnai', 'woodwinds', 'double-reeds', 'Shehnai',
    'South Asian conical double-reed shawm with a bright, ceremonial, microtonally expressive voice.',
    'shenai,indian oboe,shawm,double reed,ceremonial wind,hindustani',
    null, 'India'],
  ['bagpipe', 'woodwinds', 'double-reeds', 'Bagpipes',
    'Reed chanter and continuous drone pipes fed by an air bag, including Highland and Irish uilleann pipes.',
    'bagpipes,uilleann pipes,highland pipes,chanter,drones,scottish,irish,celtic wind',
    null, 'Scotland and Ireland'],
  ['soprano-sax', 'woodwinds', 'saxophones', 'Soprano saxophone',
    'Straight or curved high single-reed brass saxophone with a bright, singing, focused voice.',
    'sax,soprano sax,jazz sax,single reed,high sax,brass reed',
    null, 'Belgium'],
  ['alto-sax', 'woodwinds', 'saxophones', 'Alto saxophone',
    'Mid-high curved saxophone used across jazz, funk, soul, and classical ensembles.',
    'sax,alto sax,saxophone,jazz sax,funk sax,single reed,brass reed',
    null, 'Belgium'],
  ['tenor-sax', 'woodwinds', 'saxophones', 'Tenor saxophone',
    'Warm, husky single-reed saxophone covering breathy ballads, reedy jazz leads, and growling rock solos.',
    'sax,tenor sax,saxophone,subtone sax,growl sax,jazz sax,single reed,brass reed',
    null, 'Belgium'],
  ['baritone-sax', 'woodwinds', 'saxophones', 'Baritone saxophone',
    'Deep, heavy looped-bell saxophone delivering honking bass riffs and warm horn-section weight.',
    'sax,bari sax,baritone sax,low sax,deep saxophone,single reed,brass reed',
    null, 'Belgium'],

  // ---- Brass
  ['trumpet', 'brass', 'high-brass', 'Trumpet',
    'Valved high brass horn spanning brilliant open fanfares, jazz cup/straight mutes, and plunger wahs.',
    'brass horn,muted trumpet,plunger trumpet,harmon mute,jazz trumpet,orchestral trumpet,valved brass',
    'kit/shelf/preset-trumpet.webp', 'Europe'],
  ['flugelhorn', 'brass', 'high-brass', 'Flugelhorn',
    'Wide-bore conical valved horn pitched like a trumpet with a dark, mellow, velvety brass tone.',
    'fluegelhorn,mellow trumpet,warm brass,jazz horn,conical brass',
    'kit/shelf/preset-flugelhorn.webp', 'Germany'],
  ['cornett', 'brass', 'high-brass', 'Cornett',
    'Curved wooden Renaissance horn played with a cup mouthpiece and finger holes, blending like a voice.',
    'cornetto,zink,early brass,renaissance horn,wooden horn,cup mouthpiece',
    'kit/shelf/preset-cornett.webp', 'Italy'],
  ['reed-flute', 'woodwinds', 'flutes', 'Reed flute', 'A flute built from a reed and a pipe.', 'reed flute,wind', null, null],
  ['plucked-string', 'guitars', 'harps-zithers', 'Plucked string', 'A single vibrating string built from parts.', 'pluck,string', null, null],
  ['bowed-bar', 'mallets', 'barred-mallets', 'Bowed bar', 'A resonating bar played with a bow.', 'bowed bar', null, null],
  ['piano-resonances', 'textures', 'atmospheres', 'Piano resonances', 'Piano strings excited by other sounds.', 'piano,shout,resonance', null, null],
  ['processed-hits', 'textures', 'hits-sweeps', 'Processed hits', 'Strikes and resonances shaped by filters and oscillators.', 'comb,impact,sine', null, null],
  ['voice-effects', 'textures', 'hits-sweeps', 'Voice effects', 'Voices crossed with drums and bird calls.', 'bird,voice,kick', null, null],
  ['bagpipe-trumpet', 'textures', 'room-curiosities', 'Bagpipe trumpet',
    'Hybrid Room instrument pairing two continuous reed drones with a lip-blown trumpet bell on one air bag.',
    'drone trumpet,hybrid brass,reed drone,room brass,air bag',
    null, null],
  ['french-horn', 'brass', 'low-brass', 'French horn',
    'Coiled conical orchestral brass horn with a noble, rounded, warm tone from lyrical solos to heroic calls.',
    'horn,orchestral horn,waldhorm,coiled brass,warm brass,cinematic horn',
    'kit/shelf/preset-horn.webp', 'Europe'],
  ['trombone', 'brass', 'low-brass', 'Trombone',
    'Telescoping-slide brass horn capable of rich orchestral power, smooth glissandi, and plunger growls.',
    'slide trombone,tenor trombone,plunger trombone,lip blown pipe,jazz trombone,brass slide',
    'kit/shelf/preset-trombone-water.webp', 'Europe'],
  ['tuba', 'brass', 'low-brass', 'Tuba',
    'Largest low-pitched valved brass instrument anchoring orchestras, marching bands, and brass ensembles.',
    'bass tuba,sousaphone,low brass,oompah,deep brass,orchestral bass horn',
    'kit/shelf/preset-tuba.webp', 'Germany'],
  ['brass-section', 'brass', 'brass-sections', 'Brass section',
    'Combined ensemble of trumpets, horns, and trombones for punchy stabs and sweeping swells.',
    'horn section,orchestral brass,brass ensemble,big band horns,warm brass,brass stabs',
    null, null],
  ['synth-brass', 'brass', 'brass-sections', 'Synth brass',
    'Analog polyphonic, FM, and shaped synthesizer brass voices with sweeping low-pass filter swells.',
    'poly brass,analog brass,fm brass,twin saw brass,electronic brass,brass pad',
    null, null],
  ['sub-organ-brass', 'brass', 'brass-sections', 'Sub organ brass',
    'Surreal hybrid blending deep sub-octave organ pipes with bright brass overtones.',
    'hybrid brass,organ brass,built hybrid,deep brass,surreal brass',
    null, null],

  // ---- Free reeds and organs
  ['pipe-organ', 'organs', 'pipe-reed-organs', 'Pipe organ',
    'Wind-driven cathedral and chamber pipe organs spanning delicate wooden flutes to full plenum reeds.',
    'organ,church organ,cathedral organ,positive organ,pipe flutes,plenum,wind pipes,sacred organ',
    null, 'Europe'],
  ['harmonium', 'organs', 'pipe-reed-organs', 'Harmonium and reed organ',
    'Bellows-pumped free-reed keyboard organ used in parlor hymns, folk accompaniments, and Indian classical music.',
    'reed organ,pump organ,pump harmonium,shruti,bellows organ,free reed,indian harmonium',
    null, 'France and India'],
  ['tonewheel-organ', 'organs', 'electric-organs', 'Tonewheel organ',
    'Electromechanical drawbar organ using spinning notched steel wheels, harmonic percussion, and rotary speaker.',
    'organ,drawbar organ,jazz organ,gospel organ,rock organ,percussion organ,rotary speaker,soul organ',
    null, 'United States'],
  ['combo-and-fm-organ', 'organs', 'electric-organs', 'Combo and FM organ',
    'Compact transistor combo organ and crisp frequency-modulated electronic organ tones.',
    'organ,combo organ,transistor organ,garage organ,fm organ,electronic organ',
    null, null],
  ['accordion', 'organs', 'free-reeds', 'Accordion',
    'Handheld bellows instrument with paired metal free reeds giving rich chorus shimmer for folk and waltz.',
    'squeezebox,bellows,free reed,musette,polka,folk organ,button accordion',
    null, 'Europe'],
  ['bandoneon', 'organs', 'free-reeds', 'Bandoneon',
    'Square concertina-family bellows free-reed instrument central to Argentine and Uruguayan tango.',
    'tango accordion,concertina,bellows,free reed,tango,button box',
    null, 'Germany and Argentina'],
  ['harmonica', 'organs', 'free-reeds', 'Harmonica',
    'Pocket breath-blown free-reed wind instrument played by blowing and drawing across metal reed plates.',
    'mouth organ,blues harp,harp,french harp,pocket reed,free reed,blues wind',
    null, 'Germany'],
  ['melodica', 'organs', 'free-reeds', 'Melodica',
    'Breath-powered mini-keyboard free-reed instrument popular in dub, reggae, jazz, and classroom ensembles.',
    'pianica,blow organ,keyboard harmonica,dub reed,free reed,mouth keyboard',
    null, 'Germany'],
  ['sho-and-khaen', 'organs', 'free-reeds', 'Sho and khaen',
    'East and Southeast Asian bamboo free-reed mouth organs producing sustained, luminous cluster chords.',
    'sho,khaen,mouth organ,bamboo pipes,gagaku,japanese mouth organ,lao mouth organ,free reed',
    null, 'Japan and Laos'],
  ['airbed', 'organs', 'free-reeds', 'Airbed',
    'Room instrument built from an air mattress fitted with reeds and horns sharing one common wind reservoir.',
    'air mattress,reeds,horns,shared air,bellows,room instrument,free reed',
    'kit/shelf/preset-airbed.webp', null],

  // ---- Mallets and bells
  ['marimba', 'mallets', 'barred-mallets', 'Marimba',
    'Large tuned wooden-bar percussion instrument with tubular resonators played with yarn mallets.',
    'rosewood bars,mallet percussion,steel marimba,wooden bars,resonator tubes,warm mallets',
    'kit/shelf/preset-marimba-clay.webp', 'Africa and Central America'],
  ['vibraphone', 'mallets', 'barred-mallets', 'Vibraphone',
    'Aluminum-bar mallet instrument with sustain pedal and motor-driven fans for shimmering jazz vibrato.',
    'vibes,vibraharp,motor vibrato,aluminum bars,jazz mallets,metal bars',
    null, 'United States'],
  ['xylophone', 'mallets', 'barred-mallets', 'Xylophone',
    'Bright, dry hardwood-bar mallet instrument struck with hard mallets for crisp, cutting melodic runs.',
    'gyil,gourd resonators,wooden bars,hard mallets,orchestral xylophone,bright mallets,percussion',
    null, 'Africa and Asia'],
  ['glockenspiel', 'mallets', 'barred-mallets', 'Glockenspiel',
    'Compact set of tuned steel bars struck with hard mallets for sparkling, high bell-like notes.',
    'orchestra bells,steel bars,bell lyre,bright mallets,sparkling bells',
    null, 'Germany'],
  ['steel-pan', 'mallets', 'barred-mallets', 'Steel pan',
    'Tuned hammered-steel oil-drum percussion from Trinidad and Tobago with bright, island shimmer.',
    'steel drum,steel drums,pan,calypso,caribbean,hammered steel,tuned metal',
    null, 'Trinidad and Tobago'],
  ['gamelan-bars', 'mallets', 'barred-mallets', 'Gamelan saron and kenong',
    'Indonesian bronze metallophone bars and kettle gongs with shimmering paired-octave resonance.',
    'gamelan,saron,kenong,metallophone,bronze bars,javanese,balinese,indonesian',
    null, 'Indonesia'],
  ['woodblock-and-log-drum', 'drums', 'hand-percussion', 'Woodblock, log drum, and tubes',
    'Hollow slit wooden blocks, resonant log drums, and slap tubes for woody hits.',
    'woodblock,log drum,slit drum,slap tubes,wooden percussion,clack',
    null, null],
  ['tubular-bells', 'mallets', 'bells-chimes', 'Tubular bells and chimes',
    'Hanging tuned brass tubes struck with rawhide hammers for resonant cathedral and orchestral chime tones.',
    'chimes,orchestral chimes,bell tree,brass tubes,cathedral bells,hanging chimes',
    null, 'Europe'],
  ['church-and-hand-bells', 'mallets', 'bells-chimes', 'Church bells, crotales, and agogo',
    'Cast bronze bells, high tuned cymbal-like crotales, bell plates, tinkle bells, and double agogo bells.',
    'church bell,crotales,agogo,tinkle bell,bell plate,bronze bell,carillon,samba bell',
    null, null],
  ['synth-bells', 'mallets', 'bells-chimes', 'FM and hybrid bells',
    'Synthesized metallic bells from FM ratios, ring modulation, bowed FM hybrids, and resonant bell chambers.',
    'fm bell,ring mod bell,glass bell,ratio bell,bowed fm bell,ring bells,electronic bells',
    null, null],
  ['gong', 'mallets', 'gongs-glass-plates', 'Gong and gong ageng',
    'Large suspended hammered bronze discs and deep Indonesian bossed gongs with blooming metallic wash.',
    'tam tam,gong ageng,bronze gong,gamelan gong,cymbal wash,metallic resonance',
    null, 'East and Southeast Asia'],
  ['glass-harmonica', 'mallets', 'gongs-glass-plates', 'Glass harmonica and crystal',
    'Singing glass bowls, rubbed crystal glasses, and glassy harmonic decays with ethereal sustain.',
    'glass harp,singing glass,bowed glass,crystal,glass partials,rubbed glass,ethereal',
    null, 'Europe and United States'],
  ['struck-plates-and-tongues', 'mallets', 'gongs-glass-plates', 'Steel plates, discs, and tongues',
    'Suspended steel plates, paired metal discs, steel tongue drums, and magnetic rain-plate hybrids.',
    'steel plate,suspended plate,steel disc,paired disc,steel tongues,tongue drum,tank drum,magnetic rain plate',
    null, null],
  ['celesta', 'mallets', 'music-boxes-celestas', 'Celesta',
    'Keyboard-driven felt hammers striking tuned steel plates over wooden resonators for delicate fairy-tale shimmer.',
    'celeste,struck steel plates,bell keyboard,orchestral celesta,music box keyboard',
    null, 'France'],
  ['music-box', 'mallets', 'music-boxes-celestas', 'Music box',
    'Plucked tuned steel comb teeth driven by a pinned cylinder or disc for sparkling nostalgic melodies.',
    'plucked comb,steel teeth,clockwork melody,lullaby,chime box',
    'kit/shelf/preset-music-boxes.webp', 'Switzerland'],
  ['kalimba', 'mallets', 'music-boxes-celestas', 'Kalimba',
    'Handheld thumb piano whose tuned metal tines are plucked over a hollow wooden resonator box.',
    'mbira,thumb piano,sanza,lamellophone,metal tines,african thumb piano,wood',
    null, 'Sub-Saharan Africa'],

  // ---- Drums and percussion
  ['boom-machine', 'drums', 'drum-machines', 'Boom',
    'Classic analog drum machine with long booming sub bass drum, snappy noise snare, handclap, and metallic cowbell.',
    'drum machine,analog drum machine,sub kick,long boom kick,booming bass drum,electro beatbox,hip hop drums,snappy clap,cowbell,trap bass drum',
    'kit/shelf/rack-boom.webp', null],
  ['club-machine', 'drums', 'drum-machines', 'Club',
    'Punchy analog-and-sampled dance drum machine built for house, techno, and four-on-the-floor club grooves.',
    'drum machine,house drum machine,techno drums,punchy kick,crisp snare,dance beatbox,club kit',
    'kit/shelf/rack-club.webp', null],
  ['mayfly-machine', 'drums', 'drum-machines', 'Mayfly',
    'Compact transistor drum machine with tight papery kicks, buzzy snare, and glassy metallic hi-hats.',
    'drum machine,compact beatbox,transistor drums,electro drums,minimal beatbox,tight hats',
    'kit/shelf/rack-mayfly.webp', null],
  ['sideboard-machine', 'drums', 'drum-machines', 'Sideboard',
    'Warm wooden-cabinet home rhythm box with gentle analog kicks, brushes, congas, claves, and guiro.',
    'drum machine,rhythm box,home organ drums,wooden beatbox,vintage rhythm machine,lounge drums',
    'kit/shelf/rack-sideboard.webp', null],
  ['jacquard-machine', 'drums', 'drum-machines', 'Jacquard',
    'Coil-resonator electronic drum machine with woody pitched knocks, silky cymbals, and crisp metallic beats.',
    'drum machine,coil drums,loom beatbox,pitched electronic drums,vintage beatbox',
    'kit/shelf/rack-jacquard.webp', null],
  ['glass-machine', 'drums', 'drum-machines', 'Looking Glass',
    'Early digital sampled drum machine with variable sample clock, tunable pitches, and gritty low-bit crunch.',
    'drum machine,digital drum machine,12 bit drums,low clock drums,vintage sampled beatbox,gritty drums',
    'kit/shelf/rack-glass.webp', null],
  ['cascade-machine', 'drums', 'drum-machines', 'Cascade',
    'Hexagonal electronic synth-drum brain with dramatic pitch-bending toms, snappy clicks, and disco punch.',
    'drum machine,electronic drum pads,hex drums,synth toms,disco drums,pitch bend drums',
    'kit/shelf/rack-cascade.webp', null],
  ['crate-machine', 'drums', 'drum-machines', 'Milk Crate',
    'Twelve-bit sampling drum machine: two banks of eight big pads, ten seconds of memory, and a filter for each pair of outputs.',
    'sampler,sampling drum machine,twelve bit,gritty drums,break,stab,beat maker,pads',
    'kit/shelf/rack-crate.webp', null],
  ['standard-drum-kit', 'drums', 'acoustic-kits', 'Standard and studio drum kits',
    'Full acoustic drum kits for rock, pop, and studio production, including General MIDI drums and blank init kit.',
    'drum kit,acoustic drums,rock kit,power kit,studio kit,gm drums,standard kit,kit',
    null, null],
  ['room-drum-kit', 'drums', 'acoustic-kits', 'Room drum kit',
    'Acoustic drum kits captured in live wooden rooms with natural ambient punch and overhead bloom.',
    'drum kit,room kit,live drums,ambient drums,loud room kit,acoustic drums',
    null, null],
  ['jazz-drum-kit', 'drums', 'acoustic-kits', 'Jazz and brush drum kits',
    'Warm, open-tuned acoustic jazz kits played with sticks and wire brushes for swinging ride and snare texture.',
    'drum kit,jazz kit,brush kit,wire brushes,swing drums,acoustic drums',
    null, null],
  ['electronic-kit', 'drums', 'electronic-kits', 'Electronic drum kits',
    'Standalone electronic drum kits combining analog sub kicks, club hits, electro snares, and rhythm-box percussion.',
    'drum kit,electronic drums,electro kit,boom kit,club kit,rhythm box kit,synth drums',
    null, null],
  ['lofi-drum-kit', 'drums', 'electronic-kits', 'Twelve-bit and lo-fi kits',
    'Crunchy low-rate and dusty sampled drum kits with gritty vintage sampler texture.',
    'drum kit,12 bit kit,lofi kit,lo fi drums,dusty drums,crunchy drums,hip hop kit',
    null, null],
  ['chip-drum-kit', 'drums', 'electronic-kits', 'Chip drum kits',
    'Retro 8-bit noise-channel and pulse-sweep drum kits inspired by classic home computer sound chips.',
    'drum kit,8 bit drums,chiptune drums,noise kit,retro drums,arcade drums',
    null, null],
  ['kick-drum', 'drums', 'single-drums', 'Kick drum',
    'Single bass drum spanning acoustic jazz kick, live room kick, damped pillow kick, and concert bass drum.',
    'kick,bass drum,bd,concert bass drum,foot drum,jazz kick,room kick,low drum,skin',
    'kit/shelf/preset-kick-pillow.webp', null],
  ['snare-drum', 'drums', 'single-drums', 'Snare drum',
    'Single snare drum with taut wire snares, including jazz, room, wood-hoop snares, and mechanical stick tapper.',
    'snare,sd,side drum,jazz snare,room snare,wood hoop snare,tapper,rimshot,drum wires',
    'kit/shelf/preset-jazz-snare.webp', null],
  ['toms-and-timpani', 'drums', 'single-drums', 'Toms and timpani',
    'Tuned orchestral kettledrums, floor toms, melodic toms, and synthesized pitch-swept drums.',
    'timpani,kettle drum,kettledrum,tom,floor tom,melodic tom,synth drum,tuned drum',
    null, null],
  ['hi-hats-and-cymbals', 'drums', 'single-drums', 'Hi-hats and cymbals',
    'Single brass hi-hat pairs, bright crash cymbals, and shimmering jazz ride cymbals.',
    'hi hat,hihat,closed hat,open hat,crash cymbal,ride cymbal,jazz ride,cymbals,bronze',
    null, null],
  ['tabla-and-indian-drums', 'drums', 'world-drums', 'Tabla, pakhawaj, mridangam, and dhol',
    'South Asian tuned hand and barrel drums with rich harmonic drumheads for classical and folk rhythms.',
    'tabla,pakhawaj,mridangam,dhol,indian drums,hand drums,bayan,dayan,south asian percussion',
    null, 'India'],
  ['taiko-and-kendang', 'drums', 'world-drums', 'Taiko and kendang',
    'Resonant Japanese barrel drums and double-headed Indonesian gamelan drums with deep woody weight.',
    'taiko,kendang,janggu,korean hourglass drum,japanese drum,indonesian drum,barrel drum,gamelan drum,thunder drum',
    null, 'Japan and Indonesia'],
  ['latin-and-brazilian-drums', 'drums', 'world-drums', 'Surdo, timbales, conga, bongo, and cuica',
    'Latin American and Afro-Brazilian drums covering deep carnival surdo, sharp timbales, hand drums, and friction cuica.',
    'surdo,timbales,conga,bongo,cuica,samba,salsa,brazilian drums,latin percussion,afro cuban',
    null, 'Latin America'],
  ['percussion-kits', 'drums', 'world-drums', 'World and orchestral percussion kits',
    'Multi-pad kits gathering hand drums, gamelan, samba, salsa, orchestral percussion, claps, and washboards.',
    'percussion kit,world kit,hand drum kit,orchestral percussion,gamelan kit,samba kit,salsa kit',
    null, null],
  ['claps-snaps-and-taps', 'drums', 'hand-percussion', 'Claps, snaps, and tap shoes',
    'Human body percussion and tap-dance footsteps modeled with crisp room snap and rhythmic bounce.',
    'handclaps,clap,finger snaps,snap,tap shoes,body percussion,footsteps',
    null, null],
  ['scrapers-and-shakers', 'drums', 'hand-percussion', 'Guiro, washboard, tambourine, and bells',
    'Hand-held folk and rhythm percussion including notched guiro, metal washboard, sleigh bells, cowbell, and jaw harp.',
    'guiro,washboard,sleigh bells,tambourine,cowbell,jaw harp,mouth harp,shaker,scraper,hand percussion',
    null, null],
  ['spring-drum', 'drums', 'hand-percussion', 'Spring drum',
    'Hollow drumhead coupled to a long coiled steel spring that turns every shake into rolling thunder.',
    'thunder drum,spring,coil drum,rumble,room percussion,experimental drum',
    null, null],

  // ---- Voices
  ['solo-singer', 'voices', 'solo-voices', 'Solo singer',
    'Expressive solo singing voices across soprano, mezzo, alto, contralto, tenor, baritone, and bass ranges.',
    'singer,vocal,lead singer,soprano,mezzo,alto,contralto,tenor,baritone,bass voice,lyric singer,human voice',
    'kit/shelf/preset-night-watch.webp', null],
  ['vocal-shouts-and-character', 'voices', 'solo-voices', 'Vocal shouts and character voices',
    'Exclamations, calls, growls, deep diving-bell giant voice, and whistling enamel-kettle character singer.',
    'shout,yell,woo,yeah,growler,giant,chipmunk,kettle singer,vocal hit,character voice',
    null, null],
  ['synth-vowel-voice', 'voices', 'solo-voices', 'Synth vowel voice',
    'Formant-filtered synthesizer vocals, morphing vowel cubes, FOF grain formants, and sung vowels.',
    'vowel,formant,aah,ooh,cube vowel,fof grains,glass choir pluck,vocal synth',
    null, null],
  ['choir', 'voices', 'choirs', 'Choir',
    'Blended mixed vocal choir spanning warm sung aahs and oohs, sampled choir, neural choir, and Room choristers.',
    'choir,mixed choir,chorus,voices,vocal ensemble,aahs,oohs,choristers,sacred choir,singers,harmony',
    null, null],
  ['vocal-ensembles', 'voices', 'choirs', 'Vocal ensembles and crowds',
    'Small vocal groups from tenor duets and soprano quartets to men\'s, women\'s, bass choruses, and chanting crowds.',
    'duet,trio,quartet,chorus of men,chorus of women,bass choir,crowd,gang hey,vocal group,singers',
    null, null],
  ['synth-choir', 'voices', 'choirs', 'Synth choir',
    'Electronic choir pads and bright saw-driven formant choruses for classic atmospheric backing.',
    'synth voice,synth choir,electronic choir,vocal pad,choir pad',
    null, null],
  ['gregorian-chant', 'voices', 'chant', 'Chant and schola',
    'Unison liturgical chant, cantor lead, monastic schola, and resonant group chanting.',
    'chant,gregorian,plainchant,schola,cantor,monastic,sacred voice,liturgical',
    null, 'Europe'],
  ['organum-and-drone-chant', 'voices', 'chant', 'Organum and drone chant',
    'Early parallel-fifth vocal organum, organ-accompanied chant, and chanting resonating inside a piano.',
    'organum,medieval voice,early vocal,drone chant,parallel fifths,chant in piano',
    null, 'Europe'],
  ['speech-synth', 'voices', 'speech-mechanical', 'Speech synthesizer',
    'Formant, vocal-tract, Klatt, and neural speech engines that speak and sing typed words and syllables.',
    'speech,spoken,talk,klatt,tube tract,vocal tract,robot voice,text to speech,talking synth',
    null, null],
  ['vocoder-and-robot-choir', 'voices', 'speech-mechanical', 'Vocoder and robot choir',
    'Channel-vocoded and synthetic robotic vocal ensembles with metallic pitched articulation.',
    'vocoder,robot choir,coded voice,robotic vocal,electronic voice,talkbox',
    null, null],
  ['singing-automaton', 'voices', 'speech-mechanical', 'Singing automaton',
    'Mechanical bellows-and-reed speaking head sculpted with forty-four leather rings forming vowels by hand.',
    'automaton,mechanical voice,leather rings,speaking machine,bellows voice,room singer',
    'kit/shelf/preset-recital.webp', null],

  // ---- Synthesizers (non-rack entries; racks & wave cubes are added cleanly from racks.json and library.json!)
  ['analog-lead', 'synths', 'leads-plucks', 'Analog and classic leads',
    'Monophonic and polyphonic saw, square, pulse, sine, triangle, and hard-sync synthesizer leads, plus Init.',
    'lead,saw lead,square lead,pulse lead,sync lead,init,plain saw,basic wave,analog synth,mono lead',
    null, null],
  ['digital-and-character-lead', 'synths', 'leads-plucks', 'Digital and character leads',
    'Wavefolded, chaotic, GM character leads, and surreal talking-acid hybrids.',
    'lead,digital lead,wavefold lead,chaos lead,calliope,chiff,charang,fifths lead,talking acid',
    null, null],
  ['synth-pluck', 'synths', 'leads-plucks', 'Synth plucks and stabs',
    'Snappy percussive synthesizer plucks, arpeggio pings, FM plucks, rave chord stabs, and gated hooks.',
    'pluck,stab,arp pluck,fm pluck,gate pluck,rave stab,chord stab,ice laser,short synth',
    null, null],
  ['analog-pad', 'synths', 'synth-pads', 'Warm and analog pads',
    'Lush detuned saw, chorus, supersaw, and sweeping polyphonic analog synthesizer pads.',
    'pad,warm pad,analog pad,poly synth,polysynth,chorus pad,supersaw,sweep pad,soft saw',
    null, null],
  ['digital-and-shimmer-pad', 'synths', 'synth-pads', 'Digital, FM, and glass pads',
    'Crystalline FM, vector, halo, glass-ping, spectral, and morphing synthesizer pads.',
    'pad,digital pad,fm pad,glass pad,halo pad,vector pad,new age pad,hollow phase,ice pad,shimmer pad',
    null, null],
  ['chip-leads-and-chords', 'synths', 'chip-synths', 'Chip leads, chords, and arps',
    '8-bit pulse leads, rapid chord arpeggios, ring bells, duty sweeps, and retro sound-chip organs.',
    'chiptune,8 bit,retro synth,arp,pulse wave,duty sweep,chip organ,chip chord,video game synth',
    null, null],
  ['chip-bass-and-noise', 'synths', 'chip-synths', 'Chip bass and noise',
    '8-bit triangle bass, buzzing wave-channel bass, filtered pulse bass, and metallic chip noise.',
    'chiptune,8 bit bass,triangle bass,chip bass,retro bass,chip noise,video game bass',
    null, null],

  // ---- Textures and sound effects
  ['synth-drones', 'textures', 'drones', 'Synth and wind-harp drones',
    'Slowly evolving FM, chaotic, bowed-string, and aeolian wind-harp continuous harmonic drones.',
    'drone,continuous tone,wind harp,aeolian harp,chaos drone,string drone,ambient drone',
    null, null],
  ['cinematic-atmosphere', 'textures', 'atmospheres', 'Cinematic atmospheres',
    'General MIDI atmospheric beds spanning rain shimmer, soundtrack swells, crystal, goblins, echoes, and sci-fi.',
    'atmosphere,soundtrack,rain,crystal,brightness,goblins,echoes,sci fi,cinematic texture,ambient',
    null, null],
  ['spectral-and-grain-textures', 'textures', 'atmospheres', 'Spectral and grain textures',
    'Frozen spectra, shimmering granular clouds, smeared strings, bowed metal, dusty waves, and pulsar vowels.',
    'spectral,grains,granular,shimmering grains,smeared strings,bowed metal,tuned noise,bell dust,ambient texture',
    null, null],
  ['birds-and-creatures', 'textures', 'nature', 'Birds, whales, and insects',
    'Modeled and sampled birdsong, thrushes, cranes, whale calls, cricket choruses, and buzzing swarms.',
    'birds,birdsong,bird tweet,thrush,crane,whale,crickets,insects,animals,wildlife,nature',
    null, null],
  ['water-and-weather', 'textures', 'nature', 'Seashore, ice, and earth',
    'Ocean surf, pebble beaches, ocean drums, singing lake ice, radio whistlers, rolling rock, and conch shell.',
    'seashore,ocean,waves,water,surf,pebble beach,lake ice,conch,weather,nature,field sound',
    null, null],
  ['engines-and-trains', 'textures', 'machines', 'Engines, trains, and motors',
    'Rising electric motors, steam locomotives, train whistles, squealing brakes, and rotating helicopter blades.',
    'motor,engine,steam engine,train,steam whistle,brake squeal,helicopter,rotor,transport,machine',
    null, null],
  ['industrial-and-telephone', 'textures', 'machines', 'Presses, rails, and telephone',
    'Heavy stamping presses, scraped steel rails, resonant industrial hits, and classic ringing telephone bells.',
    'stamping press,scraped rail,factory,industrial,telephone,phone ring,bell ring,machine',
    null, null],
  ['risers-and-zaps', 'textures', 'hits-sweeps', 'Risers, sweeps, and zaps',
    'Tension risers, downlifters, reverse cymbals, sirens, glitches, laser zaps, and echoing space drips.',
    'riser,downlifter,sweep,reverse cymbal,laser,zap,siren,glitch,space drip,transition,fx',
    null, null],
  ['orchestra-and-impact-hits', 'textures', 'hits-sweeps', 'Orchestra hits and impacts',
    'Full orchestra stabs, concert-hall impacts, metallic clangs, gunshots, and booming barrel blasts.',
    'orchestra hit,orch hit,hall stab,metal hit,gunshot,blast barrel,impact,stinger,fx',
    null, null],
  ['human-and-contact-noises', 'textures', 'hits-sweeps', 'Applause, breath, and fret noise',
    'Audience applause, slow handclaps, expressive wind-player breath noise, and guitar string-fret slides.',
    'applause,clapping,crowd,breath noise,fret noise,contact noise,foley,acoustic noise',
    null, null],
  ['singing-pipes', 'textures', 'room-curiosities', 'Singing pipes',
    'Four flame-heated glass Rijke pipes with a turning screen that make columns of air sing continuously.',
    'rijke tube,thermoacoustic,flame pipes,glass pipes,room curiosity,experimental wind',
    null, null],
  ['trapped-ball', 'textures', 'room-curiosities', 'Trapped ball',
    'Bouncing ball driven under a lowering bat until its accelerating rebounds blur into a pitched hum.',
    'bouncing ball,accelerating rhythm,room curiosity,mechanical pitch,experimental',
    'kit/shelf/preset-ball.webp', null],
  ['optical-glass', 'textures', 'room-curiosities', 'Optical glass instruments',
    'Playable Room optical glass pieces: colored panes, flint prism, lens, mirror, rotating glass wheel, and kaleidoscope.',
    'prism,lens,mirror,colored glass,pane,glass wheel,kaleidoscope,optics,visual instrument,room glass',
    null, null],
];

// ======================================================================= RACK HEAD OVERRIDES (id, family, kind, cleanName, extraWords)
// Every rack head in spl/racks.json gets its exact rack-<head>.webp picture automatically; this small table
// gives each head its taxonomic home, brand-free id/name, and search synonyms without duplicating racks.json.
/** @type {Record<string, [string, string, string, string, string]>} */
const RACK_HOME = {
  'acid-box': ['rack-acid-box', 'basses', 'acid-basses', 'Acid box', 'acid bass,diode filter,squelch,monosynth,accent'],
  'acid-pair': ['rack-acid-pair', 'basses', 'acid-basses', 'Acid pair', 'dual acid bass,diode filter,squelch,two lines'],
  'basement': ['rack-basement', 'basses', 'synth-basses', 'Basement', 'sub octave saw,mono bass synth,deep bass rack'],
  'east': ['rack-east-bass', 'basses', 'synth-basses', 'East bass', 'classic bass synth,four pole filter,two oscillators'],
  'sb-tapekeys': ['tape-keyboard', 'keyboards', 'synth-tape-keys', 'Tape keyboard', ''],
  'sb-ensemble': ['rack-string-ensemble', 'strings', 'synth-strings', 'String ensemble rack', 'divide down strings,chorus ensemble,synth strings,five stops'],
  'sb-tonewheel': ['rack-tonewheel-organ', 'organs', 'electric-organs', 'Tonewheel organ rack', 'drawbar organ,nine drawbars,rotary speaker,key click,organ'],
  'drone-lab': ['drone-lab', 'textures', 'drones', 'Drone Lab', 'four voices,feedback circle,twelve lfos,filter bank,ambient drone'],
  'wave-cube': ['rack-wave-cube', 'synths', 'wave-cubes', 'Wave Cube rack', 'wavetable cube,3d wave,morphing synth'],
  'stellate-85': ['rack-stellate-85', 'synths', 'chip-synths', 'Stellate 85', '8 bit studio,chip synth,fm,speech,retro computer'],
  'machine-builder': ['rack-machine-builder', 'synths', 'song-studios', 'Machine Builder', 'clockwork,gears,music boxes,hammers,bellows,mechanisms'],
  'dnb-rig': ['studio-drum-and-bass', 'synths', 'song-studios', 'Drum and bass', ''],
  // Whole-instrument synths
  'mono3': ['rack-three-osc-mono', 'synths', 'whole-synths', '3 Oscillator Mono', 'analog monosynth,ladder filter,three oscillators,overload feedback,classic mono'],
  'sb-chorus6': ['rack-six-voice-chorus', 'synths', 'whole-synths', '6 Voice + Chorus', 'analog polysynth,stereo chorus,four pole filter,dco,warm poly'],
  'sb-fm6': ['rack-six-operator-fm', 'synths', 'whole-synths', '6 Operator FM', 'fm synth,six operators,digital fm,electric piano,fm bells,algorithm'],
  'sb-phase': ['rack-phase-distortion', 'synths', 'whole-synths', 'Phase Distortion', 'phase distortion synth,digital cosine,bent clock,bright digital'],
  'sb-wavetable': ['rack-wavetable-filter', 'synths', 'whole-synths', 'Wavetable + Filter', 'hybrid wavetable synth,digital wave,analog filter,scanning wave'],
  'sb-additive': ['rack-additive-16', 'synths', 'whole-synths', '16 Harmonic Additive', 'additive synth,sixteen harmonics,drawbar partials,harmonic spectrum'],
  'sb-vector': ['rack-vector-synth', 'synths', 'whole-synths', 'Vector Synth', 'vector synthesis,four corners,joystick morph,digital pad'],
  'sb-pinmatrix': ['rack-pin-matrix', 'synths', 'whole-synths', 'Pin Matrix Synth', 'matrix pin synth,ring modulator,joystick,experimental analog'],
  'sb-sampler': ['rack-light-pen-sampler', 'samples', 'samplers', 'Light-Pen Sampler', 'early digital sampler,drawn wave,slow sample clock,lo fi sampler'],
  'sb-ondes': ['rack-ring-and-ribbon', 'synths', 'whole-synths', 'Ring and Ribbon', 'ribbon synth,expressive wire,diffuser strings,gong speaker,early electronic'],
  'sb-theremin': ['rack-theremin', 'synths', 'whole-synths', 'Theremin', 'aerial pitch,hands in air,heterodyne,gliding sine,early electronic'],
  'sb-radiophonic': ['rack-radiophonic-bench', 'synths', 'whole-synths', 'Radiophonic Bench', 'sine generators,ring modulator,frequency shifter,tape loop,spring reverb,experimental'],
  // Modular cabinets
  'cabinet-15': ['rack-cabinet-15', 'synths', 'modular-cabinets', 'Cabinet 15', 'small modular cabinet,ladder filter,three oscillators,east coast'],
  'cabinet-35': ['rack-cabinet-35', 'synths', 'modular-cabinets', 'Cabinet 35', 'middle modular cabinet,fixed filter bank,coupled filters,ribbon'],
  'cabinet-55': ['rack-cabinet-55', 'synths', 'modular-cabinets', 'Cabinet 55', 'large modular cabinet,forty modules,sequencers,fixed filter bank'],
  'east-coast': ['rack-east-coast', 'synths', 'modular-cabinets', 'East Coast cabinet', 'subtractive modular,ladder filter,sample and hold'],
  'sb-modular3': ['rack-three-osc-modular', 'synths', 'modular-cabinets', '3 Oscillator Modular', 'modular synth,ladder filter,step sequencer,analog cabinet'],
  'eurorack': ['rack-eurorack', 'synths', 'modular-cabinets', 'Eurorack', 'modular case,patchable modules,custom rack,patch cords'],
  'field-case': ['rack-field-case', 'synths', 'modular-cabinets', 'Field Case', 'portable modular,semi modular,spring reverb,three oscillators'],
  'hundred': ['rack-hundred', 'synths', 'modular-cabinets', 'Hundred', 'west coast modular,touch plates,eight stages,chance,wavefolder'],
  'matrix-cabinet': ['rack-matrix-cabinet', 'synths', 'modular-cabinets', 'Matrix Cabinet', 'patch matrix,ladder filter,random cutoff,modular'],
  'switchback': ['rack-switchback', 'synths', 'modular-cabinets', 'Switchback', 'west coast modular,patch programmable,slope generator,function generator,wave multiplier,smooth and stepped,touch sequencer,banana cords'],
  'west': ['rack-west', 'synths', 'modular-cabinets', 'West Coast voice', 'west coast modular,complex oscillator,low pass gate,wavefolder'],
  'west-200': ['rack-west-200', 'synths', 'modular-cabinets', 'West 200', 'west coast modular,complex oscillator,function generator,low pass gate'],
  'west-208': ['rack-west-208', 'synths', 'modular-cabinets', 'West 208', 'portable west coast,easel,touch keyboard,pulser,low pass gate'],
  'west-cabinet': ['rack-west-cabinet', 'synths', 'modular-cabinets', 'West Cabinet', 'west coast modular cabinet,wavefolding,complex oscillator,low pass gate'],
  'west-coast': ['rack-west-coast', 'synths', 'modular-cabinets', 'West Coast cabinet', 'west coast modular,complex oscillator,low pass gate,wavefolder'],
  'west-distributor': ['rack-west-distributor', 'synths', 'modular-cabinets', 'West Distributor', 'west coast modular,clock distributor,polyphonic waves'],
  'west-suitcase': ['rack-west-suitcase', 'synths', 'modular-cabinets', 'West Suitcase', 'traveling west coast modular,folding case,low pass gate'],
};
// Ensure no accidental brand word in west-cabinet extraWords:
const westCab = RACK_HOME['west-cabinet'];
if (westCab) westCab[4] = 'west coast modular cabinet,wavefolding,complex oscillator,low pass gate';

// ======================================================================= SONG STUDIOS (from host-studios.js)
/** @type {readonly [string, string, string, string, string, string, string | null][]} */
const STUDIO_DEFS = [
  ['acid', 'acid-studio', 'synths', 'song-studios', 'Acid studio', 'acid,bass studio,squelch', 'kit/shelf/studio-acid.webp'],
  ['pulse', 'studio-pulse', 'synths', 'song-studios', 'Pulse studio', 'drums,line,step studio,loop studio,tapped rhythm', 'kit/shelf/studio-pulse.webp'],
  ['drum-and-bass', 'studio-drum-and-bass', 'synths', 'song-studios', 'Drum and bass', 'dnb,breaks,reese bass,sub bass,172 bpm,jungle', 'kit/shelf/studio-drum-and-bass.webp'],
  ['dub-cartridge', 'studio-dub-cartridge', 'synths', 'song-studios', 'Dub cartridge', 'dub,loop desk,mute drops,delay,reggae desk', 'kit/shelf/studio-dub-cartridge.webp'],
  ['synth-drop-lab', 'studio-synth-drop-lab', 'synths', 'song-studios', 'Synth drop lab', 'build,drop,riser,club drop,electronic studio', 'kit/shelf/studio-synth-drop-lab.webp'],
];

// ======================================================================= SURREAL HYBRIDS (ui/os/app/gm.js)
/** @type {readonly [string, string, string, string][]} */
const HYBRID_DEFS = [
  ['supersaw-board', 'synth-keys', 'Supersaw soundboard', 'Seven detuned saws resonating through a grand piano soundboard.'],
  ['talking-acid', 'digital-and-character-lead', 'Talking acid', 'Resonant acid squelch shaped through singing vocal formants.'],
  ['bowed-fm-bell', 'synth-bells', 'Bowed FM bell', 'Bowed metallic harmonic bell driven by frequency modulation.'],
  ['sub-organ-brass', 'sub-organ-brass', 'Sub organ brass', 'Deep sub-octave organ pipes fused with bright brass overtones.'],
  ['magnetic-rain-plate', 'struck-plates-and-tongues', 'Magnetic rain plate', 'Sustained magnetic bow exciting a shimmering steel rain plate.'],
];

// ======================================================================= INSTRUMENT-KIT ID ALIASES (4 exceptions out of 77)
/** @type {Record<string, string>} */
const INST_ID_TO_PATCH = {
  'concert-grand': 'patches:grand-piano-model',
  'clav-keys': 'patches:clav-model',
  'kettle-drum': 'patches:kettle-drum-built',
  'gm-kit': 'patches:gm-drums-built',
};

// ======================================================================= EXACT ROUTING RULES FOR SOURCES
// Rules map every factory item from library.json, GM, programs, voices, kits, and Room things to its single Entry ID.
/** @type {Record<string, string>} */
const PATCH_EXACT = {
  'santur-model': 'dulcimer', 'gayageum-model': 'koto', 'haegeum-model': 'erhu',
  'gyil-model': 'xylophone', 'janggu-model': 'taiko-and-kendang',
  // Keyboards
  'grand-piano-model': 'grand-piano', 'grand-piano-sampled': 'grand-piano', 'layered-grand-sampled': 'grand-piano',
  'shout-into-a-piano': 'piano-resonances',
  'upright-piano-model': 'upright-piano', 'upright-piano-sampled': 'upright-piano', 'felt-piano-sampled': 'upright-piano',
  'honky-tonk-piano': 'upright-piano', 'honky-tonk-piano-model': 'upright-piano',
  'prepared-piano-built': 'prepared-piano',
  'electric-grand-model': 'electric-grand',
  'tine-piano-model': 'tine-piano', 'tine-piano-sampled': 'tine-piano', 'fitted-tine-piano': 'tine-piano', 'tine-piano-fm': 'tine-piano',
  'reed-piano-model': 'reed-piano', 'pluck-reed-piano-model': 'reed-piano', 'fitted-reed-piano': 'reed-piano',
  'fm-piano-sampled': 'fm-electric-piano', 'fm-piano-6-op': 'fm-electric-piano', 'bell-piano-fm': 'fm-electric-piano',
  'harpsichord-model': 'harpsichord', 'harpsichord-sampled': 'harpsichord', 'double-harpsichord': 'harpsichord',
  'clav-model': 'clav', 'clav-sampled': 'clav', 'fitted-clav': 'clav', 'biting-clav': 'clav', 'hollow-clav': 'clav', 'muted-clav': 'clav', 'tangent-string-built': 'clav',
  'toy-piano-6-op': 'toy-piano',
  // Guitars & plucked
  'nylon-guitar-model': 'nylon-guitar', 'nylon-guitar-sampled': 'nylon-guitar', 'ringing-nylon-guitar': 'nylon-guitar',
  'steel-guitar-model': 'steel-guitar', 'steel-guitar-sampled': 'steel-guitar', 'guitar-harmonics-model': 'steel-guitar',
  'twelve-string-model': 'twelve-string-guitar', 'resonator-guitar-model': 'resonator-guitar',
  'electric-guitar-model': 'clean-electric-guitar', 'clean-guitar-sampled': 'clean-electric-guitar', 'jazz-guitar-sampled': 'clean-electric-guitar',
  'long-clean-guitar': 'clean-electric-guitar', 'swelled-guitar': 'clean-electric-guitar', 'tremolo-guitar-sampled': 'clean-electric-guitar', 'wah-guitar-sampled': 'clean-electric-guitar',
  'muted-guitar-model': 'muted-electric-guitar', 'muted-guitar-sampled': 'muted-electric-guitar',
  'overdriven-guitar-model': 'driven-electric-guitar', 'distortion-guitar-model': 'driven-electric-guitar', 'crunch-guitar-sampled': 'driven-electric-guitar',
  'driven-guitar-sampled': 'driven-electric-guitar', 'fuzz-guitar-sampled': 'driven-electric-guitar', 'guitar-wall': 'driven-electric-guitar', 'gliding-lead-guitar': 'driven-electric-guitar',
  'pedal-steel-model': 'pedal-steel',
  'ukulele-model': 'ukulele', 'banjo-model': 'banjo', 'banjo-sampled': 'banjo', 'mandolin-model': 'mandolin', 'mandolin-sampled': 'mandolin',
  'sitar-model': 'sitar', 'sitar-sampled': 'sitar', 'tanpura-synth': 'sitar', 'oud-model': 'oud', 'oud-sampled': 'oud',
  'shamisen-model': 'shamisen', 'shamisen-sampled': 'shamisen',
  'lute-synth': 'lute-and-theorbo', 'theorbo-model': 'lute-and-theorbo', 'buzzing-lyre-synth': 'lute-and-theorbo',
  'pipa-model': 'pipa-and-biwa', 'biwa-model': 'pipa-and-biwa',
  'bouzouki-model': 'bouzouki-and-saz', 'saz-model': 'bouzouki-and-saz', 'tumbi-model': 'bouzouki-and-saz',
  'charango-model': 'charango-tres-cavaquinho', 'tres-model': 'charango-tres-cavaquinho', 'cavaquinho-model': 'charango-tres-cavaquinho',
  'harp-model': 'harp', 'harp-sampled': 'harp', 'koto-model': 'koto', 'koto-sampled': 'koto',
  'dulcimer-model': 'dulcimer', 'dulcimer-sampled': 'dulcimer',
  'guzheng-model': 'guzheng-and-guqin', 'guqin-model': 'guzheng-and-guqin',
  'qanun-model': 'qanun', 'plucked-string-built': 'plucked-string',
  // Basses
  'finger-bass-model': 'finger-bass', 'finger-bass-sampled': 'finger-bass', 'pickup-bass-built': 'finger-bass',
  'picked-bass-model': 'picked-bass', 'picked-bass-sampled': 'picked-bass',
  'fretless-bass-model': 'fretless-bass', 'fretless-bass-sampled': 'fretless-bass',
  'slap-bass-model': 'slap-bass', 'slap-bass-sampled': 'slap-bass', 'popped-bass-model': 'slap-bass',
  'boom-sub-bass': 'sub-bass', 'sub-bass': 'sub-bass', 'shaped-sine-bass': 'sub-bass',
  'fm-bass': 'fm-and-digital-bass', 'digital-wave-bass': 'fm-and-digital-bass', 'phase-distortion-bass': 'fm-and-digital-bass',
  'ratchet-bass': 'fm-and-digital-bass', 'solid-bass-6-op': 'fm-and-digital-bass', 'digital-bass-6-op': 'fm-and-digital-bass', 'gear-train': 'fm-and-digital-bass',
  'reese-bass': 'reese-and-talking-bass', 'talking-bass': 'reese-and-talking-bass', 'throat-bass': 'reese-and-talking-bass', 'muttering-bass': 'reese-and-talking-bass',
  // Strings
  'violin-section-model': 'chamber-strings', 'viola-section-model': 'chamber-strings', 'cello-section-model': 'chamber-strings',
  'bass-section-model': 'chamber-strings', 'string-quartet-model': 'chamber-strings', 'fitted-chamber-strings': 'chamber-strings',
  'bass-viol-model': 'bass-viol', 'low-cello-sampled': 'cello',
  'pizzicato-sampled': 'pizzicato-strings', 'pizzicato-strings-model': 'pizzicato-strings',
  'erhu-model': 'erhu', 'erhu-synth': 'erhu', 'jinghu-model': 'erhu', 'sarangi-model': 'sarangi',
  'fiddle-model': 'fiddle', 'fiddle-sampled': 'fiddle',
  // Woodwinds
  'piccolo-model': 'piccolo', 'recorder-model': 'recorder', 'recorder-sampled': 'recorder',
  'pan-pipes-model': 'pan-flute', 'pan-flute-sampled': 'pan-flute',
  'shakuhachi-model': 'shakuhachi', 'shakuhachi-sampled': 'shakuhachi',
  'ney-model': 'end-blown-flutes', 'kaval-model': 'end-blown-flutes', 'quena-model': 'end-blown-flutes',
  'tin-whistle-model': 'tin-whistle', 'tin-whistle-sampled': 'tin-whistle', 'whistle-model': 'tin-whistle',
  'ocarina-model': 'ocarina', 'blown-bottle-model': 'blown-bottle',
  'bass-clarinet-model': 'bass-clarinet',
  'oboe-model': 'oboe', 'oboe-sampled': 'oboe', 'english-horn-model': 'english-horn',
  'bassoon-model': 'bassoon', 'contrabassoon-model': 'bassoon',
  'shehnai-model': 'shehnai', 'shehnai-sampled': 'shehnai',
  'bagpipe-model': 'bagpipe', 'uilleann-pipes-model': 'bagpipe',
  'soprano-sax-model': 'soprano-sax',
  'alto-sax-model': 'alto-sax', 'alto-sax-sampled': 'alto-sax', 'scooped-alto-sampled': 'alto-sax', 'funk-alto-sax-model': 'alto-sax',
  'tenor-sax-model': 'tenor-sax', 'tenor-sax-sampled': 'tenor-sax', 'scooped-tenor-sampled': 'tenor-sax',
  'subtone-tenor-sax-model': 'tenor-sax', 'growl-tenor-sax-model': 'tenor-sax', 'reed-flute-built': 'reed-flute',
  'baritone-sax-model': 'baritone-sax', 'baritone-sax-sampled': 'baritone-sax',
  // Brass
  'flugelhorn-model': 'flugelhorn', 'cornett-model': 'cornett',
  // Organs & free reeds
  'pipe-organ-model': 'pipe-organ', 'pipe-organ-flutes': 'pipe-organ', 'pipe-organ-full': 'pipe-organ',
  'church-organ-sampled': 'pipe-organ', 'fitted-cathedral-organ': 'pipe-organ', 'fitted-positive-organ': 'pipe-organ', 'drawbar-and-pipe-organ': 'pipe-organ',
  'combo-organ-synth': 'combo-and-fm-organ', 'fm-organ': 'combo-and-fm-organ',
  'harmonium-model': 'harmonium', 'harmonium-sampled': 'harmonium',
  'accordion-model': 'accordion', 'accordion-sampled': 'accordion', 'bandoneon-model': 'bandoneon',
  'harmonica-model': 'harmonica', 'melodica-model': 'melodica', 'melodica-sampled': 'melodica',
  'sho-model': 'sho-and-khaen', 'khaen-model': 'sho-and-khaen',
  // Mallets & bells
  'marimba-model': 'marimba', 'marimba-sampled': 'marimba', 'fitted-marimba': 'marimba',
  'vibraphone-model': 'vibraphone', 'vibraphone-fm': 'vibraphone', 'fitted-vibraphone': 'vibraphone',
  'xylophone-model': 'xylophone', 'xylophone-sampled': 'xylophone',
  'glockenspiel-model': 'glockenspiel', 'steel-pan-model': 'steel-pan', 'steel-pans-sampled': 'steel-pan',
  'saron-model': 'gamelan-bars', 'kenong-model': 'gamelan-bars', 'gamelan-fm': 'gamelan-bars',
  'woodblock-model': 'woodblock-and-log-drum', 'log-drum-sampled': 'woodblock-and-log-drum',
  'bowed-bar-built': 'bowed-bar', 'slap-tubes-built': 'woodblock-and-log-drum', 'mallet-into-sine': 'processed-hits',
  'tubular-bells-model': 'tubular-bells', 'tubular-bells-sampled': 'tubular-bells', 'bell-tree-sampled': 'tubular-bells',
  'church-bell': 'church-and-hand-bells', 'church-bell-sampled': 'church-and-hand-bells', 'crotales-model': 'church-and-hand-bells',
  'agogo-model': 'church-and-hand-bells', 'bell-plate-model': 'church-and-hand-bells',
  'gong-sampled': 'gong', 'gong-ageng-model': 'gong',
  'glass-harmonica': 'glass-harmonica', 'glass-partials': 'glass-harmonica', 'crystal-sampled': 'glass-harmonica',
  'bowed-glass-sampled': 'glass-harmonica', 'bright-fm-decay': 'glass-harmonica',
  'steel-disc-model': 'struck-plates-and-tongues', 'bowed-plate-built': 'struck-plates-and-tongues',
  'press-hit': 'processed-hits', 'string-into-plate': 'struck-plates-and-tongues', 'comb-over-anything': 'processed-hits',
  'celesta-model': 'celesta', 'celesta-sampled': 'celesta',
  'music-box-model': 'music-box', 'music-box-sampled': 'music-box',
  'kalimba-model': 'kalimba', 'kalimba-sampled': 'kalimba',
  // Drums & percussion
  'concert-bass-drum-built': 'kick-drum',
  'gm-drums-built': 'standard-drum-kit',
  'timpani-built': 'toms-and-timpani', 'kettle-drum-built': 'toms-and-timpani', 'melodic-tom-model': 'toms-and-timpani',
  'gm-synth-drum': 'toms-and-timpani', 'drum-under-ice': 'toms-and-timpani',
  'tabla-model': 'tabla-and-indian-drums', 'pakhawaj-model': 'tabla-and-indian-drums',
  'mridangam-model': 'tabla-and-indian-drums', 'dhol-model': 'tabla-and-indian-drums',
  'taiko-model': 'taiko-and-kendang', 'kendang-model': 'taiko-and-kendang',
  'surdo-model': 'latin-and-brazilian-drums', 'timbales-model': 'latin-and-brazilian-drums', 'cuica-model': 'latin-and-brazilian-drums',
  'handclaps-model': 'claps-snaps-and-taps', 'finger-snaps-model': 'claps-snaps-and-taps', 'tap-shoes-model': 'claps-snaps-and-taps',
  // Voices
  'short-yeah': 'vocal-shouts-and-character', 'high-woo': 'vocal-shouts-and-character', 'held-yell': 'vocal-shouts-and-character',
  'old-growler': 'vocal-shouts-and-character', 'kick-shouts': 'voice-effects', 'person-into-bird': 'voice-effects',
  'vowel-sweep': 'synth-vowel-voice', 'aah-soprano-synth': 'synth-vowel-voice', 'buzzing-vowel-synth': 'synth-vowel-voice', 'struck-vowel-built': 'synth-vowel-voice',
  'tenor-duet-sung': 'vocal-ensembles', 'alto-trio-sung': 'vocal-ensembles', 'soprano-quartet-sung': 'vocal-ensembles',
  'fifths-choir-sung': 'vocal-ensembles', 'chorus-of-men-sung': 'vocal-ensembles', 'chorus-of-women-sung': 'vocal-ensembles',
  'bass-choir-sung': 'vocal-ensembles', 'gang-hey': 'vocal-ensembles', 'loose-crowd': 'vocal-ensembles',
  'aah-ensemble-synth': 'synth-choir', 'choir-on-a-saw': 'synth-choir', 'gm-synth-choir': 'synth-choir',
  'organum-pair-sung': 'organum-and-drone-chant', 'chant-and-organ-drone': 'organum-and-drone-chant', 'chant-in-a-piano': 'organum-and-drone-chant',
  'vocoder-voice': 'vocoder-and-robot-choir', 'coded-robot-voice': 'vocoder-and-robot-choir', 'robot-choir-sung': 'vocoder-and-robot-choir',
  // Synths
  'init': 'analog-lead', 'saw-lead': 'analog-lead', 'square-lead': 'analog-lead', 'sync-lead': 'analog-lead',
  'pulse-lead': 'analog-lead', 'soaring-sync-lead': 'analog-lead', 'sine-wave': 'analog-lead', 'triangle-wave': 'analog-lead', 'saw-wave': 'analog-lead', 'pulse-wave': 'analog-lead',
  'soft-saw-pad': 'analog-pad', 'chorus-pad': 'analog-pad', 'poly-synth': 'analog-pad', 'drifting-saw-pad': 'analog-pad',
  'warm-pad-sampled': 'analog-pad', 'huge-analog-pad': 'analog-pad', 'supersaw': 'analog-pad',
  'gm-warm-pad': 'analog-pad', 'gm-polysynth-pad': 'analog-pad', 'gm-sweep-pad': 'analog-pad',
  'chip-filter-bass': 'chip-bass-and-noise', 'chip-triangle-bass': 'chip-bass-and-noise', 'chip-wave-bass': 'chip-bass-and-noise',
  'chip-buzz-bass': 'chip-bass-and-noise', 'chip-wave-morph': 'chip-bass-and-noise', 'chip-metal-noise': 'chip-bass-and-noise',
  // Textures
  'seashore-sampled': 'water-and-weather', 'seashore-model': 'water-and-weather', 'pebble-beach-model': 'water-and-weather',
  'ocean-drum-sampled': 'water-and-weather', 'lake-ice': 'water-and-weather', 'radio-whistlers': 'water-and-weather', 'rolling-boulder': 'water-and-weather',
  'stamping-press': 'industrial-and-telephone', 'press-in-a-throat': 'industrial-and-telephone', 'scraped-rail': 'industrial-and-telephone', 'telephone-model': 'industrial-and-telephone',
  'orchestra-hit-sampled': 'orchestra-and-impact-hits', 'orchestra-hit-model': 'orchestra-and-impact-hits', 'hall-stab-model': 'orchestra-and-impact-hits',
  'metal-hit': 'orchestra-and-impact-hits', 'gunshot-model': 'orchestra-and-impact-hits', 'valley-shot-model': 'orchestra-and-impact-hits',
  'applause-model': 'human-and-contact-noises', 'slow-handclap-model': 'human-and-contact-noises',
  'fret-noise-model': 'human-and-contact-noises', 'breath-noise-model': 'human-and-contact-noises',
  'helicopter-model': 'engines-and-trains',
};

/** Route any library.json patch item by exact rule, then by family/group fallback.
 * @param {{ id: string, family?: string, group?: string }} it */
function patchTarget(it) {
  const slug = it.id.replace(/^patches:/, '');
  if (PATCH_EXACT[slug]) return PATCH_EXACT[slug];
  const g = it.group || '', f = it.family || '';
  if (g === 'Synth keys') return 'synth-keys';
  if (g === 'Acid bass') return 'acid-bass';
  if (g === 'Upright bass') return 'upright-bass';
  if (g === 'Synth bass') return 'analog-synth-bass';
  if (g === 'Violin') return 'violin';
  if (g === 'Viola') return 'viola';
  if (g === 'Cello') return 'cello';
  if (g === 'Double bass') return 'double-bass';
  if (g === 'Section' && f === 'Strings') return 'string-ensemble';
  if (g === 'Synth strings') return 'string-machine';
  if (g === 'Flute') return 'flute';
  if (g === 'Clarinet') return 'clarinet';
  if (g === 'Trumpet') return 'trumpet';
  if (g === 'Horn') return 'french-horn';
  if (g === 'Trombone') return 'trombone';
  if (g === 'Tuba') return 'tuba';
  if (g === 'Section' && f === 'Brass') return 'brass-section';
  if (g === 'Synth brass') return 'synth-brass';
  if (g === 'Organ') return 'tonewheel-organ';
  if (g === 'Bells') return 'synth-bells';
  if (g === 'Hand percussion') return 'scrapers-and-shakers';
  if (g === 'Solo voice') return 'solo-singer';
  if (g === 'Choir') return 'choir';
  if (g === 'Chant') return 'gregorian-chant';
  if (g === 'Speech and robot') return 'speech-synth';
  if (g === 'Lead') return 'digital-and-character-lead';
  if (g === 'Pad') return 'digital-and-shimmer-pad';
  if (g === 'Pluck and stab') return 'synth-pluck';
  if (g === 'Chip') return 'chip-leads-and-chords';
  if (g === 'Drone') return 'synth-drones';
  if (g === 'Atmosphere') return slug.startsWith('gm-') ? 'cinematic-atmosphere' : 'spectral-and-grain-textures';
  if (g === 'Nature') return 'birds-and-creatures';
  if (g === 'Machines') return 'engines-and-trains';
  if (g === 'Hits and sweeps') return 'risers-and-zaps';
  return 'analog-lead';
}

/** Route all 128 GM programs (1..128) + GM Drums (129) cleanly to their canonical instrument entry. */
const GM_TARGETS = [
  // 1..8 Piano
  'grand-piano', 'grand-piano', 'electric-grand', 'upright-piano', 'tine-piano', 'fm-electric-piano', 'harpsichord', 'clav',
  // 9..16 Chromatic Percussion
  'celesta', 'glockenspiel', 'music-box', 'vibraphone', 'marimba', 'xylophone', 'tubular-bells', 'dulcimer',
  // 17..24 Organ
  'tonewheel-organ', 'tonewheel-organ', 'tonewheel-organ', 'pipe-organ', 'harmonium', 'accordion', 'harmonica', 'bandoneon',
  // 25..32 Guitar
  'nylon-guitar', 'steel-guitar', 'clean-electric-guitar', 'clean-electric-guitar', 'muted-electric-guitar', 'driven-electric-guitar', 'driven-electric-guitar', 'steel-guitar',
  // 33..40 Bass
  'upright-bass', 'finger-bass', 'picked-bass', 'fretless-bass', 'slap-bass', 'slap-bass', 'analog-synth-bass', 'analog-synth-bass',
  // 41..48 Strings
  'violin', 'viola', 'cello', 'double-bass', 'string-ensemble', 'pizzicato-strings', 'harp', 'toms-and-timpani',
  // 49..56 Ensemble
  'string-ensemble', 'string-ensemble', 'string-machine', 'string-machine', 'choir', 'choir', 'synth-choir', 'orchestra-and-impact-hits',
  // 57..64 Brass
  'trumpet', 'trombone', 'tuba', 'trumpet', 'french-horn', 'brass-section', 'synth-brass', 'synth-brass',
  // 65..72 Reed
  'soprano-sax', 'alto-sax', 'tenor-sax', 'baritone-sax', 'oboe', 'english-horn', 'bassoon', 'clarinet',
  // 73..80 Pipe
  'piccolo', 'flute', 'recorder', 'pan-flute', 'blown-bottle', 'shakuhachi', 'tin-whistle', 'ocarina',
  // 81..88 Synth Lead
  'analog-lead', 'analog-lead', 'digital-and-character-lead', 'digital-and-character-lead', 'digital-and-character-lead', 'digital-and-character-lead', 'digital-and-character-lead', 'digital-and-character-lead',
  // 89..96 Synth Pad
  'digital-and-shimmer-pad', 'analog-pad', 'analog-pad', 'digital-and-shimmer-pad', 'digital-and-shimmer-pad', 'digital-and-shimmer-pad', 'digital-and-shimmer-pad', 'analog-pad',
  // 97..104 Synth Effects
  'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere', 'cinematic-atmosphere',
  // 105..112 Ethnic
  'sitar', 'banjo', 'shamisen', 'koto', 'kalimba', 'bagpipe', 'fiddle', 'shehnai',
  // 113..120 Percussive
  'church-and-hand-bells', 'church-and-hand-bells', 'steel-pan', 'woodblock-and-log-drum', 'taiko-and-kendang', 'toms-and-timpani', 'toms-and-timpani', 'risers-and-zaps',
  // 121..128 Sound Effects
  'human-and-contact-noises', 'human-and-contact-noises', 'water-and-weather', 'birds-and-creatures', 'industrial-and-telephone', 'engines-and-trains', 'human-and-contact-noises', 'orchestra-and-impact-hits',
];

/** Route the 13 voice engines (S88SoundKinds.VOICES).
 * @type {Record<string, string>} */
const VOICE_TARGET = {
  'voices:vox-ml-alto': 'solo-singer', 'voices:vox-ml-bass': 'solo-singer', 'voices:vox-ml-soprano': 'solo-singer',
  'voices:vox-ml-tenor': 'solo-singer', 'voices:sung-lyric': 'solo-singer',
  'voices:vox-ml-choir': 'choir', 'voices:sung-choir': 'choir',
  'voices:cube-vowel': 'synth-vowel-voice', 'voices:fof-grains': 'synth-vowel-voice',
  'voices:vox-ml-speech': 'speech-synth', 'voices:klatt-speech': 'speech-synth',
  'voices:klatt-choir': 'speech-synth', 'voices:tube-tract': 'speech-synth',
};

/** Fallback mirror of S88SoundKinds.VOICES when ui/sound-kinds.js is not loaded (e.g. headless Node).
 * @type {readonly [string, string, string, number, number, number, number][]} */
const FALLBACK_VOICES = [
  ['voices:vox-ml-alto', 'VOX-ML alto', 'Neural', 4, 2, 1, 1],
  ['voices:vox-ml-bass', 'VOX-ML bass', 'Neural', 4, 0, 1, 1],
  ['voices:vox-ml-choir', 'VOX-ML choir', 'Neural', 4, 2, 1, 4],
  ['voices:vox-ml-soprano', 'VOX-ML soprano', 'Neural', 4, 3, 1, 1],
  ['voices:vox-ml-speech', 'VOX-ML speech', 'Neural', 4, 1, 9, 1],
  ['voices:vox-ml-tenor', 'VOX-ML tenor', 'Neural', 4, 1, 1, 1],
  ['voices:sung-lyric', 'Sung lyric', 'Sung', 5, 1, 1, 1],
  ['voices:sung-choir', 'Sung choir', 'Sung', 5, 2, 0, 4],
  ['voices:cube-vowel', 'Cube vowel', 'Sung', 3, 2, 0, 2],
  ['voices:klatt-speech', 'Klatt speech', 'Speech', 0, 1, 9, 1],
  ['voices:klatt-choir', 'Klatt choir', 'Speech', 0, 2, 0, 4],
  ['voices:tube-tract', 'Tube tract', 'Speech', 1, 1, 0, 1],
  ['voices:fof-grains', 'FOF grains', 'Speech', 2, 2, 0, 2],
];

/** Active voice engine presets (prefers S88SoundKinds.VOICES when loaded).
 * @returns {readonly S88VoiceEngineDef[]} */
function voiceEngineList() {
  const sk = Reflect.get(root, 'S88SoundKinds');
  if (sk && typeof sk === 'object' && 'VOICES' in sk && Array.isArray(sk.VOICES) && sk.VOICES.length) {
    /** @type {S88VoiceEngineDef[]} */
    const out = [];
    for (const v of sk.VOICES) {
      if (v && typeof v === 'object' && typeof v.id === 'string' && typeof v.name === 'string' && typeof v.group === 'string' && v.op && typeof v.op === 'object') {
        out.push({
          id: v.id,
          name: v.name,
          group: v.group,
          op: {
            engine: Number(v.op.engine) | 0,
            voiceType: Number(v.op.voiceType) | 0,
            style: Number(v.op.style) | 0,
            choir: Number(v.op.choir) | 0,
          },
        });
      }
    }
    if (out.length) return out;
  }
  return FALLBACK_VOICES.map(([id, name, group, engine, voiceType, style, choir]) => ({
    id, name, group, op: { engine, voiceType, style, choir },
  }));
}

/** Route the 107 drum kits (library.json `kits`).
 * @param {{ id: string, group?: string }} it */
function kitTarget(it) {
  const slug = it.id.replace(/^kits:/, '');
  if (it.group === 'Drum machine') {
    if (slug.includes('boom')) return 'boom-machine';
    if (slug.includes('club')) return 'club-machine';
    if (slug.includes('mayfly')) return 'mayfly-machine';
    if (slug.includes('sideboard') || slug === 'organ-loft-kit') return 'sideboard-machine';
    if (slug.includes('jacquard') || slug === 'wooden-loom-kit') return 'jacquard-machine';
    if (slug.includes('glass')) return 'glass-machine';
    if (slug.includes('crate')) return 'crate-machine';
    if (slug.includes('cascade') || slug === 'dry-falls-kit') return 'cascade-machine';
    return 'boom-machine';
  }
  if (it.group === 'Chip kit') return 'chip-drum-kit';
  if (it.group === 'Electronic kit') return /twelve-bit|lo-fi/.test(slug) ? 'lofi-drum-kit' : 'electronic-kit';
  if (it.group === 'Acoustic kit') {
    if (/jazz|brush/.test(slug)) return 'jazz-drum-kit';
    if (/room/.test(slug)) return 'room-drum-kit';
    return 'standard-drum-kit';
  }
  if (it.group === 'Percussion kit') {
    if (/tabla|pakhawaj|mridangam|dhol/.test(slug)) return 'tabla-and-indian-drums';
    if (/kendang|janggu/.test(slug)) return 'taiko-and-kendang';
    if (/clap|tap/.test(slug)) return 'claps-snaps-and-taps';
    if (/washboard/.test(slug)) return 'scrapers-and-shakers';
    return 'percussion-kits';
  }
  return 'standard-drum-kit';
}

/** Route every playable Room thing (from S88TableThings) to its single Entry ID.
 * @type {Record<string, string>} */
const ROOM_TARGET = {
  // Core acoustic Room bodies & variants
  'piano': 'grand-piano', 'open-piano': 'grand-piano', 'upright-piano': 'upright-piano', 'electric-grand': 'electric-grand',
  'tine-piano': 'tine-piano', 'reed-piano': 'reed-piano', 'harpsichord': 'harpsichord', 'clav': 'clav', 'clavkeys': 'clav',
  'the-drop': 'prepared-piano', 'robot': 'prepared-piano',
  'nylon-guitar': 'nylon-guitar', 'guitar': 'nylon-guitar', 'steel-guitar': 'steel-guitar', 'twelve-string': 'twelve-string-guitar',
  'electric-guitar': 'clean-electric-guitar', 'overdriven-guitar': 'driven-electric-guitar',
  'ukulele': 'ukulele', 'banjo': 'banjo', 'mandolin': 'mandolin', 'sitar': 'sitar', 'oud': 'oud', 'shamisen': 'shamisen',
  'harp': 'harp', 'pedal-harp': 'harp', 'koto': 'koto', 'dulcimer': 'dulcimer',
  'upright-bass': 'upright-bass', 'finger-bass': 'finger-bass', 'fretless-bass': 'fretless-bass',
  'violin': 'violin', 'viola': 'viola', 'cello': 'cello', 'bowed-cello': 'cello', 'plucked-cello': 'cello',
  'double-bass': 'double-bass', 'bass-viol': 'bass-viol', 'fiddle': 'fiddle', 'erhu': 'erhu', 'sarangi': 'sarangi',
  'flute': 'flute', 'piccolo': 'piccolo', 'recorder': 'recorder', 'pan-pipes': 'pan-flute', 'shakuhachi': 'shakuhachi',
  'whistle': 'tin-whistle', 'ocarina': 'ocarina', 'blown-bottle': 'blown-bottle',
  'clarinet': 'clarinet', 'bass-clarinet': 'bass-clarinet', 'oboe': 'oboe', 'english-horn': 'english-horn',
  'bassoon': 'bassoon', 'contrabassoon': 'bassoon', 'shehnai': 'shehnai', 'bagpipe': 'bagpipe',
  'soprano-sax': 'soprano-sax', 'alto-sax': 'alto-sax', 'saxophone': 'alto-sax', 'tenor-sax': 'tenor-sax', 'baritone-sax': 'baritone-sax',
  'trumpet': 'trumpet', 'muted-trumpet': 'trumpet', 'flugelhorn': 'flugelhorn', 'cornett': 'cornett', 'bagpipe-trumpet': 'bagpipe-trumpet',
  'horn': 'french-horn', 'trombone': 'trombone', 'tenor-trombone': 'trombone', 'tuba': 'tuba',
  'pipe-organ': 'pipe-organ', 'harmonium': 'harmonium', 'tonewheel-organ': 'tonewheel-organ',
  'accordion': 'accordion', 'bandoneon': 'bandoneon', 'harmonica': 'harmonica', 'airbed': 'airbed',
  'marimba': 'marimba', 'steel-marimba': 'marimba', 'vibraphone': 'vibraphone', 'concert-vibraphone': 'vibraphone',
  'xylophone': 'xylophone', 'glockenspiel': 'glockenspiel', 'steel-pan': 'steel-pan', 'saron': 'gamelan-bars', 'woodblock': 'woodblock-and-log-drum',
  'tubular-bells': 'tubular-bells', 'chimes': 'tubular-bells', 'crotales': 'church-and-hand-bells', 'agogo': 'church-and-hand-bells',
  'gong': 'gong', 'gong-ageng': 'gong', 'plate': 'struck-plates-and-tongues', 'paired-disc': 'struck-plates-and-tongues', 'tongues': 'struck-plates-and-tongues',
  'celesta': 'celesta', 'music-box': 'music-box', 'kalimba': 'kalimba',
  'kick': 'kick-drum', 'jazz-kick': 'kick-drum', 'room-kick': 'kick-drum',
  'snare': 'snare-drum', 'jazz-snare': 'snare-drum', 'room-snare': 'snare-drum', 'wood-hoop-snare': 'snare-drum', 'tapper': 'snare-drum',
  'floor-tom': 'toms-and-timpani', 'melodic-tom': 'toms-and-timpani',
  'closed-hat': 'hi-hats-and-cymbals', 'open-hat': 'hi-hats-and-cymbals', 'crash': 'hi-hats-and-cymbals', 'jazz-ride': 'hi-hats-and-cymbals',
  'tabla': 'tabla-and-indian-drums', 'mridangam': 'tabla-and-indian-drums', 'dhol': 'tabla-and-indian-drums',
  'taiko': 'taiko-and-kendang', 'kendang': 'taiko-and-kendang',
  'surdo': 'latin-and-brazilian-drums', 'timbales': 'latin-and-brazilian-drums', 'conga': 'latin-and-brazilian-drums', 'bongo': 'latin-and-brazilian-drums',
  'tambourine': 'scrapers-and-shakers', 'cowbell': 'scrapers-and-shakers', 'springdrum': 'spring-drum',
  'singer': 'solo-singer', 'baritone': 'solo-singer', 'giant': 'vocal-shouts-and-character', 'kettle': 'vocal-shouts-and-character',
  'choristers': 'choir', 'automaton': 'singing-automaton',
  'bird': 'birds-and-creatures', 'conch': 'water-and-weather', 'helicopter': 'engines-and-trains', 'telephone': 'industrial-and-telephone',
  'orchestra-box': 'orchestra-and-impact-hits', 'blast-barrel': 'orchestra-and-impact-hits',
  'applause-hands': 'human-and-contact-noises', 'fret-hand': 'human-and-contact-noises', 'breath-mouth': 'human-and-contact-noises',
  'pipes': 'singing-pipes', 'ball': 'trapped-ball',
  'pane': 'optical-glass', 'prism': 'optical-glass', 'lens': 'optical-glass', 'mirror': 'optical-glass', 'glasswheel': 'optical-glass', 'kaleidoscope': 'optical-glass',
};

// Playable Room IDs from stand.js (extra non-instrument/singer shelf entries that are playable by keys)
const ROOM_EXTRA_PLAYED = new Set([
  'piano', 'clavkeys', 'trumpet', 'flugelhorn', 'cornett', 'trombone', 'horn', 'tuba', 'bagpipe-trumpet',
  'clarinet', 'saxophone', 'cello', 'guitar', 'snare', 'kick', 'marimba', 'vibraphone', 'harp', 'gong',
  'chimes', 'tongues', 'springdrum', 'pipes', 'plate', 'ball', 'airbed', 'pane', 'prism', 'lens',
  'mirror', 'glasswheel', 'kaleidoscope', 'automaton', 'robot',
]);

// ======================================================================= SAMPLE RECORDING BUCKETS (242 recordings -> Samples family)
/** @type {readonly [string, string, string, string, string][]} */
const SAMPLE_ENTRIES = [
  ['sample-pianos', 'sample-keys', 'Piano samples', 'Multi-sampled acoustic grand, upright, felt, and honky-tonk piano recordings.', 'sampled piano,piano recordings,grand,upright,felt,honky tonk'],
  ['sample-electric-keys', 'sample-keys', 'Electric piano and clav samples', 'Sampled tine, FM electric piano, harpsichord, and clav keyboard recordings.', 'sampled keys,ep recordings,harpsichord,clav'],
  ['sample-organs-reeds', 'sample-keys', 'Organ and accordion samples', 'Sampled drawbar, rock, church, reed organ, and accordion recordings.', 'sampled organ,accordion recordings,organ samples'],
  ['sample-mallets-bells', 'sample-percussion', 'Mallet and bell samples', 'Sampled bars, bells, steel drums and music boxes.', 'mallet,bell,marimba,balafon,celesta'],
  ['sample-harps', 'sample-strings', 'Harp and zither samples', 'Harp and dulcimer recordings.', 'harp,dulcimer,zither'],
  ['sample-free-reeds', 'sample-winds-brass', 'Harmonica samples', 'Free reeds played by breath.', 'harmonica,free reed'],
  ['sample-didgeridoo', 'sample-winds-brass', 'Didgeridoo samples', 'Lip-driven drone recordings.', 'didgeridoo,didge'],
  ['sample-timpani', 'sample-drums', 'Timpani samples', 'Orchestral kettledrum recordings.', 'timpani,kettledrum'],
  ['sample-orchestra-hits', 'sample-found', 'Orchestra hits', 'Short orchestral accents.', 'orchestra,hit'],
  ['sample-guitars', 'sample-strings', 'Guitar and plucked samples', 'Sampled nylon, steel, clean, jazz, distorted guitar, sitar, banjo, shamisen, koto, and mandolin recordings.', 'sampled guitar,plucked recordings,sitar,banjo,koto,mandolin'],
  ['sample-basses', 'sample-strings', 'Bass samples', 'Sampled upright, fingered, picked, fretless, slap, and synth bass recordings.', 'sampled bass,bass recordings,upright,slap,fretless'],
  ['sample-bowed-strings', 'sample-strings', 'Bowed string samples', 'Sampled string ensemble, solo violin, cello, fiddle, and pizzicato recordings.', 'sampled strings,violin,cello,fiddle,pizzicato'],
  ['sample-woodwinds', 'sample-winds-brass', 'Woodwind samples', 'Sampled saxophones, flute, clarinet, oboe, recorder, pan flute, and shakuhachi recordings.', 'sampled woodwind,sax,flute,clarinet,oboe,shakuhachi'],
  ['sample-brass', 'sample-winds-brass', 'Brass samples', 'Sampled trumpet, muted trumpet, trombone, tuba, French horn, brass section, and synth brass recordings.', 'sampled brass,trumpet,trombone,tuba,french horn'],
  ['sample-kicks', 'sample-drums', 'Kick drum samples', 'One-shot sampled kick drums across standard, room, power, electronic, boom, jazz, brush, and orchestral kits.', 'kick sample,bass drum hit,one shot kick,drum sample'],
  ['sample-snares', 'sample-drums', 'Snare and rim samples', 'One-shot sampled snare drums and rimshots across acoustic, jazz, brush, room, and electronic kits.', 'snare sample,rimshot hit,one shot snare,drum sample'],
  ['sample-hats-cymbals', 'sample-drums', 'Hi-hat and cymbal samples', 'One-shot sampled closed, pedal, and open hi-hats, crash cymbals, and ride cymbals.', 'hat sample,hihat,cymbal hit,crash,ride,drum sample'],
  ['sample-toms', 'sample-drums', 'Tom and frame drum samples', 'One-shot sampled low, mid, and high toms and frame drum hits across acoustic and electronic kits.', 'tom sample,frame drum,tom hit,drum sample'],
  ['sample-claps-aux', 'sample-drums', 'Clap, cowbell, and tambourine hits', 'One-shot sampled claps, cowbells, and tambourines from studio, jazz, orchestral, and electronic kits.', 'clap sample,cowbell hit,tambourine hit,drum sample'],
  ['sample-hand-drums', 'sample-percussion', 'Hand drum samples', 'Sampled conga, quinto, tumba, bongo, cajon, darbuka, and log drum percussion recordings.', 'conga,bongo,cajon,darbuka,log drum,hand drum sample'],
  ['sample-metal-wood-perc', 'sample-percussion', 'Metal, wood, and shaker samples', 'Sampled claves, woodblock, agogo, triangle, guiro, shaker, cabasa, bell tree, vibraslap, and finger cymbals.', 'claves,shaker,cabasa,triangle,guiro,vibraslap,finger cymbals,percussion sample'],
  ['sample-vocals', 'sample-voices-synths', 'Vocal samples', 'Sampled choir aah and voice ooh vocal recordings.', 'vocal sample,choir recording,voice aah,voice ooh'],
  ['sample-synths', 'sample-voices-synths', 'Synth samples', 'Sampled saw and square leads, warm and halo pads, fantasia, bowed glass, space voice, and synth strings.', 'synth sample,pad recording,lead sample,fantasia,bowed glass'],
  ['sample-field-nature', 'sample-found', 'Nature and acoustic field samples', 'Field and acoustic recordings of seashore, birds, ocean drum, wind chimes, and bowed metal.', 'field recording,seashore,birds,wind chimes,bowed metal,nature sample,found sound'],
  ['sample-crates', 'sample-found', 'Crate recordings', 'Short twelve-bit recordings for Milk Crate: drums, basses, stabs, phrases and a bar to cut up.', 'crate,sampler,stab,break,phrase,twelve bit,one shot'],
  ['sample-fx-objects', 'sample-found', 'Mechanical and object samples', 'Found-sound recordings of fret noise, breath, telephone, helicopter, applause, siren, anvil, gong, and brake drum.', 'found sound,foley,anvil,brake drum,slapstick,flexatone,ratchet,siren,fx sample'],
];

/** Route a recording item (using its samples.json cat and name) to one of SAMPLE_ENTRIES.
 * @param {string} cat @param {string} name */
function sampleTarget(cat, name) {
  const n = name.toLowerCase();
  if (/^(harp|dulcimer)$/.test(n)) return 'sample-harps';
  if (n === 'harmonica') return 'sample-free-reeds';
  if (/didg/.test(n)) return 'sample-didgeridoo';
  if (cat === 'CRATE') return 'sample-crates';
  if (n === 'wine glass') return 'sample-fx-objects';
  if (n === 'timpani') return 'sample-timpani';
  if (n === 'orch hit') return 'sample-orchestra-hits';
  if (cat === 'PIANO') return 'sample-pianos';
  if (cat === 'KEYS') {
    if (/ep|harpsichord|clav/.test(n)) return 'sample-electric-keys';
    if (/organ|accordion/.test(n)) return 'sample-organs-reeds';
    return 'sample-mallets-bells';
  }
  if (cat === 'GUITAR') return 'sample-guitars';
  if (cat === 'BASS') return 'sample-basses';
  if (cat === 'STRINGS') return 'sample-bowed-strings';
  if (cat === 'WIND') return 'sample-woodwinds';
  if (cat === 'BRASS') return 'sample-brass';
  if (cat === 'VOX') return 'sample-vocals';
  if (cat === 'SYNTH') return 'sample-synths';
  if (cat === 'DRUM') {
    if (/\bkick\b/.test(n)) return 'sample-kicks';
    if (/\b(snare|rim)\b/.test(n)) return 'sample-snares';
    if (/\b(hat|crash|ride|cymbal)\b/.test(n)) return 'sample-hats-cymbals';
    if (/\b(tom|frame drum)\b/.test(n)) return 'sample-toms';
    return 'sample-claps-aux';
  }
  if (cat === 'PERC') {
    return /conga|quinto|tumba|bongo|cajon|darbuka|log drum/.test(n) ? 'sample-hand-drums' : 'sample-metal-wood-perc';
  }
  // FOUND
  return /seashore|birds|ocean drum|wind chimes|bowed metal|didge/.test(n) ? 'sample-field-nature' : 'sample-fx-objects';
}

// ======================================================================= WAVE CUBE METADATA (15 groups from library.json)
/** @type {Record<string, string>} */
const WAVE_GROUP_WORDS = {
  Analog: 'analog wave,saw,square,pulse,sync,morphing cube,3d wavetable',
  Organ: 'organ wave,drawbar,tonewheel,pipe cube,3d wavetable',
  Piano: 'piano wave,keys cube,tine,clav,3d wavetable',
  Vowels: 'vowel wave,formant cube,choir,voice morph,3d wavetable',
  Digital: 'digital wave,spectral cube,additive,phase,3d wavetable',
  FM: 'fm wave,metallic cube,bells,ratios,3d wavetable',
  Harmonics: 'harmonic wave,overtones,partials cube,3d wavetable',
  Noise: 'noise wave,texture cube,grit,breath,3d wavetable',
  Guitar: 'guitar wave,plucked cube,strings,3d wavetable',
  Bass: 'bass wave,sub cube,low wavetable,3d wavetable',
  Winds: 'woodwind wave,flute,reed cube,3d wavetable',
  Brass: 'brass wave,horn,trumpet cube,3d wavetable',
  Strings: 'string wave,bowed cube,ensemble,3d wavetable',
  Bells: 'bell wave,mallet,chime cube,3d wavetable',
  Recordings: 'recorded wave,sampled cube,resynthesized,3d wavetable',
};

// ======================================================================= TEXT NORMALIZATION & FAST TYPO MATCHING
/** Fold accents, lowercase, and collapse punctuation into single ASCII spaces.
 * @param {string} s */
function norm(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Split normalized text into unique non-empty tokens.
 * @param {string} s */
function tokensOf(s) {
  const n = norm(s);
  return n ? n.split(' ') : [];
}

/** Zero-allocation Damerau-Levenshtein distance <= 1 check (insert, delete, substitute, adjacent swap).
 * @param {string} a @param {string} b */
function edit1(a, b) {
  const la = a.length, lb = b.length, diff = la - lb;
  if (diff > 1 || diff < -1) return false;
  if (a === b) return true;
  if (diff === 0) {
    let i = 0;
    while (i < la && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    // Adjacent transposition?
    if (i + 1 < la && a.charCodeAt(i) === b.charCodeAt(i + 1) && a.charCodeAt(i + 1) === b.charCodeAt(i)) {
      i += 2;
      while (i < la && a.charCodeAt(i) === b.charCodeAt(i)) i++;
      return i === la;
    }
    // Single substitution?
    i++;
    while (i < la && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    return i === la;
  }
  const s = la < lb ? a : b, l = la < lb ? b : a;
  let i = 0, j = 0;
  while (i < s.length && s.charCodeAt(i) === l.charCodeAt(j)) { i++; j++; }
  j++;
  while (i < s.length && s.charCodeAt(i) === l.charCodeAt(j)) { i++; j++; }
  return i === s.length;
}

// ======================================================================= INTERNAL STATE
/** @typedef {{
 *   entry: InstrumentEntry,
 *   normName: string,
 *   nameToks: string[],
 *   wordPhrases: string[],
 *   wordToks: string[],
 *   famToks: string[],
 *   kindToks: string[],
 *   fromToks: string[],
 *   aboutToks: string[],
 *   soundNorms: string[],
 *   soundToks: [string, number][],
 *   gm1: Map<number, number>,
 *   gm0: Map<number, number>,
 *   isSample: boolean,
 * }} IndexedEntry */

/** @type {Promise<void> | null} */
let readyPromise = null;
let loaded = false;
/** @type {InstrumentEntry[]} */
let baseEntries = [];
/** @type {Map<string, string>} */
let rackHeadToEntry = new Map();
/** @type {Map<string, { entryId: string, sound: number }>} */
let forLookup = new Map();
/** @type {Map<string, string>} */
let soundSigToEntry = new Map();
/** @type {string} */
let userSig = '';
/** @type {InstrumentEntry[]} */
let activeEntries = [];
/** @type {Map<string, InstrumentEntry>} */
let activeById = new Map();
/** @type {IndexedEntry[]} */
let searchIndex = [];
/** @type {Map<string, [number, number, number][]>} */
let exactPostings = new Map();
/** @type {Map<number, [number, number, number][]>} */
let gmPostings = new Map();
/** @type {string[]} */
let vocabList = [];

/** Fetch a JSON asset via S88L when available, else global fetch.
 * @param {string} rel
 * @returns {Promise<unknown>} */
async function loadJson(rel) {
  if (root.S88L && typeof root.S88L.fetchJSON === 'function') {
    const data = await root.S88L.fetchJSON(rel);
    if (data != null) return data;
  }
  const res = await root.fetch(rel);
  if (!res.ok) throw new Error('Failed to load ' + rel + ': ' + res.status);
  return res.json();
}

/** Construct an InstrumentEntry object (property keys kept indirect of literal strings for l10n-scan cleanliness).
 * @param {string} id @param {string} family @param {string} kind @param {string} name
 * @param {string} aboutText @param {string[]} wordList @param {string | null} picture @param {string | null} from
 * @returns {InstrumentEntry} */
function makeEntry(id, family, kind, name, aboutText, wordList, picture, from) {
  /** @type {InstrumentEntry} */
  const e = { id, family, kind, name, about: aboutText, words: wordList,
    picture: root.S88InstrumentPhotos?.includes(id) ? 'kit/shelf/inst-' + id + '.webp' : picture, sounds: [] };
  if (from) e.from = from;
  return e;
}

/** Construct an InstrumentSound object.
 * @param {string} name @param {string} ref @param {string} aboutText
 * @returns {InstrumentSound} */
function makeSound(name, ref, aboutText) {
  return { name, for: ref, about: aboutText };
}

/** Parse comma-separated words list cleanly.
 * @param {string} csv */
function splitWords(csv) {
  return csv ? csv.split(',').map(w => w.trim()).filter(Boolean) : [];
}

/** @typedef {{ id: string, kind: string, name: string, family?: string, group?: string, ref?: string | number, about?: string, tags?: string[] }} LibItemRec */
/** @typedef {{ id: string, title?: string, design?: string, about?: string, cabinet?: string }} RackItemRec */
/** @typedef {{ group?: string, name?: string, cat?: string }} SampleItemRec */

/** Build the complete factory catalog from library.json, racks.json, samples.json, and already-loaded metadata globals.
 * @param {{ items?: LibItemRec[] }} lib
 * @param {{ racks?: RackItemRec[] }} racksDoc
 * @param {SampleItemRec[]} sampleList */
function buildBase(lib, racksDoc, sampleList) {
  /** @type {InstrumentEntry[]} */
  const list = [];
  /** @type {Map<string, InstrumentEntry>} */
  const byId = new Map();
  rackHeadToEntry = new Map();
  soundSigToEntry = new Map();

  /** @param {InstrumentEntry} e @returns {InstrumentEntry} */
  const reg = e => {
    const existing = byId.get(e.id);
    if (existing) return existing;
    byId.set(e.id, e);
    list.push(e);
    return e;
  };

  // 1. Register core hand-made entries
  for (const [id, family, kind, name, aboutText, wordsCsv, pic, from] of META_ROWS) {
    reg(makeEntry(id, family, kind, name, aboutText, splitWords(wordsCsv), pic, from));
  }

  // 2. Register song studios (non-acid; acid is already registered in META_ROWS)
  const hostStudios = root.S88Hosts && typeof root.S88Hosts.list === 'function' ? root.S88Hosts.list() : [];
  /** @type {Map<string, { title?: string, about?: string }>} */
  const hostMap = new Map();
  for (const h of hostStudios) if (h && h.id) hostMap.set(h.id, h);
  for (const [studioId, entryId, family, kind, name, wordsCsv, pic] of STUDIO_DEFS) {
    const h = hostMap.get(studioId);
    const e = byId.get(entryId) || reg(makeEntry(entryId, family, kind, name, (h && h.about) || (name + ' song studio.'), splitWords(wordsCsv), pic, null));
    e.sounds.push(makeSound(name, 'studio:' + studioId, (h && h.about) || (name + ' song studio.')));
  }

  // 3. Register all 58 rack heads from racks.json and group all 568 racks by head
  /** @type {RackItemRec[]} */
  const racks = (racksDoc && Array.isArray(racksDoc.racks)) ? racksDoc.racks : [];
  /** @type {Map<string, RackItemRec[]>} */
  const rackGroups = new Map();
  for (const r of racks) {
    const head = r.cabinet || r.id;
    let g = rackGroups.get(head);
    if (!g) { g = []; rackGroups.set(head, g); }
    g.push(r);
  }
  for (const [head, items] of rackGroups) {
    const main = items.find(x => x.id === head) || items[0];
    if (!main) continue;
    const over = RACK_HOME[head];
    const entryId = over ? over[0] : 'rack-' + head;
    const family = over ? over[1] : 'synths';
    const kind = over ? over[2] : 'character-racks';
    const name = (over && over[3]) || main.title || head;
    const extraWords = over && over[4] ? splitWords(over[4]) : ['synth rack', 'modular', 'hardware synth'];
    const pic = 'kit/shelf/rack-' + head + '.webp';
    const aboutText = main.about || (name + ' synthesizer rack.');
    const e = byId.get(entryId) || reg(makeEntry(entryId, family, kind, name, aboutText, extraWords, pic, null));
    rackHeadToEntry.set(head, e.id);
    const ordered = [main].concat(items.filter(x => x !== main));
    for (const r of ordered) {
      e.sounds.push(makeSound(r.title || r.id, 'racks:' + r.id, r.about || aboutText));
    }
  }

  // 4. Register wave-cube entries dynamically from library.json `waves` (all 93 cubes)
  /** @type {LibItemRec[]} */
  const libItems = (lib && Array.isArray(lib.items)) ? lib.items : [];
  const waveItems = libItems.filter(x => x.kind === 'waves');
  /** @type {Map<string, LibItemRec[]>} */
  const waveGroups = new Map();
  for (const w of waveItems) {
    const gName = w.group || 'Analog';
    let g = waveGroups.get(gName);
    if (!g) { g = []; waveGroups.set(gName, g); }
    g.push(w);
  }
  for (const [gName, items] of waveGroups) {
    const slug = gName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = 'wave-cube-' + slug;
    const label = msg('inst-wave-cube', { group: gName });
    const aboutText = 'Three-dimensional morphing wavetable cubes in the ' + gName.toLowerCase() + ' collection.';
    const extraWords = splitWords(WAVE_GROUP_WORDS[gName] || 'wave cube,wavetable,morphing synth');
    const e = reg(makeEntry(id, 'synths', 'wave-cubes', label, aboutText, extraWords, null, null));
    for (const w of items) {
      e.sounds.push(makeSound(w.name, w.id, w.about || aboutText));
    }
  }

  // 5. Register Sample recording entries (all recordings)
  for (const [id, kind, name, aboutText, wordsCsv] of SAMPLE_ENTRIES) {
    reg(makeEntry(id, 'samples', kind, name, aboutText, splitWords(wordsCsv), null, null));
  }

  // 6. Gather all 544 patches (includes all 77 InstrumentKit declared instruments)
  for (const it of libItems) {
    if (it.kind !== 'patches') continue;
    const target = byId.get(patchTarget(it)) || byId.get('analog-lead');
    if (target) target.sounds.push(makeSound(it.name, it.id, it.about || target.about));
  }

  // 7. Gather all 107 kits (includes all 72 kits across the 7 drum machines)
  for (const it of libItems) {
    if (it.kind !== 'kits') continue;
    const target = byId.get(kitTarget(it)) || byId.get('standard-drum-kit');
    if (target) target.sounds.push(makeSound(it.name, it.id, it.about || target.about));
  }

  // Each lab starts from its own controls, independent of the instrument used to demonstrate them.
  for (const [id, family, kind] of /** @type {const} */ ([
    ['analog', 'synths', 'synth-labs'], ['fm', 'synths', 'synth-labs'],
    ['cubic', 'synths', 'wave-cubes'], ['rack', 'synths', 'modular-cabinets'],
    ['drums', 'drums', 'drum-machines'], ['sampler', 'samples', 'samplers'],
    ['voice', 'voices', 'solo-voices'],
  ])) {
    const label = fromKey('family-lab-name-' + id);
    const voice = id === 'voice';
    const about = voice ? msg('inst-lab-voice-about') : label;
    const words = voice ? [id, label, ...splitWords(msg('inst-lab-voice-words'))] : [id, label];
    const picture = voice ? 'kit/shelf/preset-night-watch.webp' : null;
    const entry = reg(makeEntry('lab-' + id, family, kind, label, about, words, picture, null));
    entry.sounds.push(makeSound(label, 'family:' + id, about));
  }

  // 9. Gather all 128 GM programs + GM Drum Kit (program 128)
  for (const it of libItems) {
    if (it.kind !== 'gm') continue;
    const prog1 = Number(it.ref) | 0;
    const targetId = GM_TARGETS[prog1 - 1] || 'analog-lead';
    const target = byId.get(targetId);
    if (target) {
      const label = msg('inst-gm-program', { number: prog1, name: it.name });
      target.sounds.push({ ...makeSound(label, it.id, it.about || label), program: prog1 });
    }
  }
  const stdKit = byId.get('standard-drum-kit');
  if (stdKit) {
    stdKit.sounds.push(makeSound('GM Drum Kit', 'gm:drums', 'General MIDI 47-zone percussion drum kit.'));
  }

  // 10. Gather all 41 Drones (36 from library.json + 5 extra from S88DroneVoices.PRESETS)
  const droneLab = byId.get('drone-lab');
  if (droneLab) {
    /** @type {Set<string>} */
    const seenDrone = new Set();
    for (const it of libItems) {
      if (it.kind !== 'drones') continue;
      const ref = String(it.ref || it.id.replace(/^drones:/, ''));
      seenDrone.add(ref);
      droneLab.sounds.push(makeSound(it.name, it.id, it.about || droneLab.about));
    }
    const coreDrones = root.S88DroneVoices && Array.isArray(root.S88DroneVoices.PRESETS) ? root.S88DroneVoices.PRESETS : [];
    for (const d of coreDrones) {
      if (!d || !d.id || seenDrone.has(d.id)) continue;
      seenDrone.add(d.id);
      droneLab.sounds.push(makeSound(d.name || d.id, 'drones:' + d.id, d.about || 'Drone Lab preset.'));
    }
  }

  // 11. Gather all 13 Voice engines (S88SoundKinds.VOICES)
  for (const v of voiceEngineList()) {
    const target = byId.get(VOICE_TARGET[v.id] || 'solo-singer');
    if (target) target.sounds.push(makeSound(v.name, v.id, v.group + ' voice synthesis engine.'));
  }

  // 12. Gather all five Surreal hybrids
  for (const [hid, targetId, label, aboutText] of HYBRID_DEFS) {
    const target = byId.get(targetId);
    if (target) target.sounds.push(makeSound(label, 'hybrid:' + hid, aboutText));
  }

  // 13. Gather all 242 sample recordings (using samples.json categories)
  /** @type {Map<string, string>} */
  const catByRef = new Map();
  for (const s of sampleList || []) {
    if (s) catByRef.set(String(s.group || s.name || ''), String(s.cat || ''));
  }
  for (const it of libItems) {
    if (it.kind !== 'recordings') continue;
    const cat = catByRef.get(String(it.ref || '')) || '';
    const target = byId.get(sampleTarget(cat, it.name));
    if (target) target.sounds.push(makeSound(it.name, it.id, it.about || target.about));
  }

  // 14. Gather all playable Room things (from S88TableThings)
  const things = Array.isArray(root.S88TableThings) ? root.S88TableThings : [];
  for (const th of things) {
    if (!th || !th.id) continue;
    const playable = ROOM_EXTRA_PLAYED.has(th.id) || th.shelf === 'singers' || !!th.keys;
    if (!playable) continue;
    const gm0 = Array.isArray(th.gm) && typeof th.gm[0] === 'number' ? GM_TARGETS[th.gm[0]] : undefined;
    const targetId = ROOM_TARGET[th.id] || gm0 || 'singing-pipes';
    const target = byId.get(targetId);
    if (target) {
      if (typeof th.sounds === 'string' && th.sounds && !soundSigToEntry.has(th.sounds)) {
        soundSigToEntry.set(th.sounds, target.id);
      }
      const titleKey = 'tablething-' + th.id + '-title';
      const aboutKey = 'tablething-' + th.id + '-about';
      const rawTitle = fromKey(titleKey);
      const title = rawTitle && rawTitle !== titleKey ? rawTitle : th.id.replace(/-/g, ' ');
      const rawAbout = fromKey(aboutKey);
      const aboutText = rawAbout && rawAbout !== aboutKey ? rawAbout : ('Playable Room body: ' + title + '.');
      target.sounds.push(makeSound(title + ' (Room)', 'room:' + th.id, aboutText));
    }
  }

  // Put model/primary sounds before sampled/GM/room variants so sound 0 is the signature voice
  for (const e of list) {
    e.sounds.sort((a, b) => soundRank(a.for, e.id) - soundRank(b.for, e.id));
  }

  baseEntries = list;
}

/** Ordering priority inside an entry's sounds[] so the signature sound sits at index 0.
 * @param {string} ref @param {string} entryId */
function soundRank(ref, entryId) {
  if (ref === 'patches:' + entryId + '-model') return 0;
  if (ref === 'patches:' + entryId) return 0;
  if (ref.startsWith('kits:') && ref.endsWith('-machine-kit')) return 0;
  if (ref.startsWith('racks:')) return 0;
  if (ref.startsWith('studio:')) return 1;
  if (ref.startsWith('patches:') && ref.endsWith('-model')) return 1;
  if (ref.startsWith('patches:')) return 2;
  if (ref.startsWith('kits:')) return 2;
  if (ref.startsWith('waves:')) return 2;
  if (ref.startsWith('voices:')) return 3;
  if (ref.startsWith('hybrid:')) return 3;
  if (ref.startsWith('drones:')) return 4;
  if (ref.startsWith('gm:')) return 5;
  if (ref.startsWith('room:')) return 6;
  if (ref.startsWith('recordings:')) return 7;
  return 8;
}

// ======================================================================= PERSONAL SAVED SOUNDS MERGE & SEARCH INDEX
/** Compute a cheap signature of personal saved sounds so we only rebuild when user saves change. */
function currentUserSig() {
  const up = (root.S88L && root.S88L.user && Array.isArray(root.S88L.user.patches)) ? root.S88L.user.patches : [];
  const uk = (root.S88L && root.S88L.user && Array.isArray(root.S88L.user.kits)) ? root.S88L.user.kits : [];
  const ur = (root.S88Hosts && typeof root.S88Hosts.saved === 'function') ? root.S88Hosts.saved() : [];
  return up.map((/** @type {UserPreset} */ x) => x && x.name).join('\x1f')
    + '|' + uk.map((/** @type {UserPreset} */ x) => x && x.name).join('\x1f')
    + '|' + ur.map((/** @type {{ name?: string, of?: string }} */ x) => x && (x.name + ':' + (x.of || ''))).join('\x1f');
}

/** Rebuild activeEntries, activeById, forLookup, and searchIndex (called once after ready() and only if user saves change). */
function syncUserAndIndex() {
  if (!loaded) return;
  const sig = currentUserSig();
  if (sig === userSig && activeEntries.length) return;
  userSig = sig;

  /** @type {InstrumentEntry[]} */
  const entries = baseEntries.map(e => ({
    ...e,
    words: e.words.slice(),
    sounds: e.sounds.slice(),
  }));
  /** @type {Map<string, InstrumentEntry>} */
  const byId = new Map();
  for (const e of entries) byId.set(e.id, e);

  // Attach personal saved sounds
  const up = (root.S88L && root.S88L.user && Array.isArray(root.S88L.user.patches)) ? root.S88L.user.patches : [];
  const uk = (root.S88L && root.S88L.user && Array.isArray(root.S88L.user.kits)) ? root.S88L.user.kits : [];
  const ur = (root.S88Hosts && typeof root.S88Hosts.saved === 'function') ? root.S88Hosts.saved() : [];

  for (const p of up) {
    if (!p || !p.name) continue;
    const slug = 'mine-patch-' + norm(p.name).replace(/\s+/g, '-');
    const id = byId.has(slug) ? slug + '-' + entries.length : slug;
    const e = makeEntry(id, 'samples', 'saved-sounds', p.name, msg('inst-user-patch-about'), ['saved', 'user', 'my sound', 'custom'], null, null);
    e.sounds.push(makeSound(p.name, 'mine:patch:' + p.name, msg('inst-user-patch-about')));
    byId.set(e.id, e);
    entries.push(e);
  }
  for (const k of uk) {
    if (!k || !k.name) continue;
    const slug = 'mine-kit-' + norm(k.name).replace(/\s+/g, '-');
    const id = byId.has(slug) ? slug + '-' + entries.length : slug;
    const e = makeEntry(id, 'samples', 'saved-sounds', k.name, msg('inst-user-kit-about'), ['saved', 'user', 'my kit', 'drum kit', 'custom'], null, null);
    e.sounds.push(makeSound(k.name, 'mine:kit:' + k.name, msg('inst-user-kit-about')));
    byId.set(e.id, e);
    entries.push(e);
  }
  for (const r of ur) {
    if (!r || !r.name) continue;
    const parentId = r.of ? (rackHeadToEntry.get(r.of) || byId.get(r.of)?.id || (r.of === 'drone' ? 'drone-lab' : r.of === 'builder' ? 'rack-machine-builder' : r.of === 's85' ? 'rack-stellate-85' : '')) : '';
    const parent = parentId ? byId.get(parentId) : null;
    if (parent) {
      parent.sounds.push(makeSound(r.name, 'mine:rack:' + r.name, msg('inst-user-rack-about')));
    } else {
      const slug = 'mine-rack-' + norm(r.name).replace(/\s+/g, '-');
      const id = byId.has(slug) ? slug + '-' + entries.length : slug;
      const e = makeEntry(id, 'samples', 'saved-sounds', r.name, msg('inst-user-rack-about'), ['saved', 'user', 'my rack', 'custom'], null, null);
      e.sounds.push(makeSound(r.name, 'mine:rack:' + r.name, msg('inst-user-rack-about')));
      byId.set(e.id, e);
      entries.push(e);
    }
  }

  // Build reverse lookup for `for` strings and precompute fast search index
  /** @type {Map<string, { entryId: string, sound: number }>} */
  const rev = new Map();
  /** @type {Map<string, string>} */
  const famNames = new Map();
  /** @type {Map<string, string>} */
  const kindNames = new Map();
  for (const [fid, fLabel, , , kinds] of FAMILY_DEFS) {
    famNames.set(fid, fLabel());
    for (const [kid, kLabel] of kinds) kindNames.set(fid + ':' + kid, kLabel());
  }

  /** @type {IndexedEntry[]} */
  const idx = [];
  for (const e of entries) {
    /** @type {string[]} */
    const soundNorms = [];
    /** @type {Map<string, number>} */
    const soundTokMap = new Map();
    /** @type {Map<number, number>} */
    const gm1 = new Map();
    /** @type {Map<number, number>} */
    const gm0 = new Map();

    for (let si = 0; si < e.sounds.length; si++) {
      const s = e.sounds[si];
      if (!s) continue;
      rev.set(s.for, { entryId: e.id, sound: si });
      const sn = norm(s.name);
      soundNorms.push(sn);
      if (sn) {
        for (const w of sn.split(' ')) {
          if (w && !soundTokMap.has(w)) soundTokMap.set(w, si);
        }
      }
      if (s.for.startsWith('gm:')) {
        const p1 = s.program;
        if (p1) {
          if (!gm1.has(p1)) gm1.set(p1, si);
          if (!gm0.has(p1 - 1)) gm0.set(p1 - 1, si);
        } else if (s.for === 'gm:drums') {
          if (!gm0.has(128)) gm0.set(128, si);
        }
      }
    }

    const wordPhrases = e.words.map(norm).filter(Boolean);
    /** @type {Set<string>} */
    const wTokSet = new Set();
    for (const p of wordPhrases) for (const tk of p.split(' ')) if (tk) wTokSet.add(tk);

    idx.push({
      entry: e,
      normName: norm(e.name),
      nameToks: tokensOf(e.name),
      wordPhrases,
      wordToks: Array.from(wTokSet),
      famToks: tokensOf(famNames.get(e.family) || e.family),
      kindToks: tokensOf(kindNames.get(e.family + ':' + e.kind) || e.kind),
      fromToks: tokensOf(e.from || ''),
      aboutToks: tokensOf(e.about),
      soundNorms,
      soundToks: Array.from(soundTokMap.entries()),
      gm1,
      gm0,
      isSample: e.family === 'samples' && e.kind !== 'saved-sounds',
    });
  }

  activeEntries = entries;
  activeById = byId;
  forLookup = rev;
  searchIndex = idx;

  // Build inverted index (token -> [rowIndex, bestScore, soundIndex][]) for sub-millisecond search
  /** @type {Map<string, [number, number, number][]>} */
  const postings = new Map();
  /** @type {Map<number, [number, number, number][]>} */
  const gmMap = new Map();

  for (let ri = 0; ri < idx.length; ri++) {
    const row = idx[ri];
    if (!row) continue;
    /** @type {Map<string, [number, number]>} */
    const bestForRow = new Map();
    /** @param {string} w @param {number} sc @param {number} si */
    const addW = (w, sc, si) => {
      if (!w) return;
      const prev = bestForRow.get(w);
      if (!prev || sc > prev[0] || (sc === prev[0] && prev[1] < 0 && si >= 0)) {
        bestForRow.set(w, [sc, si >= 0 ? si : (prev ? prev[1] : -1)]);
      }
    };
    for (let i = 0; i < row.nameToks.length; i++) {
      const w = row.nameToks[i];
      if (w) addW(w, i === 0 ? 140 : 128, -1);
    }
    for (const w of row.wordToks) addW(w, 112, -1);
    for (const [w, si] of row.soundToks) addW(w, 90, si);
    for (const w of row.fromToks) addW(w, 82, -1);
    for (const w of row.kindToks) addW(w, 68, -1);
    for (const w of row.famToks) addW(w, 58, -1);
    for (const w of row.aboutToks) addW(w, 42, -1);

    for (const [w, [sc, si]] of bestForRow) {
      let arr = postings.get(w);
      if (!arr) { arr = []; postings.set(w, arr); }
      arr.push([ri, sc, si]);
    }
    for (const [num, si] of row.gm1) {
      let arr = gmMap.get(num);
      if (!arr) { arr = []; gmMap.set(num, arr); }
      arr.push([ri, 115, si]);
    }
    for (const [num, si] of row.gm0) {
      if (row.gm1.has(num)) continue;
      let arr = gmMap.get(num);
      if (!arr) { arr = []; gmMap.set(num, arr); }
      arr.push([ri, 95, si]);
    }
  }
  exactPostings = postings;
  gmPostings = gmMap;
  vocabList = Array.from(postings.keys());
}

// ======================================================================= PUBLIC API
/** Lazily load only the metadata JSONs needed (library.json, racks.json, samples.json). */
function ready() {
  if (loaded) {
    syncUserAndIndex();
    return Promise.resolve();
  }
  if (readyPromise) return readyPromise;
  readyPromise = Promise.all([
    loadJson('presets/library.json'),
    loadJson('spl/racks.json'),
    root.S88 && Array.isArray(root.S88.samples) && root.S88.samples.length ? Promise.resolve(root.S88.samples) : loadJson('samples.json'),
  ]).then(([libRaw, racksRaw, sampleRaw]) => {
    const lib = (libRaw && typeof libRaw === 'object') ? libRaw : {};
    const racksDoc = (racksRaw && typeof racksRaw === 'object') ? racksRaw : {};
    const sampleList = Array.isArray(sampleRaw) ? sampleRaw : [];
    buildBase(lib, racksDoc, sampleList);
    loaded = true;
    syncUserAndIndex();
  }).catch(err => {
    readyPromise = null;
    throw err;
  });
  return readyPromise;
}

/** All 13 families in canonical order, each with its kinds and entries.
 * @returns {InstrumentFamily[]} */
function families() {
  if (!loaded) return [];
  syncUserAndIndex();
  /** @type {Map<string, InstrumentEntry[]>} */
  const bucket = new Map();
  for (const e of activeEntries) {
    const key = e.family + ':' + e.kind;
    let arr = bucket.get(key);
    if (!arr) { arr = []; bucket.set(key, arr); }
    arr.push(e);
  }
  return FAMILY_DEFS.map(([fid, fName, color, picture, kindDefs]) => {
    /** @type {InstrumentKindGroup[]} */
    const kinds = [];
    for (const [kid, kName] of kindDefs) {
      const entries = bucket.get(fid + ':' + kid) || [];
      if (!entries.length && kid === 'saved-sounds') continue;
      kinds.push({ id: kid, name: kName(), entries });
    }
    return { id: fid, name: fName(), color, picture, kinds };
  });
}

/** Flat list of every instrument entry.
 * @returns {InstrumentEntry[]} */
function all() {
  if (!loaded) return [];
  syncUserAndIndex();
  return activeEntries.slice();
}

/** Look up one entry by id, or null.
 * @param {string} id
 * @returns {InstrumentEntry | null} */
function get(id) {
  if (!loaded || !id) return null;
  syncUserAndIndex();
  return activeById.get(id) || null;
}

/** Search across names, other names, family, materials, origins, GM numbers, and sounds. Best first.
 * @param {string} text
 * @returns {InstrumentHit[]} */
function find(text) {
  if (text.trim() === '*') return all().map(entry => ({ entry }));
  if (!loaded) return [];
  syncUserAndIndex();
  const q = norm(text);
  if (!q) return [];
  const qToks = q.split(' ');
  const nToks = qToks.length;
  const wantsSample = qToks.some(tk => tk === 'sample' || tk === 'samples' || tk === 'sampled' || tk === 'recording' || tk === 'recordings' || tk === 'oneshot' || tk === 'hit' || tk === 'hits');
  const wantsCube = qToks.some(tk => tk === 'cube' || tk === 'cubes' || tk === 'wave' || tk === 'wavetable' || tk === 'morph');
  const wantsSingle = nToks === 1;

  const nRows = searchIndex.length;
  const rowScore = new Int32Array(nRows);
  const rowMatched = new Uint8Array(nRows);
  const rowSound = new Int32Array(nRows).fill(-1);
  const rowGmSound = new Int32Array(nRows).fill(-1);
  const tokBest = new Int32Array(nRows);
  const tokSound = new Int32Array(nRows);
  /** @type {number[]} */
  const touchedAll = [];
  const seenRow = new Uint8Array(nRows);

  for (let ti = 0; ti < nToks; ti++) {
    const tok = qToks[ti];
    if (!tok) continue;
    const tl = tok.length;
    const isNum = /^\d+$/.test(tok);
    /** @type {number[]} */
    const touchedTok = [];

    /** @param {[number, number, number][]} list @param {number} mult @param {boolean} asGm */
    const applyPostings = (list, mult, asGm) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p) continue;
        const ri = p[0];
        const sc = (p[1] * mult) >> 8;
        const si = p[2];
        if (tokBest[ri] === 0) {
          touchedTok.push(ri);
          tokSound[ri] = -1;
        }
        if (sc > (tokBest[ri] || 0)) {
          tokBest[ri] = sc;
          if (si >= 0) tokSound[ri] = si;
        } else if (si >= 0 && (tokSound[ri] ?? -1) < 0) {
          tokSound[ri] = si;
        }
        if (asGm && si >= 0 && (rowGmSound[ri] ?? -1) < 0) rowGmSound[ri] = si;
      }
    };

    // 1. Exact GM number match
    if (isNum) {
      const gmHits = gmPostings.get(+tok);
      if (gmHits) applyPostings(gmHits, 256, true);
    }

    // 2. Exact token match (O(1))
    const exactHits = exactPostings.get(tok);
    if (exactHits) applyPostings(exactHits, 256, false);

    // 3. Prefix and 1-letter-slip matches scanned once over unique vocabulary (~1,200 words)
    if (tl >= 3) {
      const c0 = tok.charCodeAt(0);
      for (let vi = 0; vi < vocabList.length; vi++) {
        const w = vocabList[vi];
        if (!w || w === tok) continue;
        const wl = w.length;
        if (w.charCodeAt(0) === c0 && wl > tl && w.startsWith(tok)) {
          const pl = exactPostings.get(w);
          if (pl) applyPostings(pl, 168, false);
        } else if (wl >= 3 && Math.abs(wl - tl) <= 1 && edit1(tok, w)) {
          const pl = exactPostings.get(w);
          if (pl) applyPostings(pl, 145, false);
        }
      }
    }

    for (let i = 0; i < touchedTok.length; i++) {
      const ri = touchedTok[i];
      if (ri === undefined) continue;
      if (!seenRow[ri]) {
        seenRow[ri] = 1;
        touchedAll.push(ri);
      }
      rowMatched[ri] = (rowMatched[ri] || 0) + 1;
      rowScore[ri] = (rowScore[ri] || 0) + (tokBest[ri] || 0);
      const tSound = tokSound[ri] ?? -1;
      if (tSound >= 0 && (rowSound[ri] ?? -1) < 0) rowSound[ri] = tSound;
      tokBest[ri] = 0;
      tokSound[ri] = -1;
    }
  }

  /** @type {{ entry: InstrumentEntry, sound: number, score: number, allMatched: boolean }[]} */
  const hits = [];
  for (let i = 0; i < touchedAll.length; i++) {
    const ri = touchedAll[i];
    if (ri === undefined) continue;
    const row = searchIndex[ri];
    if (!row) continue;
    const isCube = row.entry.kind === 'wave-cubes';
    let total = rowScore[ri] || 0;
    let pickedSound = rowSound[ri] ?? -1;
    const gmSound = rowGmSound[ri] ?? -1;
    const allMatched = (rowMatched[ri] || 0) === nToks;

    if (row.normName === q) total += 1400;
    else if (!row.isSample && !(isCube && !wantsCube) && row.wordPhrases.includes(q)) total += 780;
    else if (nToks > 1 && row.normName.includes(q)) total += 260;
    else if (nToks > 1 && !row.isSample && !(isCube && !wantsCube) && row.wordPhrases.some(p => p === q || (p.includes(q) && p.length <= q.length + 6))) total += 220;

    for (let si = 0; si < row.soundNorms.length; si++) {
      if (row.soundNorms[si] === q) {
        total += ((row.isSample && !wantsSample) || (isCube && !wantsCube)) ? 80 : 320;
        pickedSound = si;
        break;
      }
    }

    if (allMatched && nToks > 1) total += 160;
    if (row.isSample && !wantsSample) total -= 120;
    if (isCube && !wantsCube) total -= 60;
    if (wantsSingle && row.nameToks.includes(q)) total += Math.max(0, 24 - row.nameToks.length * 6);

    const finalSound = gmSound >= 0 ? gmSound : pickedSound;
    hits.push({ entry: row.entry, sound: finalSound, score: total, allMatched });
  }

  const hasFull = hits.some(h => h.allMatched);
  const filtered = hasFull ? hits.filter(h => h.allMatched) : hits;
  filtered.sort((a, b) => b.score - a.score || (a.entry.name < b.entry.name ? -1 : a.entry.name > b.entry.name ? 1 : 0));

  return filtered.map(h => (h.sound >= 0 && h.entry.sounds.length > 1 ? { entry: h.entry, sound: h.sound } : { entry: h.entry }));
}

// ======================================================================= TRACK IDENTIFICATION: of(track)
/** Look up a `for` reference in the active catalog.
 * @param {string} ref
 * @returns {InstrumentMatch | null} */
function matchFor(ref) {
  const hit = forLookup.get(ref);
  if (!hit) return null;
  const entry = activeById.get(hit.entryId);
  return entry ? { entry, sound: hit.sound } : null;
}

/** Match a name against an entry's sounds (handling 24-character patch name truncation).
 * @param {InstrumentEntry} entry @param {string} rawName */
function bestSoundByName(entry, rawName) {
  const target = norm(rawName);
  if (!target) return 0;
  for (let i = 0; i < entry.sounds.length; i++) {
    const s = entry.sounds[i];
    if (!s) continue;
    const sn = norm(s.name);
    if (sn === target || (target.length >= 10 && sn.startsWith(target))) return i;
  }
  return 0;
}

/** Identify which catalog entry and sound index a track currently plays, even after controls were moved.
 * @param {Track | null | undefined} track
 * @returns {InstrumentMatch | null} */
function of(track) {
  if (!loaded || !track || track.extPlugins?.some(p => p.isInstrument)) return null;
  syncUserAndIndex();

  const old = identified.get(track);
  if (old && old.index === activeEntries && old.patch === track.patch && old.kit === track.kit &&
      old.host === track.host && old.preset === track.preset && old.mode === track.mode &&
      old.name === track.name && old.clips === track.clips) return old.match;
  const match = identify(track);
  const { patch, kit, host, preset, mode, name, clips } = track;
  identified.set(track, { index: activeEntries, patch, kit, host, preset, mode, name, clips, match });
  return match;
}

/** @type {WeakMap<Track, { [K in 'patch'|'kit'|'host'|'preset'|'mode'|'name'|'clips']: Track[K] } & { index: InstrumentEntry[], match: InstrumentMatch | null }>} */
const identified = new WeakMap();
/** @param {Track} track @returns {InstrumentMatch | null} */
function identify(track) {
  const presetObj = track.preset && typeof track.preset === 'object' ? track.preset : null;
  const trPresetId = presetObj && typeof presetObj.id === 'string' ? presetObj.id : '';
  const trPresetName = presetObj && typeof presetObj.name === 'string' ? presetObj.name : '';

  // 1. Direct preset reference stored on the track (preserved across control edits!)
  if (trPresetId && (!/^(kit|patch):/.test(presetObj?.for || '') || presetObj?.for === root.S88RackPresets.voiceOf(track))) {
    if (trPresetId.startsWith('kit:')) {
      const name = norm(trPresetId.slice(4));
      for (const entry of activeEntries) {
        const sound = entry.sounds.findIndex(s => s.for.startsWith('kits:') && norm(s.name) === name);
        if (sound >= 0) return { entry, sound };
      }
    }
    const direct = matchFor(trPresetId.replace(/^rack:/, 'racks:'));
    if (direct) return direct;
  }

  // 2. Drum track (mode === 3)
  if (track.mode === 3) {
    const dm = root.S88DrumMachines && typeof root.S88DrumMachines.of === 'function' ? root.S88DrumMachines.of(track) : null;
    if (dm && dm.id) {
      const e = activeById.get(dm.id + '-machine');
      if (e) return { entry: e, sound: bestSoundByName(e, trPresetName || track.name || '') };
    }
    const kName = norm(trPresetName || track.name || '');
    if (kName) {
      for (const e of activeEntries) {
        if (e.family !== 'drums' && e.kind !== 'saved-sounds') continue;
        for (let i = 0; i < e.sounds.length; i++) {
          const s = e.sounds[i];
          if (!s || (!s.for.startsWith('kits:') && !s.for.startsWith('mine:kit:'))) continue;
          const sn = norm(s.name);
          if (sn === kName || (kName.length >= 6 && sn.startsWith(kName))) return { entry: e, sound: i };
        }
      }
    }
    const kit = Array.isArray(track.kit) ? track.kit : [];
    const hasChip = kit.some(p => p && p.ops && p.ops[0] && (p.ops[0].type === 'OSC' || p.ops[0].type === 'PD'));
    const fallback = activeById.get(hasChip ? 'chip-drum-kit' : 'standard-drum-kit');
    return fallback ? { entry: fallback, sound: 0 } : null;
  }

  // 3. Audio clip track (mode === 4)
  if (track.mode === 4) {
    const clips = Array.isArray(track.clips) ? track.clips : [];
    const firstClip = clips[0];
    const clipName = norm(firstClip && firstClip.name ? firstClip.name : track.name || '');
    if (clipName) {
      for (const e of activeEntries) {
        if (e.family !== 'samples') continue;
        for (let i = 0; i < e.sounds.length; i++) {
          const s = e.sounds[i];
          if (s && norm(s.name) === clipName) return { entry: e, sound: i };
        }
      }
    }
    return null;
  }

  // 4. Hosted studio, rack, drone, builder, Stellate 85, or Room stand
  const host = track.host;
  if (host && host.id) {
    if (host.id === 'drone') {
      const e = activeById.get('drone-lab');
      return e ? { entry: e, sound: bestSoundByName(e, host.name || '') } : null;
    }
    if (host.id === 'builder') {
      const e = activeById.get('rack-machine-builder');
      return e ? { entry: e, sound: 0 } : null;
    }
    if (host.id === 's85') {
      const e = activeById.get('rack-stellate-85');
      return e ? { entry: e, sound: 0 } : null;
    }
    if (host.id === 'stand') {
      const song = root.S88 && root.S88.song;
      const tState = host.state;
      const slot = tState && typeof tState.slot === 'number' ? tState.slot : -1;
      const tt = root.S88Tabletop;
      const roomHostId = tt && typeof Reflect.get(tt, 'ID') === 'string' ? String(Reflect.get(tt, 'ID')) : 'tabletop';
      if (song && slot >= 0 && tt) {
        const rt = song.tracks.find(x => x && x.host && x.host.id === roomHostId);
        if (rt && rt.host && rt.host.state) {
          const tbl = tt.state(rt.host.state, tt.loop(song));
          const thing = tbl && tt.at(tbl, slot);
          if (thing && thing.kind) {
            const m = matchFor('room:' + thing.kind);
            if (m) return m;
          }
        }
      }
      const n = norm(host.name || '');
      if (n) {
        for (const e of activeEntries) {
          if (norm(e.name) === n) return { entry: e, sound: 0 };
        }
      }
    }
    const studioHit = matchFor('studio:' + host.id);
    if (studioHit) return studioHit;
  }

  // Check modular rack on the track (even after rack knobs moved!)
  const songNow = root.S88 && root.S88.song;
  if (songNow && root.S88Hosts && typeof root.S88Hosts.at === 'function') {
    const tIdx = Array.isArray(songNow.tracks) ? songNow.tracks.indexOf(track) : -1;
    const at = tIdx >= 0 ? root.S88Hosts.at(songNow, tIdx) : null;
    if (at && at.kind === 'rack') {
      const design = songNow.micro && songNow.micro[at.design];
      const graph = design && design.graph;
      if (graph && root.S88Wholes && typeof root.S88Wholes.list === 'function') {
        const wholes = root.S88Wholes.list(graph);
        const firstWhole = wholes && wholes.length === 1 ? wholes[0] : null;
        if (firstWhole && firstWhole.whole) {
          const w = firstWhole.whole;
          const byRack = matchFor('racks:' + w.id) || (w.rack && matchFor('racks:' + w.rack));
          if (byRack) return { entry: byRack.entry, sound: bestSoundByName(byRack.entry, (design && design.name) || '') };
          const wName = norm(w.name || w.id);
          for (const e of activeEntries) {
            if (norm(e.name) === wName) return { entry: e, sound: bestSoundByName(e, (design && design.name) || '') };
          }
        }
      }
      const dName = norm((design && design.name) || at.name || '');
      if (dName) {
        for (const e of activeEntries) {
          for (let i = 0; i < e.sounds.length; i++) {
            const s = e.sounds[i];
            if (!s || (!s.for.startsWith('racks:') && !s.for.startsWith('mine:rack:'))) continue;
            if (norm(s.name) === dName) return { entry: e, sound: i };
          }
        }
      }
    }
  }

  // 5. Patch-based track (mode 0 / 1 / 2)
  const p = track.patch;
  if (!p) return null;

  // 5a. Explicit GM patch name (`GM 43: Cello`) takes precedence over InstrumentKit id
  const pName = norm(p.name || '');
  const gmLabelM = /^gm (\d+)\b/.exec(pName);
  if (gmLabelM && gmLabelM[1]) {
    const p1 = +gmLabelM[1];
    if (p1 >= 1 && p1 <= 128) {
      const gmEntryId = GM_TARGETS[p1 - 1];
      const e = gmEntryId ? activeById.get(gmEntryId) : null;
      if (e) {
        const si = e.sounds.findIndex(s => s.program === p1);
        return { entry: e, sound: si >= 0 ? si : 0 };
      }
    }
  }
  if (pName === 'gm drum kit' || pName === 'gm drums') {
    const hit = matchFor('gm:drums');
    if (hit) return hit;
  }

  // 5b. Declared InstrumentKit model (persists identically even after every model control moves!)
  const instId = p.instrument && typeof p.instrument.id === 'string' ? p.instrument.id : '';
  if (instId) {
    const exactRef = INST_ID_TO_PATCH[instId] || ('patches:' + instId + '-model');
    const hit = matchFor(exactRef);
    if (hit) return hit;
  }

  // 5b. Active operator inspection (works even when patch controls, cutoff, env, or name changed)
  /** @type {Operator[]} */
  const layers = (root.S88 && typeof root.S88.layers === 'function' ? root.S88.layers(p) : p.ops) || [];
  const mainOp = layers.find((/** @type {Operator} */ o) => o && o.type && o.type !== 'OFF' && (o.level ?? 100) > 0) || layers[0];

  // GM Sample card or Universal GM patch
  if (mainOp && mainOp.type === 'SAMPLE' && typeof mainOp.sample === 'string') {
    if (mainOp.sample === 'GM DRUMS') {
      const hit = matchFor('gm:drums');
      if (hit) return hit;
    }
    const gmM = /^GM (\d{3}) /.exec(mainOp.sample);
    if (gmM && gmM[1]) {
      const p1 = +gmM[1];
      const gmEntryId = GM_TARGETS[p1 - 1];
      const e = gmEntryId ? activeById.get(gmEntryId) : null;
      if (e) {
        const si = e.sounds.findIndex(s => s.program === p1);
        return { entry: e, sound: si >= 0 ? si : 0 };
      }
    }
  }

  // Wave cube operator (`TABLE` with `op.table` survives moving X/Y/Z, filter, and env!)
  if (mainOp && mainOp.type === 'TABLE' && typeof mainOp.table === 'string' && mainOp.table) {
    const tbl = norm(mainOp.table);
    for (const e of activeEntries) {
      if (e.kind !== 'wave-cubes') continue;
      for (let i = 0; i < e.sounds.length; i++) {
        const s = e.sounds[i];
        if (s && (norm(s.name) === tbl || norm(s.for.replace(/^waves:/, '')) === tbl)) {
          return { entry: e, sound: i };
        }
      }
    }
  }

  // Match patch.name against all patches, hybrids, voices, and user saved patches
  if (pName) {
    if (pName.startsWith('gm ') && root.S88GmTable && typeof root.S88GmTable.programOf === 'function') {
      const prog = root.S88GmTable.programOf(p);
      if (prog >= 0 && prog < 128) {
        const gmEntryId = GM_TARGETS[prog];
        const e = gmEntryId ? activeById.get(gmEntryId) : null;
        if (e) {
          const si = e.sounds.findIndex(s => s.program === prog + 1);
          return { entry: e, sound: si >= 0 ? si : 0 };
        }
      } else if (prog === 128) {
        const hit = matchFor('gm:drums');
        if (hit) return hit;
      }
    }
    /** @type {InstrumentMatch | null} */
    let fallbackMatch = null;
    for (const e of activeEntries) {
      for (let i = 0; i < e.sounds.length; i++) {
        const s = e.sounds[i];
        if (!s) continue;
        const sn = norm(s.name);
        if (sn === pName || (pName.length >= 18 && sn.startsWith(pName))) {
          if (s.for.startsWith('patches:') || s.for.startsWith('hybrid:') || s.for.startsWith('voices:') || s.for.startsWith('mine:')) {
            return { entry: e, sound: i };
          }
          if (!fallbackMatch) fallbackMatch = { entry: e, sound: i };
        }
      }
    }
    if (fallbackMatch) return fallbackMatch;
  }

  // Voice operator fallback (works even if voice parameters moved and patch renamed)
  if (mainOp && mainOp.type === 'VOICE') {
    const voices = voiceEngineList();
    const matched = voices.find(v => v.op.engine === mainOp.engine && v.op.voiceType === mainOp.voiceType && (v.op.choir > 1) === ((mainOp.choir || 1) > 1))
      || voices.find(v => v.op.engine === mainOp.engine);
    if (matched) {
      const hit = matchFor(matched.id);
      if (hit) return hit;
    }
    const e = activeById.get((mainOp.choir || 1) > 1 ? 'choir' : 'solo-singer');
    return e ? { entry: e, sound: 0 } : null;
  }

  // Sample recording operator fallback
  if (mainOp && mainOp.type === 'SAMPLE' && typeof mainOp.sample === 'string' && mainOp.sample) {
    const sNorm = norm(mainOp.sample);
    for (const e of activeEntries) {
      if (e.family !== 'samples') continue;
      for (let i = 0; i < e.sounds.length; i++) {
        const s = e.sounds[i];
        if (s && norm(s.name) === sNorm) return { entry: e, sound: i };
      }
    }
  }

  // Physical model operator signature fallback (`PHYS:13`, `WIND:10`, etc. via Room things table)
  if (mainOp && mainOp.type && typeof mainOp.wave === 'number') {
    const sig = mainOp.type + ':' + mainOp.wave;
    const eid = soundSigToEntry.get(sig);
    if (eid) {
      const e = activeById.get(eid);
      if (e) return { entry: e, sound: 0 };
    }
  }

  // Final GM table fallback
  if (root.S88GmTable && typeof root.S88GmTable.programOf === 'function') {
    const prog = root.S88GmTable.programOf(p);
    if (prog >= 0 && prog < 128) {
      const gmEntryId = GM_TARGETS[prog];
      const e = gmEntryId ? activeById.get(gmEntryId) : null;
      if (e) {
        const si = e.sounds.findIndex(s => s.program === prog + 1);
        return { entry: e, sound: si >= 0 ? si : 0 };
      }
    }
  }

  return null;
}

/** @type {S88InstrumentsApi} */
const API = { ready, families, all, get, find, of };
root.S88Instruments = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(window);
