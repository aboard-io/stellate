// DSP-88: the insert on every track (before its level and sends), the track strip (level, pan, mute, sends,
// smoothed so nothing clicks). (The master STUTTER is REMIX's, Remix.h.) Memory is allocated in prepare(); process() does not allocate.
#pragma once
#include "Weather.h"
#include "Moth.h"
#include "AdvanceNotice.h"
#include "Pitch.h"
#include "SurgicalEq.h"
#include "Aquarium.h"
#include "Shaper.h"
#include "Fx.h"
#include "FxPack.h"
#include "FxLib.h"
#include "Doomed.h"
#include "FirEcho.h"
#include "Micro.h"
#include <atomic>
#include <memory>
#include "Model.h"
#include <cmath>
#include <vector>
#include "Maths.h"
#include "Filter.h"
#include "Bbd.h"
#include "Pdc.h"
#include "Turning.h"

namespace s88 {
class NetInsert;
struct TapGrSink;
namespace drone { class Unit; }
namespace tabletop { class Unit; }
namespace fourth { class Unit; }

// Musical time across a block: pos16 at its first sample, inc16 sixteenths per sample
struct Clock { double pos16 = 0, inc16 = 0, bpm = 120, sr = 48000; bool running = false; SongGrid grid; };

// the dynamics inserts' parameters (0..100 each, as the slot stores them) in their units, and the compressor's gain
// computer (its static curve: a soft knee), for Insert.cpp and the tests
namespace dyn {
inline float thresholdDb(float p) { return -60 + clampf(p, 0, 100) * 0.6f; }                      // -60 .. 0 dB
inline float ratio(float p) { return s88m::pow(20.f, clampf(p, 0, 100) / 100); }                    // 1:1 .. 20:1
inline float attackMs(float p) { return 0.1f * s88m::pow(1000.f, clampf(p, 0, 100) / 100); }        // 0.1 .. 100 ms
inline float releaseMs(float p) { return 10 * s88m::pow(100.f, clampf(p, 0, 100) / 100); }          // 10 .. 1000 ms
constexpr float KNEE_DB = 6, MAKEUP_REF_DB = -12.6f; // the knee's width; auto makeup gives back the reduction at -12.6 dBFS
// the gain (dB, <= 0) for a level x (dB) at threshold t (dB), ratio r, knee k (dB)
inline float compGainDb(float x, float t, float r, float k = KNEE_DB) {
    const float o = x - t;
    if (2 * o < -k) return 0;
    if (2 * o > k) return (1 / r - 1) * o;
    const float y = o + k / 2;
    return (1 / r - 1) * y * y / (2 * k);
}
inline float makeupDb(float t, float r) { return -compGainDb(MAKEUP_REF_DB, t, r); }
inline float transientAmount(float p) { return (clampf(p, 0, 100) - 50) / 50; }                    // -1 .. +1 (50: none)
inline float transientSpeed(float p) { return s88m::pow(2.f, (clampf(p, 0, 100) - 50) / 50); }      // its times x 0.5 .. 2
inline float outputDb(float p) { return (clampf(p, 0, 100) - 50) / 50 * 12; }                      // -12 .. +12 dB
// NOISE GATE (section 35): THRESHOLD -80..0 dB, RANGE 0..80 dB (how far it closes: all the way is a gate, a little an
// expander's dip), ATTACK 0.05..50 ms (opening), RELEASE 5..2000 ms (closing); a 3 dB hysteresis and a 15 ms hold
inline float gateThresholdDb(float p) { return -80 + clampf(p, 0, 100) * 0.8f; }
inline float gateRangeDb(float p) { return clampf(p, 0, 100) * 0.8f; }
inline float gateAttackMs(float p) { return 0.05f * s88m::pow(1000.f, clampf(p, 0, 100) / 100); }
inline float gateReleaseMs(float p) { return 5 * s88m::pow(400.f, clampf(p, 0, 100) / 100); }
constexpr float GATE_HYST_DB = 3, GATE_HOLD_MS = 15;
} // namespace dyn

// ---- PDC (section 69): an insert's latency, in samples: how late its output is against its input. Every native type
// is 0 (its delays, where it has them, are its sound: a DOUBLER's take, an echo, a pitch shifter's window) but the
// PITCH FIX (its analysis and grain lookahead), ADVANCE NOTICE (it waits for each hit before it plays what goes ahead of it), the LIMITER (section 71), whose look-ahead delays the track in place, dry and wet, and those that run a curve (DRIVE, FUZZ,
// EXCITER, MULTIMODE with a DRIVE), late by its filters (Shaper.h). A USER
// program's is its machine's (microLatency). The engine reads it from the slot before the block, to line the paths up.
// microLatency: the program's own report (verify's Prog::latency: an IFFT's frame; CONV none) and its declared delay
// (Prog::late, at the slot's knobs: mc::lateSamples)
int microLatency(const mc::Prog& p, const float* knobs, double sr);
int insertLatency(const InsertSlot& s, const Song& song, double sr); // (sr: a LIMITER's look-ahead, in samples)
bool insertCanLate(const InsertSlot& s, const Song& song, double sr); // late now, or a program that may be as a knob turns
int insertMostLate(const InsertSlot& s, const Song& song, double sr); // the latest it can be, wherever its knobs go
// what an insert's processor is made for: another kind is another processor (0: none, the slot is empty)
int insertKind(const InsertSlot& s, const Song& song, double sr);

class InsertProc {
public:
    InsertProc() = default;
    InsertProc(const InsertProc&) = delete;
    InsertProc& operator=(const InsertProc&) = delete;
    ~InsertProc(); // (Insert.cpp)
    void forget(); // (the message thread's: what the audio thread has done with since the effect was changed, freed)
    void letGo() {
        delete spare.exchange(nullptr);
        delete hostSpent.exchange(nullptr);
        delete linesStore.exchange(nullptr);
        delete ringStore.exchange(nullptr);
        delete ringSpent;
        delete aqStore.exchange(nullptr);
        delete mothStore.exchange(nullptr);
        delete surgicalStore.exchange(nullptr);
        delete fixStore.exchange(nullptr);
        delete noticeStore.exchange(nullptr);
        delete packStore.exchange(nullptr);
        delete mcNew.exchange(nullptr);
        delete mcOld.exchange(nullptr);
        delete cvNew.exchange(nullptr);
        delete cvOld.exchange(nullptr);
        for (auto& f : libNew) delete f.exchange(nullptr);
    }
    // withRing false: no CHOPPER, TAPE or VINYL, which pass the track dry (a pad strip). lazyRing (the engine's track and
    // group inserts): their 3 s ring (0.55 MB at 48 kHz) is made only when a song first asks for one of the three,
    // off the audio thread (provisionRing); until then it is empty. It is written only while one of them plays, so a
    // ring made late holds what an early one would: silence, then what they wrote. Once made it stays.
    // lazyPack (the engine's inserts, ENGINE-REVIEW change 7): the effects pack's programs (about 0.15 MB at 48 kHz, in
    // each of the 94) are made only when a song first asks for one of them, off the audio thread (provisionPack), as the
    // ring; until then a pack type passes the track dry. Made and reset as prepare() would have, so a render is the same.
    void prepare(double sr, bool withRing = true, bool lazyRing = false, bool lazyPack = false);
    void provisionRing(int insType);
    void provisionPack(int insType);
    static bool packed(int insType);                             // it runs on the pack
    bool madeFor(const InsertSlot& s, const Song& song) const;   // all that the slot asks for is made already
    // ctx: the song as it plays, for the effects pack (its key and chord, the track's note, the VOCODER's key), or nullptr.
    // key (section 35): the mono signal a COMPRESSOR or NOISE GATE listens to (another track, a pad, or the track's own
    // when the slot high-passes its key), or nullptr: the track itself as ever. The key's high-pass (s.keyHp) is run here.
    void process(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, uint32_t seed, const FxCtx* ctx = nullptr, const float* key = nullptr, TapGrSink* tapSink = nullptr);
    void reset();
    void restart(); // at PLAY: a reverb's, an echo's or a chorus's oscillators where a new one's start (its tail rings on)
    void atOnce() { whole = true; } // the next effect to come is at its MIX from its first sample: nothing was heard here before it
    // A send slot's program as an insert (HALL .. PHASER) runs on a FxSlotProc of its own, with the send's delay memory:
    // made for that one program, off the audio thread (Engine::setSnapshot calls this), and taken up by
    // process() (until then the insert passes the track dry).
    void provision(int insType);
    // a USER insert (section 49): its program's machine made off the audio thread (Engine::setSnapshot), when the
    // song's program for it is new or changed, and taken up by process(); the one it replaces handed back and freed
    // here at the next provision. song: the song whose micro[] s.prog indexes.
    void provisionMicro(InsertSlot& s, const Song& song);
    // a CONVOLVER (49.6): its impulse's partitions made off the audio thread (Engine::setSnapshot) when its impulse is
    // new or changed (the factory's, or a sample's found by resolveSamples), taken up by process() as a program is
    void provisionConv(const InsertSlot& s);
    // the library inserts (section 71, FxLib.h): each made the first time a song asks for it, off the audio thread
    // (provisionPack hands them here; the tests and a NATIVE block call it), and taken up by process(); until then the
    // insert passes the track dry. Once made it stays.
    void provisionLib(int insType);
    void provisionSteps(const InsertSlot& s); // (a CAMSHAFT: what its lanes run on)
    bool hasLib(int insType) const { return fxl::isLib(insType) && (libs[fxl::place(insType)] || libNew[fxl::place(insType)].load(std::memory_order_acquire)); }
    AquariumReport aquariumNow() const { return aquarium ? aquarium->report() : AquariumReport{}; }
    bool hasAquarium() const { return aquarium != nullptr || aqStore.load(std::memory_order_acquire) != nullptr; }
    // Keep the dry path on the song clock until transport stops. A cold, disabled slot costs nothing.
    bool inPath(const InsertSlot& s, bool running) {
        if (s.type == INS_SURGICAL && !s.on) {
            // A live input can be sounding with the transport stopped.
            if (heldType == s.type && bypass < 1) return true;
            if (surgical && (heldType != INS_OFF || bypass < 1)) surgical->reset();
            heldType = INS_OFF;
            bypass = 1;
            return false;
        }
        if (isLab(s.type) && !s.on && heldType==s.type && bypass<1) return true;
        if (s.on || !running || s.type != heldType) heldType = s.on ? s.type : INS_OFF;
        return s.on || (heldType != INS_OFF && bypassLine.get());
    }
    // 0 normal, 1 input minus output, 2..9 a temporary band audition.
    void listen(int mode) {
        difference = mode == 1;
        audition = mode >= 2 && mode <= 9 ? mode - 2 : -1;
    }
    // A watched EQ row ends with eight gain changes and eight detector peaks (dBFS).
    // A watched FURNACE's: what goes in and out of each stage, its loop, its reduction (Furnace.h, METERS). A SAWMILL's: Sawmill.h.
    void bandMeters(float* dst) const {
        if (fxl::isLib(type)) { std::fill_n(dst, 16, 0.f); if (const auto& f = libs[fxl::place(type)]) f->meters(dst); return; }
        for (int b = 0; b < 8; ++b) {
            dst[b] = surgical ? surgical->move(b) : 0;
            dst[8 + b] = surgical ? surgical->level(b) : -120;
        }
    }
    void routed(float* scratch, int delay, const InsertSlot& s, float* L, float* R, int n, const Clock& clk,
                uint32_t seed, const FxCtx* ctx = nullptr, const float* key = nullptr, TapGrSink* sink = nullptr);
    void tapGlass() { tapped = true; }
    MothReport mothNow() const { return moth ? moth->view : MothReport{}; }
    void lamp(int hz) { hand = hz; }
    int shadows() const { return notices ? notices->shadows() : 0; }
    bool hasMoth() const { return mothAsked.load(); }
    WeatherReport weatherNow() const { return weather.sky; }
    // (a POST OFFICE: the audio thread's; its page's picture, or nullptr when it is not playing)
    void postAct(int what, int a, int b) { if (type == INS_POST && libs[INS_POST - INS_HALL16]) libs[INS_POST - INS_HALL16]->act(what, a, b); }
    const post::Report* postReport() const { return type == INS_POST && libs[INS_POST - INS_HALL16] ? libs[INS_POST - INS_HALL16]->report() : nullptr; }
    const mc::Machine* machine() const { return mcm.get(); }
    bool resting() const { return uRested.load(std::memory_order_relaxed) > 0; } // (USER: its program asleep, 49.13)
    const drone::Unit* droneUnit() const { return droneU.load(std::memory_order_acquire); }
    const tabletop::Unit* tabletopUnit() const { return tabletopU.load(std::memory_order_acquire); }
    tabletop::Unit* tabletopHand() { return tabletopU.load(std::memory_order_acquire); }
    fourth::Unit* fourthHand() { return fourthU.load(std::memory_order_acquire); }
    const fourth::Unit* fourthUnit() const { return fourthU.load(std::memory_order_acquire); }
    bool hosting() const { return hosted.load(std::memory_order_acquire); }
    // (the pack's programs, for the tests: an insert prepared without lazyPack always has them)
    const PackInsert& packInsert() const { return pks->pk; }
    const Harmonizer& harmonizer() const { return pks->harm; }
    const Vocoder& vocoder() const { return pks->voc; }
    const Rotary& rotaryProc() const { return pks->rot; }
    const Doomed& doomed() const { return pks->doom; }
    bool hasPack() const { return pks != nullptr; }
    // (section 69) the latency of what it ran in its last block, in samples (the engine plans from insertLatency)
    int latency() const { return lat; }
    // (a rack's module, UnitFx.cpp) has it something still to give after a silence: a POST OFFICE's letters
    bool waiting() const { return fxl::isLib(type) && libs[fxl::place(type)] && libs[fxl::place(type)]->waiting(); }
    // (INS_TEST_DELAY: its line, made off the audio thread, Engine::setSnapshot; the type passes dry until it is there)
    void provisionTest(int insType) { if (insType == INS_TEST_DELAY) testLine.make(2); }
    void provisionLines(int insType); // (a DOUBLER's take, MULTIMODE's combs; provisionPack hands them here)
    bool fading() const { return type != INS_OFF && wet > 1e-4f; }
    float reduction() const { return type == INS_COMPRESSOR ? -cGr * wet : type == INS_NGATE ? -20 * s88m::log10(std::max(1e-5f, gGain)) * wet : 0.f; } // dB, >= 0

private:
    void packed(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    void pack(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    // the effects pack (section 37), and the doomed (section 37.1): made in prepare(), or, lazily, when first asked for
    // Each effect has one of its programs: that one alone gets its lines (BBD's is 140 kB), and is `ready` when it has them
    struct PackSet {
        PackInsert pk; Harmonizer harm; Vocoder voc; Spring spring; Rotary rot; Space dim; Resonator reso; Doomed doom; Bbd bbd;
        FirEcho echo; // (FIR ECHO, section 62)
        enum { PK, HARM, VOC, SPRING, ROT, DIM, RESO, DOOM, BBD, ECHO, PROGRAMS };
        std::atomic<unsigned> ready { 0 };
        static int programOf(int type);
        bool has(int program) const { return ready.load(std::memory_order_acquire) >> program & 1; }
        void make(int program, double rate, std::vector<int16_t>* rg);
        void prepare(double rate, std::vector<int16_t>* rg) { for (int k = 0; k < PROGRAMS; ++k) if (has(k)) make(k, rate, rg); } // (at another rate)
        void reset(); // (those it has)
    };
    std::unique_ptr<PackSet> pks;
    std::atomic<PackSet*> packStore { nullptr }; // (made off the audio thread, taken up by process())
    bool packLazy = false;
    PackSet* packMade = nullptr; // (provisionPack's: the newest, wherever it is)
    void user(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, float target, float wk, const FxCtx& c, TapGrSink* tapSink);
    void lib(const InsertSlot& s, float* L, float* R, int n, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    std::unique_ptr<fxl::Fx> libs[fxl::COUNT];
    std::atomic<fxl::Fx*> fuzzMade{nullptr};
    std::atomic<fxl::Fx*> camshaftMade { nullptr }; // (the same one as in libs or libNew: it stays as long as this does)
    std::atomic<fxl::Fx*> libNew[fxl::COUNT] {};
    std::atomic<bool> libAsked[fxl::COUNT] {};
    // MULTIMODE (section 50): the voice's filter, any type, stereo; its parameters set a 16-sample block at a time and glided
    bool clean = false; // (reset, and nothing run since: a second reset has nothing to do)
    void multimode(const InsertSlot& s, float* L, float* R, int n, float target, float wk);
    isd::Filter mmf;
    bool mmFresh = true;
    // CONVOLVER (49.6): P1 PRE-DELAY, P2 DECAY, P3 LOW CUT, P4 HIGH CUT; the wet through its impulse, its MIX the slot's
    void convolver(const InsertSlot& s, float* L, float* R, int n, float target, float wk);
    struct ConvSet { mc::InsertConvolver cv; std::vector<float> pre; int pw = 0; Biquad lo, hi; float loHz = -1, hiHz = -1; double decay = -1; };
    std::unique_ptr<ConvSet> cvs;
    std::atomic<ConvSet*> cvNew { nullptr }, cvOld { nullptr };
    uint64_t cvKey = 0;
    uint64_t convKey(const InsertSlot& s) const;
    std::unique_ptr<mc::Machine> mcm;
    std::atomic<NetInsert*> net { nullptr }; // (a rack or a patch as the effect: made the first time one is asked for, then kept)
    std::atomic<drone::Unit*> droneU { nullptr }; // (the Drone Lab: likewise)
    std::atomic<tabletop::Unit*> tabletopU { nullptr }; // (the Table: likewise)
    std::atomic<fourth::Unit*> fourthU { nullptr };     // (the Fourth Hand: likewise)
    std::atomic<mc::Machine*> mcNew { nullptr }, mcOld { nullptr };
    uint64_t mcHash = 0; // (provisionMicro's: the program last made)
    std::unique_ptr<FxSlotProc> host;
    std::atomic<FxSlotProc*> spare { nullptr }, hostSpent { nullptr };
    std::atomic<bool> hosted { false };
    int hostFor = 0; // (provision's: the program it was last made for)
    bool whole = false; // (atOnce)
    float tw[2][256] = {};
    int lat = 0;
    PdcSlot testLine, userDry, bypassLine;
    int heldType = INS_OFF, prime = 0;
    bool difference = false;
    float listening = 0, bypass = 0;
    // USER (1r): the knobs as the last block left them; a change glides there a chunk (mc::CHUNK) at a time
    KnobRamp ramp;   // (and every other effect that does not take its knobs through the block by itself: pack())
    int pieceAt = 0; // where in the block the piece it runs begins
    std::atomic<int> uRested { 0 }; // samples asleep, to PDC_CAP
    void chopper(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, uint32_t seed);
    Weather weather;
    int audition = -1;
    std::unique_ptr<SurgicalEq> surgical;
    std::atomic<SurgicalEq*> surgicalStore { nullptr };
    std::atomic<bool> surgicalAsked { false };
    std::unique_ptr<intone::Fix> fix;
    std::atomic<intone::Fix*> fixStore { nullptr };
    std::atomic<bool> fixAsked { false };
    // ADVANCE NOTICE: made off the audio thread, and told there of each new song
    std::unique_ptr<AdvanceNotice> notices;
    std::atomic<AdvanceNotice*> noticeStore { nullptr };
    AdvanceNotice* noticeMade = nullptr; // (the same one, as the thread that made it knows it)
    std::unique_ptr<Moth> moth;
    std::atomic<Moth*> mothStore { nullptr };
    std::atomic<bool> mothAsked { false };
    int hand = 0;
    std::unique_ptr<Aquarium> aquarium;
    std::atomic<Aquarium*> aqStore { nullptr };
    std::atomic<bool> aqAsked { false };
    bool tapped = false;
    double sr = 48000;
    int type = INS_OFF;
    float wet = 0, gateEnv = 1;
    float labDry[2][64]{};
    double labBridge[2]{};
    int labAt=0;
    bool labAsleep=false;
    // its parameters as the last block left them: when they move (a route, a lane, a perform move), a block glides from
    // there (per sample, a filter's coefficients every 16), and a synced rate's change keeps the phase where it is
    float lastP[4] = {};
    bool haveLast = false;
    double phOff = 0, lastBeats = -1;
    // filter (TPT state variable)
    double ic1[2] = {}, ic2[2] = {}, a1 = 0, a2 = 0, a3 = 0, k = 1;
    // drive, crusher
    Biquad tone;
    float hold[2] = {};
    int holdN = 0;
    // COMPRESSOR: the detector (a peak and a mean square, stereo-linked), the gain reduction (dB) and its coefficients
    float cPk = 0, cMs = 0, cGr = 0, cMk = -1.f;
    bool cHitArmed = true;
    // NOISE GATE: the detector (a peak follower), its gain (0..1), the hold left, open or closed
    float gPk = 0, gGain = 1;
    int gHold = 0;
    bool gOpen = true;
    bool gHitPrev = true;
    bool stepGatePrev = false;
    // the key's high-pass (section 35), mono, and the frequency it is set to
    Biquad keyHpf;
    float keyHz = -1;
    // TRANSIENT: four followers of the level (the SPL differential: fast and slow attack, fast and slow release)
    float tA1 = 0, tA2 = 0, tR1 = 0, tR2 = 0;
    // FUZZ: the coupling high-passes, each stage's low-pass, the tone stack's two paths and its mids, each clipper's last
    // input (the antiderivative's), the input's level (an expander under the floor: the fuzz does not hiss when it rests)
    Biquad fzHp1, fzLp1, fzHp2, fzLp2, fzMid;
    Shaper bend[2]; // the DRIVE's, MULTIMODE's and FUZZ's curves (Shaper.h)
    float thru = 0; // how much of the dry is the one in step with them
    float fzEnv = 0, fzTl[2] = {}, fzTh[2] = {};
    float fzLast[4] = { -1, -1, -1, -1 };
    // DOUBLER: the second take, a line of the track (mono) read 10..45 ms late and wandering; its tone; its wander's state
    // (its line, and the two a MULTIMODE's combs run on: made for these two alone)
    struct Lines { DelayLine dbl; std::vector<float> comb; explicit Lines(double sr); };
    std::unique_ptr<Lines> lines;
    std::atomic<Lines*> linesStore { nullptr };
    bool linesAsked = false; // (the thread that makes them)
    void takeLines();
    Biquad dblLp;
    double dblPh[2] = { 0, 0.37 }, dblDrift = 0, dblDriftT = 0, dblNow = -1;
    uint32_t dblRs = 0x2545F491u;
    float dblLast = -1;
    // chopper: a ring of the track, two readers crossfading at the slice boundaries
    std::vector<int16_t> ring[2]; // 16-bit, 3 s: 3 inserts x 16 tracks of them
    struct RingStore { std::vector<int16_t> ch[2]; };
    std::atomic<RingStore*> ringStore { nullptr }; // (made off the audio thread, taken up by process(): its vectors swapped in)
    RingStore* ringSpent = nullptr;                 // (the audio thread's, emptied: deleted with the insert)
    bool ringOk = true, ringLazy = false;
    std::atomic<bool> ringAsked { false };
    size_t w = 0;
    long slice = -1;
    struct Reader { int mode = 0; double start = 0, pos = 0, len = 1; };
    Reader rd[2];
    int fade = 0;
};

class TrackStrip { // level, pan and mute into the main mix (or a bus, a pad's track); the sends
public:
    // sendL, sendR: each bus's input (nullptr: no such bus). pre (section 35): bit k, send k is taken before the fader and the
    // pan (still cut by the mute). open: false, nothing of it reaches where it goes, and its sends do (a solo of a bus it
    // sends to)
    void process(const float* L, const float* R, float level, float pan, bool muted, const float* sends,
                 float* mainL, float* mainR, float* const* sendL, float* const* sendR, float* outL, float* outR, int n, double sr, int pre = 0,
                 const float* drive = nullptr, bool source = true, bool open = true);
    float peak = 0;
    bool sounds = false; // something came to it, though its fader may be down (Engine::hush reads it and lets it fall)
    void reset() { settled = false; gl = gr = gm = mo = -1; wHp = 0; for (auto& g : gs) g = -1; }
    // WIDTH (section 3.1), before the level and pan: the side (L-R)/2 times width/100 up to 100; past it, the side above
    // 150 Hz is raised (to twice at 200), so the lows stay where they were and the mono sum (L+R) never changes
    void width(float* L, float* R, float width, int n, double sr);
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: knob values as stored, against their resting values
    bool widening() const { return wNow != 1; } // gliding back to 100 still
#pragma clang diagnostic pop

private:
    float wNow = 1, wHp = 0;
    float gl = -1, gr = -1, gm = -1, mo = -1, gs[numBuses] = {};
    float tl0 = 0, tr0 = 0, ts0[numBuses] = {}, mt0 = -1; // the last block's targets: this block's glide from them
    bool settled = false; // every glide stood still through the last block: with silence in, there is nothing to do
};

} // namespace s88
