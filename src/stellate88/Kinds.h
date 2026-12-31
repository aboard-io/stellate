// The synthesis kinds past the first nine (roadmap 1c; docs/STELLATE88.md section 57): PHYS, ADD, SPECTRA, VECTOR, SPLICE,
// SHAPER, FORMANT and CHAOS; FM6 and FM4 (section 70). Each is an operator type whose WAVE picks a model (as a DRUM's picks its circuit); each
// model is three functions over a voice's operator's memory, in a file of its own. The table here is the whole of a
// kind: its name, its price in the pool (section 22), its models and the fields its editor shows. The screens build
// the editor from the same table (ui/model.js M.KINDS, held equal to this one by tests/s88kinds.cpp).
// Real-time rules: a model allocates nothing, locks nothing, loops a bounded number of times a sample, and uses
// Maths.h's functions (s88m::) so the plugin and the browser compute alike.
#pragma once
#include "BowedModels.h"
#include "BuiltLib.h"
#include "BowPlayer.h"
#include "InstrumentMath.h"
#include "Expr.h"
#include "Net.h"
#include <algorithm>
#include <cstddef>
#include <cstdint>

namespace s88 { namespace fmv { struct Moves; } }
namespace s88 {
namespace material { struct Settings; }
struct Deeds; // (Deeds.h)
struct Op;
struct Resynth;
struct Sample;
struct WaveSet;
namespace kind {

constexpr int memLen = 4096;     // floats of memory an operator has (the PLUCK's string, EngineImpl.h pluckLen), zeroed at a note's start
constexpr int stateBytes = 2048; // and its model's own state
// a string's end at its bridge, opened: the wave that arrives there and the one sent back. A rigid bridge sends back -arrive.
struct BridgeEnd { float arrive = 0, back = 0; };
struct Mem { float* buf; void* st; float reaction = 0; float returning = 0; float* incident = nullptr;
    float* side = nullptr; BridgeEnd* bridge = nullptr;
    double* put = nullptr; }; // (put: what a bowed string's player gave it is added here, in squares of its waves; UnitsKind.cpp keeps books with it) // (side: a model that is stereo by itself leaves half its right less its left here, zeroed by the caller)
// The bridge returns energy to the first few free modes. Limit the injection
// by each pole's loss so a held key cannot accumulate unbounded resonance.
template<class T> inline void bridgeReturn(T& n, float reaction) {
    for (int j=0; j<n.nM && j<6; ++j) {
        const float loss = 1.f - (n.pr[j]*n.pr[j]+n.pi[j]*n.pi[j]);
        if (loss>0 && loss<.1f) n.zr[j] += reaction*loss/(float(j+1));
    }
}
template <class T> inline T& state(Mem m) { return *static_cast<T*>(m.st); }

// one LFO for the instrument (section 70.1: FM6 and FM4's, as the originals had one, not one a voice): a track's place
// holds it (Engine::TrackRt::fmLfo), its voices read it. It is a function of the sample clock alone (its phase from an
// anchor, its S&H's value from the cycle's number, its delay from the last note's start), so the order the engine runs
// its voices in, or a voice behind another in a block, changes nothing
struct Lfo {
    uint64_t t0 = 0;        // the sample clock where its phase was ph0
    double ph0 = 0, hz = 0; // that phase (cycles), and its speed since
    uint64_t dly0 = 0;      // the last note's start: the delay counts from here
    uint32_t seed = 1;
    bool on = false;        // started (a first note sets it going)
    double phaseAt(uint64_t t, double sr) const { return ph0 + double(int64_t(t - t0)) * hz / sr; }
    // at a note's start: KEY SYNC on puts the phase at `at` (cycles), off leaves it running (a first note starts it at
    // a place of its seed's); either way the delay starts again
    void noteOn(uint64_t now, bool sync, double at, uint32_t sd) {
        if (!on) { seed = sd | 1; ph0 = double((seed * 2654435761u) >> 8) / double(1 << 24); t0 = now; on = true; }
        if (sync) { ph0 = at; t0 = now; }
        dly0 = now;
    }
    // a control block: its speed now (a change keeps the phase where it is)
    void speed(uint64_t now, double sr, double h) { if (h != hz) { ph0 = phaseAt(now, sr); t0 = now; hz = h; } }
    // S&H's value for the cycle at t: the same for every voice
    float held(uint64_t t, double sr) const {
        uint32_t x = seed ^ uint32_t(int64_t(s88floor(phaseAt(t, sr)))) * 0x9E3779B9u;
        x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16;
        return float(x >> 8) / float(1 << 24);
    }
    static double s88floor(double v) { const double i = double((long long)v); return i > v ? i - 1 : i; }
};

// what a model is told: at the note's start (n 0) and once a control block (n its samples)
// the strokes laid on a pair of drums (HandKind.cpp's tabla), each at its own sample: written down as its note starts, before anything
// of that moment is rendered, so that what rings on the skin gives way at the same sample whatever the size of the block and
// whichever voice is rendered first. loss: 1/s that the stroke's fingers take from every mode that rang before it
template <int N> struct Strokes {
    struct One { uint64_t at = 0; uint32_t who = 0; float loss = 0; int drum = -1; } of[N]; // (a ring: the oldest gives way)
    uint64_t last = 0;            // the latest of them
    uint32_t next = 0, notes = 0; // the next place; how many notes have asked for a number (who)
    int key = -1;                 // whose drums: a sound's, and the instrument in it (Engine::drumsOf)
    uint64_t used = 0;
    void lay(uint64_t at, uint32_t who, int drum, float loss) { of[next++ % uint32_t(N)] = { at, who, loss, drum }; if (at > last) last = at; }
    void takeBack(uint32_t who, uint64_t from) { for (One& o : of) if (o.who == who && o.at >= from) o.drum = -1; } // (a voice taken away: what it had not struck yet)
    double between(uint64_t after, uint64_t to, int drum) const { // laid later than after, up to and with to
        double x = 0; if (last > after) for (const One& o : of) if (o.drum == drum && o.at > after && o.at <= to) x += double(o.loss);
        return x;
    }
};
struct Laid : Strokes<64> { void clear(); }; // (clear: nobody's, and nothing on it)
struct Ctl {
    const material::Settings* material = nullptr;
    const Deeds* deeds = nullptr;      // what hands have done to the instrument's body, on the Table (Deeds.h); null: nothing
    const float* lanes = nullptr;
    const Op* op = nullptr;
    const Sample* smp = nullptr; // the operator's sample (a kind that takes one), or null
    const WaveSet* tab = nullptr; // its wavetable set (VECTOR, SPECTRA's CROSS and WAVE PARTICLES)
    double hz = 440, sr = 48000, bpm = 120, pace = 120; // (bpm: as written; pace: as played now, which a phrase's end slows)
    double beat = 0;             // quarter notes since the song's start, at this block's first sample
    bool running = false;        // the song plays
    int root = 0;                // the song's key, 0 C .. 11 B (a bagpipe's drones stand on it)
    const float* keys = nullptr; // the track's tuning: each key's pitch as a fractional note, or null (equal, A 440)
    double keyHz(int k) const { return 440 * s88m::pow(2.0, ((keys != nullptr ? double(keys[k]) : double(k)) - 69) / 12.0); }
    double key = 440;            // the note's own pitch, bend and glide in it, whatever RATIO, FINE or FIXED make of hz
    bool fed = false;            // the algorithm feeds the operator another that sounds (SPECTRA's CROSS takes it as its tone)
    // semitones the glide has still to go to its key, bend and tuning left out (0 there; NOT_TOLD by who knows of no glide)
    static constexpr double NOT_TOLD = 1e6;
    double way = NOT_TOLD;
    int n = 0, note = 60, wave = 0;
    float pos = 0, posY = 0, posZ = 0; // the operator's X, Y and Z with what moves them, 0..1
    // the player's touch on this stroke (Touch.h), all of it nothing at PLAYER 0: dB by which each partial is its own; how much of
    // it is a split twin; how much the thing struck was still moving; the dice it is thrown with
    bool sectionRate = false;  // let the horn section share a lower-rate bore
    bool doubleCourse = false; // steel guitar with octave and unison courses
    bool tunedBars = false;    // tune the pitch-bearing modes before hammer contact
    float loose = 0, pairs = 0, wet = 0; uint32_t dice = 1;
    bool nextString = false;           // released under a newer nearby pitch on this sound
    float stringRing = 1;              // relative plucked-string decay time
    float grip = 1;                    // normal load during a stroke
    float brisk = 0;                   // how short a marked stroke is, 0..1 (Performer.h)
    float lean = 0;                    // dB the score asks of the held note, since it began (ScorePlayer.h)
    float lifts = 0;                   // how much of a player's way of leaving the string the bow has, 0 it stops there, 1 all
    float scored = 0;                  // how much a player shapes the score, 0 none, 1 natural (ScorePlayer.h)
    float loud = 1;                    // what the arm adds or takes beyond what the bow's own speed does, a gain (KindVoice.cpp)
    float sings = 0;                   // how much the score has this part sing here, 0 to 1 (ScorePlayer.h)
    float shakeWait = .25f, shakeRate = 1, shakeDeep = 1; // (a model's own vibrato: when, how fast, how deep)
    float tilt = 0;                    // the tone opened (dB over the third partial or so) by the mouth or the arm
    float touch = 0;                   // PLAYER as the touch reads it: 1 is a natural player, 0 none
    bool wide = false;                 // an envelope is laid over the model: one with a breath of its own keeps it open (breath, below)
    float vel = 1, env = 0;            // the note's velocity 0..1; the operator's envelope now
    bool firstContact = true; // first key of a tonewheel phrase
    bool held = true;                  // the key is down
    double over = 0;                   // semitones from the key that sounds to the furthest one held with it (a MONO track; 0 with one key)
    bool muted = false;                // a bowed string's: the mute is on its bridge (BridgeMute.h)
    bool stays = false;                // a plucked one's: the finger stays on the string as the note ends (Section.cpp)
    bool drum = false;                 // one-shot drum pad voice (MODE_DRUMS): decays to 0 and frees slot when quiet
    float damping = 0, motion = -1;
    float mouth = 1;                   // how far the tube under a struck bar is open, 0..1: the Table's vanes shut it (table/Vibraphone.h)
    float handling = 0;
    float attackTime=0, attackDepth=0;
    float player = 0, connection = 0, shift = 0, air = 1, supply = 1, bowMotion = 1;
    int previous = -1;
    float tongue = -1, growl = -1, flutter = -1, brassMute = -1;
    ExprValues x;                      // the note's finger now (Expr.h)
    int track = -1;                    // the track it plays on
    float soft = 0;                    // the track's soft pedal (CC67), 0..1: a kind with an action reads it (PIANO)
    uint32_t seed = 1;
    // the player's own dice as a note starts: the song's seed, the track and the note's place since PLAY. seed is thrown for every
    // control block an LFO runs, so it is another number at another block size: well enough for a pluck's grain, not for a gesture
    uint32_t who = 0;
    uint32_t gesture() const { return who ? who : seed; }
    // the note as a machine of its own hears it (Unit.h's NoteOn): the voice's place on its track; whether it is accented;
    // whether it slid here; and a count that goes up with each note a kept voice plays, STRUCK if that one starts afresh
    int voice = 0; bool accent = false, slid = false, struck = true; uint32_t played = 0;
    uint32_t circuit = 0; // how a rack's parts are off true in this note: the same number whether an operator plays it or a patch (UnitRack.cpp)
    // its unison (57.2): the copies of the model wanted (a model that takes none plays one) and each one's pitch over hz;
    // phase, where a copy's cycle starts at the note (0 the first's; a model with a phase starts there)
    int nu = 1;
    double mult[8] = { 1, 1, 1, 1, 1, 1, 1, 1 };
    float phase = 0;
    // the instrument's one LFO (FM6, FM4), and the sample clock at this block's (or the note's) first sample; null: the
    // voice keeps an LFO of its own (a drum pad, a layer, a model run alone)
    Lfo* lfo = nullptr;
    // the instrument's twelve knobs (0..100, or null); another track's sound,
    // n samples of it, or null
    const float* rack = nullptr;
    const float* side = nullptr;
    RackLook* look = nullptr;          // what a rack's lamps ask of this voice (RackLook.h), or null
    const fmv::Moves* moves = nullptr; // what cords and an algorithm of one's own bring to FM6 (FmVoice.h; UnitSextant.cpp), or null
    uint64_t now = 0;
    double clock = 0;                  // seconds since PLAY: what the hands' and the breath's unsteadiness runs on, so a song is played alike
    Laid* laid = nullptr;              // as the note starts, the pair of drums it is played on; null: a stroke heard alone
    bow::BowHand* hand = nullptr;      // the track's bow (BowPlayer.h), for the bowed strings; null: a string played alone
};
using Start = void (*)(Mem, const Ctl&);
using Block = void (*)(Mem, const Ctl&);
using Tick = float (*)(Mem, float pm); // one sample; pm: the modulators' sum (as an oscillator's phase modulation)
using Done = bool (*)(Mem);            // a model with envelopes of its own: its note has died away (70)
// uni: it takes unison (57.2), each copy of it a voice, its state in the operator's memory (a model that uses that memory
// for itself cannot). done: the model shapes its own loudness (FM6 and FM4, section 70): the operator's envelope and
// VEL are not applied, and the note lasts until done says it is over
struct Model { const char* name; Start start; Block block; Tick tick; bool uni = false; Done done = nullptr; };
// a field of the editor: the operator's value it sets (its JSON key), the label and tip, and the models that have it
// (bit m: model m; 0: all)
// PHYS's models past the percussion (KindVoice.cpp and FreeReed.cpp name them)
constexpr int PHYS_MELODICA = 32, PHYS_TONEWHEEL = 33, PHYS_PIPES = 34;
constexpr int PHYS_SECTIONS = 35, PHYS_PIZZ = 39, PHYS_SECTIONS_END = 43, PHYS_AGOGO = 43; // Section.cpp: four bowed, then the four plucked
// the wooden body (Wood.h) a PHYS model plays into: as bowedOf numbers them, -1 none
inline bool sectionOf(int wave) { return wave >= PHYS_SECTIONS && wave < PHYS_SECTIONS_END; }
inline bool pluckedSection(int wave) { return wave >= PHYS_PIZZ && wave < PHYS_SECTIONS_END; }
constexpr int PHYS_MOUTH_ORGANS = PHYS_FIDDLES + 4; // a sho, a khaen: free reeds, each in a pipe of its own (FreeReed.cpp)
inline bool freeReed(int wave) { return (wave >= 13 && wave <= 15) || wave == PHYS_MELODICA || wave == PHYS_MOUTH_ORGANS || wave == PHYS_MOUTH_ORGANS + 1; }
inline int woodOf(int wave) { return bowedOf(wave) >= 0 ? bowedOf(wave) : sectionOf(wave) ? (wave - PHYS_SECTIONS) & 3 : -1; }
// models: a bit a model, 0 all of them (over 32 models in PHYS: 64 bits; the screens read it as a number, exact to bit 52)
struct Field { const char* key; const char* label; const char* tip; uint64_t models; };
struct Def {
    const char* name; const char* tip;
    int cost;       // slots (section 22)
    int nModels; const Model* models;
    int nFields; const Field* fields;
};
// an operator type's kind, or null for the first nine (OSC .. DRUM)
const Def* defOf(int opType);
// the operator's state for its kind: the model the note started as, and its sample function this block
struct Play {
    unsigned char* st = nullptr; // the model's own state, stateBytes (16-byte aligned)
    int opType = -1;
    int model = -1;
    Tick tick = nullptr;
    int nu = 1; // the copies sounding (57.2): one in st, or two to eight in the operator's memory, a state each
    // the player's mouth or arm on the tone (Touch.h): what is over about the third partial, more or less of it. Not there at PLAYER 0
    bool open = false;
    float low = 0, more = 0, moreTo = 0, split = 0, near_ = 0, loud = 1, loudTo = 1, splitAt = 0; // (splitAt: hertz)
    // begins: the note does, so it starts as it will go on. Under a note that sounds already it comes in from nothing, and out to it
    void shelf(const Ctl& c, bool begins = false) {
        loudTo = c.touch > 0 ? c.loud : 1;
        if (c.touch <= 0 || c.tilt == 0) {
            moreTo = 0;
            if (open && std::fabs(more) < 1e-5f && std::fabs(loud - loudTo) < 1e-5f && loudTo == 1) open = false; // (the sound as it was, to the bit)
            return;
        }
        moreTo = float(s88m::exp(.1151293 * std::clamp(double(c.tilt), -9., 7.))) - 1;
        if (!open || std::fabs(float(c.hz) - splitAt) > .01f * splitAt) { // (not for a vibrato's cents)
            splitAt = float(c.hz);
            split = 1 - float(s88m::exp(-6.2831853 * std::min(2.6 * c.hz, .3 * c.sr) / c.sr));
            near_ = 1 - float(s88m::exp(-1 / (.006 * c.sr)));
        }
        if (!open) { open = true; low = 0; more = begins ? moreTo : 0; loud = begins ? loudTo : 1; }
    }
    float opened(float x) { low += split * (x - low); more += near_ * (moreTo - more); loud += near_ * (loudTo - loud); return loud * (x + more * (x - low)); }
};
struct State : Play { // (with a state of its own, for a model run alone: a voice's operator borrows one, EngineImpl.h)
    alignas(16) unsigned char own[stateBytes] = {};
    State() { st = own; }
    State(const State& o) : Play(o) { std::copy(o.own, o.own + stateBytes, own); st = own; }
    State& operator=(const State& o) { Play::operator=(o); std::copy(o.own, o.own + stateBytes, own); st = own; return *this; }
};
// a copy's memory: the operator's own (and st) for one; else its state at u's place in the memory, and no memory of its own
// where copy u of a unison of n starts in its cycle, when it is not by the dice: places found so that the sum starts as
// loud as it goes on, at the note and its harmonics (evenly spread they cancel, all together they shout)
inline double apart(int n, int u) {
    constexpr float AT[9][8] = { {}, { 0 }, { 0, .954f }, { 0, .494f, .542f }, { 0, .298f, .782f, .915f }, { 0, .180f, .684f, .718f, .994f },
                                 { 0, .437f, .628f, .961f, .875f, .703f }, { 0, .717f, .443f, .071f, .374f, .429f, .242f },
                                 { 0, .579f, .264f, .235f, .014f, .025f, .897f, .372f } };
    return double(AT[n < 1 ? 1 : n > 8 ? 8 : n][u & 7]);
}
inline Mem copyMem(Play& s, float* buf, int u) { return s.nu > 1 ? Mem { nullptr, buf + u * int(stateBytes / sizeof(float)) } : Mem { buf, s.st }; }
inline float tickCopy(Play& s, float* buf, int u, float pm) { return s.tick(copyMem(s, buf, u), pm); }
void dropBuilt(Play& s); // a voice cut short, before finished()
float tickBuilt(Play& s, float* buf, float pm, float exc); // OP_BUILT tick with simultaneous FM/PM + physical excitation
static_assert(8 * stateBytes <= memLen * int(sizeof(float)), "eight copies' states fit the operator's memory");
// the model an operator of this type and wave plays takes unison
bool takesUnison(int opType, int wave);
// an operator of this type shapes its own loudness (section 70: FM6, FM4); and, playing, its note has died away
bool ownsEnvelope(int opType);
// the player's breath, for the models that have one: the operator's four stages, or held open under an envelope laid over it
struct Breath { float a, d, s, r; };
Breath breathOf(const Ctl& c);
bool finished(Play& s, float* buf, int opType);
void noteOn(Play& s, float* buf, const Ctl& c);  // the note's start: the memory zeroed, the model's start
void control(Play& s, float* buf, const Ctl& c); // a control block (a model changed under a held note starts again)
// the table as the screen's (the lines of ui/model.js M.KINDS, one a kind)
const char* jsTable();

// ---- shared by the models
struct Rng { // xorshift32: a model's own dice, seeded from the note
    uint32_t s = 1;
    uint32_t next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; }
    float uni() { return float(next() >> 8) / float(1 << 24); }  // 0..1
    float bi() { return uni() * 2 - 1; }                           // -1..1
};
inline float clip(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
// a radix-2 FFT in place (n a power of two, at most 1024; inv: the inverse, unscaled)
void fft(float* re, float* im, int n, bool inv);
// a sample's own pitch in hertz (its root key and tuning), and one point of it (linear, 0 past its ends)
double sampleHz(const Sample& s);
// ADD RESYNTH's analysis kept (57.8): the sample's sixteen partials found near its harmonics (their ratios), each one's
// level a frame at a time (at most rsMaxFrames, evenly over the sample), and its noise; not for the audio thread
void analyseResynth(const Sample& s, Resynth& out);
// the vowels A E I O U as five formants each: f hertz, a linear level, b bandwidth hertz; at x 0..1 across them
void vowelAt(float x, float size, float* f, float* a, float* b);

// the models, each in its own file
extern const Model MATERIAL_VOICE;
extern const Model MELODICA, TONEWHEEL, PIPE_ORGAN, AIRBED_REED, ACCORDION, HARMONICA, REED_ORGAN, CONGA, BONGO, DAYAN, BAYAN, DJEMBE, FRAME, SHAKER, TAMBOURINE;
extern const Model TIMPANI, DARBUKA, CAJON, CLAVES, WOODBLOCK, COWBELL, TRIANGLE, AGOGO, TAIKO, TOM; // HandPercussion.cpp (past MATERIAL)
extern const Model SHO, KHAEN;
extern const Model VIOLIN, VIOLA, CELLO, ARCO_BASS, VIOL, SARANGI, JINGHU, ERHU;
extern const Model SECTION_MODELS[8]; // Section.cpp
double bowedWaves(Mem); // what those have on the string now, in squares of its waves
extern const Model REED, JET, BOWED, BELL, BAR, MALLET, DISC, TUBE, SCANNED; // Wind.cpp, Bowed.cpp, Modal.cpp, Scanned.cpp
extern const Model DRAWN, RESYNTH;                                           // Additive.cpp
extern const Model STRETCH, FREEZE, SMEAR, HOLD, CROSS;                      // Spectral.cpp
extern const Model PARTICLES, WAVE_PARTICLES;                                // Particles.cpp
long particlesBegun(const void* st); // the grains begun since the note (its state; the tests count them)
extern const Model GRAINS;                                                   // Granular.cpp
long grainsBegun(const void* st); // a GRAINS model's grains begun since its note (its state; the tests count them)
extern const Model JOYSTICK, SEQUENCE, SHUFFLE;                              // Vector.cpp
extern const Model SPLICE_SAW, SPLICE_SQUARE, SPLICE_PULSE, SPLICE_TRIANGLE, SPLICE_SINE;        // Splice.cpp
extern const Model HARMONIC, CURVE, COMPLEX;                                // Shaper.cpp
extern const Model FOF, VOSIM, LPC, LPC_SAMPLE, CHOIR;                       // Fof.cpp, Vosim.cpp, Lpc.cpp, Choir.cpp
extern const Model BUTTERFLY, SPIRAL, LOGISTIC, BOOMERANG;                         // Chaos.cpp
extern const Model FM6_CLEAN, FM6_VINTAGE;                                   // Fm6.cpp (section 70)
extern const Model FM4_CLEAN, FM4_VINTAGE;                                   // Fm4.cpp
#ifdef PIANO_FIT
extern const Model GRAND, GRAND_2;
#endif
extern const Model GRAND_3;                                   // Piano.cpp (docs/PIANO.md)
extern const Model OBOE, ENGLISH_HORN, BASSOON, CONTRABASSOON;
extern const Model CLARINET, BASS_CLARINET, REED_CHANTER, REED_SHEHNAI;
extern const Model DRONES; // Drones.cpp (WIND)
extern const Model FLUE_FLUTE, FLUE_PICCOLO, FLUE_RECORDER, FLUE_PAN, FLUE_SHAKUHACHI, FLUE_OCARINA, FLUE_BOTTLE, FLUE_WHISTLE, FLUE_NEY, FLUE_KAVAL, FLUE_QUENA, FLUE_TIN, REED_UILLEANN; // Flue.cpp (WIND)
extern const Model SAX_SOPRANO, SAX_ALTO, SAX_TENOR, SAX_BARITONE;         // Reed.cpp (WIND)
// what a picture wants of a horn that sounds: how far its slide or its valves are out, semitones, and how far the lips are parted, mm
float slideOf(const void* state); float lipsOf(const void* state);
float reedOf(const void* state); // (how far a reed is off its lay, 1 at rest: Reed.cpp)
extern const Model BRASS_TRUMPET, BRASS_FLUGEL, BRASS_TROMBONE, BRASS_HORN, BRASS_TUBA, BRASS_CORNETT; // Brass.cpp (BRASS)
extern const Model STRUCK_TINE, STRUCK_REED, STRUCK_PLUCKREED, STRUCK_CLAV, STRUCK_HARPSICHORD, STRUCK_STAGE_GRAND, STRUCK_MARIMBA, STRUCK_VIBES, STRUCK_XYLOPHONE, STRUCK_GLOCK, STRUCK_CELESTA, STRUCK_CROTALES, STRUCK_CHIMES, STRUCK_MUSIC_BOX, STRUCK_KALIMBA, STRUCK_STEEL_PAN, STRUCK_UPRIGHT, STRUCK_GRAND; // StruckKeys.cpp (STRUCK, docs/STRUCK.md)
extern const Model GUITAR_NYLON, GUITAR_STEEL, GUITAR_ELECTRIC, GUITAR_BASS, GUITAR_PICKED, GUITAR_UPRIGHT,
    GUITAR_HARP, GUITAR_UKULELE, GUITAR_BANJO, GUITAR_SITAR, GUITAR_MANDOLIN, GUITAR_OUD, GUITAR_KOTO, GUITAR_DULCIMER,
    GUITAR_MUTED, GUITAR_HARMONICS, GUITAR_FRETLESS, GUITAR_SLAP, GUITAR_POP, GUITAR_SHAMISEN,
    GUITAR_PIPA, GUITAR_BIWA, GUITAR_GUQIN, GUITAR_GUZHENG, GUITAR_QANUN, GUITAR_BOUZOUKI, GUITAR_TRES, GUITAR_CAVAQUINHO, GUITAR_CHARANGO, GUITAR_SAZ, GUITAR_THEORBO, GUITAR_CELLO, GUITAR_RESONATOR, GUITAR_PEDAL_STEEL, GUITAR_TUMBI; // Guitar.cpp (GUITAR, docs/GUITAR.md)
#define S88_BUILT_COUNT_ONE(name) +1
#define S88_NET_COUNT_ONE(name) + 1
extern const Model NET_MODELS[0 S88_NET_MODEL_NAMES(S88_NET_COUNT_ONE)]; // NetKind.cpp (NET)
extern const Model BUILT_MODELS[0 S88_BUILT_MODEL_NAMES(S88_BUILT_COUNT_ONE)]; // BuiltKind.cpp (BUILT): one a shipped instrument
#undef S88_BUILT_COUNT_ONE

} // namespace kind
} // namespace s88
