// The band composer (ui/stellate.js: window.S88.band, and module.exports for tools/test_band.js), for TypeScript's checker. Not loaded by the page.
// Its data: ui/genres.json (BandGenre), ui/cast.json (BandCast), ui/presets/ (BandPresets). Its songs are the kernel's
// (kernel.d.ts Song, Track, Pattern) with what the band keeps on them (BandSong, BandTrack, song.band: BandRecord).

// ---- fixed sets
/** a member of the band: 0 drums, 1 bass, 2 the third chair (keys or a guitar), 3 the lead */
type BandMember = 0 | 1 | 2 | 3;
/** a member that plays notes */
type BandPitched = 1 | 2 | 3;
type BandMemberRole = 'drums' | 'bass' | 'keys' | 'lead';
/** a track's role in the mix (B.roleOfMember; SMART MIX's) */
type BandMixRole = 'drums' | 'bass' | 'keys' | 'pad' | 'lead' | 'voice';
/** 4/4, 3/4, 12/8 */
type BandMeter = '44' | '34' | '128' | '24' | '68' | '54' | '58' | '78' | '98' | '38' | '322' | '2223' | '3223' | '22322';
interface BandPulse { id: BandMeter; name: string; steps: number; beat: number; starts: number[]; block: number; transport: number }
/** Stellate's modes (B.MODES) */
type BandModeName = 'ION' | 'DOR' | 'PHR' | 'LYD' | 'MIX' | 'AEO' | 'HAR' | 'PENT' | 'BLUES' | 'PMAJ' | 'HIJAZ' | 'PELOG' | 'SHUR' | 'HOMAYUN' | 'CHAHARGAH';
/** a band section's role (the form's) */
type BandRole = 'INTRO' | 'VERSE' | 'CHORUS' | 'BRIDGE' | 'BUILD' | 'DROP' | 'BREAK' | 'HEAD' | 'SOLO' | 'TAG' | 'OUTRO';
/** a chant's sections (chantCompose) */
type BandChantRole = 'INTONATION' | 'ANTIPHON' | 'PSALM' | 'DOXOLOGY' | 'AMEN';
type BandSectionRole = BandRole | BandChantRole;
/** a section's stop on its last bar */
type BandStop = 'DROP' | 'HUSH' | 'CUT' | 'BREAK' | 'TAIL';
/** a section's clock broken: longer, shorter, a turnaround */
type BandBend = 'LONG' | 'SHORT' | 'TURN';
type BandChantKind = 'organum' | 'ison' | 'plain';
/** the drum lanes (B.LANES): kick, snare, clap, hat, open hat, tom, rim, bell */
type BandLane = 'K' | 'S' | 'C' | 'H' | 'O' | 'T' | 'R' | 'B';
/** DEVELOP's devices (develop) */
type BandDevice = 'SAME' | 'SHORTER' | 'LATER' | 'LONGER' | 'DOUBLED' | 'PICKUP' | 'NOPICK';
/** a seeded stream in [0, 1) */
type BandRng = () => number;

// ---- the data
/** a genre's colour per member (genres.json): [insert, amount, mix, chorus, delay, reverb, LFO, LFO amount, LFO sync, pan] */
type BandColour = [string, number, number, number, number, number, string, number, string, number];
/** a swing: the song's 50..75, on eighths (8) or sixteenths (16) */
interface BandFeel { swing: number; div: number }
/** how a genre of chant is sung: the voices, the plan, and the words where they are its own */
interface BandChant { kind: BandChantKind; way?: string; lines?: string[] }
/** a rhythm of the theory shelf as a genre's player has it: its strokes in steps, and its drums, each on a lane of his kit */
interface BandCycle { id: string; name: string; by: string; meter: { num: number; den: number; groups?: number[]; unmetered?: number; cycleName?: string; step?: number; turned?: number } | null; steps: number; hits: { s: number, n: number, v: number, o: number }[]; kit: { lane: number, name: string, from: string, by: number }[] }
/** a genre (ui/genres.json), with what the arranger lays over it (B.genre, section 28) */
/** by player, and `last` (the lead's last time), `harmony` (other chords) and `turn` (a bar that leads back) */
type BandReturns = { turn?: boolean } & { [player: string]: string[] | boolean | undefined };
type GenreAction={args?:CommandArgs;seat:string;command:string;lab?:string;k?:number;value?:number;preset?:string};
type GenreCall={command:string;args:CommandArgs;t:number;lab?:string;preset?:string;follow?:number};
interface S88AppApi {
  genreBars():Map<string,GenreBar>;
  genreBarEdit(cell:GenreBar):GenreScoreBar|undefined;
  genreLab?:{seat:string;lab:string};
  genreTrack(song:Song,seat:string):number;
  genreContext(song:Song,t:number):CommandCtx;
  genreRun(song:Song,g:Pick<BandGenre,'actions'> & {meter?:BandMeter},units:BandUnit[]):Song;
}
interface GenreScoreBar { seat:string; bar:number; repeat:number; section?:number; notes:Note[] }
interface GenreBar extends GenreScoreBar { section:number; source:number; absolute:number; k:number; t:number; pi:number; steps:number }
interface BandGenre {
  writtenBars?: GenreScoreBar[];
  actions?:GenreAction[];
  silent?: string[];
  motion?: { m: number; type: string; part?: string; low: number; high: number }[];
  tradition?: string; tuning?: Tuning; practice?: string;
  /** how its players play (ui/generators/played.js), one word for all of them or one for each seat */
  played?: Partial<Record<'repeats' | 'dynamics' | 'accents' | 'strums' | 'room', string | Record<string, string>>>;
  /** what a part does when it comes back (ui/generators/returns.js): a word for the first time, the next for the second */
  returns?: BandReturns;
  /** how its tunes are made: the melody engine's parameters (melody.js); seed: the tune's own dice */
  melody?: { style?: string; seed?: number; [parameter: string]: unknown };
  /** the other generators' parameters: the bass line, how chords are struck, the drummer, a rapper's flow */
  bassline?: { style?: string; seed?: number; [parameter: string]: unknown }; comping?: { style?: string; seed?: number; [parameter: string]: unknown }; beat?: { style?: string; seed?: number; [parameter: string]: unknown }; flow?: { style?: string; seed?: number; [parameter: string]: unknown };
  name: string; folder?: string; family: string; bpm: number; swing: number; key: number; meter: BandMeter; mode: string; subj: string;
  follow: string; chord: string; plan: string; secbars: number; hold: number; anchor: number; keys: string; walk: number;
  sent: string; kit: string;
  /** the changes (verse, chorus, bridge): degrees of the mode */
  cycles: number[][]; cycleNames: (string | null)[];
  /** ENGINE:PRESET per member; who sits in chairs 1..3 */
  sounds: string[]; who: string[]; look: string[]; amp: string; flags: string[];
  /** the drummer's theme: a lane's steps ('x...x...') */
  drums: Record<string, string>;
  /** bass, third chair, lead: one bar each */
  themes: string[];
  glue: number; trim: number[]; tone: number[]; colour: BandColour[];
  /** 1: yours, made on GENRE DESIGN */
  own?: number;
  x: number; y: number; placed: string; order: number; parent: unknown; kin: string[]; year: number; place?: string; yearSource: string;
  // its style's tag, its form, its swing; the blues; what the score's scale is
  styleTag?: string; form?: string; feel?: BandFeel; blues?: number; majorTonic?: number; scale?: string;
  /** the kind of record it sounds like (B.styleOf), the mix it takes (B.tagOf), how the singer sings, how hard kit and master are pushed */
  style?: string; tag?: string; voice?: string;
  /** what its singers sing when nobody writes a lyric */
  words?: { lang: string, text: BandLyricText };
  /** the genre whose idioms it keeps, for one of yours */
  as?: string;
  /** more players (a texture, another voice); how often a hit plays, by lane and step; the steps a lane always and never plays;
   * how full the song is from start to end, 0..1; what a song may use instead, and how often (B.rollGenre); genres mixed in */
  extras?: (BandPlayer & { trim?: number, plays?: string, who?: string, words?: string, octave?: number, pan?: number, echo?: number, reverb?: number, mute?: number, loop?: number, written?: [number, number | string, number][], opens?: number, round?: number, lanes?: Record<string, { at: number, hard?: boolean, chance?: number }[]> })[];
  /** no beat (meter: none); the lead's line where it is played as written; who is muted; the beats of a part that goes round on its own; the bars a filter takes to open; how often a syllable is chopped */
  free?: number; writes?: number; written?: [number, number | string, number][]; mutes?: Record<number, number>; loops?: Record<number, number>; opens?: Record<number, number>; chop?: number;
  /** a player beside the four */ extra?: boolean; octaves?: Record<number, number>; /** how far its tunes come down to the man who sings them */ down?: number; turns?: [number, number]; timeline?: { steps?: number[], follow?: number }; /** ids of the theory shelf (ui/spl/theory) */ theory?: { rhythm?: string, step?: number, player?: string, scale?: string, tuning?: string }; /** its rhythm, ready to play: B.rollGenre */ cycle?: BandCycle; chant?: BandChant; /** an exciter on the lead and the chords */ air?: number; chance?: Record<string, Record<number, number>>; always?: Record<string, number[]>; never?: Record<string, number[]>;
  /** how it is played, 0 to 100 each (genre-dials.js) */
  dials?: Record<string, number>;
  /** its cycles where a bar has more than a degree, and the drummer's bars after the first (the lanes that differ) */
  changes?: (BandChange[] | null)[]; then?: Record<string, { at: number; hard?: boolean; chance?: number }[]>[];
  contour?: number[]; choose?: BandChoices; blend?: Record<string, number>;
  // GENRE DESIGN's (section 49), none in the factory's: what it is, when and where; its tempo range; its themes'
  // variations and how often a section plays one; a form of its own
  notes?: string; tags?: string[]; bpmLo?: number; bpmHi?: number;
  vars?: BandVar[][]; vary?: number; sections?: BandGenreSection[]; into?: string | number; wait?: number | number[];
  /** variations change each N bars (0 each section); the song's bars at least / at most; the sections it must have;
   * none twice running; its energy curve (B.CURVES); the key change at the peak (-1 none, 0 now and then, 1..3 up);
   * its rules as SPL (A.genreRules) */
  each?: number; barsLo?: number; barsHi?: number; must?: string[]; norep?: number; curve?: string; lift?: number; code?: string;
  /** its named parts (section 49), where it has more than the cycles, themes and drums say: progressions, themes a
   * chair (bass, keys, lead), drum bars. B.genreParts gives the whole view of any genre */
  progs?: BandGenreProg[]; tunes?: BandGenreTune[][]; beats?: BandGenreBeat[];
  /** where a new song of it stands and how it is finished (ui/genre-intel.js) */
  era?: string; space?: GenreSpace; stage3d?: Record<string, GenreSeat>; performer?: GenrePerformer; transform?: { steps?: GenreTransformStep[] };
  /** kept with the genre and shown; nothing plays or draws by them yet */
  room?: string; qualities?: Record<string, number | number[]>; notation?: GenreNotation; canvas?: GenreCanvas; performance?: GenrePerformance; vocal?: GenreVocal;
}
/** what a genre's script may say of a field */
type GenreValue = string | number | boolean | null | undefined | GenreValue[] | GenreSaid;
interface GenreSaid { [key: string]: GenreValue }
type GenreRole = 'drums' | 'bass' | 'chords' | 'lead' | 'percussion' | 'drone' | 'texture' | 'counter' | 'voice';
/** what a script says of the room and the players, as genre-book.js reads it back */
interface GenreSaidPlace extends Partial<Record<GenreRole, GenreSeat & { vocal?: GenreVocal }>> {
  console?: string; era?: string; room?: string; space?: GenreSpace; performer?: GenrePerformer; transform?: { steps?: GenreTransformStep[] };
  notation?: GenreNotation; canvas?: GenreCanvas; performance?: GenrePerformance;
}
/** the room of a genre's new songs: a VERBLAB recording by its slug, a stage by its name, and the stage's own settings */
interface GenreSpace { ir?: string; stage?: string; size?: number; walls?: number; ear?: number; aspect?: number }
/** a slow path round the room, as a script says it (toSpaceLfo makes it the stage's) */
interface GenreSpaceLfo { shape?: string; rate?: number; size?: number; sync?: boolean; phase?: number; tilt?: number }
/** where a player stands and what hears them: by chair ('0' to '3') or by the name of an extra player */
interface GenreSeat { depth?: number; height?: number; mic?: string; mic_near?: number; space_lfo?: GenreSpaceLfo }
/** profile and amount tune a maqam; the rest is kept and not played */
interface GenrePerformer { profile?: string; amount?: number; ornament?: string; timing?: string; articulation?: string }
interface GenreTransformStep { tile: string; params?: TransformParams }
interface GenreNotation { font?: string; accidentals?: string; repeats?: string }
interface GenreCanvas { paper?: string; density?: string }
interface GenrePerformance { mode?: string; fours?: boolean; tap_bars?: number }
interface GenreVocal { style?: string; breath?: number; vibrato?: number; register?: string }
interface GenreIr { index: number; p53: number; name: string }
interface GenreRegion { about: string; mode?: RegExp; index?: number; cents?: number }
/** a song that a genre can be put on: a new one, on its way to the screen */
interface GenreIntelSong extends SongData {
  stage?: Song['stage']; band?: BandRecord | null; tuning?: Tuning | null; console?: { name?: string; amount?: number; era?: string; habit?: object | null } | null;
  /** what the console set, to know its own by (ui/consoles.js) */ mixWas?: { set?: { buses?: Bus[] } } | null;
}
/** ui/genre-intel.js: window.S88GenreIntel */
interface S88GenreIntelApi {
  VERBLAB_IRS: Readonly<Record<string, GenreIr>>; VERBLAB_CONVOLVE_P4: number; STUDIO_TEMPLATES: Readonly<Record<string, string>>;
  STAGE_PRESETS: Readonly<Record<string, { size: number; walls: number; ear: number }>>; SPACE_LFO_SHAPES: Readonly<Record<string, number>>;
  MICS: Readonly<Record<string, number>>; ERAS: Readonly<Record<string, number>>; NOTATION_FONTS: Readonly<Record<string, number>>; ACCIDENTALS: Readonly<Record<string, number>>;
  REPEATS_MODES: Readonly<Record<string, number>>; CANVAS_PAPERS: Readonly<Record<string, number>>; DENSITIES: Readonly<Record<string, number>>; PRACTICE_MODES: Readonly<Record<string, number>>;
  PERFORMER_PROFILES: Readonly<Record<string, GenreRegion>>; PERFORMER_ORNAMENTS: Readonly<Record<string, number>>; PERFORMER_TIMINGS: Readonly<Record<string, number>>;
  PERFORMER_ARTICULATIONS: Readonly<Record<string, number>>; VOCAL_STYLES: Readonly<Record<string, number>>; VOCAL_REGISTERS: Readonly<Record<string, number>>; QUALITY_AXES: readonly string[];
  /** what is said of a thing that is kept and not used */ KEPT: string;
  toSpaceLfo(spec: GenreSpaceLfo | null | undefined): SpaceLfo | null;
  trackIndexFor(song: GenreIntelSong, key: string): number;
  /** an effect slot's dials with a recording in it */ irDials(p: readonly number[] | undefined, ir: string): number[];
  applyVerblabIr(song: GenreIntelSong, ir: string): boolean;
  /** the song's tuning a region's way; the one it had before is taken off first. True when the tuning changed */
  applyRegionalProfile(song: GenreIntelSong, performer: GenrePerformer | null | undefined): boolean;
  /** what the console's planning reads: the era and the microphones. Before the console */ finish<S extends GenreIntelSong>(song: S, genre: BandGenre | null | undefined): S;
  /** and the rest: stage, recording, tuning, transform. After it. Both only on a song just made */
  transform(song: GenreIntelSong, genre: BandGenre, T?: S88TransformsApi): void;
  apply<S extends GenreIntelSong>(song: S, genre: BandGenre | null | undefined, deps?: { transforms?: S88TransformsApi | undefined }): S;
  coverage(genres: readonly BandGenre[]): Record<string, number>;
}
declare var S88GenreIntel: S88GenreIntelApi;
/** a progression's chord: a degree of the mode (0..6), a quality ('' the genre's CHORDS; B.QUALITIES), its beats (a bar by default, B.barBeats) */
interface BandGenreChord { deg: number; q?: string; beats?: number; /** a root outside the scale: half steps from its degree */ alt?: number }
interface BandGenreProg { name: string; chords: BandGenreChord[] }
/** a named theme of a chair: a step a character, as themes are */
interface BandGenreTune { name: string; text: string; accent?: string; slide?: string }
/** a named drum bar: its lanes, as drums are */
interface BandGenreBeat { name: string; lanes: Record<string, string> }
/** every genre's named parts, filled in (B.genreParts) */
interface BandGenreParts { progs: { name: string; chords: { deg: number; q: string; beats: number; alt?: number }[] }[]; tunes: BandGenreTune[][]; beats: BandGenreBeat[] }
/** what a section plays (B.sectionParts): indices into the genre's parts, -2 the dice choose */
interface BandSectionParts { prog: number; tunes: number[]; beat: number }
/** what a genre's code chose for a seed (A.genreRules): its sections; per section, part (0 bass .. 3 drums) and bar, the
 * variation played and the steps written; what it said; or an error and its line */
type BandPatternNames = Record<string, string>;
interface BandPlayer { name: string; role: BandMemberRole; theme?: string; sound?: string }
interface BandRules { players?: BandPlayer[]; secs?: { role: string; bars: number; use?: number[]; roots?: number[]; parts?: BandPatternNames }[] | null; pick?: number[][][] | null; text?: (string | null)[][][] | null; out?: string[]; error?: string; line?: number }
/** a song's form as the preview shows it (B.formOf) */
interface BandFormShown { bpm: number; total: number; lift: BandLift | null; secs: { role: string; start: number; bars: number; level: number; roots?: number[]; parts?: BandPatternNames; vars: number[]; vb: number[][] | null;
  /** the genre's own section it came from (none: the plan's); the progression it plays; [drum bar, bass, keys, lead] the parts */
  gi?: number; prog: number; pt: number[] }[] }
/** a theme's variation (B.varText): worked out from the theme (UP SHIFT THIN ORN REV, by n) or written (EDIT, text); w its weight 0..9 */
interface BandVar { kind: string; n?: number; w?: number; text?: string; name?: string }
/** a section of a genre's own form: role, bars (0 the genre's), reps, keep (percent), use per theme (-1 any, 0 the theme, k variation k) */
interface BandGenreSection { writtenBars?: GenreScoreBar[]; role: string; bars: number; reps: number; keep: number; use: number[];
  /** the named parts it plays: an index, -1 or none the default (progression by role, theme A, bar A), -2 ANY */
  prog?: number; tunes?: number[]; beat?: number;
  /** what it is called, who plays in it, its speed in hundredths of the song's: one, or from its start to its end */
  name?: string; with?: string[]; calls?: string[]; tempo?: number | number[]; into?: string | number; own?: BandOwnMusic }
/** what a section says of its own music, over its genre's (genre-spl.js SECTION): its metre, how many half steps its key is
 * away, its scale, its chords; the styles its players take; the drummer's bar; its tune as written; who has the tune;
 * whose filter opens; a rising noise */
interface BandOwnMusic { transition?:{mode:string;length?:string;mix?:number;amount?:number}; meter?: BandMeter; key?: number; scale?: string; chords?: BandChange[]; comping?: string | object; bassline?: string | object; melody?: string | object;
  groove?: Record<string, BandHit[]>; line?: [number, number | string, number][]; lead?: string[]; opens?: string[]; sweepBars?: Record<string,number>; riser?: number; words?: string }
/** a section in its own metre while it is written: a song of its own, and how its steps lie in the song's */
interface BandRegion { s: BandSection; K: BandSongCtx; form: BandForm; H: BandHarm[]; of: { N: number, T: number }; into: { N: number, T: number } }
/** a genre or only its name (what the style rules read) */
type BandGenreRef = { name: string } & Partial<BandGenre>;
/** a drum hit: its step, or its step with an accent and how often it plays */
type BandHit = number | { at: number; hard?: boolean; chance?: number };
/** what a song may use in place of the genre's first choice */
interface BandChoices { sounds?: Record<number, [string, number][]>; plan?: [string, number][]; key?: number[]; swing?: [number, number];
  cycles?: Record<number, number[][]>; themes?: Record<number, string[]>; drums?: { chance: number; lanes: Record<string, BandHit[]> }[] }

/** a sound preset (ui/presets/patches.json) */
interface BandPatchPreset { name: string; cat?: string; patch: Patch }
/** a kit preset (ui/presets/kits.json) */
interface BandKitPreset { name: string; cat?: string; pads?: string[]; kit: Patch[] }
interface BandPresets { patches: BandPatchPreset[]; kits: BandKitPreset[] }

/** a singer's style (ui/cast.json voices) */
interface BandVoice {
  about?: string; range?: number[]; op?: Record<string, number>; solo?: Record<string, number>;
  backing?: { range?: number[]; [k: string]: unknown }; legacy?: Record<string, number>;
  speech?: { rate?: number; size?: number; vib?: number; glide?: number }; patch?: Record<string, number>;
  sing?: Record<string, number>; keep?: boolean; delivery?: string; falsetto?: boolean;
}
/** the casting overlay (ui/cast.json, section 27) */
interface BandCast {
  about?: string; format?: number; fields?: Record<string, string>;
  voices?: Record<string, BandVoice>;
  productionStyles?: string[]; productionStyle?: Record<string, string>;
  singerStyles?: Record<string, string>;
  phrasing?: Record<string, string>;
  crash?: { about?: string; styles?: string[]; kits?: Record<string, string> };
  /** where the man of THE SINGERs leads, and who has his part elsewhere: [the sound, the player, the seat for the men beside him] */
  him?: { about?: string; leads: string[]; groups: string[]; hers: string[]; seat: string; sounds: Record<string, string>;
    instead: Record<string, string[]>; genres: Record<string, string[]> };
}
/** a genre's vocal style (B.vocalStyleFor): the voice and its name */
type BandVocalStyle = BandVoice & { style: string; by?: '' | 'man' | 'woman' }; // (by: who of THE SINGER's two sings it, once SUNG is she)
/** a genre's cast (B.castOf) */
interface BandCastOf {
  genre: string; family: string; kit: string; sounds: string[]; amp: string;
  voice: { style: string; about?: string; range: number[]; op: Record<string, number>; sing: Record<string, number> } | null;
}

// ---- themes and lines
interface BandThemeHit { s: number; acc: number }
/** a drum theme: the lane letters' hits */
interface BandDrumTheme { len: number; drums: true; lanes: Record<string, BandThemeHit[]> }
/** a pitched theme: degrees (d, 0 the tonic, negative below) */
interface BandLineTheme { len: number; bars?: number; drums?: undefined; notes: { s: number; d: number; l: number }[] }
type BandTheme = BandDrumTheme | BandLineTheme;
interface BandLibNote { s: number; n: number; l: number; v: number; p: number; c: number; r: number; o: number }
interface BandLibPattern { name: string; len: number; notes: BandLibNote[] }
// a record of THE LIBRARY: a factory drum pattern (kind DRUMS) or one of a genre's three themes (BASS, KEYS, LEAD)
interface BandLibRec { name: string; cat: string; kind: string; family: string; genre: string; genres: string[]; text: string; mode: number; bpm: number; meter: string; own: number;
  /** to browse by: STRAIGHT, SWUNG or IN 3; SLOW, MID or FAST */ feel: string; tempo: string;
  /** its member's, as the genre sets them: the colour's effect, the level trim, the tone */ colour: string; trim: number; tone: number; pattern: BandLibPattern }
/** a member's line in a bar, in degrees (the phrase's: stellate_phrase.c) */
interface BandLineNote { at: number; len: number; deg: number; alt?: number }
/** each member's theme as the composer reads it: the drummer's hit and accent masks, the others' lines */
/** the drummer's bar as masks a step: a bit a lane, which are hard, how often one plays; bars where they go round */
interface BandDrumMask { hit: number[]; acc: number[]; p?: Record<string, Record<number, number>>; bars?: BandDrumMask[] }
/** a bar's change: a degree, or its quality (q) and another chord from the middle of the bar (d2, q2) */
/** (a, a2: a root a half step under or over its degree) */
type BandChange = number | { d: number; a?: number; q?: string; d2?: number; a2?: number; q2?: string };
type BandThemes = [BandDrumMask, { n: BandLineNote[]; bars?: BandLineNote[][] }, { n: BandLineNote[]; bars?: BandLineNote[][] }, { n: BandLineNote[]; bars?: BandLineNote[][] }];
/** a fill (B.FILLS): lanes over the bar's last half, 8 steps; clear: the bar's other hits out */
type BandFill = Partial<Record<BandLane, string>> & { clear?: number };
/** a ghost note: [lane, steps, velocity, chance (percent), condition] */
type BandGhost = [string, number[], number, number, number];
/** a style's drummer (B.DRUMMERS) */
interface BandDrummer {
  fills: string[]; answer: string; bridge: string; intro: 'HATS' | 'DRUMS' | 'COUNT' | 'RIFF' | 'COLD'; outro: 'HIT' | 'HATS' | 'FADE';
  vel: number[]; back: number; hatOff: number; ghosts: BandGhost[]; off: Record<string, number>; crash: number;
}

// ---- the composer
/** a note the composer writes in a bar (s, l in steps) */
interface BandNote {
  s: number; n: number; l: number; v: number; a?: number; g?: number; r?: number; o?: number; c?: number; p?: number;
  /** marks while it is written: a slide into the next, a crash, a ghost */
  slideNext?: number; crash?: number; ghost?: number;
  /** what is sung on it, in a chant */
  tok?: string;
  /** a stroke the hand damps as it is struck (ensemble.js, strummed): taken off again when the pattern is whole */
  hush?: number;
  /** the tune, given to a player who is not the lead (ensemble.js, handed): it is held as written, and does not ring on */
  tune?: number;
}
/** a member's bar: its notes and its word (THEME AGAIN GROWS ...) */
interface BandPart { notes: BandNote[]; w: string }
/** the band's bars: per member, per bar, the notes; and each bar's words */
interface BandPlayed { bars: BandNote[][][]; words: string[][]; whole?: BandNote[][][] | null }
/** the genre ready to play (genreCtx) */
interface BandGx {
  g: BandGenre; name: string; flags: Set<string>; chant: boolean; modeName: string; mode: number[]; subj: number[];
  follow: string; chord: string; plan: string; walk: boolean; sent: number; amp: string | null; stab: boolean; anchor: boolean;
  swing: number; texts: string[]; TH: BandThemes; cycles: number[][]; hold: number;
  /** per progression: the chord from each bar's middle, each bar's qualities (null: none); the genre's named parts; a section's own parts [drum bar, bass, keys, lead] (sectionGx) and their contexts */
  cyc2?: ((number | null)[] | null)[]; cycq?: (string[][] | null)[]; parts?: BandGenreParts; pt?: number[]; pgx?: Map<string, BandGx>;
  /** per progression, how far each half's root lies outside the scale; the themes somebody typed; lines played as written, a bar each: the genre's, a section's; sections with music of their own, and this one's name among them */
  cyca?: (number[][] | null)[]; given?: (string | null | undefined)[]; written?: BandLineNote[][] | null; line1?: BandLineNote[][]; owned?: Map<string, unknown>; key?: string;
  // the style's (styleCtx)
  style: string; dr: BandDrummer; form: string | null; rap: boolean; feel: BandFeel | null;
  blue?: boolean; leadStill?: boolean; subjM?: Record<number, number[]>; majorTonic?: boolean | number;
  /** a drummer asked for plays (addMember) */
  forceKit?: boolean;
  /** each member's variations, parsed (0 the drummer's, none); how often a section plays one; the genre's own form */
  VT?: { w: number; th: BandDrumMask | { n: BandLineNote[]; bars?: BandLineNote[][] } }[][]; vary?: number; secs?: BandGenreSection[] | null;
  /** steps a bar; a theme's text parsed; variations each N bars; the rules a seed's code chose; a form of its own */
  N?: number; line?: (t: string) => { n: BandLineNote[]; bars: BandLineNote[][] }; each?: number; rules?: BandRules | null; own?: boolean;
  /** the generators' parameters, where the genre has them and nobody typed the line: the tune, the bass line, the chords, the drummer */
  tune?: BandGenre['melody'] | null; bassline?: BandGenre['bassline'] | null; comping?: BandGenre['comping'] | null; beat?: BandGenre['beat'] | null;
}
/** the song being written: a bar of BN steps, BT a beat, E8 an eighth; its key */
interface BandSongCtx { meter: BandMeter; BN: number; BT: number; E8: number; key: number; free?: boolean }
/** a section of the form (sectionsOf, shapeForm) */
interface BandSection {
  roots?: number[]; parts?: BandPatternNames;
  with?: string[]; calls?: string[]; tempo?: number | number[]; into?: string | number;
  /** its own music; the song's metre, and its bars in its own, where it has one; how far its chords are moved */
  own?: BandOwnMusic; home?: BandMeter; inner?: number; tr?: number;
  role: BandSectionRole; bars: number; gx: BandGx; start: number; cyc: number; nth: number; level: number;
  solo?: number; fade?: boolean; bend?: BandBend | null; stop?: BandStop | null; fill?: boolean; label?: string;
  /** a unit's section (unitsOf) */
  si?: number;
  /** the genre's form's: which variation each theme plays (use: as asked, -1 any; vars: as decided, 0 the theme) */
  use?: number[]; vars?: number[];
  /** the variation each bar (per part: 0 bass .. 3 drums); the steps the rules wrote a bar; its place in the form's candidates */
  vb?: number[][]; tx?: ({ n: BandLineNote[]; bars: BandLineNote[][] } | BandDrumMask | null)[][]; ci?: number;
  /** the progression it plays, where its genre's section names one; that section's index in the genre */
  prog?: number; gi?: number;
}
/** a section of the song: a form section, or a stretch of one (unitsOf) */
type BandUnit = BandSection & { si: number };
/** the form: its sections, the bars, the peak's section */
interface BandForm { secs: BandSection[]; total: number; peak: number }
/** the song's sections (unitsOf), with the bar's steps (build's) */
interface BandUnits { secs: BandUnit[]; total: number; peak?: number; BN?: number }
/** a bar's chords (harmonise): roots as degrees, pitch classes over the key; the next bar's */
interface BandHarm {
  home?: { r: number; lean: boolean };
  r: number; r2: number; lean: boolean; split: boolean; pc: number[]; pc2: number[]; mode: number[]; rn: number; pcn: number[];
  /** a progression's own chord quality, each half */
  q?: string; q2?: string;
  /** how far each half's root lies outside the scale, and the next bar's */
  a?: number; a2?: number; an?: number;
}
/** the last chorus lifted */
interface BandLift { bar: number; by: number }
/** a chord as the engine reads {deg, tr}: its root and lift */
interface BandChordRoot { root: number; lift: number }
/** a chord sequence a section plays (progsOf); role while it is made */
type BandProg = Prog & { home: Chord; role?: string };
/** a mangle on a track or a pattern */
interface BandMangle { type: string; on: number; p: Record<string, number> }
/** an insert as the band writes one */
interface BandInsert { type: string; gain?: number; p: number[]; rows?: string[]; mix: number; on: number; mode?: number; band?: string; key?: number }
/** an effects slot of the DSP-88 */
interface BandFx { type: string; p: number[]; ret?: number; sync?: number; div?: number; feed?: number; [k: string]: unknown }

// ---- the song
/** a track of a band's song: the kernel's, its sound named, the fields the band always sets */
interface BandTrack extends Track {
  name: string; mode: number; level: number; pan: number; sends: number[]; inserts: BandInsert[]; patterns: BandPattern[];
  patch?: Patch | null; kit?: Patch[] | null; sound?: string; mangles?: BandMangle[]; eq?: EqSettings;
  /** a doubled chair (layerSong) */
  band?: { layer: { of: number; role: BandMixRole } };
}
/** what the band keeps with a song it built (keepBand), so a member can be added later */
interface BandKept {
  meter: BandMeter; key: number; bars: number;
  form: { role: BandSectionRole; label?:string; with?:string[]; start: number; bars: number; nth: number; solo?: number; level: number; stop: BandStop | null; fill: boolean; bend: BandBend | null; own?: BandOwnMusic; inner?: number; genre: string; cyc: number; vars?: number[]; pt?: number[] }[];
  /** per bar: root, second root, leaning; how far each root lies outside the scale. free: no beat */
  harm: ([number, number, number] | [number, number, number, number, number])[]; free?: number;
  /** per bar: the pitch classes ('0.4.7', a second half after '|') */
  chords: string[];
  genre: string; themes: string[]; members: number[]; seed: number; takes?: { melody?: number; bassline?: number; comping?: number; beat?: number; flow?: number }; words: string[][]; lift: BandLift | null;
}
/** song.band: what built it and what was done to it since (all of it optional: MORE LIKE marks any song) */
interface BandStudy {
  name: string; family: string; title: string; author: string; edition: string; url: string;
  year: number; place: string; key: number; mode: BandModeName; meter: BandMeter; bpm: number;
  instrument: string; accents: number[]; listen: string; cue: number; returnCue: string; order: string[];
  encoding?: string; source?: string; related?: string; room?: number; pickup?: number;
  melody?: Record<string, number>; question: string; answer: string;
  parts: Record<string, { bars: number; notes: [number, number, number, number, number?][]; dynamics?: number[] }>;
}
interface BandRecord extends Partial<BandKept> {
  performed?:GenreCall[];
  study?: { staff?: number } & Pick<BandStudy, 'title' | 'author' | 'edition' | 'url' | 'source' | 'encoding'>;
  text?: BandChantText; cast?: { voice: string; sing: Record<string, number> };
  units?: { start: number; bars: number; si: number; gi?: number }[]; style?: string;
  produced?: { density: number; reverbScale: number }; mixProfile?: string;
  /** the slots one shared space emptied, and each track's sends to them (spaceSong; B.addMember puts them back) */
  space?: { fx: BandFx[]; was: [number, number][] };
  /** what its genre said of the room and the players, when it was made (genre-intel.js): not `space`, which is the band's own */
  place?: GenreSpace; era?: string; performer?: GenrePerformer; transform?: { steps?: GenreTransformStep[] }; transformApplied?: boolean;
  room?: string; qualities?: Record<string, number | number[]>; notation?: GenreNotation; canvas?: GenreCanvas; performance?: GenrePerformance; vocal?: GenreVocal;
  layers?: { track: number; of: number }[]; pack?: { t: number; type: string }[];
  budget?: { peak: number; pool: number; thinned: string[] };
  arranged?: { lanes: number; throws: number; mangles: number; hp: number };
  sung?: { track: number; bank: string; lang: string; notes: number; rap: boolean };
  added?: { role: BandMemberRole; genre: string; track: number; seed: number; seat?: string; plays?: string }[];
  moreLike?: BandMoreLikeInfo;
  palette?: string;
  /** the line a printed score was arranged by (B.arrangeStudy), and what it was arranged for */
  energy?: number[]; energyProfile?: BandEnergyProfile; energyEntries?: BandEnergyEntries;
}
/** a song the band builds or changes */
interface BandSong extends SongData {
  /** the genre’s effect slots while arranging */
  fxOrder?: number[];
  key: number; scale: string; bpm: number; swing: number;
  tracks: BandTrack[]; band?: BandRecord | null; fx?: BandFx[]; mix?: Record<string, number>; machine?: { dsp?: string; [k: string]: unknown };
}
/** a note of a pattern in a band's song: its length and velocity always there (writeMember's; the schema's) */
type BandPatternNote = Note & { l: number; v: number; hush?: number };
/** a SUB of a band's pattern */
interface BandSub { s: number; len: number; lo: number; hi: number; sel?: number; vars: { rep: number; notes: BandPatternNote[] }[]; type?: SubTypeId; life?: SubLifeData }
interface BandPattern extends Pattern { notes: BandPatternNote[]; subs?: BandSub[] }
/** a song with the band's record (after keepBand) */
type BandBuiltSong = BandSong & { band: BandRecord & BandKept };
/** a chant's text (B.CHANT_TEXTS): the antiphon's lines, the psalm's verses ('half | half') */
interface BandChantText { ant: string[]; ps: string[]; jubilus?: boolean }
/** a chant's note: a degree of the mode from the final, its length, its syllable; a pause after it */
interface BandChantNote { d: number; l: number; tok: string; stress?: boolean; pause?: number }
/** a Latin syllable (B.latin) */
interface BandSyllable { t: string; v: string; long: boolean; stress?: boolean; end?: boolean }
/** what MORE LIKE did (song.band.moreLike) */
interface BandMoreLikeInfo {
  from: string; inferred: boolean; why: string; to: string; amount: number; seed: number;
  sections: { genre: string; label?: string }[]; added?: string[]; addFailed?: string; family?: string; scale?: string;
}
/** a member's playing (MORE LIKE): count, velocities, lengths, pitches, onsets; notes a bar */
interface BandStats { n: number; v: number[]; l: number[]; p: number[]; on: number[]; perBar: number }
/** a song the band builds in a genre (MORE LIKE's reference) */
interface BandRef {
  R: BandBuiltSong; g: BandGenre; byM: number[]; stats: (BandStats | null)[]; drum: BandPattern | null; vocab: Set<string>; bars: number;
}

// ---- the producer
/** a genre's kinds (B.kindsOf): which producer's patterns its name and tag fit; n the name read */
interface BandKinds { amb: boolean; dub: boolean; dance: boolean; rock: boolean; jazz: boolean; soul: boolean; dark: boolean; worn: boolean; n: string }
/** a value for every role, or one for all */
type BandRoleValues = number | Partial<Record<BandMixRole, number>>;
/** a mix profile's EQ lean (B.MIX_PROFILES eq) */
type BandEqLean = {
  lowOwner?: string; low?: BandRoleValues; lowHz?: BandRoleValues; air?: BandRoleValues; airHz?: BandRoleValues;
  presence?: BandRoleValues; clear?: BandRoleValues; scale?: number;
};
/** a profile's drums: their own space on send C, compression, punch, tape, width, toms' and cymbals' dB */
interface BandDrumSpace {
  space: BandFx; send: number; parallel: number; punch: number; tape: number; width: number; toms: number; cymbals: number;
}
/** a profile's dynamics by role */
interface BandDyn {
  /** the drums' parallel compression and punch (a full profile's own drums: BandDrumSpace) */
  drums?: { parallel: number; punch: number }; comp?: Partial<Record<BandMixRole, number>>; add?: Partial<Record<BandMixRole, number>>;
  squeeze?: Partial<Record<BandMixRole, number>>; ring?: Partial<Record<BandMixRole, number>>;
}
/** a genre's mix character (B.MIX_PROFILES); an eqOnly one has only its EQ and dynamics */
interface BandMixProfile {
  id: string; match: RegExp; src: string; note: string; eqOnly?: boolean;
  roleDb?: Record<BandMixRole, number>; roleTargetsDb?: Record<BandMixRole, number>; drums?: BandDrumSpace;
  space?: { reverb: BandFx; delay: BandFx | null; wet: Partial<Record<BandMixRole, number>> };
  master?: { glue: number; tape: number }; eq?: BandEqLean; dyn?: BandDyn;
}
/** a full mix profile (B.mixProfile: not eqOnly) */
type BandFullProfile = BandMixProfile & Required<Pick<BandMixProfile, 'roleDb' | 'drums' | 'space' | 'master'>>;
/** what SMART MIX takes for a genre (B.smartProfile) */
interface BandSmartProfile {
  roleDb?: Partial<Record<BandMixRole, number>>; eq?: BandEqLean;
  dyn?: { add?: BandDyn['add']; squeeze?: BandDyn['squeeze']; ring?: BandDyn['ring']; punch: { drums: number } };
  space?: number;
}
/** a style's sound (B.STYLE_SOUND): the reverb's tail and kind, the wet by role, the spread, ensemble, double, loudness ... */
interface BandStyleSound {
  tail: number; rev: BandFx; hall?: BandFx; wet: number[]; spread: number; ens: number; dbl: number; lufs: number; limit: number; drr: number; voice?: number;
}
/** a section of the budget (B.budget) */
interface BandBudget { sections: { si: number; slots: number }[]; peak: number }
/** a lyric bank (B.lyricBankOf) */
interface BandLyricText { verse: string[]; chorus: string[]; bridge: string[] }
/** a chord of a genre's sequence (B.genreSequences) */
interface BandSeqChord { deg: string; q: string; inv: number; beats: number }
interface BandSequence { name: string; text: string; chords: BandSeqChord[]; bars: number; genre: string }
/** a SUB made from a section's bars (B.subOf) */
interface BandSubOf { sub: BandSub & { sel: number }; bar: BandNote[] }
/** COMPOSE's members: four entries (a track, 'new' or true to play; -1, false or null to leave out), or roles */
type BandMembersWanted = (number | string | boolean | null)[] | null | undefined;
interface BandTakes { melody?: number; bassline?: number; comping?: number; beat?: number; flow?: number }
/** build's choices */
interface BandBuildOpts {
  /** how many semitones lower than the man's usual key: a build that found his tune too high asks for the next one */
  lower?: number;
  /** what comes back differently, over the genre's own */
  returns?: BandReturns;
  curve?: string | number[];
  /** the genre's own settings, over the genre: what the Studio's composers let you change */
  palette?: string; key?: number; mode?: BandModeName; chord?: BandGenre['chord']; plan?: BandGenre['plan']; swing?: number; cycleRot?: number; bpm?: number;
  genre?: string; themes?: (string | null | undefined)[] | null; members?: BandMembersWanted; seed?: number;
  /** another tune, bass line, comping, beat or flow under the same song: the seed of each (B.rollGenre) */
  takes?: BandTakes;
  /** dials turned for this song, over the genre's */
  dials?: Record<string, number>;
  bars?: number; whole?: boolean; lyric?: string; name?: string; literal?: boolean; rules?: BandRules | null;
}
/** addMember's choices */
interface BandAddOpts {
  role?: BandMemberRole | number | string; genre?: string; track?: number | 'new'; seed?: number; theme?: string; replace?: boolean; lyric?: string;
}

/** where the keys and the drums come in, 0..100 along the energy line */
interface BandEnergyEntries { keys?: number; drums?: number }
/** a genre made in the Studio's Genre Lab: a named base or a family, and the settings over it */
interface BandEnergyProfile extends BandEnergyEntries {
  base?: string; family?: string; bpm?: number; transitions?: number;
  cast?: ({ name: string; kit?: Patch[]; patch?: Patch } | null | undefined)[];
}
interface BandStudyDynamics { base: string; voices: BandMember[]; threshold: number; drumEntry: number; transitions: number; sounds: (string | null)[]; drums: boolean }

/** ui/stellate.js: window.S88.band */
interface BandBarPrint {
  drums: number | null; rhythm: number | null; harmony: number; bass: number | null;
  lead: number | null; shape: number | null; texture: number;
}
interface BandSeedProfile {
  genre: string; meter: BandMeter; seed: number; form: string; rows: Map<string, BandBarPrint>;
}
type BandSeedDifference = { form: boolean } & Record<keyof BandBarPrint, { compared: number; changed: number }>;
interface BandApi {
  /** the bass, the chords and the tune on one keyboard, playing one instrument */
  oneKeyboard(song: BandBuiltSong): void;
  meters: BandPulse[];
  pulse(meter?: string): BandPulse;
  KIND_UNI: Record<string, number[]>;
  BAND_SLOTS: number[];
  BUILT_SLOTS: number[];
  unisonOf(o: Operator): number;
  opCost(o: Operator): number;
  moveSlots<T>(song: T, from: number[]): T;
  // music
  MODES: Record<BandModeName, number[]>; SCALE_NAME: BandTable<BandModeName, string>;
  // the genres and the presets
  studies: BandStudy[];
  playStudy(study: BandStudy, seed: number, staff?: number): BandSong;
  openStudy(study: BandStudy, seed: number, staff?: number): BandSong;
  energyBase(profile: BandEnergyProfile | null | undefined): string;
  studyDynamics(study: BandStudy, genre: string, seed: number, profile?: BandEnergyProfile | null, entries?: BandEnergyEntries | null): BandStudyDynamics;
  studyTransition(a: number, b: number, dynamics: BandStudyDynamics, seed: number): { mode: string; length: string; mix: number; seed: number } | undefined;
  arrangeStudy(name: string, genre: string, seed: number, contour: number[], profile?: BandEnergyProfile | null, entries?: BandEnergyEntries | null): BandSong;
  /** a genre's family of arrangements ('HOUSE_ACID', 'JAZZ_BOSSA', ...), by the words of its name and tags */
  classifyArchetype(g: Pick<BandGenre, 'name'> & Partial<BandGenre>): string;
  setGenres(doc: { genres?: BandGenre[]; studies?: BandStudy[]; scales?: string[] } | BandGenre[] | null | undefined): number;
  /** your own genres (GENRE DESIGN's) after the factory's; one with a factory genre's name is left out */
  setOwnGenres(list: BandGenre[] | null | undefined): number;
  setWrittenGenres(list: BandGenre[] | null | undefined): number;
  isFactoryGenre(name: string): boolean;
  genres(): { name: string; family: string; tradition?: string; tags?: string[]; meter?: string; practice?: string; tuning?: Tuning; mode: string; subj: string; tag: string; bpm: number; x: number; y: number; year: number; place?: string }[];
  genre(name: string | null | undefined): BandGenre | null;
  productionShare(fromYear: number, toYear: number, amount: number): number;
  finishProduction(song: SongData, genre: BandGenre, strength?: number, dials?: Record<string, number>): void;
  stellateGenre(name: string): BandGenre | null;
  /** the drums a genre is written with */
  drumsOf(name: string): Record<string, string>;
  /** the program's genres and sounds from their drawers (ui/drawers.js), as setGenres and usePresets take them */
  genreBook(): { genres: BandGenre[]; scales: string[]; studies: BandStudy[] };
  fromDrawers(): BandPresets;
  genreFile(id: string): string; scaleLabel(id: string): string;
  usePresets(p: Partial<BandPresets> | null | undefined): void;
  presets(): BandPresets;
  // themes
  LANES: string;
  /** a theme's text: one bar, or up to THEME_BARS (bar: its steps a bar, 12 or 16) */
  parseTheme(text: string | null | undefined, bar?: number): BandTheme;
  THEME_BARS: number;
  VAR_KINDS: string[]; DRUM_KINDS: string[]; CURVES: string[]; curveAt(cv:number,p:number,i:number):number; sectionLevels(line:number[], sections:{bars:number}[]):number[];
  varDrums(text: string, v: BandVar, N: number): string;
  lanesOf(text: string): Record<string, string>;
  varText(text: string, v: BandVar, N: number): string;
  varName(v: BandVar): string;
  bpmOf(g: BandGenre, seed: number): number;
  formOf(g: BandGenre | string, seed: number, rules?: BandRules | null, curve?: string | number[]): BandFormShown | null;
  beatSketch(g: BandGenre, seed: number, role?: string): Record<string,string>;
  buildSweep(section: {role:string}): boolean;
  playerStyles(t: number): { value:string; label:string }[];
  playerControls(g: BandGenre, t: number): { field:string; label:string; value:number }[];
  genreParts(g: Partial<BandGenre>): BandGenreParts; sectionParts(g: Partial<BandGenre>, sec: Partial<BandGenreSection> | null | undefined, P?: BandGenreParts): BandSectionParts;
  progBars(p: BandGenreProg, meter?: string): { degs: number[]; r2: (number | null)[] | null; q: string[][] | null };
  barBeats(meter?: string): number; PROG_NAMES: string[]; QUALITIES: string[]; PART_DEFAULT: number; PART_ANY: number;
  themeText(th: BandTheme | null | undefined): string;
  drumText(lanes: Record<string, string> | null | undefined): string;
  drumPattern(lanes: Record<string, string> | null | undefined, name?: string, bar?: number): BandLibPattern;
  themePattern(text: string, role: number, key: number, scale: number[] | null | undefined, name?: string, bar?: number): BandLibPattern;
  library(key: number, scale: number[] | null | undefined): BandLibRec[];
  LIB_FEELS: string[];
  // sounds
  MODELLED: Record<string, string>; SOUNDS: Record<string, string>; WHO: Record<string, string | null>; AMPS: Record<string, string>; APPROX: Record<string, string>;
  KITS: Record<string, string>; MACHINE_KITS: string[];
  isChant(g: BandGenreRef | string | null | undefined): boolean;
  chantKind(g: BandGenreRef | string | null | undefined): BandChantKind | null;
  kitFor(g: BandGenre): string;
  soundFor(g: BandGenre, member: number): string;
  lyricFor(g: BandGenre, member: number): string;
  // casting
  tagOf(g: BandGenreRef | null | undefined): string;
  productionStyleOf(g: BandGenreRef | null | undefined): string | null;
  setCast(doc: BandCast | null | undefined): boolean;
  cast(): BandCast | null;
  vocalStyleFor(g: BandGenre | null | undefined, snd?: string): BandVocalStyle | null;
  castRange(g: BandGenre, m: number): number[];
  PHRASINGS: string[];
  phrasingOf(voice: string | null | undefined): number;
  castVoice(P: Patch | null | undefined, v: BandVocalStyle | null, m: number, snd: string | undefined): boolean;
  castAmp(g: BandGenre): string | null;
  crashOf(g: BandGenre): string | null;
  castOf(g: BandGenre | string | null): BandCastOf | null;
  // the form
  FORMS: Record<string, [BandRole, number | 'F' | 'H' | '2F', number][]>;
  RANGES: Record<string, number[]>; HIGH: Set<string>;
  rangeFor(sound: string, m: number): number[];
  /** ranges for the players beside the four, in addition to RANGES */ REACH: Record<string, number[]>;
  /** models that stand for several sizes of an instrument */ SIZES: Set<string>;
  drumSet(g: BandGenre): boolean;
  // the producer
  kindsOf(g: BandGenre): BandKinds;
  canHear(patch: Patch | null | undefined, dst: string): boolean;
  produceTrack(song: BandSong, t: number, m: number, g: BandGenre, gx: BandGx): void;
  produceSong(out: BandSong, g: BandGenre): void;
  MIX_PROFILES: BandMixProfile[];
  mixProfile(g: BandGenreRef | string): BandFullProfile | null;
  eqProfile(g: BandGenreRef | string): BandMixProfile | null;
  userGlue(genre: BandGenre | string): number | undefined;
  userMix(genre: string): ((before: SongData, mixed: SongData) => void) | undefined;
  smartProfile(g: BandGenreRef): BandSmartProfile | undefined;
  hasInsert(name: string): boolean;
  hasColour(type: string, part: string): boolean;
  roleOfMember(tr: BandTrack, m: number): BandMixRole;
  profileTrack(song: BandSong, t: number, m: number, g: BandGenre, gx: BandGx): void;
  padOf(tr: BandTrack, re: RegExp, def: number): number;
  dynTrack(song: BandSong, t: number, m: number, g: BandGenre, gx: BandGx): void;
  profileSong(out: BandSong, g: BandGenre): void;
  // the sound style (section 25)
  STYLES: string[]; STYLE_RULES: [string, RegExp][]; FAMILY_STYLES: Record<string, string>; STYLE_NAMES: Record<string, string>;
  setStyles(map: Record<string, string> | null | undefined): void;
  guessStyle(g: BandGenreRef): string;
  styleOf(g: BandGenreRef | string): string;
  STYLE_SOUND: Record<string, BandStyleSound>;
  styleSound(g: BandGenreRef | string): BandStyleSound;
  spaceSong(out: BandBuiltSong, g: BandGenre): void;
  layerSong(out: BandBuiltSong, g: BandGenre): void;
  relayer(song: BandSong): void;
  // the effects pack (section 37)
  fxPackSong(out: BandBuiltSong, g: BandGenre): void;
  smartMixOpts(name: string | BandGenreRef): { target: number; limit: number; profile: BandSmartProfile };
  SOUND_TRIMS: Record<string, number>;
  useTrims(t: Record<string, number> | null): void;
  // the budget (section 22)
  OP_COST: Record<string, number>; POOL: number;
  FILTER_COST: number[]; // (each filter type's slots, M.FILTER_LIB's)
  patchCost(p: { ops?: (Operator | null)[]; filter?: number; drive?: number; bits?: number; rate?: number; crush?: number; age?: number } | null | undefined): number;
  opLayers(p: Patch | null | undefined, mode: number): { op: number }[];
  ARP_STEPS: number[];
  layerNotes(chain: Mangle[] | null | undefined, most: number, tail: number): number;
  budget(song: BandSong): BandBudget;
  fitBudget(song: BandSong, pool?: number): BandSong;
  /** set by whoever has the engine's SMART MIX */
  smartMix: ((song: BandSong) => unknown) | null;
  // plainchant
  CHANT_TEXTS: BandChantText[];
  latin(word: string): BandSyllable[];
  // build, addMember
  build(song: SongData | null, o?: BandBuildOpts | null): BandBuiltSong;
  flatten(song: BandSong, t: number, whole?: boolean): BandNote[][];
  addMember(song: BandSong, o?: BandAddOpts | null): BandBuiltSong;
  // reading a song back
  seedProfile(song: BandBuiltSong): BandSeedProfile;
  seedDifference(before: BandSeedProfile, after: BandSeedProfile): BandSeedDifference | null;
  chordInfo(song: BandBuiltSong): (bar: number, step: number) => number[];
  describe(song: BandBuiltSong, bars?: number, from?: number): string;
  // an empty song
  ECHO_FEED: number;
  chainFx(song: BandSong | null | undefined): BandSong | null | undefined;
  initTrack(i: number, o?: Partial<BandTrack>): BandTrack;
  initSong(n?: number | null): BandSong;
  defaultMembers(song: { tracks?: { name?: string; mode?: number }[] }): (number | 'new')[];
  // MORE LIKE (section 18)
  membersOf(song: BandSong): number[];
  inferGenre(song: BandSong): { name: string; inferred: boolean; why: string };
  moreLike(song0: BandSong, o?: { amount?: number; seed?: number; genre?: string } | null): BandSong;
  // the arranger (section 28)
  oneIsRight(g: BandGenre): boolean;
  FILLS: Record<string, BandFill>;
  DRUMMERS: Record<string, BandDrummer>;
  drummerOf(g: BandGenreRef | string): BandDrummer;
  rollGenre(g: BandGenre, seed: number, takes?: BandTakes): BandGenre;
  PLAN_WORDS: Record<string, string[]>;
  LANE_WORDS: Record<string, string>;
  subOf(chunk: BandNote[][], BN: number, drum: boolean, whole?: boolean): BandSubOf | null;
  ownPattern(song: BandSong, si: number, t: number): BandPattern | null;
  arrangeSong(out: BandBuiltSong, g: BandGenre, gx: BandGx, units: BandUnits, lanesAt: Set<number>): void;
  fillOnCall(out: BandBuiltSong, gx: BandGx, units: BandUnits): void;
  LYRICS: Record<string, Record<string, BandLyricText>>;
  singsWords(sound?: string | null): boolean;
  lyricBankOf(g: BandGenre): { key: string; lang: string; text: BandLyricText };
  syllables(text: string | null | undefined): string[];
  singWords(out: BandSong, t: number, units: BandUnits, bank: { lang: string; text: BandLyricText }, custom: string | null): number;
  rapBar(bar: number, inn: number, BN: number): BandLineNote[];
  players(list: unknown, steps: number): BandPlayer[];
  membersWanted(ms: BandMembersWanted): number[];
  scoreBars(song:SongData & {band?:BandRecord|null},meter:BandMeter):GenreBar[];
  notesAtPass(pat: BandPattern, pass: number, at?: { song: SongData; tr?: Track; drum: boolean; before: number }): BandPatternNote[];
  feelOf(name: string | null | undefined): BandFeel;
  NOT_DEVELOP: Record<string, string>;
  // the song's scale, and the chords of its genres
  scaleOfGenre(name: string): string | null;
  sectionGenres(song: BandSong | null | undefined): (string | null)[];
  songGenres(song: BandSong | null | undefined, at?: number): string[];
  genreSequences(name: string, song?: { scale?: string } | null): BandSequence[];
  chordLibrary(song: BandSong, at?: number): { genre: string; style: string; scale: string | null; items: BandSequence[] }[];
  sectionScales(song: BandSong): (string | null)[];
  styleOfGenre(n: string): string | null;
  modeNote(key: number, from: string, to: string): (n: number) => number;
  modeShift(song: BandSong, to: string): BandSong;
  /** in a browser: the genres, the cast and the presets fetched */
  ready?: Promise<unknown>;
}

// node's, as the composer reads them (in node it loads cast.json from beside itself)
declare var global: typeof globalThis | undefined;
declare var __dirname: string;
declare module 'fs' { export function readFileSync(path: string, enc: string): string; }
declare module 'path' { export function join(...parts: string[]): string; }
/** a table of known keys, read by an open name (which may miss) */
type BandTable<K extends string, V> = Record<K, V> & Record<string, V | undefined>;

// ---- the genre slider (ui/genre-slider.js, docs/GENRE-SLIDER.md)
type GenreSliderLayerId = 'feel' | 'drums' | 'bass' | 'harmony' | 'scale' | 'ornament' | 'instruments' | 'formMix';
interface GenreSliderDeps { M?: S88Model; band?: BandApi; S?: S88SchemaApi }
type GenreSliderTargetSpec =
  | string
  | {
      isTarget?: boolean;
      genre?: string;
      primary?: string;
      blendGenre?: string;
      secondary?: string;
      blendAmount?: number;
      mix?: number;
      [k: string]: unknown;
    };
interface GenreSliderOpts {
  crossings?: Record<string, number>;
  position?: number;
  layers?: Partial<Record<GenreSliderLayerId, number>> | null;
  held?: Partial<Record<GenreSliderLayerId, number>> | null;
  seed?: number;
  deps?: GenreSliderDeps;
}
interface GenreSliderAccountRow {
  id: GenreSliderLayerId;
  name: string;
  pos: number;
  changed: boolean;
  summary: string;
}
interface GenreSliderResult {
  song: Song;
  targetName: string;
  layers: Record<GenreSliderLayerId, number>;
  account: GenreSliderAccountRow[];
  summary: string;
  metrics: { contourRatio: number; outOfScale: number; emptyParts: number };
}
interface GenreSliderTarget {
  isTarget: boolean;
  name: string;
  pulse: BandPulse;
  [k: string]: unknown;
}
interface GenreSliderTune {
  pulse: BandPulse;
  [k: string]: unknown;
}
interface GenreSliderApi {
  LAYERS: readonly { id: GenreSliderLayerId; name: string; window: [number, number] }[];
  LAYER_IDS: readonly GenreSliderLayerId[];
  layerPositions(pos: number, overrides?: Partial<Record<GenreSliderLayerId, number>> | null,
    crossings?: Record<string, number>): Record<GenreSliderLayerId, number>;
  makeTarget(deps: GenreSliderDeps | undefined, spec: GenreSliderTargetSpec, seed?: number): GenreSliderTarget;
  extractTune(song: SongData, band: BandApi): GenreSliderTune;
  measureContour(orig: GenreSliderTune, next: GenreSliderTune, band: BandApi): { matched: number; total: number; ratio: number; phraseEndsKept: boolean };
  remapBarStep(step: number, src: BandPulse, dst: BandPulse): number;
  slide(song: SongData, targetSpec: GenreSliderTargetSpec, opts?: GenreSliderOpts): GenreSliderResult;
}
interface Window {
  S88GenreSlider: GenreSliderApi;
}
