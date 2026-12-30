// DSP-88: the insert on every track (before its level and sends), the track strip (level, pan, mute, sends,
// smoothed so nothing clicks). (The master STUTTER is REMIX's, Remix.h.) Memory is allocated in prepare(); process() does not allocate.
#pragma once
#include "Weather.h"
#include "AdvanceNotice.h"
#include "Pitch.h"
#include "Shaper.h"
#include "Fx.h"
#include "FxPack.h"
#include "FxLib.h"
#include "Doomed.h"
#include "Micro.h"
#include <atomic>
#include <memory>
#include "Model.h"
#include <cmath>
#include <vector>
#include "Maths.h"
#include "Filter.h"
#include "Pdc.h"
#include "LabBlocks.h"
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
} // namespace dyn

// ---- PDC (section 69): an insert's latency, in samples: how late its output is against its input. Every native type
// is 0 (its delays, where it has them, are its sound: a DOUBLER's take, an echo, a pitch shifter's window) but the
// Pitchlab (its analysis and grain lookahead), ADVANCE NOTICE (it waits for each hit before it plays what goes ahead of it), the LIMITER (section 71), whose look-ahead delays the track in place, dry and wet, and those that run a curve (DRIVE, FUZZ,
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

class Looplab;
class InsertProc {
public:
    InsertProc() = default;
    InsertProc(const InsertProc&) = delete;
    InsertProc& operator=(const InsertProc&) = delete;
    ~InsertProc(); // (Insert.cpp)
    void forget(); // (the message thread's: what the audio thread has done with since the effect was changed, freed)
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
    void restart(bool seeking=false); // at PLAY: a reverb's, an echo's or a chorus's oscillators where a new one's start (its tail rings on)
    // A Lab keeps the signal that actually reached it across graph edits.
    std::unique_ptr<GridFade> gridInput;
    void joinDry() { coldBypass=true; }
    void atOnce() { whole = true; } // the next effect to come is at its MIX from its first sample: nothing was heard here before it
    // a USER insert (section 49): its program's machine made off the audio thread (Engine::setSnapshot), when the
    // song's program for it is new or changed, and taken up by process(); the one it replaces handed back and freed
    // here at the next provision. song: the song whose micro[] s.prog indexes.
    void provisionMicro(InsertSlot& s, const Song& song);
    // the library inserts (section 71, FxLib.h): each made the first time a song asks for it, off the audio thread
    // (provisionPack hands them here; the tests and a NATIVE block call it), and taken up by process(); until then the
    // insert passes the track dry. Once made it stays.
    void provisionLib(int insType);
    void provisionSteps(const InsertSlot& s);
    bool hasLib(int insType) const { return fxl::isLib(insType) && libStore[fxl::place(insType)].load(std::memory_order_acquire) != nullptr; }
    // Keep the dry path on the song clock until transport stops. A cold, disabled slot costs nothing.
    bool inPath(const InsertSlot& s, bool running) {
        if (!running) coldBypass=false;
        else if (isLab(s.type) && !s.on && heldType==INS_OFF) coldBypass=true;
        if (isLab(s.type) && !s.on && heldType==s.type && bypass<1) return true;
        if (s.on || !running || s.type != heldType) heldType = s.on ? s.type : INS_OFF;
        return s.on || (heldType != INS_OFF && bypassLine.get());
    }
    // 0 normal, 1 input minus output, 2..9 a temporary band audition.
    void listen(int mode) {
        difference = mode == 1;
        audition = mode >= 2 && mode <= 9 ? mode - 2 : -1;
    }
    // A watched insert reports its effective settings and up to 16 meters.
    void loopMeters(float* dst) const;
    void bandMeters(float* dst,int count=0) const {
        if (type == INS_LOOPLAB) { loopMeters(dst); return; }
        if (fxl::isLib(type)) { std::fill_n(dst, 16, 0.f); if (const auto& f = libs[fxl::place(type)]) { f->effective(dst-count,count); f->meters(dst); } return; }
        std::fill_n(dst,16,0.f);
    }
    void routed(float* scratch, int delay, const InsertSlot& s, float* L, float* R, int n, const Clock& clk,
                uint32_t seed, const FxCtx* ctx = nullptr, const float* key = nullptr, TapGrSink* sink = nullptr);
    int shadows() const { return notices ? notices->shadows() : 0; }
    WeatherReport weatherNow() const { return weather.sky; }
    const mc::Machine* machine() const { return mcm.get(); }
    // A throw comes from the command thread. Let only its instrument run
    // while the track's other designs are still hushed.
    void touched(bool on) { byHand.store(on, std::memory_order_release); }
    bool touched() const { return byHand.load(std::memory_order_acquire); }
    bool resting() const { return uRested.load(std::memory_order_relaxed) > 0; } // (USER: its program asleep, 49.13)
    const drone::Unit* droneUnit() const { return droneU.load(std::memory_order_acquire); }
    const tabletop::Unit* tabletopUnit() const { return tabletopU.load(std::memory_order_acquire); }
    tabletop::Unit* tabletopHand() { return tabletopU.load(std::memory_order_acquire); }
    fourth::Unit* fourthHand() { return fourthU.load(std::memory_order_acquire); }
    const fourth::Unit* fourthUnit() const { return fourthU.load(std::memory_order_acquire); }
    const Doomed& doomed() const { return packStore.load(std::memory_order_acquire)->doom; }
    bool hasPack() const { return packStore.load(std::memory_order_acquire) != nullptr; }
    // (section 69) the latency of what it ran in its last block, in samples (the engine plans from insertLatency)
    int latency() const { return lat; }
    // (a rack's module, UnitFx.cpp) has it something still to give after a silence
    bool waiting() const { return fxl::isLib(type) && libs[fxl::place(type)] && libs[fxl::place(type)]->waiting(); }
    // (INS_TEST_DELAY: its line, made off the audio thread, Engine::setSnapshot; the type passes dry until it is there)
    void provisionTest(int insType) { if (insType == INS_TEST_DELAY) testLine.make(2); }
    bool fading() const {
        if(!isLab(type)) return type != INS_OFF && wet > 1e-4f;
        return thru>0 || labDry.left || labDry.delay>0 ||
               (bypass==1 && bypassLine.get() && bypassLine.get()->gliding());
    }
    float reduction() const { return labReduction; }
    float labReduction=0;

private:
    void letGo() {
        delete ringStore.exchange(nullptr);
        delete ringSpent;
        delete noticeStore.exchange(nullptr);
        delete packStore.exchange(nullptr);
        delete mcNew.exchange(nullptr);
        delete mcOld.exchange(nullptr);
        for (auto& f : libStore) delete f.exchange(nullptr);
    }
    void packed(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    void pack(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    // Prepare the effects pack (section 37) and LAUGH TRACK (section 37.1) in prepare() or on first use.
    struct PackSet {
        Doomed doom;
        enum { DOOM, PROGRAMS };
        std::atomic<unsigned> ready { 0 };
        static int programOf(int type);
        bool has(int program) const { return ready.load(std::memory_order_acquire) >> program & 1; }
        void make(int program, double rate, std::vector<int16_t>* rg);
        void prepare(double rate, std::vector<int16_t>* rg) { for (int k = 0; k < PROGRAMS; ++k) if (has(k)) make(k, rate, rg); } // (at another rate)
        void reset(); // (those it has)
    };
    // Store pointers are published once and owned until letGo(). Only the renderer
    // uses the cached pointers while running, including during reset().
    PackSet* pks = nullptr;
    std::atomic<PackSet*> packStore { nullptr }; // (made off the audio thread, taken up by process())
    std::atomic<bool> packAsked { false };
    bool packLazy = false;
    void user(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, float target, float wk, const FxCtx& c, TapGrSink* tapSink);
    void lib(const InsertSlot& s, float* L, float* R, int n, const FxCtx& c, float target, float wk, TapGrSink* tapSink);
    fxl::Fx* libs[fxl::COUNT] {};
    std::atomic<fxl::Fx*> fuzzMade{nullptr}, delayMade{nullptr}, modMade{nullptr}, verbMade{nullptr};
    std::atomic<fxl::Fx*> libStore[fxl::COUNT] {};
    std::atomic<bool> libAsked[fxl::COUNT] {};
    bool clean = false; // (reset, and nothing run since: a second reset has nothing to do)
    std::unique_ptr<mc::Machine> mcm;
    std::atomic<NetInsert*> net { nullptr }; // (a rack or a patch as the effect: made the first time one is asked for, then kept)
    std::atomic<drone::Unit*> droneU { nullptr }; // (the Drone Lab: likewise)
    std::atomic<tabletop::Unit*> tabletopU { nullptr }; // (the Table: likewise)
    std::atomic<fourth::Unit*> fourthU { nullptr };     // (the Fourth Hand: likewise)
    std::atomic<mc::Machine*> mcNew { nullptr }, mcOld { nullptr };
    uint64_t mcHash = 0; // (provisionMicro's: the program last made)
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
    std::atomic<bool> byHand { false };
    std::atomic<int> uRested { 0 }; // samples asleep, to PDC_CAP
    Weather weather;
    int audition = -1;
    // ADVANCE NOTICE: made off the audio thread, and told there of each new song
    std::unique_ptr<AdvanceNotice> notices;
    std::atomic<AdvanceNotice*> noticeStore { nullptr };
    std::atomic<Looplab*> looplab { nullptr };
    AdvanceNotice* noticeMade = nullptr; // (the same one, as the thread that made it knows it)
    double sr = 48000;
    int type = INS_OFF;
    float wet = 0;
    lab::Dry labDry;
    float labGain=0, labCut=0;
    int labClock[4]{};
    double labBridge[2]{}, bypassBridge[2]{};
    int labLead=-1, labJoin=0, labFill=0, labArrival=0;
    bool coldBypass=false;
    float labLast[2]{};
    bool bypassFresh=true;
    bool labAsleep=false;
    // the key's high-pass (section 35), mono, and the frequency it is set to
    Biquad keyHpf;
    float keyHz = -1;
    float thru = 0; // how much of the dry is the one in step with them
    std::vector<int16_t> ring[2]; // 16-bit, 3 s: 3 inserts x 16 tracks of them
    struct RingStore { std::vector<int16_t> ch[2]; };
    std::atomic<RingStore*> ringStore { nullptr }; // (made off the audio thread, taken up by process(): its vectors swapped in)
    RingStore* ringSpent = nullptr;                 // (the audio thread's, emptied: deleted with the insert)
    bool ringOk = true, ringLazy = false;
    std::atomic<bool> ringAsked { false };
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
