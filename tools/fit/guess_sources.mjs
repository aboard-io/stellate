// The recordings that the guess at an instrument (ui/fit-guess.js) is learned from and judged on: [the model's name, the library
// it was recorded for, a folder, which files in it]. They are read in place, outside the repository, and never copied. LEARN is
// ../stellate-ref. JUDGE is another maker's: a Mac's own sound library, which nothing is ever learned from.
const O = 'ordinario', V = '-vcsl';
export const LEARN = [
  ['Grand piano', 'salamander', 'keys/grand-salamander/Samples', /v(4|8|12|16)\.flac$/i], ['Grand piano', 'kawai', 'keys/grand-vcsl-kawai/Sustains'], ['Grand piano', 'iowa', 'piano-iowa'],
  ['Electric grand', 'cp80', 'epianos/gregsullivan/CP80/Samples'],
  ['Upright piano', 'freepats', 'keys/upright-freepats-kw'], ['Upright piano', 'knight', 'keys/upright-vcsl-knight/Sustains'], ['Upright piano', 'yamaha', 'keys/upright-vcsl-yamaha/Sustains'],
  ['Upright piano', 'vsco2', 'keys/upright-vsco2-nr1'], ['Upright piano', 'player', 'keys/upright-vsco2-player'],
  ['Tine piano', 'jrhodes', 'epianos/rhodes-jrhodes3d'], ['Reed piano', 'ep200', 'epianos/gregsullivan/Wurlitzer EP200/Samples'], ['Pluck-reed piano', 'pianet', 'epianos/gregsullivan/Pianet T/Samples', /_(FF|P)\./],
  ['Harpsichord', 'english', 'keys/harpsichord-vcsl-english/Sustains'], ['Harpsichord', 'flemish', 'keys/harpsichord-vcsl-flemish/Sustains'], ['Harpsichord', 'french', 'keys/harpsichord-vcsl-french/Sustains'],
  ['Harpsichord', 'italian', 'keys/harpsichord-vcsl-italian/Sustains'], ['Harpsichord', 'unknown', 'keys/harpsichord-vcsl-unk/Sustains'],
  ['Pipe organ', 'vcsl', 'organs/pipeorgan-vcsl'], ['Pipe organ', 'renaissance', 'organs/renaissance-organ-vcsl'], ['Accordion', 'tinysol', 'organs/accordion-tinysol'], ['Accordion', 'freepats', 'organs/accordion-freepats-hn', /HN [A-G]#?\d\.flac$/],
  ['Harmonica', 'special-c', 'organs/harmonica-hohner-special20-c-vcsl/Sustains'], ['Harmonica', 'special-f', 'organs/harmonica-hohner-special20-f-vcsl/Sustains'], ['Harmonica', 'super64', 'organs/harmonica-hohner-super64-vcsl/Sustains'],
  ['Harmonium', 'euterpea', 'organs/harmonium-euterpea'],
  ['Nylon guitar', 'iowa', 'guitars/classical-iowa/dynamics'], ['Nylon guitar', 'freepats', 'guitars/classical-freepats'], ['Steel guitar', 'martin', 'guitars/steel-discordgm-martin'],
  ['Electric guitar', 'egfxset', 'guitars/electric-egfxset-clean'], ['Electric guitar', 'freepats', 'guitars/electric-freepats-fsbs-direct'], ['Electric guitar', 'emily', 'guitars/electric-karoryfer-emily/notes'],
  ['Electric guitar', 'black-green', 'guitars/electric-karoryfer-black-green/Samples', /\/ord\//], ['Electric guitar', 'shiny', 'guitars/archtop-karoryfer-shiny/Samples/electric', /_vl/],
  ['Ukulele', 'freepats', 'guitars/ukulele-freepats'], ['Banjo', 'ganjo', 'guitars/ganjo/Common'], ['Sitar', 'discordgm', 'guitars/sitar-discordgm', /Str\d/], ['Koto', 'dantranh', 'guitars/dantranh-vcsl', /Normal|Vibrato/],
  ['Harp', 'concert', 'guitars/harp-vcsl-concert'], ['Harp', 'folk', 'guitars/harp-vcsl-folk', /Normal/],
  ['Upright bass', 'dsmolken', 'guitars/upright-dsmolken/pizz', /pizz_[a-g]/], ['Upright bass', 'meatbass', 'guitars/upright-karoryfer-meatbass/Samples/pizz'], ['Upright bass', 'iowa', 'strings/doublebass-iowa', /pizz/i], ['Upright bass', 'vsco2', 'strings/doublebass-vsco2/Pizz'],
  ['Finger bass', 'freepats', 'guitars/bass-freepats-yr-finger'], ['Finger bass', 'darkblack', 'guitars/bass-karoryfer-darkblack/Samples/darkblack/reg'], ['Picked bass', 'freepats', 'guitars/bass-freepats-yr-picked'],
  ['Violin', 'iowa', 'strings/violin-iowa', /arco/i], ['Violin', 'tinysol', 'strings/tinysol/Strings/Violin/' + O], ['Viola', 'iowa', 'strings/viola-iowa', /arco/i], ['Viola', 'tinysol', 'strings/tinysol/Strings/Viola/' + O],
  ['Cello', 'iowa', 'strings/cello-iowa', /arco/i], ['Cello', 'tinysol', 'strings/tinysol/Strings/Violoncello/' + O], ['Cello', 'bigcat', 'strings/cello-karoryfer-bigcat/Samples/sus'],
  ['Double bass', 'iowa', 'strings/doublebass-iowa', /arco/i], ['Double bass', 'tinysol', 'strings/tinysol/Strings/Contrabass/' + O], ['Double bass', 'vsco2', 'strings/doublebass-vsco2', /Sus/], ['Double bass', 'meatbass', 'strings/doublebass-karoryfer-meatbass/Samples/arco'],
  ['Trumpet', 'iowa', 'winds-iowa', /Trumpet/], ['Trombone', 'iowa', 'winds-iowa', /Trombone/], ['French horn', 'iowa', 'winds-iowa', /\/Horn/], ['Tuba', 'iowa', 'winds-iowa', /Tuba/],
  ['Flute', 'iowa', 'flutes-reeds/flute-iowa'], ['Flute', 'iowa', 'flutes-reeds/altoflute-iowa'], ['Flute', 'iowa', 'flutes-reeds/bassflute-iowa'], ['Piccolo', 'vsco2', 'flutes-reeds/piccolo-vsco2'],
  ['Recorder', 'alto', `flutes-reeds/baroque-alto-recorder${V}`], ['Recorder', 'bass', `flutes-reeds/baroque-bass-recorder${V}`], ['Recorder', 'soprano', `flutes-reeds/baroque-soprano-recorder${V}`], ['Recorder', 'tenor', `flutes-reeds/baroque-tenor-recorder${V}`],
  ['Ocarina', 'small', 'flutes-reeds/ocarina-small-vcsl'], ['Ocarina', 'typical', 'flutes-reeds/ocarina-typical-vcsl/Sustains'],
  ['Clarinet', 'iowa', 'flutes-reeds/clarinet-bb-iowa'], ['Clarinet', 'iowa', 'flutes-reeds/clarinet-eb-iowa'], ['Bass clarinet', 'iowa', 'flutes-reeds/clarinet-bass-iowa'], ['Oboe', 'iowa', 'flutes-reeds/oboe-iowa'], ['Bassoon', 'iowa', 'flutes-reeds/bassoon-iowa'],
  ['Soprano sax', 'iowa', 'winds-iowa', /SopSax/], ['Alto sax', 'iowa', 'winds-iowa', /AltoSax/], ['Tenor sax', 'vcsl', 'flutes-reeds/tenorsax-vcsl'], ['Tenor sax', 'mtg', 'flutes-reeds/saxes-mtg', /ten_/], ['Baritone sax', 'mtg', 'flutes-reeds/saxes-mtg', /bar_/],
  ['Marimba', 'iowa', 'mallets/marimba-iowa'], ['Marimba', 'vcsl', 'mallets/marimba-vcsl'], ['Vibraphone', 'iowa', 'mallets/vibraphone-iowa', /^(?!.*bow)/i], ['Vibraphone', 'vcsl', 'mallets/vibraphone-vcsl', /Mallets/],
  ['Xylophone', 'iowa', 'mallets/xylophone-iowa'], ['Xylophone', 'vcsl', 'mallets/xylophone-vcsl'], ['Glockenspiel', 'iowa', 'mallets/bells-iowa'], ['Glockenspiel', 'vcsl', 'mallets/glockenspiel-vcsl'], ['Steel pan', 'jlearman', 'drums/steelpan-jlearman'],
  ['Crotales', 'iowa', 'mallets/crotales-iowa', /^(?!.*bow)/i], ['Tubular bells', 'one', 'mallets/tubular-bells-1-vcsl'], ['Tubular bells', 'two', 'mallets/tubular-bells-2-vcsl'], ['Celesta', 'bickford', 'mallets/celesta-bickford'],
  ['Kalimba', 'freepats', 'drums/kalimba-freepats'], ['Kalimba', 'kenya', 'drums/vcsl/kalimba-kenya'], ['Kalimba', 'tanzania', 'drums/vcsl/kalimba-tanzania']
];
export const MAC = '/Library/Application Support', GB = 'GarageBand/Instrument Library/Sampler/Sampler Files/', LOGIC = 'Logic/EXS Factory Samples/';
// (the page asks for notes that ring: their short ones are left out)
const HELD = /_sus_|-L_/;
const solo = (name, folder, files) => [name, 'garageband', GB + folder, files], logic = (name, folder, files) => [name, 'logic', LOGIC + folder, files];
export const JUDGE = [
  solo('Grand piano', 'Grand Piano', /_[HMS]\.wav$/), solo('Grand piano', 'Steinway Grand Piano', /^(?!.*Pedal)/), solo('Grand piano', 'Classical Piano', /BDorfer m?f /), logic('Upright piano', 'Studio Piano/Vintage Upright Piano'),
  logic('Tine piano', '04 Keyboards/01 Electric Pianos/Suitcase Electric Piano'), solo('Harpsichord', 'Harpsichord', /^(?!.*Rel)/), solo('Pipe organ', 'Church Organ'), solo('Accordion', 'Polka Accordion', /nrm/), solo('Accordion', 'Tango Accordion', /f n /),
  solo('Nylon guitar', 'Classical Acoustic Guitar'), solo('Nylon guitar', 'Spanish Flamenco Guitar', /^(?!.*(Gliss|Hrmnc|nse|Mute|slap))/i), solo('Steel guitar', 'Steel String Acoustic Guitar'), solo('Electric guitar', 'Clean Electric Guitar'),
  solo('Ukulele', 'Hawaiian Ukelele'), solo('Banjo', 'Bluegrass Banjo', /(brt|med) /), solo('Sitar', 'Indian Sitar', /_Nvb_/), solo('Oud', 'Turkish Oud Lute', /_Nvb_/), solo('Harp', 'Harp'), solo('Harp', 'Celtic Harp', /nrm/), solo('Koto', 'Japanese Koto', /nrm/), solo('Dulcimer', 'Celtic Hammered Dulcimer', /(hrd|med) /),
  solo('Upright bass', 'Upright Jazz Bass', /S\d[A-G]\dX/), solo('Finger bass', 'Fingerstyle Electric Bass', /IBFIL/), solo('Picked bass', 'Picked Electric Bass', /PBPKL/), solo('Violin', 'Irish Fiddle', /vib/),
  logic('Violin', '06 Pop Strings/Violin (Arco)'), logic('Cello', '06 Pop Strings/Cello (Arco)'), logic('Double bass', '06 Pop Strings/Double Bass (Arco)'), logic('Upright bass', '06 Pop Strings/Double Bass (Pizzicato)'),
  logic('Trumpet', 'Studio Horns', /Trumpet 1/), logic('Trombone', 'Studio Horns', /\/Studio Trombone 1/), solo('French horn', 'Horn Solo', HELD), solo('Tuba', 'Tuba Solo', HELD), solo('Flute', 'Flute Solo', HELD), solo('Flute', 'Pop Flute'), solo('Flute', 'Classical Flute'), solo('Piccolo', 'Piccolo', HELD),
  solo('Recorder', 'Medieval Recorder', /\b(nv|vib) n/), solo('Shakuhachi', 'Japanese Shakuhachi Flute', /nrm n/), solo('Pan pipes', 'Peruvian Panpipes', /^(?!.*(flutter|slu))/), solo('Clarinet', 'Clarinet Solo', HELD), solo('Oboe', 'Oboe Solo', HELD), solo('English horn', 'English Horn Solo', HELD), solo('Bassoon', 'Bassoon Solo', HELD),
  solo('Soprano sax', 'Soprano Sax'), solo('Alto sax', 'Alto Sax'), solo('Tenor sax', 'Tenor Sax'), solo('Baritone sax', 'Baritone Sax'), solo('Marimba', 'Marimba'), solo('Vibraphone', 'Vibraphone'), solo('Xylophone', 'Xylophone'), solo('Glockenspiel', 'Glockenspiel'),
  solo('Steel pan', 'Caribbean Steel Drums'), solo('Crotales', 'Crotales'), solo('Tubular bells', 'Tubular Bells'), solo('Celesta', 'Celesta'), solo('Kalimba', 'African Kalimba', /laver|layer/)
];
/** what a person would call the same kind of thing: a guess in the right family is a place to begin */
export const FAMILIES = {
  pianos: ['Grand piano', 'Electric grand', 'Upright piano', 'Tine piano', 'Reed piano', 'Pluck-reed piano', 'Clav', 'Harpsichord'], organs: ['Tonewheel organ', 'Pipe organ', 'Accordion', 'Harmonica', 'Harmonium', 'Melodica'],
  plucked: ['Nylon guitar', 'Steel guitar', 'Electric guitar', 'Muted guitar', 'Guitar harmonics', 'Ukulele', 'Banjo', 'Sitar', 'Shamisen', 'Mandolin', 'Oud', 'Harp', 'Koto', 'Dulcimer', 'Upright bass', 'Finger bass', 'Picked bass', 'Fretless bass', 'Slap bass', 'Popped bass'], bowed: ['Violin', 'Viola', 'Cello', 'Double bass'],
  brass: ['Trumpet', 'Flugelhorn', 'Muted trumpet', 'Cornett', 'Trombone', 'French horn', 'Tuba'], flutes: ['Flute', 'Piccolo', 'Recorder', 'Pan pipes', 'Shakuhachi', 'Ocarina', 'Blown bottle', 'Whistle'],
  reeds: ['Clarinet', 'Bass clarinet', 'Oboe', 'English horn', 'Shehnai', 'Bassoon', 'Contrabassoon', 'Soprano sax', 'Alto sax', 'Tenor sax', 'Baritone sax'],
  struck: ['Marimba', 'Vibraphone', 'Xylophone', 'Glockenspiel', 'Steel pan', 'Bell plate', 'Crotales', 'Tubular bells', 'Celesta', 'Music box', 'Kalimba'],
  drums: ['Melodic tom', 'Taiko']
};
