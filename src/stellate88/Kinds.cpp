// The kinds' table and what they share (Kinds.h). A new kind: its models in a file of its own, a row here, its type
// at the end of Model.h's OpType, and the same row in ui/model.js (build/s88kinds --js prints it).
#include "Kinds.h"
#include "Model.h"
#include "S88Fft.h"
#include "Samples.h"
#include "Hand.h"
#include "Wild.h"
#include <cstring>
#include <string>

namespace s88 {
namespace kind {
namespace {

// ---- PHYS: physical models past the pluck. A waveguide pipe (a reed, a jet), a bowed string, a modal bank (a bell,
// a bar, a mallet's tuned bar, a disc, a tube), a string scanned as a wave
const Model PHYS_MODELS[] = { REED, JET, BOWED, BELL, BAR, MALLET, DISC, TUBE, SCANNED, VIOLIN, VIOLA, CELLO, ARCO_BASS,
    ACCORDION, HARMONICA, REED_ORGAN, CONGA, BONGO, DAYAN, BAYAN, DJEMBE, FRAME, SHAKER, TAMBOURINE, MATERIAL_VOICE,
    TIMPANI, DARBUKA, CAJON, CLAVES, WOODBLOCK, COWBELL, TRIANGLE,
    MELODICA, TONEWHEEL, PIPE_ORGAN, // (32..34: Kinds.h PHYS_MELODICA)
    SECTION_MODELS[0], SECTION_MODELS[1], SECTION_MODELS[2], SECTION_MODELS[3], // (35..42: Kinds.h PHYS_SECTIONS)
    SECTION_MODELS[4], SECTION_MODELS[5], SECTION_MODELS[6], SECTION_MODELS[7],
    AGOGO, TAIKO, TOM, // (43..45: Kinds.h PHYS_AGOGO)
    VIOL, SARANGI, JINGHU, ERHU, // (46..49: Kinds.h PHYS_FIDDLES)
    SHO, KHAEN }; // (50, 51: Kinds.h PHYS_MOUTH_ORGANS)
constexpr uint64_t SOLO = 0x1e00 | 0xfull << PHYS_FIDDLES, BOW = SOLO | 0x4;
constexpr unsigned WIND = 0x3, MODAL = 0xF8, SCAN = 0x100;
constexpr uint64_t FREE_REEDS = 0xe000 | 1ull << PHYS_MELODICA | 3ull << PHYS_MOUTH_ORGANS, WHEELS = 1ull << PHYS_TONEWHEEL, PIPES = 1ull << PHYS_PIPES;
constexpr uint64_t ARCO = 0xfull << PHYS_SECTIONS, PIZZ = 0xfull << PHYS_PIZZ;
constexpr uint64_t SKIN = 0xfe3f0000 | 7ull << PHYS_AGOGO, LOOSE = 0xc00000;
const Field PHYS_FIELDS[] = {
    { "pos", "DRAWBARS", "The drawbars: ballad, jazz, shout, gospel, all out", WHEELS },
    { "posY", "PERC", "Percussion as a note is struck", WHEELS },
    { "posZ", "ROTARY", "The speaker: braked, slow, fast", WHEELS },
    { "damp", "CLICK", "The contacts of the keys, clean to dirty", WHEELS },
    { "snap", "DRIVE", "How hard the valves are pushed", WHEELS },
    { "cons", "HARMONIC", "Percussion: the third short, long, the second long, short", WHEELS },
    { "breath", "SCANNER", "Vibrato, then chorus", WHEELS },
    { "pos", "STOPS", "From one soft flute through the principals to the full organ", PIPES },
    { "posY", "WIND", "The pressure in the chest", PIPES },
    { "posZ", "SHAKE", "The tremulant: the wind shaken", PIPES },
    { "damp", "VOICING", "The mouths cut low and dull to high and bright", PIPES },
    { "cons", "CHIP", "The air at the mouth as a pipe speaks", PIPES },
    { "breath", "AIR", "The wind heard in the tone", PIPES },
    { "snap", "TEMPER", "Each pipe a hair out of tune", PIPES },
    { "pos", "PRESSURE", "Air pressure on the tongues", FREE_REEDS },
    { "posY", "GAP", "Tongue clearance and bend", FREE_REEDS },
    { "posZ", "BANK", "Air direction between the two banks", FREE_REEDS & ~(3ull << PHYS_MOUTH_ORGANS) },
    { "posZ", "PIPE", "How near the bamboo is tuned to its reed: thin at 0, round and loud in full", 3ull << PHYS_MOUTH_ORGANS },
    { "pos", "STRIKE", "Contact hardness and force", SKIN | LOOSE },
    { "posY", "PLACE", "From the rim to the center", 0x4C3F0000 | 2ull << PHYS_AGOGO },
    { "posZ", "PRESS", "Hand tension on the skin", SKIN },
    { "snap", "ROLL", "Repeated strokes on a held note", SKIN },
    { "snap", "SHAKE", "Keep collisions going on a held note", LOOSE },
    { "posZ", "SPEED", "Bow direction and speed, still in the middle", SOLO },
    { "dens", "BODY", "The wood: none, the instrument itself in the middle, then more than it has", SOLO | ARCO | PIZZ },
    { "breath", "OPEN", "The open strings ringing with what is played", SOLO | ARCO | PIZZ },
    { "posZ", "PLAYERS", "How many play the note: one to eight. PIZZ: to four", ARCO | PIZZ },
    { "detune", "APART", "How far the players are from one another in time and tuning", ARCO | PIZZ },
    { "cons", "SCORE", "Over 50: every key. Under 50: only the keys this section takes when the four share the keyboard", ARCO | PIZZ },
    { "pos", "BOW", "How hard the bows press", ARCO },
    { "posY", "PLACE", "Where the bows sit, from the bridge up the string", ARCO },
    { "damp", "VIBRATO", "How far the fingers rock", ARCO },
    { "snap", "TREMOLO", "Up to 50: one long bow. Over 50: the bows turn, slow to fast", ARCO },
    { "pos", "FINGER", "The flesh of the finger to its tip", PIZZ },
    { "posY", "PLACE", "Where the string is plucked, the end to the middle", PIZZ },
    { "damp", "DAMP", "How quickly the strings die away", PIZZ },
    { "pos", "BREATH", "How hard it is blown", WIND },
    { "pos", "BOW", "How hard the bow presses", BOW },
    { "pos", "HARD", "The mallet, soft felt to hard wood", MODAL | SCAN },
    { "posY", "REED", "The reed, soft to stiff. JET: the lip, far to near", WIND },
    { "posY", "PLACE", "Where the bow sits, from the bridge up the string", BOW },
    { "posY", "PLACE", "Where it is struck, the edge to the middle", MODAL | SCAN },
    { "posZ", "SPEED", "How fast the string moves under the scan", SCAN },
    { "damp", "DAMP", "How quickly it dies away", 0x2ffffff | 7ull << PHYS_AGOGO },
    { "snap", "NOISE", "Breath in the tone", WIND },
};
// ---- ADD: additive in full. Sixteen drawn partials each with its own envelope; a sample analysed into partials as
// it plays and resynthesised
const Model ADD_MODELS[] = { DRAWN, RESYNTH };
const Field ADD_FIELDS[] = {
    { "partials", "PARTIALS", "The sixteen partials, drawn", 0 },
    { "pos", "TILT", "Partial envelopes: left the highs swell late, right they die first", 0 },
    { "posY", "STRETCH", "The partials pulled apart, as a stiff string or a bell has them", 0 },
    { "posZ", "MORPH", "From the drawn partials to the ones found in the sample", 0x2 },
    { "sample", "SAMPLE", "The sample analysed into partials", 0x2 },
    { "dens", "SPEED", "How fast it moves through the sample. 0 holds one moment", 0x2 },
};
// ---- SPECTRA: a phase vocoder on the operator's sample: time and pitch apart, a moment held, the bands blurred; and
// the sample as a cloud of grains (THE GRANULAR OSCILLATOR, Granular.cpp). HOLD, CROSS and the PARTICLES: 57.11
const Model SPECTRA_MODELS[] = { STRETCH, FREEZE, SMEAR, GRAINS, HOLD, CROSS, PARTICLES, WAVE_PARTICLES };
const Field SPECTRA_FIELDS[] = {
    { "sample", "SAMPLE", "The sample the vocoder reads", 0x7F },
    { "table", "SET", "The waves the grains are cut from, or the tone CROSS shapes", 0xA0 },
    { "pos", "PLACE", "Where in the sample. Move it to scrub", 0x6F },
    { "pos", "HOLD AT", "How far into the sample it plays before it is held", 0x10 },
    { "pos", "SHAPE", "Which wave of the set the grains are cut from", 0x80 },
    { "posY", "SPEED", "Time through the sample, pitch apart: 0 still, the middle as recorded", 0x25 },
    { "posY", "DRIFT", "How far the held moment wanders through the sample", 0x10 },
    { "posZ", "BLUR", "Each band slow to change: the sound smeared in time", 0x37 },
    { "posY", "SIZE", "How long each grain is, 5 ms to 400 ms", 0x8 },
    { "dens", "DENSITY", "Grains begun a second, 2 to 200", 0x8 },
    { "posZ", "SPRAY", "The place and start of each grain, thrown by chance", 0x8 },
    { "detune", "SPRD", "The pitch of each grain, thrown up to this many cents", 0x8 },
    { "posY", "SIZE", "How long each grain is, 1 ms to 400 ms", 0xC0 },
    { "dens", "RATE", "How often grains come: one a second, up to the pitch of the key", 0xC0 },
    { "posZ", "SCATTER", "When they come: 0 evenly, 100 by chance", 0xC0 },
    { "detune", "SPRD", "The pitch of each grain, thrown: up to an octave", 0xC0 },
    { "pw", "WINDOW", "The shape of each grain: square, smooth, or struck", 0xC8 },
    { "snap", "WIDTH", "Each grain its own place, left to right", 0xC0 },
    { "breath", "VARY", "Each grain its own place in the source, length, window and loudness", 0xC0 },
    { "pw", "WAVE", "Which wave of the set is the tone", 0x20 },
    { "dens", "DETAIL", "How finely the shape of the sample is followed", 0x20 },
    { "cons", "AMOUNT", "From the tone as it is to the shape of the sample on it", 0x20 },
};
// ---- VECTOR: four sources mixed by a joystick, and wave sequencing: a chain of waves in time
const Model VECTOR_MODELS[] = { JOYSTICK, SEQUENCE, SHUFFLE };
const Field VECTOR_FIELDS[] = {
    { "table", "SET", "The wave cube: its frames are the sources", 0 },
    { "pos", "X", "The joystick, left to right", 0x1 },
    { "posY", "Y", "The joystick, down to up", 0x1 },
    { "detune", "SPRD", "The four sources tuned apart", 0x1 },
    { "dens", "STEP", "How long each wave lasts, by the tempo: short to long", 0x6 },
    { "damp", "BLEND", "Steps cut hard, or each wave blending into the next", 0x6 },
};
// ---- SPLICE: a sampled attack spliced onto a synthesised sustain
const Model SPLICE_MODELS[] = { SPLICE_SAW, SPLICE_SQUARE, SPLICE_PULSE, SPLICE_TRIANGLE, SPLICE_SINE };
const Field SPLICE_FIELDS[] = {
    { "sample", "ATTACK", "The sampled attack", 0 },
    { "pos", "JOIN", "How long the attack plays before the sustain takes over", 0 },
    { "posY", "TONE", "How bright the sustain is", 0 },
    { "snap", "MIX", "How loud the attack is against the sustain", 0 },
    { "pw", "PW", "Pulse width", 0x4 },
    { "start", "START", "Where in the sample the attack starts", 0 },
};
// ---- SHAPER: waveshaping. A sine through the harmonic polynomials (a bar a harmonic) or a drawn transfer curve
const Model SHAPER_MODELS[] = { HARMONIC, CURVE, COMPLEX };
const Field SHAPER_FIELDS[] = {
    { "partials", "CURVE", "HARMONIC: a bar a harmonic. CURVE: the transfer curve, drawn", 3 },
    { "pos", "DRIVE", "How far the sine is pushed into the curve", 3 },
    { "pos", "FOLD", "How far the wave is folded back on itself", 4 },
    { "posY", "ENV", "The envelope pushes it further: brighter when louder", 0 },
    { "posZ", "BIAS", "Pushed off centre: the even harmonics", 3 },
    { "posZ", "SYMMETRY", "The folds pushed off centre: the even harmonics", 4 },
    { "dens", "FM", "How hard the modulation oscillator bends the wave", 4 },
    { "damp", "RATIO", "The modulation oscillator against the note, a quarter to eight times", 4 },
    { "pw", "TIMBRE", "The wave before the folder: sine, then triangle, then square", 4 },
};
// ---- FORMANT: the research studios' formant methods. FOF (a grain a formant a period), VOSIM (a burst of squared
// sines a period) and LPC (a buzz through a ten-pole lattice: built-in vowels, or a sample analysed as it plays); and
// CHOIR, up to eight singers with a throat, a pitch and a moment of their own (Choir.cpp)
const Model FORMANT_MODELS[] = { FOF, VOSIM, LPC, LPC_SAMPLE, CHOIR };
const Field FORMANT_FIELDS[] = {
    { "pos", "VOWEL", "The vowel, A E I O U", 0x15 },
    { "pos", "FORMANT", "The formant, low to high", 0x2 },
    { "pos", "PLACE", "Where in the sample. Move it to scrub", 0x8 },
    { "posY", "SIZE", "The throat, big to small", 0x15 },
    { "posY", "PULSES", "Pulses a period, 1 to 8", 0x2 },
    { "posY", "SPEED", "How fast it moves through the sample. 0 holds one moment", 0x8 },
    { "posZ", "EDGE", "Soft to buzzy", 0x3 },
    { "posZ", "BREATH", "From a buzz to a whisper", 0xC },
    { "posZ", "SPREAD", "How far apart the singers are, in pitch and in time", 0x10 },
    { "cons", "SINGERS", "How many sing, one to eight", 0x10 },
    { "snap", "VIBRATO", "How deep the vibrato of each singer is", 0x10 },
    { "damp", "SOFT", "From a bright voice to a gentle one", 0x10 },
    { "breath", "BREATH", "Air in the voices", 0x10 },
    { "sample", "SAMPLE", "The speech the predictor follows", 0x8 },
};
// ---- CHAOS: chaotic oscillators (two attractors read as audio) and maps (iterated at the pitch)
const Model CHAOS_MODELS[] = { BUTTERFLY, SPIRAL, LOGISTIC, BOOMERANG };
const Field CHAOS_FIELDS[] = {
    { "pos", "CHAOS", "From a steady orbit to chaos", 0 },
    { "posY", "SMOOTH", "The steps of the map glided", 0xC },
};

// ---- FM6 and FM4 (section 70): a whole FM voice in the slot, its numbers a single-voice file's (Op::fm, FmVoice.h).
// The model is the sine's character: CLEAN, or VINTAGE (the chip's steps and its converter's)
const Model FM6_MODELS[] = { FM6_CLEAN, FM6_VINTAGE };
const Field FM6_FIELDS[] = {
    { "fm", "VOICE", "The six operators: algorithm, envelopes, ratios, levels", 0 },
    { "pos", "BRIGHT", "The modulators louder or softer: brighter or darker", 0 },
    { "posY", "TIME", "Every envelope slower or faster", 0 },
};
const Model FM4_MODELS[] = { FM4_CLEAN, FM4_VINTAGE };
const Field FM4_FIELDS[] = {
    { "fm", "VOICE", "The four operators: waves, envelopes, ratios, levels", 0 },
    { "pos", "BRIGHT", "The modulators louder or softer: brighter or darker", 0 },
    { "posY", "TIME", "Every envelope slower or faster", 0 },
};

// Grand 3 is the sole grand. Una corda uses the soft pedal.
const Model PIANO_MODELS[] = { GRAND_3 };
// (the stretch is the patch's dens, 50 as a tuner sets it: not on the card, which holds seven)
const Field PIANO_FIELDS[] = {
    { "pos", "HAMMER", "The felt, soft to hard. Harder is brighter", 0 },
    { "posY", "STRIKE", "Where the hammer meets the string, near the end or further in", 0 },
    { "posZ", "STIFF", "How stiff the strings are: their partials pulled sharp", 0 },
    { "detune", "DETUNE", "The strings of a key tuned apart. 12 is as the grand was tuned", 0 },
    { "damp", "DECAY", "How long the strings ring", 0 },
    { "snap", "BODY", "The ring of the soundboard and the knock of the case", 0 },
    { "sub", "LID", "The lid, open at 0, shut at 100", 0 },
};

// ---- WIND (docs/WIND.md): a wind instrument simulated, not sampled. A saxophone: a reed beating on a conical bore,
// its tone holes and bell, and the player's breath, lip, tongue, throat and voice (Reed.cpp, the bore's parts in
// Bore.h). The model is the size: one simulation, four horns
const Model WIND_MODELS[] = { SAX_SOPRANO, SAX_ALTO, SAX_TENOR, SAX_BARITONE, OBOE, ENGLISH_HORN, BASSOON, CONTRABASSOON,
    CLARINET, BASS_CLARINET, FLUE_FLUTE, FLUE_PICCOLO, FLUE_RECORDER, FLUE_PAN, FLUE_SHAKUHACHI, FLUE_OCARINA,
    REED_CHANTER, REED_SHEHNAI, DRONES, FLUE_BOTTLE, FLUE_WHISTLE,
    FLUE_NEY, FLUE_KAVAL, FLUE_QUENA, FLUE_TIN, REED_UILLEANN };
constexpr unsigned DRONE = 1u << 18, REEDS = 0x20303ff, FLUES = 0x1f8fc00, BLOWN = REEDS | FLUES;
const Field WIND_FIELDS[] = {
    { "pos", "BREATH", "How hard it is blown. Too little and only air comes", 0 },
    { "posY", "LIP", "The embouchure: loose and dark to tight and thin, then bitten shut", REEDS },
    { "posY", "LIP", "Where the jet aims: on the edge, hollow, to off it, full", FLUES },
    { "damp", "REED", "The reed, soft to hard", REEDS | DRONE },
    { "damp", "JET", "How far the air travels to the edge: near and bright to far and dark", FLUES },
    { "cons", "TONGUE", "How each note starts, breath alone to a hard tongue", BLOWN },
    { "breath", "NOISE", "Air in the tone", 0 },
    { "snap", "GROWL", "The player hums into the horn", REEDS },
    { "snap", "FLUTTER", "The tongue rolls", FLUES },
    { "posZ", "THROAT", "The vocal tract: open, or tuned to the note for altissimo", REEDS },
    { "posZ", "PULSE", "Vibrato of the breath", FLUES },
};

// ---- BRASS (docs/WIND.md 9): brass simulated, not sampled. Lips that the breath pushes open, a mouthpiece, a bore with
// valves or a slide, a bell, the wave steepening as it travels; the player's breath, lip, tongue; mutes (Brass.cpp). The
// model is the instrument. Bits: 0 TRUMPET, 1 FLUGEL, 2 TROMBONE, 3 HORN, 4 TUBA, 5 CORNETT
const Model BRASS_MODELS[] = { BRASS_TRUMPET, BRASS_FLUGEL, BRASS_TROMBONE, BRASS_HORN, BRASS_TUBA, BRASS_CORNETT };
const Field BRASS_FIELDS[] = {
    { "pos", "BREATH", "How hard it is blown. Too little and the lips only buzz", 0 },
    { "posY", "LIP", "Lip tension: on the note at the middle, a slot down or up at the ends", 0 },
    { "posZ", "VALVE", "Valves part way down: a choked, nasal tone", 0x3B },
    { "posZ", "SLIDE", "How the slide moves between notes: quick, or a smear", 0x4 },
    { "damp", "BRASS", "How readily it blares when loud: none at 0, as built at the middle", 0 },
    { "snap", "MUTE", "Open, then straight, cup and harmon mutes, then a plunger that opens with each note", 0x17 },
    { "snap", "HAND", "The hand in the bell: out, in, then stopped", 0x8 },
    { "cons", "TONGUE", "How each note starts, breath alone to a hard tongue", 0 },
    { "breath", "FLUTTER", "The tongue rolls: a flutter in the tone", 0 },
    { "sub", "PLAYERS", "One player, then two, three and four on the same line", 0 },
};

// ---- BUILT (docs/INSTRUMENT.md 11, Built.h): an instrument built of parts and joins from a description. The model is
// the instrument (the shipped ones, BuiltLib.h, written from ui/spl/instruments by tools/instrument_build.mjs); a field
// is a control of the instruments that have it (bit m: model m)
const Field BUILT_FIELDS[] = { S88_BUILT_FIELDS };

// ---- NET (Net.h): a graph of units. The model is a shipped patch; the operator's own is its "net". The knobs are the patch's
const Field NET_FIELDS[] = {
    { "pos", "X", "The first knob, wherever the cables of the patch take it", 0 },
    { "posY", "Y", "The second knob", 0 },
    { "posZ", "Z", "The third knob", 0x17f },
};

// ---- GUITAR (docs/GUITAR.md, Guitar.h): plucked strings by physical model, each instrument fitted to recordings of a
// real one. The model is the instrument. Bits: 0 NYLON, 1 STEEL, 2 ELECTRIC, 3 BASS (fingered), 4 PICKED BASS (another
// electric bass, picked), 5 UPRIGHT (a double bass, plucked), 6 HARP, 7 UKULELE, 8 BANJO, 9 SITAR, 10 MANDOLIN, 11 OUD,
// 12 KOTO, 13 DULCIMER (hammered), 14 MUTED (the electric under the palm), 15 HARMONICS, 16 FRETLESS, 17 SLAP (the thumb), 18 POP
// (the finger under the string), 19 SHAMISEN, 20 PIPA, 21 BIWA, 22 GUQIN, 23 GUZHENG,
// 24 QANUN, 25 BOUZOUKI, 26 TRES, 27 CAVAQUINHO, 28 CHARANGO, 29 SAZ, 30 THEORBO, 31 CELLO, 32 RESONATOR, 33 PEDAL STEEL, 34 TUMBI. HARP, KOTO and DULCIMER have a string a key, and no neck
const Model GUITAR_MODELS[] = { GUITAR_NYLON, GUITAR_STEEL, GUITAR_ELECTRIC, GUITAR_BASS, GUITAR_PICKED, GUITAR_UPRIGHT,
    GUITAR_HARP, GUITAR_UKULELE, GUITAR_BANJO, GUITAR_SITAR, GUITAR_MANDOLIN, GUITAR_OUD, GUITAR_KOTO, GUITAR_DULCIMER,
    GUITAR_MUTED, GUITAR_HARMONICS, GUITAR_FRETLESS, GUITAR_SLAP, GUITAR_POP, GUITAR_SHAMISEN,
    GUITAR_PIPA, GUITAR_BIWA, GUITAR_GUQIN, GUITAR_GUZHENG, GUITAR_QANUN, GUITAR_BOUZOUKI, GUITAR_TRES, GUITAR_CAVAQUINHO, GUITAR_CHARANGO, GUITAR_SAZ, GUITAR_THEORBO, GUITAR_CELLO, GUITAR_RESONATOR, GUITAR_PEDAL_STEEL, GUITAR_TUMBI };
const Field GUITAR_FIELDS[] = {
    { "pos", "PICK", "What plucks: flesh, a nail, then a hard pick", 0 },
    { "posY", "PLUCK", "Where it is plucked: near the bridge, or over the neck", 0 },
    { "posZ", "NECK", "Where the hand plays: first position, or up the neck", 0x3BE7FCFBFULL },
    { "damp", "DECAY", "How long the strings ring. Low is muted", 0 },
    { "snap", "BODY", "How much the body rings, knocks and takes from the strings", 0x5FFF8BFE3ULL },
    { "snap", "PICKUP", "Where the pickup sits: by the bridge, thin, to the neck, full", 0x20007401CULL },
    { "cons", "SYMPATHY", "The other open strings ringing along", 0 },
};

// ---- STRUCK (docs/STRUCK.md, StruckKeys.h): struck and plucked keyboards, bars and bells by physical model, each measured
// from recordings of a real one. The model is the instrument. Bits: 0 TINE, 1 REED, 2 PLUCKREED, 3 CLAV, 4 HARPSICHORD, 5 STAGE GRAND, 6 MARIMBA, 7 VIBES, 8 XYLOPHONE, 9 GLOCK, 10 CELESTA, 11 CROTALES, 12 CHIMES, 13 MUSIC BOX, 14 KALIMBA, 15 STEEL PAN, 16 UPRIGHT, 17 GRAND
const Model STRUCK_MODELS[] = { STRUCK_TINE, STRUCK_REED, STRUCK_PLUCKREED, STRUCK_CLAV, STRUCK_HARPSICHORD, STRUCK_STAGE_GRAND, STRUCK_MARIMBA, STRUCK_VIBES, STRUCK_XYLOPHONE, STRUCK_GLOCK, STRUCK_CELESTA, STRUCK_CROTALES, STRUCK_CHIMES, STRUCK_MUSIC_BOX, STRUCK_KALIMBA, STRUCK_STEEL_PAN, STRUCK_UPRIGHT, STRUCK_GRAND };
const Field STRUCK_FIELDS[] = {
    { "pos", "HAMMER", "What strikes: soft to hard. The middle is as it was measured", 0x3002F },
    { "pos", "PLECTRUM", "The quill, soft to hard", 0x10 },
    { "pos", "MALLET", "What strikes: soft yarn to hard plastic", 0xFFC0 },
    { "posY", "PLACE", "Where it is struck or plucked", 0 },
    { "posZ", "PICKUP", "The pickup: level with the tine or reed, mellow; to one side, barking", 0x7 },
    { "posZ", "STIFF", "How stiff the strings are: their partials pulled sharp", 0x30038 },
    { "posZ", "TUBE", "The resonators under the bars, shut to open", 0x5C0 },
    { "damp", "DECAY", "How long it rings. 50 as measured", 0 },
    { "snap", "NOISE", "The knock of the blow and the thump of the frame", 0x3FFF9 },
    { "cons", "MOTOR", "The fans in the resonators: still at 0, then slow to fast", 0x80 },
    { "cons", "TREMOLO", "The tremolo built into the piano, off at 0, then deeper", 0x3 },
    { "cons", "4 FOOT", "A second choir of strings an octave up", 0x10 },
    { "cons", "OUT OF TUNE", "How far the strings of a key have slipped apart. Low: a tuned piano", 0x30000 },
    { "cons", "PICKUPS", "Under the strings at 0, over them from 25, both from 50, one against the other from 75", 0x8 },
    { "sub", "ROCKERS", "The four tone switches. All down at 0, then fewer, warm ones first, and none at 100: silence", 0x8 },
    { "breath", "MUTE", "The slider at the end: free at 0, then shorter, then a dry knock", 0x8 },
    { "dens", "TIP", "The rubber under the key. Low: new and hard. 50 as measured. High: soft, and it sticks", 0x8 },
};

// ---- WILD (docs/WILD.md, Wild.h): people, birds, machines and strange bodies, each a physical description. Every one takes
// what modulates it as a push. Bits: 0 SHOUT, 1 CROWD, 2 ANSWER, 3 SYRINX, 4 GEARS, 5 PRESS, 6 STEAM, 7 BRAKE, 8 SWARM,
// 9 SCRAPE, 10 ICE, 11 WHISTLER, 12 BODY, 13 SEA, 14 HELICOPTER, 15 SHOT, 16 CLAPS, 17 TELEPHONE, 18 FRET, 19 BREATH, 20 SWELL,
// 21 TUTTI
const Model WILD_MODELS[] = { WILD_SHOUT, WILD_CROWD, WILD_ANSWER, WILD_SYRINX, WILD_GEARS, WILD_PRESS, WILD_STEAM, WILD_BRAKE,
    WILD_SWARM, WILD_SCRAPE, WILD_ICE, WILD_WHISTLER, WILD_BODY, WILD_SEA, WILD_HELICOPTER, WILD_SHOT, WILD_CLAPS, WILD_TELEPHONE,
    WILD_FRET, WILD_BREATH, WILD_SWELL, WILD_TUTTI };
const Field WILD_FIELDS[] = {
    { "pos", "EFFORT", "From a murmur to a yell: brighter, tighter, the jaw wider", 0x7 },
    { "posY", "SIZE", "The throat: a giant, a man, a woman, a child", 0x7 },
    { "posZ", "ROUGH", "The folds overblown: cycles in pairs, then fours, then none alike", 0x7 },
    { "cons", "WORD", "AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP", 0x5 },
    { "cons", "WORD", "Anything at 0, then AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP", 0x2 },
    { "dens", "PEOPLE", "One person, up to twelve", 0x1 },
    { "dens", "PEOPLE", "Three people, ten, then thousands behind them", 0x2 },
    { "dens", "EARS", "How little of their own note they need to hear", 0x4 },
    { "detune", "APART", "How far from each other in pitch and time", 0x5 },
    { "snap", "TOGETHER", "Each when they like, or all on the beat", 0x2 },
    { "damp", "FAR", "How far away they are", 0x3 },
    { "damp", "HOLD", "How long they shout after the note has gone", 0x4 },
    { "breath", "AGE", "Young and clear to old and shaking", 0x7 },
    { "sub", "TAPE", "The throat and the word sped up with the key, as a sampler did", 0x1 },
    { "pos", "PRESSURE", "The breath: short syllables, longer, then no gap between them", 0x8 },
    { "posY", "SHAPE", "Each syllable: dips, rises, arches, falls, dips", 0x8 },
    { "posZ", "SWEEP", "How far each syllable moves in pitch", 0x8 },
    { "dens", "SPEED", "Syllables a second, 1.5 to 45", 0x8 },
    { "cons", "PHRASE", "HOLD, TRILL, SPEEDING UP, TWO NOTES, WARBLE, BUZZ, FLOURISH, THREES", 0x8 },
    { "sub", "SECOND", "The other half of the throat sings too: close, to a twelfth above", 0x8 },
    { "snap", "TONE", "A pure whistle to a harsh string of pulses", 0x8 },
    { "damp", "SIZE", "The windpipe: a wren to a crane", 0x8 },
    { "breath", "BREATH", "Air in the tone", 0x8 },
    { "pos", "LOAD", "How hard it works", 0x70 },
    { "posY", "SIZE", "The casing or the chimney, small to large", 0x50 },
    { "posY", "METAL", "What it strikes: a tuned rail, a bar, a plate", 0x20 },
    { "posZ", "WEAR", "Good as new to nearly broken", 0x30 },
    { "posZ", "WHISTLE", "The whistle, on the key", 0x40 },
    { "dens", "SPEED", "Turns or strokes a beat: 1/4 1/2 1 1.5 2 3 4 6 8 12 16 24 32", 0xF0 },
    { "snap", "BEARING", "A flaw in the bearing, tapped as each ball passes", 0x10 },
    { "cons", "BELT", "The belt: its hum, and the slap of its join", 0x10 },
    { "cons", "CHORD", "The other two bells of the whistle", 0x40 },
    { "damp", "RING", "How long the metal rings", 0x30 },
    { "sub", "SPIN UP", "How long it takes to get to speed, and to stop", 0x10 },
    { "breath", "AIR", "Valves and leaks", 0x60 },
    { "pos", "PRESS", "How hard the shoe is pressed", 0x80 },
    { "posY", "MODE", "Which note of the disc sings", 0x80 },
    { "posZ", "WARP", "The disc out of true: in and out once a turn", 0x80 },
    { "snap", "GRIT", "The rub under the squeal", 0x80 },
    { "cons", "GROAN", "The shoe sticks and lets go", 0x80 },
    { "sub", "STOP", "How soon the brake wins. The squeal grows as it slows", 0x80 },
    { "pos", "STIR", "How restless they are", 0x100 },
    { "posY", "WIDE", "How large the swarm is, and how near you stand", 0x100 },
    { "posZ", "WING", "A soft hum to a hard buzz", 0x100 },
    { "dens", "COUNT", "One to sixteen", 0x100 },
    { "detune", "APART", "How unlike their notes are", 0x100 },
    { "snap", "TOGETHER", "They listen, and fall into step", 0x100 },
    { "cons", "CHIRP", "Flying at 0, then chirping, faster", 0x100 },
    { "pos", "PRESS", "How hard the point is pressed", 0x200 },
    { "posY", "STUFF", "Wood to steel", 0x200 },
    { "posZ", "ROUGH", "Even ridges, on the key, to broken stone", 0x200 },
    { "dens", "SPEED", "The hand. At the middle the ridges pass at the key", 0x200 },
    { "snap", "ROLL", "A point that slides, or a ball that rolls", 0x200 },
    { "damp", "RING", "How long it rings", 0x200 },
    { "pos", "BLOW", "How hard the crack", 0xC00 },
    { "posY", "FAR", "How far it has come: a click, a chirp, a long fall", 0xC00 },
    { "posZ", "HOPS", "How many times it comes back", 0xC00 },
    { "damp", "RING", "How long the ice holds its note", 0x400 },
    { "damp", "LAST", "How well each hop survives", 0x800 },
    { "breath", "AIR", "The hiss with it", 0xC00 },
    { "pos", "STRIKE", "What strikes, soft to hard; or how much of what feeds it gets in", 0x1000 },
    { "posY", "SHAPE", "A string, a bar, a drumhead, a plate, a bell", 0x1000 },
    { "posZ", "SIZE", "Small to large. The middle is the key", 0x1000 },
    { "cons", "STUFF", "Rubber, wood, metal, glass", 0x1000 },
    { "damp", "RING", "How long it rings", 0x1000 },
    { "snap", "MELT", "The shape goes on to a bell while it rings, sooner", 0x1000 },
    { "pos", "SWELL", "From ripples to breakers", 0x2000 },
    { "posY", "SHORE", "Flat sand to steep stones that knock", 0x2000 },
    { "dens", "OFTEN", "A wave every eleven seconds, to one every two or three", 0x2000 },
    { "damp", "DRAG", "The water running back, and the stones with it", 0x2000 },
    { "breath", "WIND", "The wind over it", 0x2000 },
    { "sub", "GULLS", "A gull, now and then", 0x2000 },
    { "pos", "SLAP", "How hard each blade cuts the air the last one stirred", 0x4000 },
    { "posZ", "FLY", "Hovering at 0, then round you, wider", 0x4000 },
    { "dens", "ENGINE", "Pistons to a turbine that whines", 0x4000 },
    { "snap", "BLADES", "Two, three, four, five", 0x4000 },
    { "cons", "TAIL", "The small rotor at the back, on the key", 0x4000 },
    { "breath", "WASH", "The air it throws down", 0x4000 },
    { "sub", "SPIN UP", "How long it takes to get to speed, and to stop", 0x4000 },
    { "pos", "POWER", "How large the charge", 0x8000 },
    { "posY", "PLACE", "An open range, a room, a street, a valley", 0x8000 },
    { "dens", "AGAIN", "One shot at 0, then so many a beat while the key is held", 0x8000 },
    { "snap", "CRACK", "The bullet breaks the sound barrier, and is heard first", 0x8000 },
    { "cons", "GLANCE", "How often the bullet strikes a stone and goes off whining", 0x8000 },
    { "damp", "ECHO", "How much the place answers", 0x8000 },
    { "sub", "CASE", "The empty case lands", 0x8000 },
    { "posY", "FAR", "How far away it is", 0x4000 },
    { "posZ", "FAR", "How far away it is", 0xA000 },
    { "pos", "KEEN", "Polite to delighted: how fast, and how soon they all join in", 0x10000 },
    { "posY", "SOFT", "Bare hands to gloves", 0x10000 },
    { "dens", "PEOPLE", "One person to twelve hundred. Lower keys have more", 0x10000 },
    { "snap", "TOGETHER", "Each at their own pace, or all on the beat", 0x10000 },
    { "damp", "HALL", "The room they are in", 0x10000 },
    { "sub", "WHISTLES", "Someone whistles through their fingers", 0x10000 },
    { "cons", "WHOOPS", "Someone calls out, now and then", 0x10000 },
    { "pos", "HARD", "How hard the clapper is thrown", 0x20000 },
    { "posY", "APART", "The second bell over the first: nearly the same, to an octave", 0x20000 },
    { "posZ", "LOOSE", "The receiver rattles on its hook", 0x20000 },
    { "dens", "SPEED", "The current that drives it, 14 to 32 a second", 0x20000 },
    { "cons", "PATTERN", "Without a stop, American, British, French, Japanese, each half beat, each beat", 0x20000 },
    { "damp", "RING", "How long the bells ring", 0x20000 },
    { "snap", "BOX", "The wood or the plastic round it", 0x20000 },
    { "pos", "SPEED", "A slow hand to a quick one", 0x40000 },
    { "posY", "REACH", "How far along the neck it goes", 0x40000 },
    { "posZ", "WOUND", "New strings, bright, to old ones, dull. Right is new", 0x40000 },
    { "dens", "AGAIN", "Once at 0, then on and on while the key is held", 0x40000 },
    { "snap", "LAND", "The finger coming down", 0x40000 },
    { "cons", "STRING", "The note it lands on", 0x40000 },
    { "damp", "RING", "How long that note rings", 0x40000 },
    { "breath", "SKIN", "Dry fingers: more rub, less squeak", 0x40000 },
    { "pos", "EFFORT", "From asleep to out of breath", 0x80000 },
    { "posY", "MOUTH", "The shape of the mouth, A E I O U", 0x80000 },
    { "posZ", "KEY", "Lips drawn round until the air sings the key", 0x80000 },
    { "dens", "AGAIN", "In as the key goes down and out as it comes up at 0, then breathing on the beat", 0x80000 },
    { "cons", "SHIVER", "The cold, or fear", 0x80000 },
    { "damp", "LUNGS", "How long a breath is", 0x80000 },
    { "snap", "LIPS", "The small sound of lips parting", 0x80000 },
    { "sub", "OUT", "How much is let go when the key comes up", 0x80000 },
    { "pos", "STEEP", "Even all the way, or late and all at once", 0x100000 },
    { "posY", "BRIGHT", "Dark bronze to bright", 0x100000 },
    { "dens", "LANDS", "Beats until it arrives: 0 1/2 1 1.5 2 3 4 6 8", 0x100000 },
    { "damp", "AFTER", "It stops dead at 0, then rings on as a struck one", 0x100000 },
    { "breath", "WASH", "The hiss of the bronze against its notes", 0x100000 },
    { "pos", "FORCE", "Together, or thrown: the brass and drums come forward and it opens", 0x200000 },
    { "posY", "SEATS", "Strings and winds alone, everybody, brass alone", 0x200000 },
    { "posZ", "GRIT", "The converter: coarser steps, and slower", 0x200000 },
    { "cons", "CHORD", "Octaves, a fifth, major, minor, a fourth, diminished, two fourths, and the great minor stroke", 0x200000 },
    { "dens", "WEIGHT", "Basses, tuba, kettledrums and the big drum under it", 0x200000 },
    { "damp", "LENGTH", "A stab to the whole hall. Low keys are longer", 0x200000 },
    { "breath", "AIR", "The cymbal over it", 0x200000 },
    { "snap", "AGE", "A clean hall, to an old record in an old sampler: one ear, flat and loud", 0x200000 },
};

// ---- HAND (docs/HANDS.md, Hand.h): what is struck, scraped, shaken and rubbed by hand. The model is the instrument; a key is one
// of its strokes. Bits: 0 CLAPS, 1 SNAPS, 2 TAP SHOES, 3 GUIRO, 4 WASHBOARD, 5 SLEIGH BELLS, 6 SURDO, 7 TIMBALES, 8 DHOL, 9 TABLA,
// 10 PAKHAWAJ, 11 MRIDANGAM, 12 KENDANG, 13 SARON, 14 KENONG, 15 GONG, 16 CUICA, 17 JAW HARP, 18 JANGGU
const Model HAND_MODELS[] = { HANDS_CLAPS, HANDS_SNAPS, HANDS_TAPS, HANDS_GUIRO, HANDS_WASHBOARD, HANDS_SLEIGH, HANDS_SURDO, HANDS_TIMBALES,
    HANDS_DHOL, HANDS_TABLA, HANDS_PAKHAWAJ, HANDS_MRIDANGAM, HANDS_KENDANG, HANDS_SARON, HANDS_KENONG, HANDS_GONG, HANDS_CUICA, HANDS_JAW, HANDS_JANGGU };
const Field HAND_FIELDS[] = {
    { "pos", "STRIKE", "What lands: soft and round to hard and bright", 0x4FFFF },
    { "pos", "RUB", "How hard the wet cloth holds the stick", 0x10000 },
    { "pos", "PLUCK", "How hard the finger leaves the tongue: the clang as it goes", 0x20000 },
    { "cons", "STROKE", "At 0 the twelve keys of an octave are the strokes. From 1, one stroke, and the key tunes it", 0x41FFF },
    { "cons", "TONGUE", "At 0 the tongue stands on the key of the song and a key is an overtone of it. Over 50 each key is a harp of its own", 0x20000 },
    { "dens", "PEOPLE", "One pair of hands, up to six", 0x3 },
    { "posZ", "APART", "How far apart they land", 0x3 },
    { "posY", "ROOM", "The room they stand in: none, a small one, a large live one", 0x7 },
    { "posY", "SPEED", "How fast the stick or the arm goes", 0x38 },
    { "posY", "PLACE", "Each stroke as it is played in the middle, nearer the rim below, nearer the centre above", 0x41FC0 },
    { "posY", "PLACE", "On the boss in the middle, off it to either side", 0x8000 },
    { "posY", "WET", "A damp cloth, held and squealing, to a wet one that slides", 0x10000 },
    { "posY", "MOUTH", "How far forward the tongue of the player is: the overtone that is heard", 0x20000 },
    { "posZ", "PRESS", "A hand leaning on the skin: higher and shorter", 0x41FC0 },
    { "posZ", "BREATH", "Breath drawn through the harp: louder, longer, with air in it", 0x20000 },
    { "damp", "DAMP", "How soon it dies. 50 as it is", 0x6FFFF },
    { "snap", "ROLL", "Blow after blow while the key is held", 0x4FFC0 },
    { "snap", "TO AND FRO", "One rub at 0, then back and forth, faster", 0x10000 },
    { "sub", "SONG KEY", "Over 50 the drum is tuned to the key of the song, as its player would", 0xE00 },
};

template <class T, size_t N> constexpr int count(const T (&)[N]) { return int(N); }
#define S88_KIND(name, tip, cost, M, F) { name, tip, cost, count(M), M, count(F), F }
// (in the order of Model.h's OpType, from OP_PHYS)
const Def DEFS[] = {
    S88_KIND("PHYS", "Blown, bowed and struck: physical models", 4, PHYS_MODELS, PHYS_FIELDS),
    S88_KIND("ADD", "Additive: partials with their own envelopes", 6, ADD_MODELS, ADD_FIELDS),
    S88_KIND("SPECTRA", "Phase vocoder and grains: stretch, hold, cross, scatter", 12, SPECTRA_MODELS, SPECTRA_FIELDS),
    S88_KIND("VECTOR", "Four waves by joystick, or in sequence", 4, VECTOR_MODELS, VECTOR_FIELDS),
    S88_KIND("SPLICE", "A sampled attack, a synthesised sustain", 3, SPLICE_MODELS, SPLICE_FIELDS),
    S88_KIND("SHAPER", "Waveshaping, and a complex oscillator that folds", 2, SHAPER_MODELS, SHAPER_FIELDS),
    S88_KIND("FORMANT", "Formant waves: FOF, VOSIM, LPC", 6, FORMANT_MODELS, FORMANT_FIELDS),
    S88_KIND("CHAOS", "Chaotic oscillators and maps", 2, CHAOS_MODELS, CHAOS_FIELDS),
    S88_KIND("FM6", "Six-operator FM: 32 algorithms, its banks read", 4, FM6_MODELS, FM6_FIELDS),
    S88_KIND("FM4", "Four-operator FM: eight waves, its banks read", 3, FM4_MODELS, FM4_FIELDS),
    S88_KIND("PIANO", "A grand piano, modelled: hammer, strings, board", 6, PIANO_MODELS, PIANO_FIELDS),
    S88_KIND("WIND", "Wind simulated: a reed, a cone, a player", 3, WIND_MODELS, WIND_FIELDS), // (Reed.cpp)
    S88_KIND("BRASS", "Brass simulated: lips, a mouthpiece, a bore, a bell", 3, BRASS_MODELS, BRASS_FIELDS), // (Brass.cpp)
    S88_KIND("BUILT", "Instruments built of parts: a struck string, a saxoflute", 8, BUILT_MODELS, BUILT_FIELDS), // (BuiltKind.cpp)
    S88_KIND("GUITAR", "Guitars modelled: strings, a pluck, a body or a pickup", 4, GUITAR_MODELS, GUITAR_FIELDS), // (Guitar.cpp)
    S88_KIND("STRUCK", "Electric pianos, harpsichord, mallets and bells, modelled", 4, STRUCK_MODELS, STRUCK_FIELDS), // (StruckKeys.cpp)
    S88_KIND("NET", "Units joined two-way: anything playing anything", 8, NET_MODELS, NET_FIELDS), // (NetKind.cpp)
    S88_KIND("WILD", "Shouts, birds, machines and strange bodies, all synthesis", 6, WILD_MODELS, WILD_FIELDS), // (Wild.h)
    S88_KIND("HAND", "Drums, claps, gongs, scraped and shaken things, stroke by stroke", 6, HAND_MODELS, HAND_FIELDS), // (Hand.h)
};
#undef S88_KIND

struct KindFftPlans {
    cfft_plan p[11] = {}; // indices 0..10 correspond to sizes 2^0..2^10 (1..1024)
    KindFftPlans() {
        for (int k = 1; k <= 10; ++k) p[k] = make_cfft_plan(size_t(1) << k);
    }
    ~KindFftPlans() {
        for (int k = 1; k <= 10; ++k) if (p[k] != nullptr) destroy_cfft_plan(p[k]);
    }
    cfft_plan get(int n) const noexcept {
        if (n <= 1 || n > 1024 || (n & (n - 1)) != 0) return nullptr;
        int k = 0;
        while ((1 << k) < n) ++k;
        return p[k];
    }
};
const KindFftPlans& kindFftPlans() {
    static const KindFftPlans plans;
    return plans;
}

} // namespace

const Def* defOf(int opType) { return opType >= OP_PHYS && opType < OP_PHYS + count(DEFS) ? &DEFS[opType - OP_PHYS] : nullptr; }

bool takesUnison(int opType, int wave) {
    const Def* d = defOf(opType);
    return d != nullptr && d->models[wave < 0 ? 0 : wave >= d->nModels ? d->nModels - 1 : wave].uni;
}

bool ownsEnvelope(int opType) {
    const Def* d = defOf(opType);
    return d != nullptr && d->nModels > 0 && d->models[0].done != nullptr;
}
Breath breathOf(const Ctl& c) {
    const Env& e = c.op->env;
    return c.wide ? Breath { 5, 1, 100, e.r } : Breath { e.a, e.d, e.s, e.r };
}
bool finished(Play& s, float* buf, int opType) {
    const Def* d = defOf(opType);
    if (d == nullptr || s.opType != opType || s.tick == nullptr || s.model < 0 || s.model >= d->nModels || d->models[s.model].done == nullptr) return true;
    return d->models[s.model].done({ buf, s.st });
}

namespace {
int copiesOf(const Model& m, const Ctl& c) { return m.uni && c.nu > 1 ? (c.nu > 8 ? 8 : c.nu) : 1; }
// copy u's control: its pitch, and (at its start) where its cycle starts
Ctl copyCtl(const Ctl& c, int u) {
    Ctl q = c;
    q.hz = c.hz * c.mult[u];
    q.phase = float(apart(c.nu, u));
    return q;
}
} // namespace

void noteOn(Play& s, float* buf, const Ctl& c) {
    if (s.opType == OP_BUILT) dropBuilt(s);
    const Def* d = defOf(c.op->type);
    s.tick = nullptr;
    s.opType = -1;
    s.model = -1;
    s.nu = 1;
    if (d == nullptr) return;
    s.opType = c.op->type;
    s.model = c.wave < 0 ? 0 : c.wave >= d->nModels ? d->nModels - 1 : c.wave;
    std::memset(buf, 0, sizeof(float) * memLen);
    std::memset(s.st, 0, stateBytes);
    const Model& m = d->models[s.model];
    s.nu = copiesOf(m, c);
    if (s.nu == 1) m.start({ buf, s.st }, c);
    else for (int u = 0; u < s.nu; ++u) m.start(copyMem(s, buf, u), copyCtl(c, u));
    s.tick = m.tick;
}

void control(Play& s, float* buf, const Ctl& c) {
    const Def* d = defOf(c.op->type);
    if (d == nullptr) { s.opType = -1; s.model = -1; s.tick = nullptr; return; }
    const int want = c.wave < 0 ? 0 : c.wave >= d->nModels ? d->nModels - 1 : c.wave;
    // (the kind, model, or its unison changed under the note: it starts again)
    if (c.op->type != s.opType || want != s.model || s.tick != d->models[want].tick || copiesOf(d->models[want], c) != s.nu) noteOn(s, buf, c);
    const Model& m = d->models[s.model];
    if (s.nu == 1) m.block({ buf, s.st }, c);
    else for (int u = 0; u < s.nu; ++u) m.block(copyMem(s, buf, u), copyCtl(c, u));
}

const char* jsTable() {
    static std::string js;
    if (!js.empty()) return js.c_str();
    for (const Def& d : DEFS) {
        std::string id = d.name;
        for (char& ch : id) if (ch >= 'A' && ch <= 'Z') ch = char(ch + ('a' - 'A'));
        js += std::string("  ") + d.name + ": { get tip() { return window.S88L10n?.t('model-kind-" + id + "-tip') ?? ''; }, cost: " + std::to_string(d.cost) + ", models: [";
        for (int m = 0; m < d.nModels; ++m) {
            // Preserve the engine names used by saved NET patches while
            // publishing the workstation's generic instrument labels.
            const char* label = d.models[m].name;
            if (!std::strcmp(label, "DOBRO")) label = "RESONATOR";
            if (!std::strcmp(label, "PLUCKREED")) label = "PLUCKED REED";
            if (!std::strcmp(label, "CLAVINET")) label = "CLAV";
            js += std::string(m ? ", '" : "'") + label + "'";
        }
        unsigned uni = 0;
        for (int m = 0; m < d.nModels; ++m) if (d.models[m].uni) uni |= 1u << m;
        js += "], uni: " + std::to_string(uni) + ", fields: [";
        for (int f = 0; f < d.nFields; ++f)
            js += std::string(f ? ", ['" : "['") + d.fields[f].key + "', '" + d.fields[f].label + "', '" + d.fields[f].tip + "', " + std::to_string(d.fields[f].models) + "]";
        js += "] },\n";
    }
    return js.c_str();
}

void fft(float* re, float* im, int n, bool inv) {
    if (re == nullptr || im == nullptr || n <= 1) return;
    if (const cfft_plan plan = kindFftPlans().get(n); plan != nullptr) {
        // Shared immutable plans + thread-local scratch keep Spectral.cpp zero-alloc and thread-safe.
        thread_local double work[2048];
        thread_local double scratch[2048];
        for (int i = 0; i < n; ++i) { work[i * 2] = double(re[i]); work[i * 2 + 1] = double(im[i]); }
        const int rc = inv
            ? cfft_backward_scratch(plan, work, 1.0, scratch)
            : cfft_forward_scratch(plan, work, 1.0, scratch);
        (void)rc;
        for (int i = 0; i < n; ++i) { re[i] = float(work[i * 2]); im[i] = float(work[i * 2 + 1]); }
        return;
    }
    fftComplex(re, im, n, inv, false);
}

double sampleHz(const Sample& s) { return 440.0 * s88m::pow(2.0, (double(s.root) + double(s.tune) / 100 - 69) / 12); }

void vowelAt(float x, float size, float* f, float* a, float* b) {
    // A E I O U, a tenor's: five formants each (hertz), their levels (dB) and bandwidths (hertz)
    static const float F[5][5] = { { 650, 1080, 2650, 2900, 3250 }, { 400, 1700, 2600, 3200, 3580 }, { 290, 1870, 2800, 3250, 3540 }, { 400, 800, 2600, 2800, 3000 }, { 350, 600, 2700, 2900, 3300 } };
    static const float A[5][5] = { { 0, -6, -7, -8, -22 }, { 0, -14, -12, -14, -20 }, { 0, -15, -18, -20, -30 }, { 0, -10, -12, -12, -26 }, { 0, -20, -17, -14, -26 } };
    static const float B[5][5] = { { 80, 90, 120, 130, 140 }, { 70, 80, 100, 120, 120 }, { 40, 90, 100, 120, 120 }, { 40, 80, 100, 120, 120 }, { 40, 60, 100, 120, 120 } };
    const float p = clip(x, 0, 1) * 4;
    const int i = p >= 4 ? 3 : int(p);
    const float t = p - float(i);
    const float k = float(s88m::pow(2.0, double(clip(size, 0, 1)) - 0.5)); // SIZE: the formants half an octave down to half up
    for (int q = 0; q < 5; ++q) {
        f[q] = (F[i][q] + (F[i + 1][q] - F[i][q]) * t) * k;
        a[q] = float(s88m::pow(10.0, double(A[i][q] + (A[i + 1][q] - A[i][q]) * t) / 20));
        b[q] = B[i][q] + (B[i + 1][q] - B[i][q]) * t;
    }
}

} // namespace kind
} // namespace s88
