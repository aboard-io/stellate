// The engine's runtime state, shared by Engine.cpp (the sequencer, MIDI, the mix) and Synth.cpp (the
// voices). Internal: nothing outside the engine includes this.
#pragma once
#include "Juice.h"
#include "Lender.h"
#include "Antialias.h"
#include "Capture.h"
#include "StringBody.h"
#include "Wood.h"
#include "ChipVoice.h"
#include "Drums.h"
#include "Engine.h"
#include "Filter.h"
#include "Mangles.h"
#include "Micro.h"
#include "Speech.h"
#include "VoiceCard.h"
#include "Performer.h"
#include "SlideHand.h"
#include "Soundboard.h"
#include "PianoField.h"
#include "OrganConsole.h"
#include "Path.h"
#include "Kinds.h"
#include "OneBreath.h"
#include "Mseg.h"
#include <cmath>
#include <cstring>
#include <limits>
#include <optional>
#include "Maths.h"

namespace s88 {

namespace eng {
constexpr int CTL = 16;            // control rate: envelopes, LFOs and routes run every 16 samples
constexpr int maxSegs = 64, allSegs = 384; // phoneme segments a voice can hold: a word's, a whole lyric's (SAY)
constexpr int pluckLen = 4096;     // the longest string (12 Hz at 48 kHz)

struct SineTable {
    float t[4097];
    SineTable() { for (int i = 0; i <= 4096; ++i) t[i] = float(s88m::sin(2 * PI * i / 4096)); }
};
extern const SineTable sineTable;
inline float fsin(double p) { // p in cycles
    p -= std::floor(p);
    const double x = p * 4096;
    const int i = int(x);
    const float fr = float(x - i);
    return sineTable.t[i] + (sineTable.t[i + 1] - sineTable.t[i]) * fr;
}
inline float ftanh(float x) {
    if (x > 4.97f) return 1;
    if (x < -4.97f) return -1;
    const float x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}
inline double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
inline int imod(long a, int b) { const long r = a % b; return int(r < 0 ? r + b : r); }
} // namespace eng

// a control block's powers and exponentials mostly repeat the last block's (a held note): each call site keeps its
// last argument and result, and works it out again only when the argument changes (the same value, bit for bit)
struct Memo {
    double x = std::numeric_limits<double>::quiet_NaN(), y = 0;
    double pow2(double a) { if (a != x) { x = a; y = s88m::pow(2.0, a); } return y; }
    double exp(double a) { if (a != x) { x = a; y = s88m::exp(a); } return y; }
};

// what an operator borrows while its note sounds, if it plays a string or a model (Lender.h, Engine::mems): the string, which is
// a model's memory, and the model's own state. A comb filter keeps its two lines in the string's place
struct OpMem {
    alignas(16) float buf[eng::pluckLen]; // (a kind's unison keeps its copies' states here: 57.2)
    alignas(16) unsigned char st[kind::stateBytes];
};
static_assert(eng::pluckLen >= 2 * isd::XFilter::LINE, "a comb filter's lines fit a string's place");
struct PluckState {
    float* buf = nullptr; // (OpState::mem's; none: it has borrowed nothing)
    int w = 0;
    float x1 = 0, apX = 0, apY = 0, dc = 0, dcY = 0;
};

struct OpState {
    float ring = 0;             // ms a string rings on after its bow has gone, if that is longer than RELEASE
    double ph[8] = {}, sp[8] = {}, prev[8] = {};
    double sm[8] = {}; // hard sync in unison: where each copy's own master is in its cycle
    float env = 0;
    int st = 0; // 0 off, 1 attack, 2 decay/sustain, 4 release
    MsegRt mg;  // its envelope as an MSEG (section 64), when it is one
    float o1 = 0, o2 = 0;
    float fy1[8] = {}, fy2[8] = {}; // FM feedback, per unison voice
    uint32_t lfsr = 0x7FFFF;
    float noise = 0, nlp = 0;
    double nph = 0;
    int smp = 0;
    float vary = 1, gain = 1;
    float lv = -1; // its level at the end of the last control block, where the next one's ramp starts (-1: a new note, there at once)
    bool done = true, fast = false;
    double end = 0, st0 = 0;
    float drift = 0;
    // TABLE: the morph's point in the lattice, ms into the morph; where the operator read last (0..1 per axis, the status)
    float mp[3] = {};
    double mt = 0;
    float me = 0; // MORPH as an envelope (14.8): its value 0..1, its stage (1 attack, 2 decay and sustain; the release follows st)
    int mst = 0;
    Memo mMe;
    mc::Machine* live = nullptr; // (52, LIVE) this voice's machine running the operator's design, or none (the print)
    float liveShape = 0;         //   SHAPE (KNOB 1): the table's X, 0..1, this block
    float liveG = -1;            //   how loud it is, on its way to its design's (-1: there at once)
    Juice juice;                 //   what a rack's hardware does to it
    float liveX = 0, liveY = 0;  //   the high-pass that lets its average go
    bool liveWide = false;       //   its right side has parted from its left, and has a hardware and a high-pass of its own:
    Juice juiceR; float liveXR = 0, liveYR = 0;
    float tpos[3] = {};
    // TABLE, moving: the operator's own point (its X Y Z and a lane) glided over ~15 ms (two lags) (a slider or a lane steps; the
    // glide takes the step out), and where the last control block left the read (lattice units, its mip level), so a
    // block reads from there to its own point sample by sample
    float tbase[3] = {}, tmid[3] = {}, tpt[3] = {};
    int tmip = 0;
    bool tOn = false;
    const void* tws = nullptr; // (the table tpt and tmip were on: another table's are not crossfaded from)
    OpMem* mem = nullptr; // what it has borrowed: pl.buf and kind.st are in it
    void hold() { pl.buf = mem != nullptr ? mem->buf : nullptr; kind.st = mem != nullptr ? mem->st : nullptr; if (mem == nullptr) { kind.opType = kind.model = -1; kind.tick = nullptr; } }
    PluckState pl;
    DrumState dr;
    isd::Halfband2x hb[8];          // FM feedback runs at twice the rate; this brings it down, per unison voice
    float fy3[8] = {}, fy4[8] = {}; // and the loop's outputs three and four half-samples back
    Memo mEnv, mRatio, mFixed, mDetStep, mDetLow, mSmpRoot; // the control block's repeated maths
    // section 31 (OscLib.h): the noises' generator (seeded from the note, no dice), the pink and brown filters, the
    // last sample (BLUE, VIOLET), VELVET's grid and CRACKLE's click, the chip LFSR; SUPERSAW's six other saws (a unison
    // voice's), and the half-rate flip of each unison voice (SUB, ORGAN's 16')
    uint32_t nrng = 1, nlf = 1;
    float pk[7] = {}, nbr = 0, nprev = 0, nhold = 0, ncr = 0;
    int vpos = 0, vat = 0, vlen = 1;
    float vsign = 1;
    double sph[8][6] = {};
    uint8_t sflip[8] = {};
    eng::Capture* mic = nullptr; // its pair of microphones, borrowed (Engine::mics)
    kind::Play kind; // (section 57) the kinds past DRUM: the model playing; its memory is pl.buf
};

// ---- the music driver (section 24): where a voice is in its patch's tick tables. Ticks count from the note's start
// (tick 0 is its first sample): a voice's control blocks end on a tick, so a tick is exact to the sample
struct DrvTabState { int next = 0, cur = -1, left = 0; bool done = false; };
struct DrvState {
    bool on = false;
    int64_t pos = 0;   // samples since the note started
    double next = 0;   // the next tick, in samples since the start
    int64_t nextS = 0; // (rounded)
    int tick = 0;      // ticks so far
    DrvTabState ts[numDrvTables];
    float arpRow = 0, arp = 0; // ARP: the row's value; what plays: semitones over the note (the row and the chord), or a note (abs)
    bool arpAbs = false;
    int wave = -1, flags = 0; // WAVE: the wave of the table's operators (-1: their own), its flags (DrvFlag)
    float pw = -1;     // PULSE: 0..4095 (-1: the operators' own)
    float cut = 0, res = -1; // FILTER: the cutoff moved by (from the patch's), the resonance (-1: the patch's)
    bool cutOn = false;
    float cut0 = 110;  // the patch's cutoff as the note started (a SET row's value is from 0)
    float vib = 0;     // the vibrato now, semitones
    int chord[8] = {}, nchord = 0; // notes folded into this voice (chord > 0), ascending
    uint32_t chordOwn[8] = {};     // (and the stroke each came with: Voice::own)
    int8_t chordBy[8] = {};        // (and the track: Voice::by)
};
// how long a note's glide takes (ms; 0 none): the patch's, a slide's 60 ms, or a driver's portamento (a tick at a time)
inline float glideTime(const Patch& P, int flags) { return P.glide > 0 ? P.glide : (flags & Engine::NOTE_SLIDE) ? 60.f : P.drv.porta > 0 ? 1.f : 0.f; }

// a piece for a voice that is starting: if none is free, what the voices that have stopped still hold is called in
template <class L, class T, class F> bool lend(L& from, T*& at, const bool& on, F like) { return from.take(at, on, like) || (from.sweep(), from.take(at, on, like)); }
template <class L, class T> bool lend(L& from, T*& at, const bool& on) { return lend(from, at, on, [](const T&) { return true; }); }

struct Engine::Voice {
    regions::Key regionKey;
    regions::Player* player = nullptr; // track storage is stable, including during a ghost fade
    Gesture gesture;
    int placeIndex = 0; // stays with a stolen voice through its fade
    int bowAt = 0;                 // samples into a string control step
    float bowFrom[numOps] = {};    // beginning of its gain ramp
    bool on = false;
    OpState ops[numOps];
    void stop() {
        if (on && player) player->stop(age);
        player = nullptr;
        if (on) for (auto& s : ops) if (s.mem && s.kind.opType == OP_BUILT) kind::dropBuilt(s.kind);
        on = false;
    }
    int note = 60;
    float vel = 1;
    float relVel = 0; // its release velocity, 0..1, once its key is let go (section 57.3: RELEASE VEL)
    uint64_t age = 0;
    int t = 0, pad = -1;
    int by = 0;  // the track whose note it plays: t, or one that plays into t (Hands.cpp)
    int snd = 0; // the track's sound the note started on (section 22)
    int slot = 0;       // its place among its track's voices, the layers' after them; a ghost has that of the voice it was
    bool ghost = false; // (a copy, fading out: Engine::steal)
    int layer = -1; // a MANGLE operator's layer it plays (Track::layersOf(snd)[layer].patch); -1 the track's own sound
    float menv = 0;
    int mst = 0;
    MsegRt mmg; // the mod envelope as an MSEG (section 64)
    PathRt path[numPaths]; // (docs/CUBE.md part two) where each of its patch's paths is (Path.h)
    double labTurns[4]{},labHz[4]{};
    double lfoPh[4] = {}, lfoT = 0;
    float lfoNow[4] = {};    // (each LFO's value, its AMOUNT in it: the status')
    float lfoPosAdd[4] = {}; // (LFO n SHAPE's routes, from the last block)
    float filtAt[3] = {}; // (where its filter is: CUT and RES with their routes, ENV, the patch's units; filtOn: it has one)
    bool filtOn = false;
    float lfoLag[4] = {}; uint8_t lfoNew = 0; // (a rounded LFO's last value; a bit for each that has none yet this note)
    float lfoHold[8] = {}, lfoAdd[4] = {}; // (hold: LFO 1, 2 at 0, 1 and their last at 2, 3; LFO 3, 4 at 4, 5 and 6, 7)
    float rnd = 0, panOff = 0;
    double pitch = 60, pitchTarget = 60; // in semitones (MIDI note numbers); glides in pitch, acid style
    float glideMs = 0;
    hand::Move move; // (its hand on the way there, for an instrument whose player slides: SlideHand.h)
    bool held = false, fresh = false;
    uint64_t liftedAt = 0; // (the sample its key came up on)
    bool over = false;     // the transport let it go: it rings out, and no note that begins takes it up (Engine::endTake)
    uint32_t ownDice = 1;  // (what it throws from then on)
    uint32_t seed = 1;     // its own dice (its small drift, its noise), thrown once as it is struck: see Engine::struckNow. A slur keeps them
    // Live slots bypass Machine::retune. Start at the patch and glide subsequent edits.
    float rackNow[12] = {}, rackGoal[12] = {};
    int rackLeft[12] = {};
    bool says = false;   // (SAY IT: SUNG reads the line)
    bool byHer = false;  // (THE SINGER was told of its note: SingerTrack.cpp. Else SUNG sings it, to its end)
    // whose note this is (Engine::Stroke): the number its key down and its key up were given, 0 a hand's. Only a key up with
    // the same number lets it go, so an end that comes late cannot stop the stroke after it, nor a pattern a player's key
    uint32_t own = 0;
    double from = 0;     // where that stroke was written, and how its key comes up
    uint8_t upVel = 64;
    bool written = false, left = false; // (from the sequence, so "from" is a place; left: its own key is up, and another track holds it down)
    bool posted = false; // (its key was pressed by a thing on another track: that thing's key up is the one that lets it go)
    bool pedalWaiting = false, laneCaught = false;
    uint64_t graceAt = 0; // a sung MONO note let go: released at this sample unless a next note joins it legato
    bool accent = false, slid = false, struck = true; // (slid, struck, played: Kinds.h, Ctl)
    uint32_t circuit = 0; // (Kinds.h, Ctl)
    bool muted = false; // written con sord. (Engine::NOTE_MUTED)
    uint32_t played = 0;
    float accAmt = 0;  // the accent's sweep, built up by accents in a row
    uint32_t rs = 12345;
    int crushN = 0;
    float crushL = 0, crushR = 0;
    double dacPh = 0;
    float dacL = 0, dacR = 0;          // the word clock's held sample (RATE)
    float dacX[2] = {}, dacY[2] = {};  // the last input, and the last output waiting for its step's correction
    float outv[4] = {};      // operator outputs, kept between samples (FEEDBACK LOOP reads D's last)
    float trackEnv[numOps] = {};
    float linkPrev[4] = {}, linkEnv[4] = {}; // the links: each operator a sample ago, and its level over 4 ms
    material::State body;
    float bodyX = 0.5f, bodyY = 0.5f; // MATERIAL: where its sources stand, gliding
    float lad[2][4] = {};    // the 24 dB ladder, per channel
    // speech
    bool spOn = false, released = false, spDone = false;
    struct Word { Seg s[eng::maxSegs]; };  // a word's, with what is carried into it
    struct Lyric { Seg s[eng::allSegs]; }; // and a whole lyric's (SAY)
    Word* word = nullptr;   // (one of the two is borrowed)
    Lyric* lyric = nullptr;
    Choir::Vox* vox[numOps] = {}; // (and what its choirs need besides: Speech.h)
    Tube* throats[numOps] = {};
    Seg* segs = nullptr;    // (whichever it is)
    int maxSegs = 0;        // (its room)
    int nsegs = 0, hold = -1;
    // each VOICE operator a section of the choir (spec 21): its own singers, under its own controls (COARSE, ENGINE,
    // the voice type...), choirs[k] the operator k's; choirOp the first VOICE operator (the screen's singer, the word)
    Choir* choirs[numOps] = {}; // (borrowed: Engine::choirs)
    int choirOp = -1;
    Choir* choir() { return choirs[choirOp < 0 ? 0 : choirOp]; }
    double res[24] = {};
    int stack[16] = {};
    uint32_t stackOwn[16] = {}; // (each key's stroke, and the track that struck it)
    int8_t stackBy[16] = {};
    int nstack = 0;
    // (Filter.h, Antialias.h, VoiceCard.h): the ZDF filter, the drive's ADAA shaper per channel, the crush's
    // anti-alias filter, this slot's tolerances, and the fade of a voice that was stolen (Engine::steal)
    isd::Filter flt, flt2; // (flt2: the second, after the drive)
    OpMem* combs[2] = {};  // (what a comb type of each borrows for its lines)
    isd::Adaa1Tanh sat[2];
    float push = 1, lift = 1; // the gain into the drive and out of it, at the end of the last control block
    float curve = 0; // how much of the drive's curve is in, at the end of the last control block (VoiceBlock::curve)
    isd::Lp2 crushLp;
    isd::VoiceCard card;
    float fade = 1, fadeStep = 0;
    float heard = 1, last[2] = {}; // how loud it has been these last 20 ms (1 as it starts), and its last sample: which note gives way, and how (Room.cpp)
    bool stereo = false;
    // everything modulatable (Dests.h): a voice whose track moves a general voice destination plays its own copy of the
    // patch (mp, copied from mpBase), each moved destination glided (x: the routes' sum, l: a lane's value; two lags)
    bool gen = false, genStarted = false, genInit = false;
    VoiceExpr x;              // its note's own BEND, PRESSURE and SLIDE (Mpe.h)
    NoteExpr* xc = nullptr;   // (borrowed: Engine::curves)
    Patch* mp = nullptr;      // (borrowed: Engine::moveds)
    mc::Machine* rack = nullptr; // (borrowed, 52, LIVE: Engine::racks)
    const Patch* mpBase = nullptr;
    float gxM[Track::maxGen] = {}, gxN[Track::maxGen] = {}, glM[Track::maxGen] = {}, glN[Track::maxGen] = {};
    float lfoAmt[4] = { 1, 1, 1, 1 };
    DrvState drv; // ---- the music driver (section 24)
    ChipState chip; // ---- CHIP (section 63): its macros and chip voices
    Memo mMenv, mNote, mFc, mFc2, mLfo[4]; // the control block's repeated maths // left and right have differed this note (until then the chain after the operators runs once)
};

// what the sounding voices borrow (Lender.h), the machine's all together. The numbers are the most there can be
struct Engine::Lenders {
    Lender<OpMem, 192> mems;         // an operator's string or model, or a comb filter's lines
    Lender<eng::Capture, 160> mics;   // its pair of microphones
    Lender<Patch, 96> moveds;        // a voice's own copy of its patch, where a route or a lane moves it (Dests.h)
    Lender<NoteExpr, 64> curves;     // its note's own curves (Mpe.h)
    Lender<mc::Machine, 32> racks;   // (52, LIVE) a machine for a design it plays live
    Lender<Choir, 64> choirs;        // a singing operator's singers
    Lender<Choir::Vox, 16> voxes;    // (and for VOX-ML its networks, for TUBE the throat)
    Lender<Choir::Desk, 1> desks;    // (where a phrase is read)
    Lender<Tube, 32> throats;
    Lender<Voice::Word, 64> words;   // and what they sing
    Lender<Voice::Lyric, 4> lyrics;
};

// notes played live through a chain of mangles (Live.cpp): the track's own (its TrackRt) and each MANGLE operator's layer
struct LiveRt {
    struct Out { uint64_t on = 0; uint32_t own = 0; int16_t n = 0; }; // (own: the key that made it)
    using Notes = Out[12];
    std::unique_ptr<Notes[]> outs;
    uint8_t nouts[128] = {};
    int arpStage = -1;            // the mangle index of the ARP that collects live notes
    int arpN[128][8] = {};        // the notes each key put into the ARP
    uint8_t arpNn[128] = {};
    uint32_t arpBy[128] = {};     // (the channels that have the key down)
    int held[32] = {}, heldV[32] = {}, nheld = 0;
    bool latched = false;
    int keysDown = 0;
    void clear() {
        nheld = 0; latched = false; keysDown = 0; arpStage = -1;
        for (int n = 0; n < 128; ++n) { nouts[n] = 0; arpNn[n] = 0; arpBy[n] = 0; }
    }
};

// a MANGLE operator's layer as it plays (docs/STELLATE88.md 1): its bar (the track's notes through its chain), the notes
// of the bar before still sounding into this one, and its live notes. Its chain runs after the track's mangles and SUBs
struct LayerRt {
    NoteList bar, carry, carryNext;
    long barK0 = -1;
    double lastFollow[8] = { -1, -1, -1, -1, -1, -1, -1, -1 }; // (a part singing another track's words: per place in a chord, the note it last took a syllable from)
    LiveRt live;
    LayerRt() { live.outs = std::make_unique<LiveRt::Notes[]>(128); }
};
// a track's, as many as its sounds have; pre: the bar before the track follows the chords (a layer whose chain follows
// them itself)
struct Layers { std::vector<LayerRt> at; NoteList pre; explicit Layers(int n) : at(size_t(n)) {} };

// RP-015 performance controls supported by the engine and its hosted instruments.
inline constexpr int performanceCC[] = {1, 2, 5, 11, 64, 65, 66, 67, 68, 69, 74};

struct Engine::TrackRt : LiveRt {
    regions::Player sampler{false};
    // A clip borrows a controller until the next live message or Stop.
    struct Clip {
        std::optional<float> bend, wheel, pedal;
        std::optional<int16_t> expression;
        template<class T> static void write(std::optional<T>& saved, T& target, T value) {
            if (!saved) saved = target;
            target = value;
        }
    } clip;
    void clipWheel(float value) { Clip::write(clip.wheel, modWheel, value); }
    void clipBend(float value) { Clip::write(clip.bend, bend, value); }
    void clipExpression(const Track& tr, int16_t value) {
        if (hasReeds(tr)) Clip::write(clip.expression, sampler.cc[11], value);
    }
    static bool hasReeds(const Track& tr) {
        return sharedReedPatch(tr.patch) || std::any_of(tr.sounds.begin(), tr.sounds.end(),
            [](const Track::Sound& s) { return sharedReedPatch(s.patch); });
    }
    int glideSound = -1;
    void applyGlide(Track& tr) {
        if (glideSound >= 0) tr.sound(glideSound).glide = tr.baseGlide;
        glideSound = -1;
        if (ccGlideOn < 0 && ccGlide < 0) return;
        glideSound = tr.soundOk(snd);
        float& ms = tr.sound(glideSound).glide;
        tr.baseGlide = ms;
        if (ccGlideOn == 0) ms = 0;
        else if (ccGlide >= 0) ms = ccGlide;
        else if (ms <= 0) ms = 80;
    }
    void clearPerformance() {
        clip = {};
        bend = sampler.bend = modWheel = pressure = slide = pedal = soft = 0;
        sustain = sostenuto = false;
        std::fill_n(sostCaught, 128, false);
        std::fill_n(polyPressure, 128, 0.f);
        ccGlide = -1; ccGlideOn = -1;
    }
    // PLAYS INTO (Hands.cpp), on a track others play into: the tracks holding each key (a bit each; [0] its own voices',
    // [1 + j] its MANGLE layer j's) and when each was last struck
    uint64_t keys[1 + maxLayers][128] = {}; // (two bits a track: its sequence's, and 32 up its hand's)
    uint32_t stroke[1 + maxLayers][128] = {}; // the last stroke this track's own sequence put on each key
    uint64_t struckAt[1 + maxLayers][128] = {};
    uint8_t struckVel[1 + maxLayers][128] = {};
    float hand[3] = { -1, -1, -1 }; // this track's own pedal lanes: SUSTAIN, SOSTENUTO, SOFT (the instrument's lane has them all together)
    bool quiet = false;             // its notes were muted at the last block
    int nextBy = -1;                // the track whose note is starting
    StruckNotes struck;             // (this block's notes at their samples)
    Performer performer, before; // (before: as the last take left it, for the notes of that take still ringing out)
    // the hand that slides (SlideHand.h): its moves since PLAY, the sample the last began on, and that one's dice
    uint32_t moves = 0, moveSeed = 1;
    uint32_t starts = 0; // (and the notes it has struck since PLAY: a live note's gesture, and every voice's seed)
    uint64_t movedAt = 0;
    bool moved = false;      // (it has moved, in this take)
    float moveSince = 0;     // (and the seconds between it and the one before: a chord's strings all go by it)
    float nextPlace = -1;    // and its place in the score, on the pass it was written in; -1 as nextPos has it
    double nextPos = -1;     // the place in the song of the note starting now, sixteenths (-1 a live note): its gestures' dice go by it
    std::vector<wood::State> wood;  // a body for each bowed operator (Wood.h), made with the engine
    float woodPan = 0;
    bow::BowHand bowHand[numOps];   // the bow between notes (BowPlayer.h)
    kind::Laid laid[8];             // the pairs of drums in use (HandKind.cpp; Engine::drumsOf)
    Part<Soundboard> board; // (a patch with a BOARD or SYMPATHY)
    strings::Body stringBody;
    OrganConsole organ;
    std::weak_ptr<OrganConsole::Room> organRoom; // message thread only
    uint64_t manualOrigin = 0, manualFrame = 0;
    uint32_t manualSeed = 0;
    double manualPass = 0;
    Part<PianoField> piano; // (a PIANO patch's other strings, its pedal's sound and its near field: docs/PIANO.md 9.9)
    int cur = 0, songCur = -1, queued = -1;
    int snd = 0;     // the sound a note without one plays (live, MIDI): the last a scheduled note or a scene set
    uint32_t stolen = 0; // notes taken from this track by the budget (section 22): the screen flashes the track
    double queuedAt = 0, origin = 0;
    // after a jump: the steps before lookTo are only looked at for what still has to sound, at lookFrom or after it
    long lookTo = 0;
    double lookFrom = 0;
    long lookPast = 0; // (and before this one, a note early or loose enough may have sounded before the jump)
    bool looking = false;
    long k = 0;
    int pass = 0;
    int stepHits = 0; // sequencer switches struck on the reported step
    int playStep = -1, playPass = 0, playBefore = 0; // (playPass: the pass the step is on, for a SUB's variant)
    int chordRoot = -1, chordTones = 0; // the chord under the step playing (JUST): its root's pitch class, its intervals as bits
    Chord barChord[16];                 // the bar's chords, a sixteenth each (buildTrackBar)
    double sungEnd = -1e9;
    double ahead = 0;                   // steps scheduled further ahead than one (BREATH SYNC's breath, before the phrase)              // where the last sung note scheduled ends (in steps; BREATH SYNC: a phrase after a rest)
    bool silent = false;          // the scene rests this track (until a pattern is launched on it)
    // the pattern's lanes where it is now: a value 0..127 per destination (< 0: none); laneNow: the first lane's (the LANE source)
    float lane[LD_COUNT] = {};
    bool laneSost = false, laneSustain = false;
    // everything modulatable: a lane's value per destination (Dests.h; < 0 none), and the track destinations' routes:
    // their sum from the most recent voice (newestAge) and glided
    std::vector<float> glane, tx, txM, txN;
    // and those past the table (destAt): INSERT 4 and on, as far as the track's routes and lanes reach
    struct Moves {
        std::vector<float> glane, tx, txM, txN;
        explicit Moves(size_t n) : glane(n, -1.f), tx(n, 0.f), txM(n, 0.f), txN(n, 0.f) {}
        void follow(const Moves& o) {
            const size_t n = std::min(tx.size(), o.tx.size());
            for (auto v : { &Moves::glane, &Moves::tx, &Moves::txM, &Moves::txN }) std::copy_n((o.*v).begin(), n, (this->*v).begin());
        }
    };
    Part<Moves> more;
    bool hasDest(int d) const { return d >= 0 && (size_t(d) < tx.size() || (more && size_t(d) - tx.size() < more->tx.size())); }
    float& laneOf(int d) { return size_t(d) < glane.size() ? glane[size_t(d)] : more->glane[size_t(d) - glane.size()]; }
    float laneOf(int d) const { return size_t(d) < glane.size() ? glane[size_t(d)] : more->glane[size_t(d) - glane.size()]; }
    float& routed(int d) { return size_t(d) < tx.size() ? tx[size_t(d)] : more->tx[size_t(d) - tx.size()]; }
    float glided(int d) const { return size_t(d) < txN.size() ? txN[size_t(d)] : more->txN[size_t(d) - txN.size()]; }
    uint64_t newestAge = 0;
    int laneNow = -1;
    // its shaped lanes (a shape other than STEP) on the step playing: where each writes (dst, or LD_DEST's dest), its
    // shape and intensity, the levels about it; the step's start and length (sixteenths). firstShp: the LANE source's
    struct Shaped { int8_t dst = 0; int dest = -1; uint8_t shape = 0; float k = 50, prev = 0, cur = 0, next = 0, next2 = 0; };
    Shaped shp[32];
    int nShp = 0, firstShp = -1;
    double stepAt = 0, stepLen = 1;
    float decayApplied = -1;      // the DECAY a lane last put into the envelopes (-1: the song's own)
    int word = 0, songWord = -1;  // a live note sings the pattern's syllables in turn: where it is
    int16_t nextU = -2, nextLead = -1; int8_t nextUt = -1; // the syllable the note starting now sings (noteOn)
    float nextLen = 0; // (the note's written length, sixteenths, for its player's gestures; under 0 where nothing is sung; 0 a live note)
    struct SungAt { double pos = 0, end = 0; int16_t u = -1; int8_t rank = 0; }; // (rank: its place in its chord, from the top)
    SungAt sungAt[64];            // its last sung notes, as scheduled (a choir part singing these words takes them by time)
    int herWord = -1; uint64_t herKeyAt = 0; // THE SINGER's last key: its syllable, and when (SingerTrack.cpp)
    int nSung = 0;
    double lastFollow[8] = { -1, -1, -1, -1, -1, -1, -1, -1 }; // (a part singing another's words: the note each place in a chord last took a syllable from)
    Seg lastVowel; bool haveVowel = false; // the vowel it last held (a melisma on a new voice sings it)
    graph::TrackNets nets;         // (Net.h: the shared units of its NET operators)
    float bend = 0, modWheel = 0;
    float pressure = 0;            // the channel's pressure (MIDI's aftertouch), 0..1 (section 57.3)
    float polyPressure[128] = {};  // each key's own
    float slide = 0;               // the channel's CC 74, -1..1 about its rest
    int16_t nextX = -1;            // the curves of the note starting now (Track::exprs)
    uint8_t keyRel[128] = {};      // a key let go under the pedal: its release velocity, for when the pedal lets it go
    bool sustain = false;
    float pedal = 0;               // the sustain pedal's value, 0..1 (a PIANO patch's dampers follow it part way: PianoField.h)
    // ---- THE PEDALS (docs/PIANO.md 9.12): the soft pedal's value (CC67, 0..1: a PIANO note reads it as it is struck);
    // the sostenuto (CC66): down at 64, up under 48 (a pedal resting near half does not let go and catch again), and the
    // notes it caught as it went down, the keys then down or held by the sustain pedal (with the sustain pedal down,
    // every damper is up: all 128). A caught note let go waits, as under the sustain pedal, until it comes up
    float soft = 0;
    bool sostenuto = false;
    bool sostCaught[128] = {};
    kind::Lfo fmLfo[numOps];       // (70.1) FM6 and FM4's one LFO for the instrument, a place's: its voices read it
    uint32_t sustained[128] = {}; // (a bit for each keyboard whose key is up and waits)
    // the LFOs that all the notes share: how many turns each has made since PLAY (from), at which sample. Whichever voice is there first takes it on
    struct Turns { double turns = 0; uint64_t at = 0, from = ~uint64_t(0); };
    Turns lfoTurns[4];
    float altPan = 1;
    int rr[maxPads][numOps] = {};
    // notes being recorded
    // (own: whose, 0 none; at: where it was written, in steps; heard: where it was played, in sixteenths; x: its expression as last written)
    struct Rec { uint32_t own = 0; double at = 0, heard = 0; int s = 0, pat = 0, n = 0; float x[XD_COUNT] = {}; };
    Rec rec[32];
    Rec* recOf(uint32_t own) { for (Rec& r : rec) if (r.own == own) return &r; return nullptr; }
    // the voices' memory across notes: the last pitch (poly glide) and accents in a row (the acid line's sweep)
    double lastPitch = -1;
    int slid = -1;            // the voice that last set off on a glide, and when
    uint64_t slidAt = 0;
    bool inChord = false;     // that note was one of a chord's (a line slides on from a note of its own only)
    uint64_t lastStartAt = 0; // the sample the last note started on (poly glide: a chord's notes don't slide into each other)
    int lastVoice = -1;       // the voice that plays lastPitch
    int pathVoice = -1;       // the voice the last note started (a FREE path goes on from where it had it)
    uint32_t glides = 0;      // notes that started with a glide (tests: no note glides unless the patch or the step asks)
    float accRun = 0;
    uint64_t lastAccentAge = 0;

    // the bar being played, mangled (Sequencer.cpp)
    NoteList bar, carry, carryNext;
    long barK0 = -1;       // the track step the bar starts at (-1: none built)
    bool barDirty = true;  // the song changed: build it again from where we are
    int muteHold = -1;     // a scene's mute waits for the bar: until then, this (-1: the song's)
    // a DRUMS track's pads dropped: by the scene of the bar being built, by a PAD n MUTE lane where the sequence is (held
    // as lanes hold), and the live mask (Track's padMute and padSolo) the voices last saw
    int barPadMask = 0, lanePadMask = 0, padSeen = 0;

    // live notes through the mangles (Live.cpp): LiveRt, the track's own
    // the MANGLE operators' layers (Sequencer.cpp): the bar's layers are its sound's (laySound), nLay of them
    Part<Layers> layers; // (made for a track that has any)
    struct Lays { LayerRt *b, *e; LayerRt* begin() const { return b; } LayerRt* end() const { return e; } };
    Lays lays() const { Layers* l = layers.get(); return l ? Lays { l->at.data(), l->at.data() + l->at.size() } : Lays { nullptr, nullptr }; }
    int nLay = 0, laySound = 0;
    // the track's CUTOFF, RES, DRIVE, ENV and AGE at the last block's end and this one's: the voices glide between
    static constexpr int numSmooth = 5;
    float smPrev[numSmooth] = {}, smNow[numSmooth] = {};
    bool smInit = false;
    // MIDI CCs that override the patch (-1: not set)
    float ccGlide = -1;
    int ccGlideOn = -1;
    float dcX[2] = {}, dcY[2] = {}; // the voices' DC blocker (Engine::renderTrackVoices)
    float cut[2] = {};              // where the notes that were stopped at once stood, dying away (Engine::cutShort)
    // PARAPHONIC (section 65): the track's one filter, one amp envelope and one VCA, which every key's oscillators go
    // through. amp: the patch's first heard operator's envelope; men: the mod envelope (the filter's); the filter's
    // targets as the newest key's voice last worked them out (its routes, lanes, keytrack); gain the VCA's last level
    struct Para {
        EnvRt amp, men;
        isd::Filter flt, flt2;
        int filt = 0, filt2 = 0, held = 0;
        float fc = 1000, rr = 0, shape = 0.5f, fc2 = 1000, rr2 = 0, shape2 = 0.5f, gain = 0;
        bool fresh = true, any = false;
        uint64_t newest = 0; // (the age of the newest key's voice: it sets the filter)
    } para;
};

// every row of a song's inserts: f(the row, whose it is). whose says the track (0..), -1 - g a bus, and otherwise the
// two below; a pad's row is asked for apart (eachPadRow), as its kits share one
enum : int { ON_MASTER = -100, ON_LOOP = -200 };
template <class F> void Engine::eachInsert(Song& S, F f) {
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) f(S.tracks[size_t(t)].inserts, t);
    for (int g = 0; g < std::min(numBuses, S.nBuses); ++g) f(S.buses[size_t(g)].inserts, -1 - g);
    f(S.mix.inserts, ON_MASTER);
    for (int l = 0; l < numLoops; ++l) f(S.loss[size_t(l)].inserts, ON_LOOP - l);
}

} // namespace s88
