// STELLATE 88 song model and constant tables, as in the prototype's engine.js.
// Plain C++17, no JUCE: the same code runs headless, in the plugin and (later) in WebAssembly.
#pragma once
#include "Regions.h"
#include "Lanes.h"
#include "SingerPhrase.h"
#include "ChoirParts.h"
#include "ScorePlayer.h"
#include "BowedModels.h"
#include "Tracks.h"
#include "SongLimits.h"
#include "InsertCapacity.h"
#include "ExternalNode.h"
#include "IoMatrix.h"
#include "Take.h"
#include "Mpe.h"
#include "Tempo.h"
#include "Chip.h"
#include "Material.h"
#include "TapeCopy.h"
#include "TapeTable.h"
#include "RoomCopy.h"
#include "SurfaceCopy.h"
#include "LossMotion.h"
#include "TxProgram.h"
#include "Eq.h"
#include "Json.h"
#include "FreeForm.h"
#include "Life.h"
#include "Words.h" // (the words side: PhonemeStream.h, the stream to VOICE)
#include "Tables.h"
#include <deque>
#include <algorithm>
#include <array>
#include <map>
#include <memory>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>
#include "Maths.h"
#include "MicroProg.h"

namespace s88 { namespace built { struct Pool; } namespace graph { struct Use; struct Numbers; } namespace drone { struct Spec; } namespace tabletop { struct Spec; } namespace fourth { struct Spec; } namespace rhythm { struct Rows; } namespace singer { class Line; struct TrackLine; } }

namespace s88 {
struct SampleAlts; // (Vintage.h: a SAMPLE operator's coded copies)
constexpr double PI = 3.14159265358979323846;

constexpr int legacyTracks = 16;
constexpr int numTracks = S88_TRACKS, numVoices = 32, numOps = 4; // tracks x 32 voices, and as many for the MANGLE operators' layers
constexpr int numGhosts = 2; // per track: stolen voices fading out
constexpr int minPads = 8, maxPads = 16; // a DRUMS track's kit: 8 pads, or as many as 16 (a pad is a voice, so maxPads <= numVoices)
static_assert(numTracks >= 1 && numTracks <= 32, "bit masks over the tracks are ints"); // (1: one instrument by itself, move/)
constexpr int numBuses = 16; // a song has as many as it asks for, up to these: each one's memory is made with it (Buses.h)

// the operator types (spec section 1), by their names in the song
// OP_MANGLE reserves its table index and plays as OFF.
enum OpType { OP_OFF, OP_OSC, OP_FM, OP_TABLE, OP_PD, OP_PLUCK, OP_SAMPLE, OP_VOICE, OP_DRUM, OP_MANGLE,
              OP_PHYS, OP_ADD, OP_SPECTRA, OP_VECTOR, OP_SPLICE, OP_SHAPER, OP_FORMANT, OP_CHAOS, // (roadmap 1c, section 57: Kinds.h; a kind's WAVE is its model)
              OP_FM6, OP_FM4, // (section 70: a whole FM voice in the slot, FmVoice.h)
              OP_PIANO, // (docs/PIANO.md: the grand by physical model, Piano.h)
              OP_WIND, // (WIND: a saxophone simulated, Reed.cpp; docs/WIND.md)
              OP_BRASS, // (BRASS: brass simulated, Brass.cpp; docs/WIND.md 9)
              OP_BUILT, // (BUILT: an instrument built of parts and joins from a description, Built.h; docs/INSTRUMENT.md 11)
              OP_GUITAR, // (GUITAR: plucked strings by physical model, fitted to recordings, Guitar.h; docs/GUITAR.md)
              OP_STRUCK, // (STRUCK: struck and plucked keyboards, bars and bells by physical model, StruckKeys.h; docs/STRUCK.md)
              OP_NET, // (NET: Neural 9's graph, units joined two-way, a patch or a cube of them; Net.h, docs/MODELLER.md)
              OP_WILD, // (WILD: people, birds, machines and strange bodies by physical description, Wild.h; docs/WILD.md)
              OP_HAND, // (HAND: what is struck, scraped, shaken and rubbed by hand, stroke by stroke, Hand.h; docs/HANDS.md)
              OP_TYPE_COUNT };
// PULSE&TRI and PULSE&TRI&SAW (section 24): the STELLATE 84's other AND-ed waves, at 11 and 12 (8..10 were version 1's tables:
// an OSC with one of those loads as a TABLE)
// Section 31: the library (13..28: band-limited tables made at load, OscLib.h, a SUPERSAW and ADDITIVE drawn partials)
// and the noises (29..38), appended: the numbers before hold
enum Wave { W_SINE, W_TRIANGLE, W_SAW, W_PULSE, W_TRISAW, W_PULSESAW, W_NOISE, W_METAL, W_PULSETRI = 11, W_PTS = 12,
            W_HALFSINE, W_FULLSINE, W_TRISAWM, W_PARABOLIC, W_EXPO, W_LOG, W_STEP4, W_STEP8, W_STEP16, W_ORGAN, W_FORMANT,
            W_BITWISE, W_ALU, W_FOLD, W_SUPERSAW, W_ADDITIVE,
            W_PINK, W_BROWN, W_BLUE, W_VIOLET, W_GREY, W_VELVET, W_CRACKLE, W_DIGITAL, W_LOOPNOISE, W_SHNOISE, W_COUNT };
constexpr int W_LIB0 = W_HALFSINE, W_LIB1 = W_FOLD;      // the table waves (OscLib.h), in order
constexpr int W_NOISE0 = W_PINK, W_NOISE1 = W_SHNOISE;   // the noise kinds (WHITE is W_NOISE, as ever)
inline bool isNoiseWave(int w) { return w >= W_NOISE0 && w <= W_NOISE1; }
inline int oscWave(int w) { return w < 0 ? 0 : w > W_METAL && w < W_PULSETRI ? W_METAL : w >= W_COUNT ? W_COUNT - 1 : w; }
constexpr int numPartials = 16; // ADDITIVE: the drawn partials' amplitudes, 0..100 each

enum PdShape { PD_SAW, PD_SQUARE, PD_PULSE, PD_DOUBLESINE, PD_SAWPULSE, PD_RESO1, PD_RESO2, PD_RESO3, PD_COUNT };
enum PluckExcite { PL_NOISE, PL_SOFT, PL_PICK, PL_BOWED, PL_COUNT };
enum DrumModel { DR_BOOM_KICK, DR_CLUB_KICK, DR_BOOM_SNARE, DR_CLUB_SNARE, DR_TOM, DR_CONGA, DR_RIM, DR_CLAP, DR_CLOSEDHAT, DR_OPENHAT, DR_CYMBAL, DR_COWBELL,
    DR_CLAVES, DR_MARACAS, DR_CLUB_TOM, DR_CLUB_RIM, DR_CLUB_CLAP, DR_CLUB_HAT, DR_CLUB_OPEN, DR_CRASH, DR_RIDE,
    // the machines of docs/CLONES.md (DrumsMore.cpp), in their order there
    DR_FLY_KICK, DR_FLY_SNARE, DR_FLY_TOM, DR_FLY_CLOSED, DR_FLY_OPEN, DR_FLY_CYMBAL,
    DR_SB_KICK, DR_SB_SNARE, DR_SB_RIM, DR_SB_HAT, DR_SB_CYMBAL, DR_SB_MARACAS, DR_SB_CLAVES, DR_SB_COWBELL, DR_SB_BONGO, DR_SB_TAMB, DR_SB_GUIRO, DR_SB_METAL,
    DR_JQ_KICK, DR_JQ_SNARE, DR_JQ_TOM, DR_JQ_WOOD, DR_JQ_SHAKER, DR_JQ_CYMBAL, DR_JQ_BELL,
    DR_LG_KICK, DR_LG_SNARE, DR_LG_CLAP, DR_LG_CLOSED, DR_LG_OPEN, DR_LG_TOM, DR_LG_STICK, DR_LG_BELL, DR_LG_CONGA, DR_LG_CABASA, DR_LG_TAMB, DR_LG_CRASH, DR_LG_RIDE,
    DR_CS_KICK, DR_CS_SNARE, DR_CS_TOM, DR_CS_CLOSED, DR_CS_OPEN, DR_CS_CYMBAL, DR_COUNT };
// the singers (spec section 21, "Voice types"): the classic four, ROBOT and WHISPER, then the characters (roadmap 14.3)
enum VoiceType { VT_BASS, VT_TENOR, VT_ALTO, VT_SOPRANO, VT_ROBOT, VT_WHISPER, VT_CHILD, VT_OLDMAN, VT_OLDWOMAN, VT_GIANT,
                 VT_CHIPMUNK, VT_DIVA, VT_MONK, VT_GHOST, VT_BREATHER, VT_GOBLINS, VT_COCAINE, VT_LUTEFISK, VT_PRIMASOW,
                 VT_PONDTENOR,
                 // Paul's new voices (roadmap, Voices you design 2) and the others to try
                 VT_SCREAMER, VT_YELLER, VT_SCATTER, VT_CROONER, VT_HOTLADY, VT_ENCHANTRESS, VT_PERSIANCAT, VT_BELTER,
                 VT_FALSETTO, VT_SOULSHOUTER, VT_YODELER, VT_THROATSINGER, VT_DEATHGROWL, VT_PUNKSNEER, VT_CHANTEUSE,
                 VT_FLAMENCO, VT_BLUESMOAN, VT_LULLABY, VT_SNAP, VT_COUNT };
enum GlideMode { GM_ALWAYS, GM_LEGATO, GM_SLIDE };
enum KeyPriority { KP_LAST, KP_LOW, KP_HIGH };
enum TrackMode { MODE_POLY, MODE_MONO, MODE_DRUMS = 3, MODE_AUDIO = 4 }; // (2 is not used). AUDIO: clips on the song's bars (section 44)
// PARAPHONIC (section 65), a POLY track's voicing: OFF (a voice a key, each its own filter and envelopes), PARA (an
// oscillator a key, every key through one filter, one amp envelope and one VCA), DIVIDE (PARA with every key's pitch
// divided down from one top octave: each key's phase locked to its note on the clock, no drift). Trigger: ANY new key
// starts the shared envelopes again, or only the FIRST key after none were held
enum ParaMode { PARA_OFF, PARA_ON, PARA_DIVIDE, PARA_COUNT };
enum ParaTrig { PT_ANY, PT_FIRST };
// PLACE (section 67): a track's place around the listener. render: OFF (the strip's pan, as ever), PHONES (binaural:
// a parametric head, ITD, ILD and pinna notches), SPEAKERS (positioned by phase and delay across two speakers). az
// degrees (-180..180, 0 ahead, 90 right), el degrees (-90..90), dist metres (0.5..50); doppler: distance delays it, so a
// moving source bends its pitch; air: the highs fall away with distance
enum PlaceRender { PLACE_OFF, PLACE_PHONES, PLACE_SPEAKERS, PLACE_COUNT };
struct SpaceLfo { // Per-voice 3D Spatial LFO for the Space Cube (Stage.h)
    int shape = 0;   // 0=OFF, 1=ORBIT, 2=FIG8, 3=HELIX, 4=PENDULUM, 5=BOUNCE, 6=DRIFT
    float rate = 32; // 0..100 (tempo-synced musical cycle or free 0.03..4 Hz)
    int sync = 1;    // 1=tempo synced, 0=free Hz
    float size = 40; // 0..100 (3D excursion radius)
    float tilt = 20; // -90..90 degrees (orbital plane tilt)
    float phase = 0; // 0..360 degrees (starting phase)
    bool on() const { return shape > 0 && size > 0.f; }
};
static constexpr int maxVoicePlaces = 8;
struct VoicePlace { // Individual voice 3D placement inside the Space Cube (choir singer or poly synth voice)
    float x = 0, height = 0, depth = 25;
    SpaceLfo lfo;
};
struct StageSettings { // THE STAGE / SPACE CUBE (Stage.h): the song's, 0..100 each
    bool here = false, on = false;
    int bus = 0;       // where it stands: 0 the whole song, 1.. a bus. Whoever plays straight into it can stand there
    float size = 40, walls = 40, ear = 30, mix = 100, level = 50, aspect = 50; // (level: 50 = 0 dB; aspect: 50 = 1x width, 0..100 = 0.5x..2x)
    float value(int k) const { return k == 0 ? size : k == 1 ? walls : k == 2 ? ear : k == 3 ? mix : k == 4 ? level : aspect; }
};
struct PlaceSettings { int render = PLACE_OFF; float az = 0, el = 0, dist = 2; int doppler = 0, air = 1; };
// Internal algorithms shared with the stage, Verblab and Beatlab.
enum FxType { FX_OFF, FX_HALL, FX_PLATE, FX_ROOM, FX_GATED, FX_ECHO,
              FX_PINGPONG, FX_TAPE, FX_SHIMMER, FX_REVERSE };
// the per-track insert (section 3 of docs/STELLATE88.md)
// (FUZZ and DOUBLER, section 3.1; NOISE GATE, section 35: a gate and expander on the track's level, keyable. Appended,
// the numbering above holds)
enum InsertType {
    INS_OFF, INS_LAUGH, INS_USER, INS_EXT_HW, INS_WEATHER, INS_NOTICE,
#define LAB(id,name,n,price,matrix,block) INS_##id,
#include "LabRegistry.inc"
#undef LAB

    INS_LOOPLAB, INS_COUNT };
struct LoopPicture {
    using Ring = std::array<uint16_t,192>;
    Ring rings[4]{};
    unsigned version[4]{};
    float hot = 0;
};
inline bool isLab(int t) { return t >= INS_FUZZLAB && t < INS_LOOPLAB; }
struct InsertSlot;
namespace lab {
enum class Block {none,drive,filter,dynamics,eq,delay,space,modulation,pitch,beat};
inline Block blockOf(int type) {
    switch(type) {
#define LAB(id,name,n,price,matrix,block) case INS_##id: return Block::block;
#include "LabRegistry.inc"
#undef LAB
    default: return Block::none;
    }
}
inline int matrixOf(int type) {
    switch(type) {
#define LAB(id,name,n,price,matrix,block) case INS_##id: return matrix;
#include "LabRegistry.inc"
#undef LAB
    default: return 0;
    }
}
bool needsReturn(const InsertSlot&);
int latency(const float* p,double sr);
float start(int type, int q);
bool steps(int type, int q);
int cost(int type, const float* p);
}
constexpr int CONV_SAMPLE = 5; // (a CONVOLVER's mode past the factory's five impulses: a sample of the bank, by name)
// (tests only: a pure delay of round(P1) samples, reported as its latency (section 69). No name, so no song can ask for it)
constexpr int INS_TEST_DELAY = INS_COUNT + 1;
// the dynamics that hear a key (section 35): COMPRESSOR and NOISE GATE
inline bool insertKeyed(int type) { return isLab(type); }
// those with more settings than sixteen, which say what their pictures need (Engine.h, InsertNow)
inline bool insertWide(int type) { return isLab(type) || type == INS_LOOPLAB; }
// the inserts that run on the insert's ring (3 s, made when a song first asks: a pad's strip has none, and passes dry)
inline bool insertRinged(int type) { return type == INS_WEATHER; }
extern const char* const INSERT_NAMES[INS_COUNT];
// synced times: ECHO_SYNC for the delays (beats), RATE_SYNC for modulation, inserts and the stutter (beats)
constexpr int numEchoSync = 9, numRateSync = 8;
extern const double ECHO_SYNC_BEATS[numEchoSync]; // 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR
extern const double RATE_SYNC_BEATS[numRateSync]; // 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32
// perform smoothing: JUMP, STEP (next 16th), 1/4, 1 BAR, 2 BARS, 4 BARS (in sixteenths; STEP is -1)
constexpr int numSmooth = 8; // (1/2 and 8 BARS appended: the indexes before them hold)
extern const char* const SMOOTH_NAMES[numSmooth];
extern const double SMOOTH_STEPS[numSmooth];
// the master stutter's lengths, in sixteenths (the last, SHRINK, starts at 1/4 and halves down to 1/32)
constexpr int numStutterLen = 5;
extern const double STUTTER_STEPS[numStutterLen];

extern const float RATIOS[20];
// ring[i]: operator i multiplies its modulators' sum (ring modulation) instead of following it in phase
struct Algo { const char* name; int mods[4][3]; int numMods[4]; bool out[4]; bool ring[4]; };
constexpr int numAlgos = 12, ALGO_LAYER = 11;
extern const Algo ALGOS[numAlgos];
extern const double SYNC_BEATS[13];
extern const double DIV_STEPS[5];   // per track division, in sixteenths
extern const double ECHO_BEATS[6]; // v1's echo divisions, for migration
extern const char* const OP_TYPE_NAMES[OP_TYPE_COUNT];

// ---- the budget: the operator slots and the memory a song uses, held to song.limits where it has them (SongLimits.h).
// A sounding operator costs OP_COST of its kind for each of its unison voices (a VOICE: each singer). Every track shares
// the pool; a note that would go past it steals the least audible voice anywhere.
extern const int OP_COST[OP_TYPE_COUNT];
constexpr long romBytes = 16L << 20;                                          // the sample and wavetable ROM: 16 MB
// The memory, tallied in one place (Studio::memory): what each thing takes and which store holds it. ROM is the factory
// library; RAM holds what is the song's own. (The AUDIO tracks' takes are not in it: Studio::takeRoom.) MK_CUBES: the
// song's resampled cubes (14.9: song.cubes, 512 frames of 1024 points, 1 MB each)
enum MemStore { MEM_ROM, MEM_RAM, MEM_STORES };
enum MemKind { MK_LIBRARY, MK_TABLES_ROM, MK_USER_SAMPLES, MK_TABLES_DRAWN, MK_CUBES, MK_KINDS };
inline MemStore memStoreOf(MemKind k) { return k == MK_LIBRARY || k == MK_TABLES_ROM ? MEM_ROM : MEM_RAM; }
struct MemoryTally {
    long kind[MK_KINDS] = {};      // bytes, by kind
    long used[MEM_STORES] = {};    // bytes, by store
    long size[MEM_STORES] = {};    // each store's size
    long room(MemStore s) const { return size[s] > used[s] ? size[s] - used[s] : 0; }
    void add(MemKind k, long bytes) { kind[k] += bytes; used[memStoreOf(k)] += bytes; }
};

// a multi-stage envelope (MSEG, section 64): up to msegMax points, each reached in t ms (from the point before, the first
// from 0) at level l (0..1) along a curve c (-1..1: 0 straight, above it fast then slow, below it slow then fast). sus: the
// point it holds at while the key is down (-1 none); ls..le: the points a loop runs between (-1: no loop); loop: NONE,
// REPEAT (back to ls at once), ALTERNATE (back and forth), HOLD (through every point, the sustain point passed over, then
// held at the last); inv: the output upside down (1 - level). Let go, it runs on from the point after the sustain (or
// the loop's end); with none, or past the last point, it falls away over the envelope's R. n 0: none, the ADSR plays.
constexpr int msegMax = 16;
enum MsegLoop { ML_NONE, ML_REPEAT, ML_ALTERNATE, ML_HOLD, ML_COUNT };
struct Mseg { int n = 0, sus = -1, ls = -1, le = -1, loop = ML_NONE, inv = 0; float t[msegMax] = {}, l[msegMax] = {}, c[msegMax] = {}; };
struct Env {
    float a = 2, d = 400, s = 80, r = 300;
    // over: laid over an instrument that shapes its own notes (kind::ownsEnvelope, a drum's circuit). Without it, and without points,
    // such an instrument plays as it is and these numbers are not read. ring: the release is this one, and what is played goes on
    // under it; without it the instrument's own player lets go
    bool over = false, ring = false;
    Mseg m;
    Env() = default;
    Env(float a0, float d0, float s0, float r0) : a(a0), d(d0), s(s0), r(r0) {}
};
enum { MORPH_AUTO = 0, MORPH_ENV = 1 };

// A voice, as data: the factory's (Model.cpp VOICE_TYPES) or an operator's own (Op::voice, its JSON "voice"): its tract (cm), its range (MIDI lo..hi; a character with keep set sings
// a note outside it an octave or more in, the classic singers sing any note), the breath (aspiration), jitter and
// shimmer of its glottis, its vibrato (depth and rate, times the operator's), its wobble (0..1: an old voice's
// unsteadiness, the vibrato wandering, the pitch drifting, the level trembling) and a gain that levels it with the rest
struct VoiceTypeInfo {
    const char* name;
    float len;
    int lo, hi;
    bool keep;
    float breath, jitter, shimmer, vibDepth, vibRate, wobble, gain;
    // the doomed workstation's last singers (roadmap, "The doomed workstation"): pushed sharp (cents), a nose (0..100,
    // over the singer's NASAL), vowels rounded (0..1 toward UW), a sing-song bounce (semitones), a scoop of their own
    // (semitones, a swoop up into each note), the singers drifting apart (cents a second, for two seconds), a cackle
    // (0..1), the words faster (x), a tail (ms: the held vowel fading out after
    // the key, 0 none) and the fewest singers it has
    float sharp = 0, nasal = 0, round = 0, bounce = 0, swoop = 0, apart = 0, cackle = 0, speed = 1, tail = 0;
    int minSingers = 1;
    // ROBOT's steady buzz (no vibrato, no drift) and WHISPER's breath without voicing, as values a voice of one's own may take
    bool buzz = false, unvoiced = false;
    // the new voices' (Voices you design 2): PRESS (0..1: pushed, the glottis pressed and the effort up: a belt, a
    // shout, a scream), GROWL and WHISTLE (0..100, under the singer's own: the louder wins), FLIP (semitones: a quick
    // turn up and back at each note's start, twice: tahrir, a yodel), SNAP (each pitch snapped to the semitone, no
    // vibrato, no scoop: the step audible), SCAT (a note given no word sings a scat syllable: doo, bah, bi, da; the
    // live notes too, when the track has no lyric)
    float press = 0, growl = 0, whistle = 0, flip = 0;
    bool snap = false, scat = false;
    // CUBE REG (semitones): on CUBE, the recorded vowels read from a register this far from the pitch sung (up: a
    // higher singer's vowels, a smaller voice; down: a bigger one). Its EFFORT axis (breathy to pressed) is PRESS's
    float cubeReg = 0;
};
// ADD's RESYNTH analysis kept in the song (spec 57.8, JSON "rs"): each partial's frequency over the sample's own pitch
// (r), its level frame by frame (a, 0..100 of the loudest, times g; a frame every hop ms of the sample), and the
// noise the partials leave unexplained (n, 0..100). Missing: RESYNTH analyses its sample as the note plays, as before
constexpr int rsMaxFrames = 32;
struct Resynth {
    int frames = 0;
    float hop = 32, gain = 1, noise = 0;
    std::array<float, numPartials> ratio {};
    std::array<std::array<float, numPartials>, rsMaxFrames> amp {};
};
// A name that is copied without making memory: the audio thread copies an insert's settings, and a voice's patch, to move them
struct Name {
    std::shared_ptr<const std::string> text;
    Name& operator=(std::string s) { text = s.empty() ? nullptr : std::make_shared<const std::string>(std::move(s)); return *this; }
    operator const std::string&() const { static const std::string none; return text ? *text : none; }
    bool operator==(const char* s) const { return std::string_view(static_cast<const std::string&>(*this)) == s; }
};
struct Op {
    int type = OP_OFF, wave = 0;
    // Derived from the instrument ID. Existing oscillator numbers stay stable.
    enum class Construction : uint8_t { Standard, Gayageum, Santur, Haegeum, Gyil };
    Construction construction = Construction::Standard;
    int8_t rotaryKnob = -1; // -1 absent, 0 unpatched, 1..12 rack knob to ROTARY
    bool tinkleBell = false; // GM 112 uses a different crotales mallet
    float pos = 0;
    int ratio = 3;
    float fine = 0;
    int fixed = 0;
    float hz = 440, level = 100, fb = 0;
    int unison = 1;
    float detune = 12, pan = 0, pw = 50, bend = 0;
    // CHORUS (section 57.1): the unison tuned by a frequency ratio (1.005, 2.01; 0.125 .. 8), not by DETUNE's cents: the
    // first voice at the note, the last at the ratio, the rest evenly between (in pitch); on, it doubles a single voice. 0: off
    float chorus = 0;
    int sample = 0, rrMode = 1, slice = -1;
    std::string sampleName; // the library group the song names (version 2); resolved to `sample` by resolveSamples()
    float start = 0;
    int rev = 0, keytrack = 1;
    // SAMPLE (section 31): coarse, semitones -48..48 over the note; root, the key it plays at its own pitch (-1 the sample's
    // own; a zoned instrument's zones move with it, keeping their roots apart); slices, a chop the operator carries (frames
    // into the sample it plays; nsl 0: the sample's own slices, if any). slice: -1 the whole sample, k slice k, -2 BY KEY
    int coarse = 0, root = -1;
    int nsl = 0;
    std::array<int32_t, 33> sl {};
    float vel = 50, vowel = 0, cons = 100, breath = 0;
    Env env;
    // TABLE
    std::string table = "SAW";
    const WaveSet* tab = nullptr; // resolved by resolveTables() against the ROM and the song's sets
    // (docs/CUBE.md) resolveTables(): gen, the set works its frames out (Tables.h); lowY, the operator stood still on one
    // of them and plays as that oscillator itself (type OSC or PD from here on), its Y still the width or the DCW
    int gen = 0;
    bool lowY = false;
    bool live = false;  // (52, LIVE) a TABLE playing a set printed from a voice design: the design itself, per voice
    int liveProg = -1;  //   resolved by resolveTables(): the design's place in song.waves when it may run LIVE, else -1 (the print)
    const WaveSet* cube = nullptr; // a VOICE whose singers sing CUBE: the SUNG VOWEL CUBE (null: not in the ROM; KLATT sings)
    float posY = 0, posZ = 0; // the cube's other axes (pos is X), 0..127
    // a stage goes to a frame (to >= 0: its lattice point) or to a point (x, y, z 0..127 across each axis, as pos/posY/posZ)
    struct Stage { float to = 0, x = 0, y = 0, z = 0, time = 400; int sync = 0; };
    // from: a frame (from >= 0) or a point; loop 0 ONCE, 1 LOOP, 2 BACK AND FORTH (version 2's HOLD LAST loads as LOOP).
    // mode (roadmap 14.8): MORPH_AUTO, the path above (the AUTOMORPH); MORPH_ENV, an envelope on one axis of the operator's
    // point: env (A D S R, as an operator's), depth (-100..100: 100 moves the axis its whole way at the envelope's peak),
    // axis 0 X, 1 Y, 2 Z. Missing (every song before 14.8): AUTO, so a morph plays as it did
    struct Morph { int on = 0; float from = 0, fx = 0, fy = 0, fz = 0; int n = 0; std::array<Stage, 8> st {}; int loop = 0;
                   int mode = 0; Env env { 0, 2000, 40, 300 }; float depth = 100; int axis = 2; } morph;
    // (docs/CUBE.md part two) a cube operator's place and rule. drive: the patch's path (1..4, 0 none) whose place is its
    // point (in place of pos, posY, posZ and their lanes: one connection moves all three axes). origin: added to the
    // point before the read (routes move it apart from the point: OP n ORIGIN X/Y/Z); a key change moves it in the
    // harmony cube. rule: RULE_MIX the corners blended, RULE_STEP the nearest frame (a generated set steps X only; the
    // chip's STEPPED forces it). wrap: bits 1 X, 2 Y, 4 Z: that axis a circle, one turn 128 (frame k of n at 128 k / n,
    // the last mixed with the first), the point wrapping where it would clamp
    int drive = 0, rule = 0, wrap = 0;
    float origin[3] = { 0, 0, 0 };
    // PLUCK: damp is the decay (0 rings long .. 100 dead); DRUM: snap is the attack/noise amount
    float damp = 40, snap = 50;
    // VOICE
    int choir = 1, voiceType = VT_TENOR;
    ChoirMembers members {}; // (of a choir, the first `choir` of them)
    // the voice's values (roadmap, "Voices you design"): its own when the song gives them (JSON "voice"), else the factory
    // voice voiceType names (an older song's, every one before 2026-12-09: as it was). voiceType stays its starting point
    VoiceTypeInfo voice {};
    bool ownVoice = false;
    // the singing voice (spec section 21). engine: every singer's (0 KLATT, 1 TUBE, 2 FOF, 3 CUBE: section 47) unless its own (seng, -1: as
    // engine) says; glottis: 0 PULSE (the four-parameter glottal pulse), 1 WAVE (this operator's table, its frames by posZ). len: the tract in cm
    // (13..19; 0: as the voice type has it). rd: the pulse's Rd (0.3 pressed .. 2.7 breathy). The vowel square is pos, posY
    // (0..127 each; its path the morph) and vsq how far the vowels go to it. The vibrato's depth is speech.vib. singRing
    // is the RING control (JSON "singRing"; "ring" is the STELLATE 84's ring modulation below)
    /// @handbook voice-engine
    /// A new voice uses The Singer (engine 6). Omitting `engine` has the same
    /// effect in a patch and a song. Set it explicitly to compare the same
    /// phrase with SUNG (5) or CUBE (3).
    /// @endhandbook
    int engine = 6, glottis = 0;
    int seng[4] = { -1, -1, -1, -1 };
    float len = 0, rd = 0.8f, effort = 50, singRing = 15, open = 0, tongue = 0, nasal = 0, growl = 0, fry = 0;
    float vibRate = 5.5f, vibDelay = 250, vibReg = 60, scoop = 15, overshoot = 40, diction = 50, legato = 50;
    float just = 0, scatter = 40, spread = 20, blend = 50, stage = 40, inhale = 0, whistle = 0, wharm = 8, shape = 50, vsq = 0;
    // the singers' COARSE (semitones, -48..48) and FINE (cents, -50..50) over the note (roadmap 14.2). Their own keys (JSON
    // "singCoarse", "singFine"), not SAMPLE's coarse and the oscillators' fine: an operator made a VOICE keeps those, and an
    // older song's singer must sing where it did
    float singCoarse = 0, singFine = 0;
    // THE SINGER's phrasing (SingerPhrase.h): how much, 0..100, and as whom: 0 SONG, 1 FOLK, 2 PATTER, 3 POPULAR
    float phrasing = 80;
    int phraseAs = 1;
    singer::Who singerId = singer::SOPRANO;
    // STYLE (JSON "style", Speech.h SingStyle): how the singer sings, CLASSICAL, POP or one of POP's sub-styles
    // (docs/VOICE-POP.md); missing, an older song's singer sings CLASSICAL, as the first fits had it
    int vstyle = 0;
    // the chip tricks (section 24): hard sync (its phase restarts when that operator's wraps) and STELLATE 84 ring modulation (its
    // output's sign flips with that operator's square), each from operator 1..4 (A..D), 0 none
    int sync = 0, ring = 0;
    // section 31: SUB, a square an octave under an OSC (0..100); DENSITY, a VELVET or CRACKLE noise's impulses (0..100);
    // PITCH MOD, how far the voice's pitch routes move this operator (0..200 %, 100 as ever); ADDITIVE's partials
    float sub = 0, dens = 50, pmod = 100;
    std::array<float, numPartials> partials { { 100 } };
    std::shared_ptr<const Resynth> rs; // ADD RESYNTH's stored analysis (57.8), null: none (the live analysis)
    // the vintage sample path (section 62, Vintage.h): INTERP (vin::Interp, CUBIC the default), CODEC (vin::Codec), XFADE
    // (ms over the loop's end); alt, the copies CODEC and XFADE make, by resolveSamples (null: the bank's own)
    int interp = 2, codec = 0;
    float xfade = 0;
    std::shared_ptr<const SampleAlts> alt;
    // FM6 and FM4 (section 70): the voice, as a single-voice file's numbers (FmVoice.h; JSON "fm"), fmLen of them
    std::array<uint8_t, 160> fm {};
    int fmLen = 0;
    std::array<uint8_t, 6> fmWave {}; // FM6 song extensions, operator 1 first, outside the dump
    bool fmDb = false;               // two-decay dB envelope and linear velocity
    // BUILT (docs/INSTRUMENT.md 11): inst, the user's own description (JSON text; empty: the library's at wave); built,
    // its pool of voices, given by the engine when the song reaches it (Built.h, off the audio thread); builtSlots, a
    // voice's price in the pool (the description's estimate)
    Name inst;
    std::shared_ptr<built::Pool> built;
    int builtSlots = 0;
    // NET (Net.h): its own patch as text (null: the shipped one at wave), what the engine made for it, a voice's price
    std::shared_ptr<const std::string> net;
    std::shared_ptr<graph::Use> netUse;
    // a knob of it that a rod in the room turns (docs/ROOM-SYNTHS.md): the patch as it is all along the knob's way, and where the knob stands, 0..1
    std::shared_ptr<const std::vector<std::shared_ptr<const std::string>>> netTurn;
    float netTurnAt = 0;
    int netSlots = 0;
    int builtVoxMask = 0; // bit 0: Neural9 Core A is VOX (7), bit 1: Core B is VOX (7)
    int out = 0;          // 0 = parent track strip, 1..numBuses = split directly to a bus
};
inline bool isSinger(const Op& o) { return o.type == OP_VOICE && o.engine == 6; } // (THE SINGER, SE_SINGER: SingerTrack.cpp)
// The operator THE SINGERs' line sings: the first that asks for them. Any other (a second SINGER in the patch) is SUNG's
template <class P> const Op* singerOf(const P& p) {
    for (const Op& o : p.ops) if (isSinger(o) && o.seng[0] < 0) return &o;
    return nullptr;
}
inline bool isSingingOp(const Op& o) { return o.type == OP_VOICE || (o.type == OP_BUILT && o.builtVoxMask != 0); }
// what a new operator of a type starts with, over Op's defaults (pos, wave and so on)
void applyTypeDefaults(Op& o, int type);

// shape M.LFO_SHAPES (12 GLIDE S&H appended); div: LFO_DIVS (0 FREE; an older song's `sync` in SYNC_BEATS is read as its
// division, lfoDivOfSync); depth: LFO n AMOUNT's base (0..100, routes raise it or lower it); glide: GLIDE S&H's and DRAWN's
// glide between steps (0..100 % of a step); steps: DRAWN's drawn table (16 or 32 steps, -100..100; none: the old drawn
// curve, table 16)
// pts: DRAWN's points, where there are any: up to 16, each at a place in the turn (x, 0..1000), a level (y, -100..100) and
// the bend of the line into it (as an MSEG's leg, -100..100). The line into the first comes round from the last
struct LfoPoint { int16_t x = 0; int8_t y = 0, bend = 0; };
constexpr int lfoPointsMax = 16;
struct Lfo {
    int shape = 0; float rate = 50; int sync = 0; float delay = 0; int retrig = 1, uni = 0;
    // CUBE (docs/CUBE.md): the shape is read from a wave set's frames, at pos, posY and posZ (0..127); LFO n
    // SHAPE's routes move pos, so a shape can turn into another. tab: resolveTables()
    std::string table = "LFO SHAPES";
    const WaveSet* tab = nullptr;
    float pos = 0, posY = 0, posZ = 0;
    float depth = 100, glide = 0; // (glide: of a shape without steps, how rounded it is: a lag as long as that part of its turn)
    float phase = 0; // where in its cycle it starts, in degrees: two LFOs of one rate, held apart
    float skew = 0;  // -100..100: where the middle of its turn is, early or late. A SQUARE's width
    float wait = 0;  // ms before it begins at all (delay, after it: how long it takes to come in)
    int once = 0;    // one turn for each note, and it stays where that ends
    int share = 0;   // free, and one for all the notes of its track: it goes on between them, from PLAY on
    int nPts = 0;
    std::array<LfoPoint, lfoPointsMax> pts {};
    int nSteps = 0;
    std::array<float, 32> steps {};
};
constexpr int numLfoDivs = 21;
constexpr float LFO_RATE_LOW = -64; // a free LFO's lowest rate: under 0 (0.02 Hz, 50 s) it goes on down, to 55 minutes a cycle
extern const double LFO_DIV_BEATS[numLfoDivs]; // FREE, 1/32, 1/16 T, 1/16, 1/16 DOT ... 1/2 DOT, 1 BAR, 2, 3, 4, 8, 16, 32 BARS
int lfoDivOfSync(int sync);                    // an older song's LFO sync (SYNC_BEATS) as its division
enum { LFO_SH = 6, LFO_SMOOTH = 7, LFO_DRAWN = 11, LFO_GLIDESH = 12, LFO_CUBE = 13, numLfoShapes = 14 };
// (docs/CUBE.md, the LFO cube) a closed-form shape's place in LFO SHAPES, the set every LFO's cube is: SINE 0, TRIANGLE 1,
// SAW UP 2, SAW DOWN 3, SQUARE 4, PULSE 5, STEPS 6, BOUNCE 7, EXPO RISE 8 (X at place * 127 / 8); -1 a generator (S&H,
// SMOOTH RANDOM, DRAWN, GLIDE S&H) or CUBE. A route to LFO n SHAPE bends a closed-form shape along the set from its place
inline int lfoPlace(int shape) { return shape >= 0 && shape <= 5 ? shape : shape >= 8 && shape <= 10 ? shape - 2 : -1; }
// dst: an index into dests() (Dests.h; 0 OFF), read from its name or an old number. code: the voice's own
// code for it (Dests.h), 0 for a general destination; slot: a general voice destination's place in its track's list (Track::genV)
// via: a second source (M.MOD_SRCS, 0 none) the amount is scaled by, the classic MOD WHEEL x LFO 1 to PITCH (section 31)
struct Route { int src = 0, dst = 0; float amt = 0; int code = 0, slot = -1, via = 0; };
// a route's source (M.MOD_SRCS): 0 OFF .. 11 SINGER as ever, then LFO 3, LFO 4, RELEASE VEL (the key's velocity as it
// was let go: 0 while it is held), PRESSURE (the keyboard's: the channel's, or this key's own, the greater; section 57.3);
// its destination (M.MOD_DSTS): 0 OFF .. 22 TABLE Z, then LFO 3 RATE, LFO 4 RATE
// then PATH 1 X, PATH 1 Y, PATH 1 Z ... PATH 4 Z (docs/CUBE.md part two): where the patch's path n is, 0..1 an axis
enum { MS_LFO3 = 12, MS_LFO4 = 13, MS_RELVEL = 14, MS_PRESSURE = 15, MS_PATH1X = 16, 
       MS_SLIDE = 28, MS_BEND = 29, MS_ROD = 30, numModSrcs = 31 }; // SLIDE (CC 74) -1..1 about its rest, BEND in octaves: the note's own with the channel's (Mpe.h)
enum { MD_LFO3RATE = 23, MD_LFO4RATE = 24, MD_LFO1SHAPE = 25, MD_LFO4SHAPE = 28, MD_VEC_X = 29, MD_VEC_Y = 30, numModDsts = 31 }; // (25..28: LFO n SHAPE; 29..30: Neural9 XY morph)
struct Speech { float rate = 100, size = 100, vib = 30, glide = 35; };
enum { RULE_MIX = 0, RULE_STEP = 1 };

// THE PATH (docs/CUBE.md part two): a point moving in time through a cube, a modulator with three outputs (PATH n X, Y,
// Z: sources). Places (x, y, z, 0..127 each), each reached in its time (ms, or a tempo division: sync, SYNC_BEATS) from
// the one before along a straight or a smooth leg; it starts on the first (whose time is the leg back to it when a
// loop returns there). rel: the release point (-1 none): a held note waits there, or with a loop point before it
// (loop, -1 none) goes back to that place and round again; let go, it heads from where it is for the place after the
// release point and on to the last, where it stays. With no release point the loop runs from the last place, held or
// not. Restarted with each note (Path.h runs it); free (a FREE library path, docs/CUBE.md "Paths are first-class"): a
// note picks it up where the track's last note had it
constexpr int pathMax = 16, numPaths = 4;
struct Place { float p[3] = { 0, 0, 0 }; float time = 400; int sync = 0, smooth = 0; };
struct Path { int n = 0, loop = -1, rel = -1, free = 0; std::array<Place, pathMax> pl {}; };

// ---- the music driver (section 24): a patch's tick tables, the way a STELLATE 84 player ran its instruments. Four tables (ARP,
// WAVE, PULSE, FILTER), each up to 32 rows; a row lasts t ticks. c: 0 a value row, 1 LOOP (go to row v), 2 END (hold).
// ARP: m 0 v semitones over the note, m 1 v an absolute note. WAVE: v the wave (OSC) or shape (PD) of the operators in
// the table's mask, -1 keeps it; f: DRV_SYNC, DRV_RING, DRV_TEST, DRV_MUTE. PULSE: m 0 sets the width to v (0..4095, the
// STELLATE 84's 12 bits), m 1 adds v every tick. FILTER: m 0 sets the cutoff to v (0..127), m 1 adds v every tick; r the
// resonance (-1 keeps it).
enum DrvTableKind { DT_ARP, DT_WAVE, DT_PULSE, DT_FILTER, numDrvTables };
enum DrvCmd { DC_ROW, DC_LOOP, DC_END };
enum DrvFlag { DRV_SYNC = 1, DRV_RING = 2, DRV_TEST = 4, DRV_MUTE = 8 };
enum DrvRate { DR_50, DR_60, DR_2X, DR_4X, DR_SYNC, numDrvRates }; // 50 Hz, 60 Hz, 100 Hz, 200 Hz, ticks a sixteenth
constexpr int drvRows = 32;
struct DrvRow { int16_t v = 0; uint8_t t = 1, c = DC_ROW, m = 0, f = 0; int8_t r = -1; };
struct DrvTable { int n = 0, ops = 1; std::array<DrvRow, drvRows> rows {}; }; // ops: the operators WAVE and PULSE drive (bits A..D)
struct Driver {
    bool on = false;   // a driver at all (a patch without one plays exactly as before)
    int rate = DR_50, sync = 6; // sync: ticks a sixteenth (DR_SYNC); 6 at 125 BPM is 50 Hz
    float speed = 100; // %: the tick rate scaled (DRIVER SPEED)
    float vibDepth = 0, vibSpeed = 8, vibDelay = 0; // cents each way; ticks a cycle; ticks before it starts
    float porta = 0;   // cents a tick: glides move in straight lines, a tick at a time (0: the patch's own glide)
    int hr = 0;        // hard restart: the note before is let go this many ticks early (sequenced notes)
    int chord = 0;     // notes struck together fold into one voice, cycling a tone every `chord` ticks (0 off)
    int digi = 0;      // the 4-bit volume register: the voice through 16 levels at 7.8 kHz
    std::array<DrvTable, numDrvTables> tab;
    double tickHz(double bpm) const { // ticks a second
        static const double HZ[4] = { 50, 60, 100, 200 };
        const double base = rate == DR_SYNC ? bpm / 15 * std::clamp(sync, 1, 48) : HZ[std::clamp(rate, 0, 3)];
        return base * std::clamp(double(speed), 10.0, 1000.0) / 100;
    }
};

// key, keyPad, keyHp (section 35, the MXA-88 desk): what LIMITLAB or NOISE GATE listens to (key is the VOCODER's modulator too, section 37). key -1 the track itself,
// 0..7 another track's voices (before its inserts, EQ and fader; heard muted too: a silent key track is a trick of the
// trade); keyPad -1 the whole track, 0..15 one pad of a DRUMS key (the kick); keyHp the key's high-pass (0 off, 1..127
// on the LOW CUT's scale, 20..500 Hz), so the bass does not pump the detector. Missing: -1, -1, 0: as ever.
// prog (section 49): a USER insert's program, an index into song.micro (-1: none, it passes the track dry)
struct InsertPlace; // (InsertPlace.h)
struct LabSend {
    float mode=0;
    bool automated=false;
    bool canHold() const {
        return automated || (count ? std::find(steps,steps+count,3)!=steps+count : mode==3);
    }
    int pattern=4369, length=16, count=0;
    int steps[16]{};
    bool hears=false;
    float threshold=-24;
};
struct InsertSlot {
    int type = INS_OFF; float p[insertCapacity] = { 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50 }; // (P5..P16: a USER insert's, spec 72)
    int cell=-1;
    LabSend send;
                    int labRecall=0, labClock[4]{};
                    bool loopLimited=false; // keep the current pages when a growth request fails
                    bool labReturn=false;
                    bool labBoth=false; // (a drone's: both rooms of a move are kept, LabSpace.h)
                    float mix = 100; int mode = 0; int on = 1;
                    float gain = 0; // (spec 74) dB on the wet of a library insert, or of a reverb's, an echo's or the pack's: its preset's loudness trim (s88level inserts)
                    // Timing fields carried by older songs.
                    int sync = -1, div = 4;
                    int key = -1, keyPad = -1; float keyHp = 0; int prog = -1;
                    // Resolve a named impulse response off the audio thread.
                    Name ir; std::shared_ptr<const std::vector<float>> irData; int irRate = 0;
                    std::shared_ptr<const std::string> net; std::shared_ptr<const graph::Numbers> netNum; size_t netKey = 0; int netLate = 0; // (a USER insert that is a rack or a patch: NetInsert.h; netLate an ADVANCE NOTICE's too)
                    std::shared_ptr<const drone::Spec> drone; // (a USER insert that is the Drone Lab: Drone.h)
                    std::shared_ptr<const tabletop::Spec> tabletop; // (or the Table: Tabletop.h)
                    std::shared_ptr<const fourth::Spec> fourth;     // (or the Fourth Hand: FourthHand.h)
                    std::shared_ptr<const rhythm::Rows> beatRows; // (BEATLAB's steps: none, as it starts. BeatRows.h)
                    // External hardware insert routing & auto-calibrated ping latency (IoMatrix.h)
                    int extHwSend = -1, extHwRet = -1, extHwLat = 0;
                    // Optional hosted external plugin descriptor (CLAP/AU/VST3 + Auto-Freeze stem fallback)
                    std::shared_ptr<PluginSlotSpec> ext;
                    std::shared_ptr<ExternalHostSlot> hosted;
                    // In the engine's own song only: where it stands there, its processor with it. An effect that is moved in its row, or has
                    // others put before it, keeps the place it had (Engine::seat). fits: the DSP-88's budget has it this block (dspLoad)
                    std::shared_ptr<InsertPlace> at; mutable bool fits = true; };
// Cell addresses are resolved to stable slot numbers when the song is read.
enum class JoinKind { All, Lows, Highs, Loud, Quiet, Removed, Listens };
struct LabJoin {
    int from, to;
    JoinKind kind;
    float level=100, split=50, rate=1, levelDepth=0, splitDepth=0;
    std::vector<float> levels, splits;
};
struct GridMemory;
struct GridFade {
    static constexpr int size=1024;
    float past[2][size]{};
    int head=0, valid=0, period=0;
    int left=0;
    uint64_t shape=0;
};
class InsertRow {
public:
    // Engine only. A deleted lab finishes its crossfade before the slot
    // which slid into its place. Logical slot numbers stay unchanged.
    using Departures = std::vector<std::pair<int,std::shared_ptr<InsertPlace>>>;
    Departures leaving;
    std::vector<LabJoin> joins;
    std::vector<int> order;
    std::shared_ptr<GridMemory> memory;
    std::shared_ptr<GridFade> transition;
    uint64_t shape=1;
    bool parallel() const { return !order.empty(); }
    template<class Delay> int latency(Delay delay) const {
        int longest=0;
        if (!parallel()) {
            for (const auto& s:at) longest+=delay(s);
        } else {
            int end[15]{};
            for (int k:order) {
                for (const auto& j:joins) if (j.to==k && j.from>=0) end[k]=std::max(end[k],end[j.from]);
                end[k]+=delay(at[k]);
                longest=std::max(longest,end[k]);
            }
        }
        return longest;
    }
    int size() const { return int(at.size()); }
    void size(int n) { at.resize(size_t(std::max(0, n))); }
    bool has(int k) const { return k >= 0 && k < size(); }
    InsertSlot& operator[](size_t k) { return at[k]; }
    const InsertSlot& operator[](size_t k) const { return at[k]; }
    InsertSlot& add() { at.emplace_back(); return at.back(); }
    void add(const InsertSlot& s) { at.push_back(s); }
    bool working() const { return std::any_of(at.begin(), at.end(), [](const InsertSlot& s) { return s.type != INS_OFF; }); }
    auto begin() { return at.begin(); }
    auto end() { return at.end(); }
    auto begin() const { return at.begin(); }
    auto end() const { return at.end(); }
private:
    std::vector<InsertSlot> at;
};
// a setting an insert slot does not give (P1 the first): the middle, but a GRANULAR's last three (SPREAD, FEEDBACK, FREEZE)
inline float insertUnset(int type, int q) {
    if (type == INS_LOOPLAB) {
        constexpr float defaults[] = {0,16,0,40,100,75,0,0,0,0,16,0};
        return q >= 48 ? 0 : defaults[q % 12];
    }
    if (isLab(type)) return lab::start(type, q);
    constexpr float shadow[] = { 8, 55, 35, 50, 40, 50 };
    if (type == INS_NOTICE && q >= 0 && q < 6) return shadow[q];
    if (type == INS_WEATHER) return q == 4 || q == 5 ? 1.f : 50.f;
    return 50.f;
}
// The last mode accepted by this insert.
int insertModes(int type);
// how many of its settings an insert reads and routes move
inline int insertKnobs(int type) { switch(type) {
    case INS_LOOPLAB: return 52;
#define LAB(id,name,n,price,matrix,block) case INS_##id: return n;
#include "LabRegistry.inc"
#undef LAB
    default: break;
    }
    return type == INS_WEATHER || type == INS_NOTICE ? 6 : type == INS_USER ? 16 : 4; }
// ---- the MXA-88 desk (section 35): a DRUMS track's pad strip. Each pad of a kit has its own strip, kept in the kit
// (kit[k].strip, so a kit preset carries it): its inserts, the strip EQ, a level (100 is unity, 0..127), a pan (a
// balance, as a track's) and its sends to the song's buses (pre or post its fader). The pads' strips sum into the drum track's own strip,
// which is the kit's bus (its inserts, EQ, fader and sends). A pad whose strip is as it came (pass()) is not split out:
// it plays into the track as it always did, so an old song sounds the same.
struct PadStrip {
    float level = 100, pan = 0;
    float depth = -1; // how far back it stands on the stage, 0..100 (Stage.h); -1: with its kit
    float height = 0; // elevation in the 3D Space Cube, -100..100 (0 = ear level)
    SpaceLfo spaceLfo;
    float sends[numBuses] = {};
    int sendPre = 0;
    InsertRow inserts;
    EqSettings eq;
#ifdef __clang__
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: knob values as stored, against their resting values
#endif
    bool pass() const { return level == 100 && pan == 0 && depth < 0 && height == 0 && !spaceLfo.on() && std::all_of(std::begin(sends), std::end(sends), [](float v) { return v == 0; }) && !inserts.working() && eq.flat(); }
#ifdef __clang__
#pragma clang diagnostic pop
#endif
};

// Neural9 12-point inter-voice cross-patch matrix (4x4, diagonal unused)
enum N9PatchMode { N9P_OFF = 0, N9P_FM = 1, N9P_RING = 2, N9P_SUB = 3, N9P_EXCITE = 4, N9P_FOLD = 5, N9P_MASK = 6, N9P_COUNT = 7 };
struct N9Patch { uint8_t mode = 0; float amt = 0; };

// what a voice plays of a patch: all of it but the strip of the pad that it is
struct PatchVoice {
    // A direct instrument uses one voice from the model or drum pool.
    // Its parameters are compiled when the patch is read.
    enum class Source { Operators, Direct };
    Source source = Source::Operators;
    material::Settings body;
    std::string name = "INIT";
    int algo = ALGO_LAYER, filter = 1;
    float cut = 110, res = 10, drive = 0;
    int grit = 0;
    float keytrack = 30, fenv = 0;
    // THE RACKS as instruments (docs/STUDIO-INSTRUMENTS.md): a LIVE design's KNOBs 5 to 16, 0..100, moved by RACK 1..12
    // (routes, lanes); rackCube: its KNOBs 2 and 3 are the operator's Y and Z, as KNOB 1 is its X
    float rack[12] = { 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50 };
    bool rackCube = false;
    float fshape = 64;  // the filter's SHAPE, 0..127: what it does is the type's (FilterLib.h, spec section 50)
    // THE SECOND FILTER (docs/SIGNAL-CHAIN.md, the voice): OFF, and the drive runs into the one filter. On, the first filter comes
    // before the drive and this one after it. push: dB into the drive's curve, half of them taken back after it
    int filter2 = 0;
    float cut2 = 127, res2 = 0, fenv2 = 0, fshape2 = 64, push = 0;
    Env menv { 5, 300, 0, 300 };
    float glide = 0;    // ms
    int glideMode = GM_ALWAYS;
    float accent = 50;  // what an accented note does, 0..100
    // THE CLASSICS (docs/CLASSICS.md): keep, a voice still sounding is played again as it stands and not made anew, so what
    // is charged in it stays charged; priority, which held key a MONO track plays; again, a key under a held one starts
    // the envelopes too; voices, how many a POLY track has, taken in turn (0: all of them)
    int keep = 0, priority = KP_LAST, again = 0, voices = 0;
    int micPair=0, micPattern=1;
    float micLX=27, micLY=62, micRX=73, micRY=62, micHeight=32;
    float board = 0, sympathy = 0, hammerNoise = 0; // shared body and open strings, percent
    int panMode = 0;
    float width = 30;
    int bits = 16, rate = 0; // the voice's word: 8..16 bits, rate 0 FULL | 1 32K | 2 22K | 3 11K (its own clock)
    int law = 0;             // its companding: 0 LINEAR | 1 COMPAND (mu-law, 255), at fewer than 16 bits
    float crush = 0, age = 0, level = 90;
    float gain = 0;          // ---- MXA-88: dB, -24..24, the preset's loudness trim (the leveller's), applied per track by the trim (Mix.h)
    int note = 60, choke = 0;
    float handling = 50; // player contact texture, percent
    float player = 0; // phrase response, percent. Zero keeps literal input.
    float slop = 15;    // how far the voice cards' tolerances go, 0 (exact) .. 100 (VoiceCard.h)
    Speech speech;
    std::array<Op, numOps> ops;
    // four LFOs (a song or preset with two: LFO 3 and 4 at their defaults, unrouted) and sixteen routes (six, then twelve)
    std::array<Lfo, 4> lfo;
    std::array<Route, 32> mod; // (thirty-two routes: M.MAX_ROUTES)
    bool lfoUsed[4] = { true, true, false, false }; // LFO 3 and 4 run only when a route reads them (the dice as before)
    int cost = 0; // the slots a note of this patch takes from the engine's pool (OP_COST, section 22)
    Driver drv;   // ---- the music driver (section 24)
    ChipPatch chip; // ---- CHIP (section 63): macros, chip voices, the console mix (Chip.h)
    std::array<Path, numPaths> paths; // (docs/CUBE.md part two) its paths: npaths of them (JSON "paths")
    int npaths = 0;
    std::array<std::array<N9Patch, numOps>, numOps> n9Mat {}; // Neural9 12-point cross-patch matrix [src][dst]
    struct TrackInput { int track = -1; N9Patch route {}; };
    std::array<TrackInput, numOps> n9Input {};
    bool n9MatAny = false;
    uint32_t turns = 0; // scalar edits since load, for voices with their own modulation copy
};
struct Patch : PatchVoice {
    std::shared_ptr<const regions::Map> sampler;
    PadStrip strip; // ---- the MXA-88 desk: a kit pad's strip (section 35; a patch that is not a pad ignores it)
};
// the patch's algorithm as it plays: a VOICE is always heard, wherever it sits (a singer is no FM modulator: in a
// modulator's socket it still modulates its partner, and sings too)
Algo algoOf(const Patch& p);

// An operator's MANGLE chain (docs/STELLATE88.md 30, its MANGLE tab): the operator (op), lifted out of the algorithm, plays
// as a carrier of its own (patch: the track's patch with only that operator, ALGO_LAYER) the notes its chain (mangles, at
// most maxOpMangles) makes of the track's: a layer. The track's own patch has that operator OFF.
// type: the lifted operator's kind; follows: its chain reads the chord track itself (FOLLOW, PROGRESSION, THEME), so it
// takes the track's notes before the track's follow. Every operator can have one: at most four layers
constexpr int maxOpMangles = 2, maxLayers = numOps;
// g slide, a accent; u the syllable it sings (an index into Track::words, set when the song is read), lead how many ms
// before the beat its consonants start (-1: as long as they are)
// flam (JSON "f"): struck twice, a light stroke on the step and the note itself so many ms after it, at any tempo
// j: how a bow joins it to the note before, and whether it is plucked or muted (ScorePlayer.h Join)
// rv: its release velocity (JSON "rv", 0..127; 64 as a keyboard without one sends: section 57.3)
struct NoteEv { int s = 0, n = 60; float l = 1; int v = 100, p = 100, c = 0, r = 1; float o = 0; int g = 0, a = 0, j = 0; int16_t u = -1, lead = -1; int rv = 64; int16_t x = -1; int16_t rule = -1; float flam = 0; }; // (x: its curves, Track::exprs; rule: its place in SubRules::notes when a SUB chooses if it plays, that SUB's index times 1024 added)

// speech (Phonemes.cpp): a segment is one Klatt target. kind: V vowel, G the glide of a diphthong, S semivowel,
// N nasal, F fricative, C stop closure, B burst, A aspiration, P pause
struct Seg {
    char k[4] = {};
    char kind = 'P';
    float dur = 90;                       // ms
    float f1 = 500, f2 = 1500, f3 = 2500; // cascade formants, Hz (F4, F5 follow the tract)
    float b1 = 70, b2 = 100, b3 = 150;    // their bandwidths
    float av = 0, ah = 0, af = 0, ab = 0; // voicing, aspiration (through the tract), frication (parallel), bypass
    float fp1 = 0, bp1 = 0, ap1 = 0;      // the fricative's parallel resonances: Hz, bandwidth, amplitude
    float fp2 = 0, bp2 = 0, ap2 = 0;
    float nasal = 0;                      // 0..1: the nasal pole and zero apart (a murmur)
    float nzf = 0, nzb = 140;             // place-specific nasal antiformant (Hz, bw; 0 = default)
    // TUBE's (spec 21.3): the vowel in Story's modes (from F1 and F2, or the next vowel's for a consonant), the
    // constriction (where, 0 glottis .. 1 lips; its area, cm2; its weight 0..1) and a second (R, L, W), the lips rounded
    // (0..1), the velum's opening (cm2), the glottis held apart (cm2: the voiceless sounds)
    float q1 = 0, q2 = 0, cx = 0.9f, ca = 1, cw = 0, cx2 = 0.4f, ca2 = 1, cw2 = 0, lips = 0, velum = 0, abd = 0;
    // VOX-ML v4 logical phoneme metadata (trivially copyable, zero heap)
    char ph[4] = {};      // canonical logical phoneme code ("CH", "J", "AY", "P", "_", ...) preserved across sub-segments
    uint8_t stress = 0;   // lexical stress (0 none, 1 primary, 2 secondary)
    uint8_t pflags = 0;   // bit0=sylStart, bit1=sylEnd, bit2=wordStart, bit3=wordEnd
    uint8_t punct = 0;    // trailing punctuation (0 none, 1 ", ; :", 2 ". !", 3 "?")
    uint8_t evHead = 1;   // 1 on first Seg emitted for a logical phoneme, 0 on continuation sub-segments (B, A, G, CH[F])
};
std::vector<std::string> wordPhonemes(const std::string& word);
std::vector<Seg> wordSegments(const std::string& word);
std::vector<Seg> eventSegs(const std::vector<SungEvent>& ev); // a note's phoneme events as Klatt targets (today's synthesis)
std::vector<std::string> lyricWords(const std::string& s);
bool phoneme(const std::string& k, Seg& out);
struct NotePhonemes;
// a note's phonemes from WORDS (PhonemeStream.h) as segments; hold: the one held for the note's length (-1 none)
int noteSegments(const NotePhonemes& np, Seg* out, int max, int& hold);
extern const char* const VOWEL_ARC[5];

// what a note sings (Words.h): its syllable's events, and the targets today's synthesis sings them with; kind 0 sings,
// 1 a melisma (the vowel before carried on), 2 a breath (the singer rests)
struct Word {
    std::string word; std::vector<Seg> segs; int kind = 0; float onsetMs = 0; int stress = 0; std::vector<SungEvent> ev;
    std::string whole, wholePh; char src = 'R'; bool unknown = false; // (for the screen: the word it is part of, where its sound came from)
    NotePhonemes stream; // what VOICE reads (PhonemeStream.h)
};
// A track's words. Copies of a song share them (they are most of a sung song): written only as the song is read, by its one owner
struct Words {
    size_t size() const { return all ? all->size() : 0; }
    bool empty() const { return size() == 0; }
    const Word* data() const { return all ? all->data() : nullptr; }
    const Word* begin() const { return data(); }
    const Word* end() const { return data() + size(); }
    const Word& operator[](size_t i) const { return (*all)[i]; }
    void clear() { all.reset(); }
    void push_back(Word w) {
        if (!all) all = std::make_shared<std::vector<Word>>();
        else if (all.use_count() > 1) all = std::make_shared<std::vector<Word>>(*all);
        all->push_back(std::move(w));
    }
    void done() { if (all) all->shrink_to_fit(); }

private:
    std::shared_ptr<std::vector<Word>> all;
};

// A chord: its root and tones as pitch classes (0..11, C = 0), the bass (the root unless a slash chord), and the key
// it is in, as semitones over the song's (a lifted sequence, or a chord's own transpose `tr`)
// tones: semitones above the root, tones[0] = 0. As the composer voices it (all optional in the song): nv notes of an
// explicit voicing, semitones from the root (the whole chord as it sounds); addBass, the root doubled below; pedal, a
// held bass's pitch class (-1 none), set on every chord its span reaches when the sequence is read (Model.cpp)
constexpr int maxTones = 12; // the most notes a chord has
struct Chord { int root = 0, bass = 0, n = 0; int tones[maxTones] = {}; int lift = 0; int nv = 0; int voicing[maxTones] = {}; bool addBass = false; int pedal = -1; };
// "i VI III VII" (Roman numerals in the key and scale), or "Dm7 Bb C/E F#m7b5" (names). Unknown tokens are skipped.
struct KeyOctave;
std::vector<Chord> parseProgression(const std::string& text, int key, const std::string& scale, const KeyOctave* oct = nullptr);
bool parseChord(const std::string& token, int key, const std::string& scale, Chord& out, const KeyOctave* oct = nullptr);
// Song version 3's chord: { deg: 'ii' | root: 'D', q: 'M7', inv: 0, bass?: 'F', beats: 4, tr?: 0 }. q is one of
// CHORD_QUALITIES or, for any other chord there is, its notes over the root: "0 4 7 10 13" (ui/os/music/chord-kinds.js)
constexpr int numQualities = 18;
extern const char* const CHORD_QUALITIES[numQualities]; // MAJ MIN 7 MAJ7 M7 DIM M7B5 AUG SUS2 SUS4 6 M6 9 ADD9 MIN9 11 13 5
bool chordFromJson(const Json& j, int key, const std::string& scale, Chord& out, double& beats, const KeyOctave* oct = nullptr);
Json chordToJson(const std::string& token, int beats); // an old token ('ii7', 'Dm7/A') as a version 3 chord ({} if unknown)
// The notes of a chord: its bass at or above `low`, the rest above it, each tone placed nearest the previous voicing's
// upper notes (smooth voice leading) or, with none, in close position from the inversion. out[0] is the bass.
int spellChord(const Chord& c, const int* prev, int nprev, int low, int* out, int per = 12); // out: room for maxTones + 1

// AN OCTAVE THAT IS NOT TWELVE KEYS (docs/TUNING-OCTAVES.md; Octave.cpp). Song::oct says how the song's tuning lays the notes on
// the keys, Track::oct a track's own. Null: twelve keys an octave, and nothing of this is used. With one, a song's chords are
// kept in its keys: Chord's root, bass and pedal are keys modulo per (60 is C4), its tones, voicing and lift counts of keys
struct KeyOctave {
    int per = 12, key = 0;      // keys to the octave; the song's key, modulo per
    std::vector<int> steps;     // the scale's notes, in keys over the key
    int fifth = 0;              // keys in a fifth where notes are spelt by fifths (C# is not Db); 0: a note goes to the key that sounds nearest
    int songKey = 0;            // the song's key in half steps, 0..11
    bool seven = false;         // the scale has a note to a letter
    double period = 12;         // the octave, in half steps
    std::vector<float> at;      // the pitch of keys 60 .. 60 + per - 1 (69 is A), before any reference moves them
    int home(int pc) const;     // a class on the keyboard, in the repeat beginning at 60
    double pitch(int k) const;
    int near(double pitch) const;
    int over(int root, double halfSteps, unsigned has) const;
    int lifted(int halfSteps) const;
    int spelt(const std::string& name) const;
    int half(int k) const;      // the half step (0..11) a key is nearest to
    std::vector<int> laid(const std::vector<double>& notes) const;
    Chord put(const Chord& c, const std::string& root = {}, const std::string& deg = {}, const std::string& bass = {}, const std::string& pedal = {}, const std::vector<double>& own = {}, const std::vector<double>& voiced = {}) const;
};
// tuning: song.tuning or a track's. Null where it has twelve keys to the octave (always: made all the same)
std::shared_ptr<const KeyOctave> keyOctave(const Json& tuning, int songKey, const std::string& scale, bool always = false);
Chord bring(const Chord& c, const KeyOctave* from, const KeyOctave* to); // a chord of the song, on a track tuned otherwise
std::vector<double> notesFine(const std::string& s, size_t most);         // notes written out, "0 3.5 7", as they are written

// a track's follow: OFF, DEGREE (in the scale; the default), SEMITONE (the riff's shape), CHORD TONES (each note to the nearest)
enum FollowMode { FOLLOW_OFF, FOLLOW_DEGREE, FOLLOW_SEMITONE, FOLLOW_TONES };
extern const char* const FOLLOW_NAMES[4];

// A mangle (section 4): its type and parameters by index (see MANGLES in Mangles.h and ui/model.js), and its text.
constexpr int maxMangles = 16, mangleParams = 8;
// MANGLER DESIGN's note microcode (docs/STELLATE88.md 49, MANGLER DESIGN): a USER mangle's program, the song's own (song.micro[i].nm).
// Straight-line integer code, NOTE_MAX instructions [op, d, a, b, imm] at most, NOTE_REGS registers (b NOTE_REGS: the
// number imm, for an instruction with no other use of it). A rewriter (REW) runs once a note going past; a generator (GEN)
// once a step of the bar; each again for every copy an EMIT asks for, NOTE_COPIES at most. The ops and inputs are
// Mangles.h's NoteOp, NoteIn.
constexpr int NOTE_REGS = 16, NOTE_MAX = 48, NOTE_COPIES = 32;
struct NoteInstr { uint8_t op = 0, d = 0, a = 0, b = 0; int32_t imm = 0; };
struct NoteProg { bool gen = false, ok = false; std::vector<NoteInstr> code; };
struct MangleDef {
    int type = 0, on = 1;
    int prog = -1; // USER: its program, an index into song.micro (Song::notes)
    float p[mangleParams] = {};
    std::string text, text2; // the progression, theme or genre; GROOVE's lanes, THEME's lanes
    std::vector<Chord> chords; // a PROGRESSION's own text, parsed
};
struct OpLayer { int op = -1, type = OP_OFF; std::vector<MangleDef> mangles; bool follows = false; Patch patch; };
// A lane (song version 3): a destination, a value per step (0..127, -1 holds), how it plays across the pattern's passes.
// dst: a perform parameter of the track, a voice modulation, the notes' velocity, or a parameter of one of the pattern's
// mangles (mangle, mparam). By name in the song: LANE_DST_NAMES, or "m<i>.<param id>", or {mangle: i, param: id}.
enum LaneDst { LD_NONE, LD_LEVEL, LD_PAN, LD_CUTOFF, LD_RES, LD_DRIVE, LD_ENV, LD_DECAY, LD_AGE, LD_SENDA, LD_SENDB, LD_SENDC,
               LD_TABLEX, LD_TABLEY, LD_TABLEZ, LD_FM, LD_BEND, LD_VOWEL, LD_EQLO, LD_EQMID, LD_EQMIDF, LD_EQHI, LD_VELOCITY, LD_MANGLE, LD_DEST,
               LD_BREATH, LD_LIP, LD_TONGUE, LD_SLIDE, LD_GROWL, LD_FLUTTER, LD_MUTE_BRASS, LD_VIBRATO,
               LD_SUSTAIN, LD_SOSTENUTO, LD_SOFT, LD_BOW_FORCE, LD_BOW_SPEED, LD_CONTACT, LD_DAMPING,
               LD_BANK, LD_GAP, LD_STRIKE, LD_PRESS, LD_ROLL, LD_SHAKE, LD_HAMMER, LD_PLUCK, LD_HARDNESS, LD_PICKUP, LD_COUNT }; // LD_DEST: any other destination (Dests.h)
constexpr bool performanceLane(int d) {
    return (d > LD_NONE && d < LD_VELOCITY) || (d >= LD_BREATH && d < LD_COUNT);
}
extern const char* const LANE_DST_NAMES[LD_COUNT];
enum LanePlay { LP_LOOP, LP_ONCE, LP_PINGPONG };
// how a lane moves between its steps (section 14.1 of the roadmap; spec "Lane shapes"): STEP a level per step (as
// before), GLIDE slides to the next step, CURVE rounds through the steps, RISE climbs to each step's level, FALL falls
// away from it. intensity 0..100: how much of the step the slide takes, how round, how deep, how far
enum LaneShape { LS_STEP, LS_GLIDE, LS_CURVE, LS_RISE, LS_FALL, LS_COUNT };
extern const char* const LANE_SHAPE_NAMES[LS_COUNT];
struct LaneDef { int dst = LD_NONE, mangle = -1, mparam = -1, play = LP_LOOP, on = 1; std::vector<int> vals; int dest = -1, slot = -1; // (LD_DEST: dest, its slot)
                 int shape = LS_STEP, intensity = 50; };
// the lane's value at a pattern's step in a pass (-1: none); ONCE plays the first pass, then holds its last value
int laneValue(const LaneDef& l, int local, int pass, int len);
// a shaped lane's value at x (0..1) through its step: cur the step's level, prev the one before it, next and next2 the
// two after it (each a held level, >= 0); STEP gives cur
float laneShaped(int shape, float intensity, float prev, float cur, float next, float next2, float x);
// What chooses a variant's notes on a pass (section 19.1), read once from the song. A note may be in a group, which picks
// so many of its members, and have lines from other notes, each of which makes it play or keeps it silent when its
// source plays, or when its source rests. The notes stand in the order they are decided.
enum SubPick { SP_RANDOM, SP_TURN, SP_SHUFFLE };
struct SubLine { int16_t from = 0; bool rests = false, stops = false, before = false; }; // before: the source is decided later, so its last pass counts
struct SubRule { int s = 0, p = 100, c = 0, group = 0, line = 0, lines = 0; };          // group: 1.. (0: none); line, lines: its span of SubRules::lines
struct SubGroup { int how = SP_RANDOM, n = 1; std::vector<int16_t> notes; };              // notes: its members in their order
struct SubRules {
    std::vector<SubRule> notes; std::vector<SubLine> lines; std::vector<SubGroup> groups;
    bool before = false; // a line looks at the pass before
};
// A SUB (section 19): a rectangle of a pattern (steps s..s+len-1, rows lo..hi: pitches, or pads on a drum track) whose
// notes change as the pattern loops. Its variants play in order, each for rep loops, then round again (counted from the
// pattern's launch). The shown variant (sel) is the pattern's own notes inside the rectangle; the others keep theirs
// (read here into the pattern's steps and rows; stored from the rectangle's corner).
// What makes a SUB's notes (section 19). ui/os/doc/sub-types.js is the list of them, and says how to add one.
enum SubType { ST_NOTES, ST_LINKS, ST_LIFE };
struct SubVar { int rep = 1; std::vector<NoteEv> notes; std::vector<std::string> w, ph; SubRules rules; }; // w, ph: each note's syllable, phonemes
struct Sub {
    int s = 0, len = 1, lo = 0, hi = 127, sel = 0, total = 1; // total: the chain's loops (the reps added up)
    std::vector<SubVar> vars;
    int type = ST_NOTES;                 // NOTES: its variants. LINKS: and their lines and groups (19.1). LIFE: an automaton (19.2):
    int every = 1, step = 1;             // a picture lasts so many passes, a column so many steps
    std::vector<uint8_t> keys;           // the key (or pad) of each row
    std::shared_ptr<const LifeRun> life; // the notes of every picture
    bool inside(const NoteEv& e) const { return e.s >= s && e.s < s + len && e.n >= lo && e.n <= hi; }
    int variantAt(int pass) const; // the variant playing on a pass of the pattern
    long visits(int v, long pass) const; // how many passes before this one played variant v
};
struct Pattern {
    // Zero follows the kit. Positive lengths use the same uninterrupted section clock.
    uint16_t padSteps[maxPads] = {};
    int loopSteps(int pad) const { return unsigned(pad) < unsigned(maxPads) && padSteps[pad] ? padSteps[pad] : len; }
    std::string name; int len = 16; std::vector<NoteEv> notes; std::vector<MangleDef> mangles; std::vector<LaneDef> lanes; std::vector<Sub> subs;
    std::vector<std::string> w, ph; // each note's syllable and its own phonemes (note.w, note.ph: Words.h)
    std::vector<int16_t> sung;      // its syllables (Track::words) in the order they are sung: live notes sing them in turn
    // Placed in sixteenths, with consonants before the beat. Shared by snapshots of a Room song.
    std::shared_ptr<const std::vector<SungEvent>> drum;
    bool sings = false;             // one of them is a word (not all melismas)
};

// Song version 3: scenes (which pattern each track plays, -1 silent, and the chord sequence under them) placed in order
// by sections; chord sequences
// padMute: per track, the drum pads the scene drops (bit n: pad n silent; 0 for every other track and for a scene without)
struct Scene { std::string id, name; int pats[numTracks]; int prog = -1; uint16_t padMute[numTracks] = {}; Scene() { for (int& p : pats) p = -1; } };
// pc: a sound change per track at the section's start (-1 none, 0 the track's own sound, k its sound k)
// a section's TRANSITION (the transition track, 2026-12-12): the DSP-88 TRANSITION armed as the section starts, run
// over its last bars into the next (as a pad pressed in it, quant END); tMode -1 none
struct Section { int scene = 0, bars = 1, repeat = 1; int8_t pc[numTracks];
    TxProgram transition;
    int tBeat = -1, tBeats = 0; // -1 pins the end, 0 duration uses the named length
    int tMode = -1, tLen = 2, tSlice = 0, tEdit = 0; float tMix = 100, tAmount = 50; uint32_t tSeed = 1;
    Section() { for (auto& p : pc) p = -1; } };
struct ChordSeq { std::string id, name; std::vector<Chord> chords; std::vector<double> beats; double total = 0; Chord home; bool hasHome = false; };

// ---- the AUDIO track (section 44): a clip plays a stretch of a take (Take.h) at a place on the song's bars. at: sixteenths
// from the song's first bar; from, len: the frames of the take it plays (len 0: to its end), loops times over; fades in and
// out over so many frames of the whole; gain in dB. lock: it keeps its bars at any tempo, its bpm the tempo it was made at;
// free: it plays at its own speed from where it starts.
struct ClipWarp; // (Warp.h)
struct Clip {
    std::shared_ptr<const Json> sung;
    int media = -1;
    double at = 0;
    long from = 0, len = 0;
    int loops = 1;
    long fadeIn = 0, fadeOut = 0;
    float gain = 0;
    int lock = 1;
    double bpm = 120;
    int mute = 0;
    std::shared_ptr<const Take> take;               // resolved (resolveAudio); null: not on the machine
    std::shared_ptr<const ClipWarp> warpSong, warp; // how it is turned, transposed and fitted to the song (Warp.h): as the song says, and worked out for its take
    long frames() const { return take ? take->n : 0; }
    int rate() const { return take ? take->rate : 0; }
    long playLen() const { const long n = frames() - from; return len > 0 ? std::min(len, n) : n; } // a pass's frames
};

constexpr int auxOuts = 4; // a rack's AUX OUTs, each a stereo pair (RackOuts.h)
// A reference change (e.g. A432) shifts every key equally. Only intervals
// off the semitone grid call for tighter vocal intonation.
bool microtonalIntervals(const std::array<float, 128>& keys);

struct Track {
    bool skipStem = false; // private offline copy, keep sequencing but omit DSP
    double printedFrom = 0, printedEnd = 0; // post-insert interval replaced by a bounce
    std::vector<std::shared_ptr<graph::Use>> nets; // (the engine's: its NET operators that have an instrument's shared units)
    int printDelay = 0; // minimum compensation before an automated print fader
    int netLate = 0, netHeavy = 0; // (graph::look: how late all it plays is, and the heavy effects its inserts' racks have)
    std::string name;
    int mode = MODE_POLY;
    Patch patch;
    std::vector<Patch> kit; // minPads to maxPads pads in DRUMS mode, as many in each of its sounds' kits (readTrackPatch)
    std::string lyric;
    std::vector<NoteExpr> exprs; // its notes' curves (NoteEv::x: Mpe.h)
    Words words;              // what its notes sing (NoteEv::u), prepared for the audio thread
    int lang = 0;             // the words' language (Words.h: LANG_EN, LANG_LA, LANG_JA)
    int wordsFrom = -1;       // sings another track's words, by time (a choir's other parts); -1: its own
    int into = -1;            // PLAYS INTO: the track whose instrument its notes play (songFromJson checks it); -1: its own
    int stands = -1;          // the thing on the song's Table that its notes play: a player in the room (docs/ROOM.md); -1: none
    // THE SINGER: how she phrases each of `words`, HER_TAKES times over, and the tempo that was read at. (The engine keeps
    // it from song to song, and works it out again when what it comes from has changed)
    std::shared_ptr<const std::vector<singer::Reading>> her;
    double herBpm = 120;
    // THE SINGER's lines: one for each kind of voice in the group, the highest first (a song keeps the lines it needs), whose
    // each is, and the octaves that bring the tune to it (SingerTrack.cpp)
    int voices = 0;
    std::array<singer::Who, singer::SINGERS> who {};
    std::array<std::shared_ptr<singer::TrackLine>, singer::SINGERS> lines;
    std::array<std::shared_ptr<const singer::Card>, singer::SINGERS> cards;
    std::array<int, singer::SINGERS> octaves {};
    uint64_t herNotes = 0;    // all that a note is given to a singer with: another, and what she has heard of is given again
    std::vector<int16_t> lyricSung; // the lyric's words (or ah), a word a note: what live notes sing when the pattern has no words
    std::vector<Seg> allSegs; // the whole lyric, for SAY
    int word = 0;
    float level = 80, pan = 0;
    float sends[numBuses] = {};
    float width = 100; // the strip's stereo width (section 3.1): 0 mono, 100 as it is, 200 the side doubled (the mono sum untouched)
    int mute = 0, solo = 0;
    // ---- the MXA-88 desk (section 35): where the strip goes (0 the master, 1..numBuses a bus), which sends are taken
    // before the fader (bit k: send k pre-fader; it still follows the mute), and the polarity (1: inverted, at the input)
    float lossSends[4] = {};
    int out = 0, vca = 0, sendPre = 0, phase = 0; // vca: 0 none, 1..numBuses a bus's VCA gain
    // ---- Free-Form linear track (Audio & MIDI) running simultaneously alongside session tracks
    bool free = false;
    int freeKind = FREE_MIDI;
    int timeBase = TB_SECONDS;
    float fps = 30.0f;
    int autoMode = AUTO_READ;
    std::vector<FreeClip> freeClips;
    std::vector<std::pair<double, float>> rotorMoves; // CC1 in playback order, for locating
    int auxOut[auxOuts] = {}; // a rack's AUX OUTs (RackOuts.h): the bus each goes to, 1..numBuses; 0 the rack's main output
    // ---- Neural9 4-Corner Vector XY Pad across INST 1–4 (0=off, 1=on; X/Y 0..100; Orbit 0=off,1=circ,2=fig8,3=sweep)
    int vecOn = 0, vecOrbit = 0;
    float vecX = 50, vecY = 50;
    // a DRUMS track's pads muted and soloed live (bit n: pad n); solo means only those pads play. Not on other tracks
    int padMute = 0, padSolo = 0;
    std::vector<Pattern> patterns;
    int cur = 0, div = 1;
    // Room patch, compiled at load. The score and its playhead stay on this track.
    struct RoomSeq {
        uint32_t outputs = 0;
        bool patched = false, stopped = false;
        int slot = -1, dir = 0, start = 0, end = 256;
        double period = 0, swing = 0;
    } seq;
    struct ControlLead { int source = -1, dial = 0, lane = 0; };
    ControlLead control[4];
    int controls = 0;
    double stepSize() const { return seq.period > 0 ? seq.period : DIV_STEPS[div]; }
    float groove = 0, human = 0, shuffle = 0, dynamics = 100; /* 0..200: how far its notes' velocities stand from 90; 100 as written */ // (shuffle: every second sixteenth late, 100 half a sixteenth, on top of the song's swing)
    bool freeClock = false; // the part's clock at a section (docs/CUBE.md case 3): RESET (false) starts its patterns again, FREE counts on from the song's start
    int midiCh = 1;
    // MIDI out (section 60): the port its notes go to (0 none, 1..4: A..D), on a channel; LOCAL off, it sounds no voice
    int midiPort = 0, midiOutCh = 1;
    bool midiLocal = true;
    // a rack's drum machine, or any other whole track in a rack (docs/RACKS.md, Whole instruments; os/core/hosts.js makes these):
    // whose track its sound joins, before that one's inserts (-1: it has a strip of its own); whether a rack's TRACK unit takes
    // its sound (it goes nowhere else then), and which pads' by themselves; whether a cord strikes its pads
    int joins = -1, lentPads = 0;
    bool lent = false, struck = false, hears = false; // hears: its rack has such a unit, so it plays after them
    bool console = false; // CHIP (63.1): on the CONSOLE bus, its chip voices mixed with the other tracks' there
    int dac = -1; // the track's own converter (DAC_*), or -1: the song's (machine.dac)
    int para = PARA_OFF, paraTrig = PT_ANY; // PARAPHONIC (section 65): a POLY track's voicing, its trigger
    float depth = -1;                       // how far back it stands on the stage, 0..100 (Stage.h); -1: it is not on it
    float height = 0;                       // elevation in the 3D Space Cube, -100..100 (0 = ear level)
    SpaceLfo spaceLfo;
    std::array<VoicePlace, maxVoicePlaces> voicePlaces {};
    int nVoicePlaces = 0;                   // 0: whole track stands together; 2..8: individual voices placed in 3D Cube
    PlaceSettings place;                    // PLACE (section 67): where it sits around the listener
    // ---- alternate tunings (2b.4): each key's pitch as a fractional note (69.0 is A 440), from the track's own tuning
    // or the song's (song.tuning, track.tuning); equal temperament is n itself, and a DRUMS track is never retuned
    std::array<float, 128> tune {};
    bool retuned = false, microtonal = false;
    std::shared_ptr<const KeyOctave> oct; // its keys to the octave, where they are not twelve
    float tuned(double n) const { // (a key, or a fractional one between two: a glide's path)
        if (!retuned) return float(n);
        const double c = std::clamp(n, 0.0, 127.0);
        const int a = std::min(126, int(c));
        return tune[size_t(a)] + float(c - a) * (tune[size_t(a + 1)] - tune[size_t(a)]);
    }
    unsigned labWaves=0;
    InsertRow inserts; // in series before its level and sends
    float decay = 50; // the DECAY macro: 50 as written, 0 a quarter as long, 100 four times
    EqSettings eq, baseEq; // the strip EQ (14.1; missing: flat), and as written (a lane is shifted by a perform move from it)
    int follow = 1;   // how the notes follow the chords (FOLLOW_NAMES): written against the scene's home chord, moved as it changes
    // as parsed, for the macros (DECAY scales the envelopes; DRIVE and ENV on a drum track move every pad)
    struct Base { float d[4] = {}, r[4] = {}, s[4] = {}, py[4] = {}, damp[4] = {}, md = 300, mr = 300, drive = 0, fenv = 0, cut = 110, res = 10; }; // (py: an FM6 or FM4 operator's TIME, and damp: a plucked string's ring, which DECAY moves)
    Base base[1 + maxPads]; // the patch, then the pads
    // sounds (section 22): other sounds the track switches to at a section's sound change; sound 0 is patch/kit
    struct Sound { std::string name; Patch patch; std::vector<Patch> kit; Base base[1 + maxPads]; std::vector<OpLayer> layers; };
    std::vector<Sound> sounds; // sounds 1..n
    static constexpr int maxSounds = 15;
    // PLUCKED + p: sound p as its strings are plucked, where a note asks for pizz. (pluckStrings). A sound of anything but bowed
    // strings has no such, and plays as it is
    static constexpr int PLUCKED = maxSounds + 1;
    struct Plucks {
        std::vector<Patch> made;              // of the sounds that can be plucked, and those alone
        std::array<int8_t, PLUCKED> at = none(); // which of them is sound p's; -1 none
        bool ready = false;                   // made of the sounds the track has now
        static std::array<int8_t, PLUCKED> none() { std::array<int8_t, PLUCKED> a; a.fill(-1); return a; }
    } plucks;
    bool pizz = false; // a note of its patterns is marked pizz.
    int soundOk(int p) const {
        const int own = p >= PLUCKED ? p - PLUCKED : p;
        if (own < 0 || own > int(sounds.size())) return 0;
        return p >= PLUCKED && plucks.at[size_t(own)] < 0 ? own : p;
    }
    static int bowed(int p) { return p >= PLUCKED ? p - PLUCKED : p; } // the sound a plucked one was made of
    const Patch& sound(int p) const { p = soundOk(p); return p >= PLUCKED ? plucks.made[size_t(plucks.at[size_t(p - PLUCKED)])] : p ? sounds[size_t(p - 1)].patch : patch; }
    Patch& sound(int p) { return const_cast<Patch&>(static_cast<const Track*>(this)->sound(p)); }
    // which pad a note plays: the one rule (ui/model.js M.padOf and M.padOfKey are the same two lines).
    //   A pattern's note (and noteOn's) is a pad number from 0, and wraps at the kit's length: pad = note mod pads().
    //   A key (the screen's, MIDI's) counts from C1, 36: pad = (key - 36) mod pads(). So key 36 is pad 1 of any kit, and
    //   of a kit of 16, 44 is pad 9 and 51 pad 16; of a kit of 8, 44 is pad 1 again. (A KEY ZONE counts from its LOW key.)
    int pads() const { return std::clamp(int(kit.size()), minPads, maxPads); }
    int kitPads() const { return kit.empty() ? 0 : pads(); } // (only a DRUMS track has a kit)
    int padOf(int note) const { const int n = pads(); return ((note % n) + n) % n; }
    int padOfKey(int key, int first = 36) const { return padOf(key - first); }
    const std::vector<Patch>& kitOf(int p) const { p = bowed(soundOk(p)); return p ? sounds[size_t(p - 1)].kit : kit; }
    std::vector<Patch>& kitOf(int p) { p = bowed(soundOk(p)); return p ? sounds[size_t(p - 1)].kit : kit; }
    Base* basesOf(int p) { p = bowed(soundOk(p)); return p ? sounds[size_t(p - 1)].base : base; }
    // the layers of the patch (sound p's), its operators with a MANGLE chain: none on a drum track or in a patch without one
    std::vector<OpLayer> layers;
    const std::vector<OpLayer>& layersOf(int p) const { p = bowed(soundOk(p)); return p ? sounds[size_t(p - 1)].layers : layers; }
    std::vector<OpLayer>& layersOf(int p) { p = bowed(soundOk(p)); return p ? sounds[size_t(p - 1)].layers : layers; }
    bool hasLayers() const { if (!layers.empty()) return true; for (const auto& g : sounds) if (!g.layers.empty()) return true; return false; }
    float baseGlide = 0;
    float baseLevel = 80, basePan = 0, baseSends[numBuses] = {}, baseDecay = 50; // as written: a lane's value is shifted by a perform move away from these
    // ---- MXA-88 (Mix.h): the track's role in the mix (ROLE_NAMES; 0 AUTO), the role resolved
    int role = 0, roleNow = 0;
    // everything modulatable (Dests.h): the general voice destinations its routes (patch and pads) and lanes move, each a slot
    // a voice keeps its glide in; and whether any route or lane moves a track destination
    static constexpr int maxGen = 24;
    int16_t genV[maxGen] = {};
    int nGenV = 0;
    int moreDests = 0;       // how far past the table its routes and lanes reach (destAt: INSERT 4 and on)
    bool genT = false, labMoves=false;
    bool stageMoves = false; uint32_t placeMoves = 0; // whether a route or a lane of it moves the stage's settings, and which buses' places
    uint32_t sendMoves = 0, busMoves = 0; // the sends a route or a lane of it moves, and the buses whose first effect it does (a bit each)
    bool genSimd = true; // its voices' moved copies still run four at a time (no moved field the lanes share: FB, an FM operator's X, WIDTH)
    int16_t codeLane[8] = {}; // lanes on the voice's own destinations (PITCH, OP A LEVEL ...): they move it about its own
    int nCodeLane = 0;
    std::vector<Clip> clips; // an AUDIO track's (section 44), in the song's order
    static constexpr int maxClips = 256;
    // Multi-bus I/O & live tracking metadata (IoMatrix.h)
    bool arm = false;
    int inputBus = 0, outputBus = 0;
    int monitor = 1; // MonitorMode: 0=OFF, 1=AUTO, 2=IN
    float cueSend[kMaxCueBuses] = { 0.f, 0.f };
    // Optional hosted external instrument descriptor (CLAP/AU/VST3 + Auto-Freeze fallback)
    std::shared_ptr<PluginSlotSpec> extInst;
    std::shared_ptr<ExternalHostSlot> hosted;
    // Sample-accurate automation lanes targeting plugin:<slot>:<paramId> or plugin:<slot>:macro:<0..7>.
    struct ExtAutoPoint { double bar = 0.0; float val = 0.f; uint8_t curve = 0; };
    struct ExtAutoLane {
        bool insertOnly = false;
        int slot = 0;
        bool isMacro = false;
        uint32_t paramId = 0; // or macro index 0..7 when isMacro is true
        float lo = 0.f, hi = 1.f;
        std::vector<ExtAutoPoint> points;
        float eval(double bar) const {
            if (points.empty()) return lo;
            if (bar <= points.front().bar) return lo + (hi - lo) * points.front().val;
            for (size_t i = 1; i < points.size(); ++i) {
                if (bar <= points[i].bar) {
                    const auto& a = points[i - 1];
                    const auto& b = points[i];
                    const double span = std::max(1e-6, b.bar - a.bar);
                    const float t = float(std::clamp((bar - a.bar) / span, 0.0, 1.0));
                    float k = t;
                    switch (a.curve) {
                    case 1: k = t * t * t; break;
                    case 2: { const float u = 1.f - t; k = 1.f - u * u * u; break; }
                    case 3: k = t * t * (3.f - 2.f * t); break;
                    case 4: k = 0.f; break;
                    default: break;
                    }
                    const float h = std::clamp(a.val + (b.val - a.val) * k, 0.f, 1.f);
                    return lo + (hi - lo) * h;
                }
            }
            return lo + (hi - lo) * points.back().val;
        }
    };
    std::vector<ExtAutoLane> extAutos;
};
// a POLY track played PARAPHONIC (section 65): its keys through one filter, one amp envelope, one VCA
inline bool paraOn(const Track& tr) { return tr.mode == MODE_POLY && tr.para != PARA_OFF; }
// A patch that is one blown instrument (one operator sounding, a WIND or a BRASS): one player, so one voice whatever the
// track's mode. A note over a held one is a slur (the fingers move, the tongue stays), so trills and grace notes are
// played as they are written. On a POLY track a chord struck together is that many players (Engine.cpp noteOn). A section (several blown operators) keeps the track's mode and plays chords.
inline bool soloBlown(const Patch& P) {
    int on = 0, blown = 0;
    for (const auto& o : P.ops) { if (o.type == OP_OFF) continue; ++on; if (o.type == OP_WIND || o.type == OP_BRASS) ++blown; }
    return on == 1 && blown == 1;
}
// that instrument's operator, or null
inline const Op* blownOf(const Patch& P) {
    if (soloBlown(P)) for (const auto& o : P.ops) if (o.type != OP_OFF) return &o;
    return nullptr;
}
// A patch that is one guitar (a GUITAR and nothing else, or two of one model: a twelve-string's courses. Three or four are a
// stack of voices, not a hand's strings): its first operator's index, else -1. A guitar's strings are
// each one voice: a note on a string still sounding stops it, or (held, near) slurs on it (Engine.cpp noteOn)
inline int soloPlucked(const Patch& P) {
    int at = -1, on = 0;
    for (int k = 0; k < int(P.ops.size()); ++k) {
        const auto& o = P.ops[size_t(k)];
        if (o.type == OP_OFF) continue;
        if (++on > 2 || o.type != OP_GUITAR || (at >= 0 && o.wave != P.ops[size_t(at)].wave)) return -1;
        if (at < 0) at = k;
    }
    return at;
}
// a patch of bowed strings and nothing else (VIOLIN to ARCO BASS): its notes are strokes of one bow
inline bool bowedOnly(const Patch& P) {
    bool any = false;
    for (const Op& o : P.ops) {
        if (o.type == OP_OFF) continue;
        if (o.type != OP_PHYS || kind::bowedOf(o.wave) < 0) return false; // (Kinds.h bowedOf)
        any = true;
    }
    return any;
}
// the pads a DRUMS track silences live (its padMute, and every pad a solo leaves out); 0 on any other track
inline int livePadMask(const Track& tr) { return tr.mode != MODE_DRUMS ? 0 : (tr.padMute | (tr.padSolo ? ~tr.padSolo : 0)) & ((1 << tr.pads()) - 1); }
// a track's routes and lanes to the general destinations: Track::genV, each route's and lane's slot (after patches and patterns)
void resolveDests(Track& tr);
// The operators' MANGLE chains (docs/STELLATE88.md 30): the layers of each of the track's patches (its own and its
// other sounds') read from the document's track (tj), the lifted operators turned OFF in the track's patches. A drum track,
// an OFF operator, and an empty chain make none
void readLayers(Track& tr, const Json& tj, int key, const std::string& scale);
// each layer's patch again from the track's (after anything moves the track's patch: a macro, a lane on DECAY, a host
// parameter): the track's patch with only the lifted operator, as a carrier (ALGO_LAYER). Allocation free once built
void refreshLayers(Track& tr);
// the operator kinds a track's sound plays, its layers' included (the VOICE that sings may be a layer's)
bool trackSings(const Track& tr, int snd = 0);

// what an effect of its own program is set to (FxSlotProc, Fx.h). sync/div: for the delays, div indexes ECHO_SYNC; for the
// modulated effects, RATE_SYNC

// ---- the effects' budget (section 22.8): what each insert costs, in cycles a sample. Where
// song.limits.effects caps them, the buses' load first, then the tracks' in their order, and an
// insert that does not fit is bypassed (counted in the status). Each one's `fits` says whether it runs.
extern const int INS_COST[INS_COUNT];
struct Song;
// an insert's price in cycles: INS_COST, or a USER insert's program's (0 for none or a refused one)
int insertCost(const Song& s, const InsertSlot& is);
int dspLoad(const Song& s, int* bypassed = nullptr);

// ---- MXA-88: song.mix, the track trim and the master section (Mix.h, Master.h); an old song's "arbiter" is ignored
// THE BUS COMPRESSOR (Master.cpp): one gain for both sides, as a desk's middle section has
struct BusSettings {
    int on = 0;
    float thr = -12, ratio = 4, atk = 10, rel = 0, make = 0, mix = 100, hp = 60; // dB; :1; ms; ms, 0 AUTO; dB; %; Hz its ear is cut under, 0 off
    void set(int k, float x) {
        const auto lim = [](float v, float a, float b) { return v > a ? (v < b ? v : b) : a; };
        switch (k) {
        case 0: on = x > 0 || x < 0 ? 1 : 0; break;
        case 1: thr = lim(x, -40, 0); break;
        case 2: ratio = lim(x, 1.5f, 10); break;
        case 3: atk = lim(x, 0.1f, 30); break;
        case 4: rel = x < 20 ? 0 : lim(x, 50, 1200); break;
        case 5: make = lim(x, 0, 15); break;
        case 6: mix = lim(x, 0, 100); break;
        case 7: hp = x < 20 ? 0 : lim(x, 20, 300); break;
        default: break;
        }
    }
};
struct MixSettings {
    EqSettings eq;           // the master EQ (section 35), first in the master section; missing: flat (bypassed)
    float gain = 0;          // dB, -24..24: the song's trim into the master section (the leveller sets it)
    int monoBass = 1;        // mono below monoHz on the master
    float monoHz = 120;
    float width = 100;       // 0..200: the whole mix's width; 0 is mono, 100 as it came (after mono bass)
    int comp = 1;            // drive and resonance gain compensation per track
    float consoleDrive = 0;   // 0..100, zero preserves the clean summing path
    int consoleOn = 1;
    BusSettings bus;         // the bus compressor, before the glue
    float glue = 0;          // 0..100: the three-band glue
    float tape = 0;          // 0..100: tape saturation on the bus
    int limiter = 1;         // the true-peak limiter
    float ceiling = -1;      // dBTP
    int bits = 16;           // the DAC: 16 is clean; 4..15 quantise (with TPDF dither and noise shaping when dither is on)
    int dither = 1;
    InsertRow inserts;       // on the whole mix, before the master's own section
};

// the machine's settings (song.machine): the converter, CLEAN (none), or a model of one: LADDER, 8-BIT (Converter.h)
enum { DAC_LADDER = 0, DAC_CLEAN = 1, DAC_8BIT = 2 };
int dacFrom(const Json& j, int def); // a converter's name (LADDER, CLEAN, 8-BIT) or number
const char* dacName(int dac);
struct MachineSettings { int dac = DAC_CLEAN; // (CLEAN unless a song asks: Paul, 2026-12-09, "Default to clean chips")
    int led = 0; // (section 68) the late-80s home computer's LED low-pass on the output: 12 dB at 3.3 kHz, switched
};


// ---- DSP-88 TRANSITION: song.remix (its key from when it was the REMIX), what the TRANSITION pads do (Remix.h; names
// in the JSON, indexes here; quant END: up to the scene's end)
struct RemixSettings { int mode = 0, length = 2, quant = 4, target = -1, slice = 0, curve = 1, edit = 0; float mix = 100, amount = 50; uint32_t seed = 1; };

// ---- the buses (docs/machine/mixer.md): what tracks play into and send to. A track whose out is n plays into bus n (after its
// fader and pan) and not into the master; any track, pad or bus sends to any bus, before or after its fader. A bus has a
// strip's effects, EQ, level, pan, mute and solo, sends of its own, and goes to the master or into another bus. A way round in
// a circle is no way: what would close one is not played (busOrder). song.buses: those the song has, in their order.
struct MixBus {
    std::string name;
    float depth = -1; // how far back it stands on the stage, 0..100 (Stage.h); -1: it is not on it
    float height = 0; // elevation in the 3D Space Cube, -100..100 (0 = ear level)
    SpaceLfo spaceLfo;
    float level = 100, pan = 0, vca = 100; // vca: 0..200% Track Stack / VCA gain
    int out = 0; // 0 the master, 1..numBuses another bus
    int fbLoop = 0; // 0..100: DC-blocked + tanh soft-limited feedback tap drive for cybernetic Neural9 loops
    float sends[numBuses] = {};
    int sendPre = 0, mute = 0, solo = 0;
    InsertRow inserts;
    EqSettings eq;
};
// ---- KEY ZONES (section 59): the keys a track takes from MIDI in and the screen's keys. A zone sends the keys from lo
// to hi (on channel ch, 0 any; struck between vlo and vhi) to track t, moved tr semitones (a DRUMS track: its LOW key is
// pad 1); pedal: the sustain pedal reaches it; thru: its keys as played out on MIDI port 1..4 (0 OFF; section 60.5). None
// (every song before): the input goes where it always went
constexpr int maxZones = 8;
struct KeyZone { int t = 0, lo = 0, hi = 127, ch = 0, tr = 0, vlo = 1, vhi = 127, pedal = 1, thru = 0; };
struct LossRoute {
    bool on = false, monitor = false, solo = false, bypass = false;
    int grid = 16, length = 16, inputSteps = 0;
    int copyMode = 0, hz = 0, bits = 16, listen = 0, medium = 0;
    TapeSettings tape;
    RoomSettings room;
    MotionSettings motion {};
    FilmSettings film {};
    DiscSettings disc {};
    bool linear = true;
    // its inserts (LossInserts.h): run over each generation as it is copied ("inserts", missing: none)
    InsertRow inserts;
};

// A song's tracks: as many as it has, and no more (a Track is 20 KB, and a song is copied more than once as it is read).
// Past them every slot reads as one track at rest that nobody writes.
class Tracks {
public:
    Track& operator[](size_t i) { return i < at.size() ? at[i] : rest(); }
    const Track& operator[](size_t i) const { return i < at.size() ? at[i] : rest(); }
    size_t size() const { return at.size(); }
    void size(int n) { at.resize(size_t(n)); }
    Track* data() { return at.data(); }
    const Track* data() const { return at.data(); }
    Track* begin() { return at.data(); }
    Track* end() { return at.data() + at.size(); }
    const Track* begin() const { return at.data(); }
    const Track* end() const { return at.data() + at.size(); }
private:
    static Track& rest();
    std::vector<Track> at;
};

// ---- THE TAPE TABLE (docs/TAPE-TABLE.md): what its record heads hear (a track after its fader, -1 the mix, -2 nothing)
// and what it sends to the effects
struct TapeRoute {
    bool here = false; // the song has a table (else nothing is made for one)
    TableSettings set;
    int from = -1;
    float sends[numBuses] = {};
};

struct Song {
    TapeRoute table;
    LossRoute loss[4];
    bool lossActive = false;
    float lossDry = 1; // song monitor after sends, before the four loop returns
    std::string name;
    std::vector<mc::Prog> micro; // the song's microcode programs (section 49): its USER inserts' (song.micro)
    std::vector<NoteProg> notes; // the same designs' note programs (49, MANGLER DESIGN): its USER mangles' (song.micro[i].nm), index for index
    std::vector<mc::Prog> waves; // and their voice programs (52, LIVE: song.micro[i].wave; not ok where a design has none), index for index
    std::vector<std::array<float, 3>> waveSet; // and a voice design's three settings (defaults[1..3], 0..100): KNOBs 2 to 4
    std::vector<float> waveJuice; // (Juice.h) how far from perfect a rack is, 0..1
    std::vector<float> waveGain; // and the gain its print was scaled by (its loudest point full): LIVE played as loud
    double bpm = 120;
    double swing = 50;
    int swingDiv = 16, key = 0;
    double bar = 16; // a bar of its metre, in sixteenths (song.meter): a waltz 12. Sections, scenes and lanes still count in sixteens
    std::string scale = "MAJOR";
    std::vector<int> steps { 0, 2, 4, 5, 7, 9, 11 }; // the scale's notes over the key, read once: what plays asks here
    std::array<float, 128> tune {}; bool retuned = false; // the song's tuning (song.tuning, 2b.4), each key a fractional note; for the sends' effects
    std::shared_ptr<const KeyOctave> oct; // its keys to the octave, where they are not twelve
    Tracks tracks; // the song's nTracks
    int nTracks = 8;
    int loop[2] = { 0, 1 }; // the song's bars: 0 to the sections' end
    std::array<MixBus, numBuses> buses; // the first nBuses are the song's
    int nBuses = 0;
    StageSettings stage;
    // The order they are mixed in: each after all that plays into it or sends to it (orderBuses, as the song is read and when a
    // send is opened as it plays). busAt: a bus's place in it. What goes to a bus that was mixed before it is not played
    int busOrder[numBuses] = {}, busAt[numBuses] = {};
    /// Resolve bus order when reading a song or opening a send during playback.
    /// Each bus follows the sources that feed it, regardless of its position
    /// in the mixer. `busOrder` lists bus indices and `busAt` maps each index to
    /// its position. A send to a bus already mixed contributes no audio.
    void orderBuses();
    bool labLane=false;
    std::vector<SongLane> autos; // the song's automation, as places that it moves (Lanes.h)
    bool feeds(int from, int to) const { return to >= 0 && to < nBuses && busAt[to] > busAt[from]; } // (bus from can be heard in bus to)
    int outOfBus(int b) const { const int o = buses[size_t(b)].out; return o >= 1 && o <= nBuses && feeds(b, o - 1) ? o : 0; }
    int outOf(const Track& t) const { return t.out >= 1 && t.out <= nBuses ? t.out : 0; } // a bus the song has, else 0
    uint32_t sendsOf(const Track& t) const { // the buses a track sends to, or may as it plays: a bit each
        uint32_t m = t.sendMoves & ((1u << nBuses) - 1);
        for (int k = 0; k < nBuses; ++k) if (t.sends[k] > 0 || (k < 3 && t.baseSends[k] > 0)) m |= 1u << k;
        return m;
    }
    uint32_t sendsOf(int bus) const { // ... a bus
        uint32_t m = 0;
        for (int k = 0; k < nBuses; ++k) if (buses[size_t(bus)].sends[k] > 0 && feeds(bus, k)) m |= 1u << k;
        return m;
    }
    // the AUX OUTs of a track's racks that go to a bus the song has (a bit each): of any of its sounds. A kit's pad and a
    // PARAPHONIC track's keys, which share what follows the voices, have the main output alone
    int auxOn(const Track& t) const;
    int opOuts(const Track& t) const; // the buses its operators go to by themselves (Op::out), a bit each
    float master = 85;
    std::vector<Scene> scenes;
    std::vector<Section> sections;
    std::vector<Marker> markers;
    std::vector<int> sectionStart; // each section's first bar (repeats included), then the end
    // the sound each track plays in each section (its sound changes chased from the song's start, where every track
    // plays its own sound), and in each scene looped (as in the first section that plays the scene; -1 unchanged)
    std::vector<std::array<int8_t, numTracks>> secSound, sceneSound;
    // how often each track's pattern has played through before each section starts: a LIFE SUB goes on from there
    std::vector<std::array<int, numTracks>> secPlays;
    std::vector<ChordSeq> progs;
    // the section playing at a song bar (looped over the sections), the bar into it; -1 if there are none
    int sectionAt(long bar, long& into) const;
    int sceneIndex(const std::string& id) const;
    int smooth = 1; // perform smoothing, SMOOTH_NAMES
    float stutterOn = 0, stutterLen = 2;
    uint32_t seed = 1;
    std::vector<std::pair<int, double>> tempo; // the tempo map: from bar, bpm (SONG mode, when not synced to the host)
    // the tempo curve (Tempo.h): curve, the points with the swell over them (SONG mode); lilt, the swell alone at the
    // song's tempo (no points, or a scene looping). Neither: the steady clock, and an older stepped map's `tempo`
    TempoMap curve, lilt;
    int singers = 0;          // the tracks THE SINGER sings (SingerTrack.cpp)
    bool noRing = false, noDelays = false; // (no memory for the transitions' ring, or the delays that line the tracks up: Parts.cpp)
    ScorePlay play;              // the score player (ScorePlayer.h)
    double bpmAt(int barIndex) const { double b = bpm; for (const auto& t : tempo) { if (t.first <= barIndex) b = t.second; else break; } return b; }
    std::vector<WaveSet> tables; // song.tables: drawn wavetable sets
    std::deque<WaveSet> chipSets; // (docs/CUBE.md) each chip's wave RAM as a set, for an operator on CHIP RAM (made by resolveTables)
    MixSettings mix;             // ---- MXA-88
    MachineSettings machine;     // the converter (section 20)
    Limits limits;               // song.limits (SongLimits.h)
    RemixSettings remix;         // ---- DSP-88 REMIX
    std::map<std::string, std::string> pron; // the song's own pronunciations: a word to ARPAbet (song.pron)
    std::map<std::string, std::array<int, 2>> sampleLoops; // (62.5) a library sample's loop moved for this song: its name to [start, end)
    std::array<KeyZone, maxZones> zones; // KEY ZONES (section 59): the first nZones are the song's
    int nZones = 0;
    IoMatrixConfig io = IoMatrixConfig::defaultConfig(); // Multi-bus physical I/O, cues, low-latency, MIDI descriptors
};

// Read a current document, filling in missing fields.
TxProgram transitionFromJson(const Json& steps);
Song songFromJson(const Json& j);
void tapeFromJson(Song& s, const Json& j); // (song.tapeTable alone: StudioTape.cpp)
int tapeThingKind(const std::string& name);
// an edit to tracks' patches (or kits) alone: those tracks of s read again from the document, as songFromJson
// reads them. False when it cannot (an older song, a track's mode changed): read the whole song then
bool patchesFromJson(Song& s, const Json& doc, const std::vector<int>& tracks, const Json& edits = {});
// the designs (song.micro) and the sets (song.tables) at those places read again: a rack's knob. False: read it all
bool designsFromJson(Song& s, const Json& doc, const std::vector<int>& designs, const std::vector<int>& sets);
// those parts of the song read again: whole tracks, the shared effects, the chords. False: read it all
bool partsFromJson(Song& s, const Json& doc, const std::vector<int>& tracks, bool buses, bool progs, bool lanes = false, const Json& edits = {});
// those tracks' patterns read again: a note drawn, moved or taken out. False: read it all
bool patternsFromJson(Song& s, const Json& doc, const std::vector<int>& tracks);
void pluckStrings(Song& s); // after either: the plucked sounds the notes ask for
// an insert slot and a strip EQ as the song writes them (a track's inserts[k], its eq)
void insertSlotFromJson(const Json& j, InsertSlot& is);
void eqFromJson(const Json& j, EqSettings& q);
// an AUDIO track's clips from the song's track.clips (section 44), their takes not yet found (resolveAudio)
void clipsFromJson(Track& tr, const Json& clips);
/// Format used by the current song catalogue and native playback tests.
constexpr int songFormat = 5;
inline bool currentSong(const Json& doc) {
    const auto& v = doc["v"];
    return v.type() == Json::Type::Number && v.num() == songFormat;
}

/// Name each scene from its first section's role, or from the music if the
/// scene is unused. Names are unique, numbered as needed and at most 16
/// characters long. The editor uses the same rules in ui/os/doc/names.js.
std::vector<std::string> sceneNames(const Json& song, const std::vector<std::string>& ids);
// The chord under a scene, beats into it (the scene's sequence looped; the key's tonic chord when there is none)
Chord chordAt(const Song& s, int scene, double beat, int* index = nullptr, int* prog = nullptr);
// The home chord the scene's patterns are written against: its sequence's `home` (kept when its chords are edited), else its first
Chord homeChord(const Song& s, int scene);
// A note written against `home` as it sounds under `ch` (FollowMode), and back (-1 when no written note sounds as n)
int followTrack(const Song& s, const Track* tr, int n, const Chord& ch, const Chord& home, int how); // (the chords as the track has them: chordOn)
int unfollowTrack(const Song& s, const Track* tr, int n, const Chord& ch, const Chord& home, int how);
Chord chordOn(const Song& s, const Track* tr, const Chord& c); // a chord of the song in a track's keys (the same, unless the track has an octave of its own)

/// Rewrite literal pitches relative to each scene's home chord. By default,
/// enable DEGREE only when every pattern on a track can retain its sound.
/// @param song Song with the pitches as played.
/// @param each Allow partial conversion. Patterns with no single valid spelling
/// keep their written notes, so following the chords may change what plays.
/// @return A copy with follow modes and, for partial conversions, a count of
/// affected patterns in each track's `moved` field.
Json adoptFollow(const Json& song, bool each = false);
Patch patchFromJson(const Json& j);
// Resolve a public instrument control before matching a hand to a lane.
Json modelPath(const Json& doc, const Json& path, ModelRange* range = nullptr);
// the voices an operator sounds (its unison, doubled by CHORUS; 1 for those that have none: a VOICE's singers are its own,
// PLUCK, DRUM, a noise, a kind's model that takes none: section 57.2)
int unisonOf(const Op& o);
int opCost(const Op& o);       // one sounding operator's slots a unison voice (OP_COST; an OSC's SUPERSAW and ADDITIVE more: section 31)
int voiceCost(const Patch& p); // the voice's own parts' slots: its filter, drive and DAC grit (section 22.10)
int patchCost(const Patch& p); // the slots one note of the patch takes (OP_COST; a driver, sync and ring a slot more: section 24)
/// Fit a song to a smaller track budget. Each pass tries these steps in order.
///
/// 1. **PADS** moves drums to another kit's free pads.
/// 2. **SOUND** combines parts that play in different sections. The incoming
///    patterns use an extra sound on the receiving track.
/// 3. **DROPPED** removes the part that plays the fewest bars, counting repeats.
///    If tied, the later track goes first.
///
/// @param v3 Song data. The function leaves the input unchanged.
/// @param most Maximum number of tracks in the target build.
/// @return A song with decisions recorded in `song.fold`. Songs within
/// the limit pass through unchanged.
Json foldTracks(const Json& v3, int most = numTracks);
// Points every TABLE operator at its set: the song's own by name, then the ROM, then the ROM's first.
void resolveTables(Song& s, const TableRom* rom);
// a scale as semitones from the key: one of the names, or any scale written out, "0 1 4 5 7 8 11" (MAJOR when neither).
// It makes a list, so nothing that plays calls it: Song::steps is the song's
std::vector<int> scaleSteps(const std::string& name);
// notes over a root written out, "0 3.5 7": at most `most`, each on its nearest key, from 0 up; empty: it is a name, or wrong
std::vector<int> notesWritten(const std::string& s, size_t most);
int insertTypeIndex(const std::string& name);
bool mangleFromJson(const Json& j, int key, const std::string& scale, MangleDef& out, const KeyOctave* oct = nullptr); // Mangles.cpp


// Host parameters that map into the song: a block for each track, all alike (its strip and sound, then its EQ), then the
// song's: MASTER, STUTTER, STUTTER LEN, TRANSITION MODE, LEN, MIX (ids remixMode, remixLen, remixMix; STUTTER
// holds the TRANSITION, at once), each bus's LEVEL, PAN and VCA, and the master EQ (section 35)
enum TrackParam { TP_LEVEL, TP_PAN, TP_CUTOFF, TP_RES, TP_DRIVE, TP_ENV, TP_DECAY, TP_AGE, TP_SENDA, TP_SENDB, TP_SENDC, TP_COUNT };
enum EqParam { EP_LOW, EP_MID, EP_MIDF, EP_HIGH, EP_COUNT }; // 0..127
enum BusParam { BP_LEVEL, BP_PAN, BP_VCA, BP_COUNT };
constexpr int trackStride = int(TP_COUNT) + int(EP_COUNT);
constexpr int P_MASTER = legacyTracks * trackStride, P_STUTTER = P_MASTER + 1, P_STUTTER_LEN = P_STUTTER + 1;
constexpr int P_REMIX_MODE = P_STUTTER_LEN + 1, P_REMIX_LEN = P_REMIX_MODE + 1, P_REMIX_MIX = P_REMIX_LEN + 1;
constexpr int P_BUS = P_REMIX_MIX + 1, P_MEQ = P_BUS + numBuses * BP_COUNT, numLegacyParams = P_MEQ + EP_COUNT;
// (tracks 17 to 32 after them)
constexpr int P_EXTRA_TRACKS = numLegacyParams;
constexpr int numParams = P_EXTRA_TRACKS + (numTracks - legacyTracks) * trackStride;
constexpr int trackParam(int t, int k) {
    return t < legacyTracks ? t * trackStride + k : P_EXTRA_TRACKS + (t - legacyTracks) * trackStride + k;
}
constexpr int trackEqParam(int t, int k) { return trackParam(t, TP_COUNT + k); }
// which track and which of its parameters i is: k a TrackParam, or (eq) an EqParam; t -1 when i is not a track's
struct TrackParamAt { int t = -1, k = 0; bool eq = false; };
constexpr TrackParamAt trackParamAt(int i) {
    if (i >= 0 && i < P_MASTER) {
        const int k = i % trackStride;
        return k < TP_COUNT ? TrackParamAt { i / trackStride, k, false } : TrackParamAt { i / trackStride, k - TP_COUNT, true };
    }
    if (i >= P_EXTRA_TRACKS && i < numParams) {
        const int rel = i - P_EXTRA_TRACKS;
        const int k = rel % trackStride;
        return k < TP_COUNT ? TrackParamAt { legacyTracks + rel / trackStride, k, false } : TrackParamAt { legacyTracks + rel / trackStride, k - TP_COUNT, true };
    }
    return {};
}
// Perform-only targets after the host parameters: a track's MUTE (ramp only; not automatable)
constexpr int P_MUTE = numParams, numPerformTargets = numParams + numTracks;
int paramIndex(const std::string& id); // "t1_level" .. "stutterLen", "t3_mute"; -1 if unknown
struct ParamInfo { const char* id; const char* name; float min, max, def; };
ParamInfo paramInfo(int i, char* idBuf, char* nameBuf); // buffers of 32 chars
float paramFromSong(const Song& s, int i);
void paramToSong(Song& s, int i, float v);
void paramToJson(Json& song, int i, float v); // the same, in the song's JSON
float paramFromJson(const Json& song, int i);
void paramsFromJson(const Json& song, float* all); // every one of the numParams

const VoiceTypeInfo& voiceTypeInfo(int voiceType);
// the voice an operator sings with: its own, or its voice type's from the factory
inline const VoiceTypeInfo& voiceOf(const Op& o) { return o.ownVoice ? o.voice : voiceTypeInfo(o.voiceType); }
// the factory voices as JSON (the screen's, "voices"): [{name, len, lo, hi, keep, breath, ...}]
std::string voiceTypesJson();
// an operator's "voice" read (missing fields: the voice type's)
VoiceTypeInfo voiceFromJson(const Json& j, int voiceType);
// the tract length (cm) a voice type sings with (BASS 19 .. SOPRANO 14.6; ROBOT, WHISPER a tenor's; GIANT 26)
float voiceTypeLen(int voiceType);
// The kinds of voice an operator sings with, the highest first. How many there are
inline int voicesOf(const Op& o, std::array<singer::Who, singer::SINGERS>& who) {
    uint32_t in = 0;
    if (o.choir < 2) in = 1u << uint32_t(o.singerId);
    else for (int i = 0; i < o.choir; ++i) in |= 1u << uint32_t(o.members[size_t(i)].voice);
    int n = 0;
    for (int k = 0; k < singer::SINGERS; ++k) if ((in >> k) & 1) who[size_t(n++)] = singer::Who(k);
    return n;
}
inline singer::Who upperSinger(const Op& o) {
    std::array<singer::Who, singer::SINGERS> who {};
    voicesOf(o, who);
    return who[0];
}
inline const Op* trackSinger(const Track& tr) {
    if (tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO) return nullptr;
    if (const Op* o = singerOf(tr.patch)) return o;
    for (const auto& s : tr.sounds) if (const Op* o = singerOf(s.patch)) return o;
    return nullptr;
}

// small helpers
void applyDecay(Track& t);                  // the DECAY macro onto the envelopes
void applyDecayValue(Track& t, float decay); // ... at another value (a lane on DECAY)
extern const float TP_MIN[TP_COUNT], TP_MAX[TP_COUNT];
void applyDrumMacros(Track& t);            // DRIVE and ENV on a drum track onto its pads
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline double noteHz(double n) { return 440.0 * s88m::pow(2.0, (n - 69) / 12); }

// ---- alternate tunings (2b.4), as a Scala scale (.scl) laid on the keys by a keyboard map (.kbm):
//   { name, scale: [cents of degree 1 .. N, the last the period], map: [degree of each key in the cycle, -1 unmapped],
//     size: keys in the cycle (0: N), octave: the degree a cycle moves (0: N), root: degree 0's key (keyed: middle C
//     plus the song's key), ref and hz: a key and its frequency (ref -1 or missing: the root at its equal-tempered pitch) }
// Outside the inclusive first..last range (default 0..127), keys keep equal temperament.
// Missing or an empty scale: equal temperament. Out: 128 fractional notes.
Json scala(const Json& args);
bool tuningTable(const Json& j, int songKey, std::array<float, 128>& out);
// The reference: song.ref { n, hz }, a note (69 is A) and the pitch it sounds at. It goes with any tuning and with none.
// The key that sounds nearest that note stands on hz exactly and every other key keeps its distance from it. Missing: A is
// 440 in equal temperament, and a tuning's root is where it would be there. It wins over a reference inside song.tuning
// (a .kbm's); a track's tuning with a reference of its own keeps that. False: every key as it always was.
bool songTable(const Json& song, int songKey, std::array<float, 128>& out);
bool trackTable(const Json& song, const Json& tuning, int songKey, std::array<float, 128>& out);

} // namespace s88
