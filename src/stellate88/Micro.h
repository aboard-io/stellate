// The microcode's machine: a program loaded and running (its instructions and the verifier: MicroProg.h).
#pragma once
#include "MicroProg.h"
#include "Ring.h"
#include "Shaper.h"
#include "MicroFrame.h"
#include "Fx.h"
#include "Simd.h"
#include <cmath>
#include <cstring>
#include <memory>
#include <vector>

namespace s88 {
struct TapGrSink;
struct RackLook;
namespace mc {

// a delay line of floats, read d samples back as DelayLine reads it (Fx.h), from a point off samples into the chunk
struct Line {
    std::vector<float> buf;
    size_t w = 0;
    float cubic(double d, size_t off) const {
        const size_t n = buf.size();
        // Reserve the neighbors on both sides. A nonfinite delay must
        // never reach the integer conversion.
        d = !(d >= 3) ? 3 : std::min(d, double(n - 2));
        const size_t back = size_t(std::ceil(d));
        size_t i = w + off + n - back;
        if (i >= n) i -= n;
        if (i >= n) i -= n;
        return cubicAt(buf, n, i, float(double(back) - d));
    }
    float tap(double d, size_t off) const {
        const size_t n = buf.size();
        d = !(d >= 1) ? 1 : d > double(n - 2) ? double(n - 2) : d; // (a NaN read 1 back, never cast to a place)
        const size_t i = size_t(d);
        const float fr = float(d - double(i));
        size_t wo = w + off;
        if (wo >= n) wo -= n;
        size_t ia = wo + n - i;
        if (ia >= n) ia -= n;
        const size_t ib = ia == 0 ? n - 1 : ia - 1;
        const float a = buf[ia], b = buf[ib];
        return a + (b - a) * fr;
    }
};

// a native block (NATIVE): one of the machine's own inserts, run in place on a chunk. Made by makeNative (Insert.cpp)
// when the program loads, off the audio thread.
struct Native {
    virtual ~Native() = default;
    virtual void reset() = 0;
    virtual void run(float* L, float* R, int n, const float p[4], double bpm, double pos16, double inc16) = 0; // (its four settings)
};
std::unique_ptr<Native> makeNative(const std::string& name, double sr);

void inTime(Prog& p, double hz); // (a machine's own copy of a program: its times read anew at HZ samples a second)

/// Execute one DSP-88 program. Load on the control thread, then render blocks
/// on the audio thread. Registers and delay lines persist between blocks.
class Machine {
public:
    Machine();
    ~Machine();
    /// Copy a verified program, allocate its buffers and reset its state.
    /// @param p Program already checked by `verify`.
    /// @param sr The program's own rate: audio frames per second, or a voice's samples a cycle.
    /// @return The program's `ok` flag. A rejected program produces silence.
    /// @param hz Samples a second, which the program's times are read at: SR itself, for a program that plays. 48000 for one
    /// printed or tried at a rate that is no real one.
    bool load(const Prog& p, double sr, double hz = 48000);
    void prepare(double sr);             // the lines remade at a new rate, the state reset
    void reset();
    /// Process `n` stereo frames. Input and output may share buffers.
    /// Supply all sixteen knobs in `p` on a scale from 0 to 100.
    /// The clock uses sixteenth notes for `pos16` and sixteenth notes per sample for `inc16`.
    void run(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16);
    // the same, and it may rest (MicroRest.h): silence in, and nothing left in it that sounds, only what goes on by itself is
    // run, and nothing at all once that stands still. True if it did: what comes out is silence. letRest: after load, off
    // the audio thread, works out whether it may (never a voice's machine)
    bool process(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16);
    void letRest();
    bool canRest() const;
    bool resting() const;
    static bool restOn; // (tests: off, to compare)
    // (four knobs, as before version 4: P5..P16 at 50, as a slot's start)
    void run4(const float* inL, const float* inR, float* outL, float* outR, int n, const float* p, double bpm, double pos16, double inc16) {
        float q[NKNOB];
        for (int i = 0; i < NKNOB; ++i) q[i] = i < 4 ? p[i] : 50.f;
        run(inL, inR, outL, outR, n, q, bpm, pos16, inc16);
    }
    // (52, LIVE) a voice's machine: its rate set as the note's pitch moves (the samples a cycle), the lines left as
    // they are; only for a program with none (liveOk)
    void setRate(double rate) { srate = rate; }
    // (52, LIVE) a voice's machine: made once with its code's room (reserveLive, off the audio thread), then bound to a
    // program at each note on the audio thread with nothing allocated (bindLive: a liveOk program, else refused)
    void reserveLive(double hz = 48000) { pr.timed.reserve(MAXTIMED); lineRoom(hz); clean.assign(size_t(NCLEAN), Near()); ends.assign(size_t(NCLEAN), Twice()); edges.assign(size_t(NCLEAN), Corner()); pr.code.reserve(MAXLIVE); pr.tables.reserve(NTAB); dec.reserve(MAXLIVE); opCache.reserve(size_t(MAXLIVE) * CACHE_STRIDE); }
    void lineRoom(double hz) { if (ring.size() < size_t(ringAtRate(hz))) ring.assign(size_t(ringAtRate(hz)), 0.f); } // (its own short line, as long in seconds at HZ: off the audio thread)
    bool has(const Prog& p) const { return pr.ok && live && pr.hash == p.hash && pr.code.size() == p.code.size(); } // (that program, decoded)
    // HZ: the engine's samples a second, which the program's times are read at (srate is a voice's samples a cycle)
    bool bindLive(const Prog& p, double hz = 48000) {
        if (!liveOk(p) || p.code.size() > pr.code.capacity() || p.timed.size() > pr.timed.capacity()) { pr.ok = false; dec.clear(); return false; }
        if (pr.ok && live && hertz == hz && pr.hash == p.hash && pr.code.size() == p.code.size()) { reset(); return true; } // (the same program again: decoded already)
        glides = 0;
        pr.code.assign(p.code.begin(), p.code.end());
        std::memcpy(pr.init, p.init, sizeof pr.init);
        pr.timed.assign(p.timed.begin(), p.timed.end());
        hertz = hz; inTime(pr, hertz);
        pr.lines.clear(); pr.natives.clear();
        pr.tables.assign(p.tables.begin(), p.tables.end()); // (within the room reserved: the data shared, not copied)
        pr.ok = true; pr.cost = p.cost; pr.hash = p.hash; pr.vec = false; pr.aux = p.aux;
        live = true;
        decode();
        reset();
        return true;
    }
    // (THE RACKS) a knob turned under a held note: P is the program running with other numbers in it (the same
    // instructions on the same registers; init values and immediates may differ), taken as it runs, its memory kept.
    // False when it is another program, which the next note binds. Nothing allocated: the audio thread's, between blocks
    bool retune(const Prog& p);
    // (THE RACKS) which voice this machine is (DRIFT wanders differently in each), and the song's scale for QUANT (a
    // bit a pitch class from the key; the key 0..11)
    void setVoice(uint32_t v) { salt = v; }
    // (Juice.h) how far from perfect a rack's oscillators and ladders are, 0 (none, to the bit) .. 1; HZ the engine's rate
    void setJuice(double j, double hz, double hit = 1) { juice = j; hertz = hz; push = j * hit; } // (HIT: how hard the key was struck, Juice::touch)
    void setScale(int mask, int key) { scaleMask = (mask & 0xFFF) ? (mask & 0xFFF) : 0xFFF; scaleKey = ((key % 12) + 12) % 12; }
    // (THE RACKS) the voice's key, for KNOTE: its gate (1 held, 0 let go) and velocity (0..1); 1 and 1 until told
    void setNote(double g, double v) { gate = g; vel = v; }
    // (docs/STUDIO-INSTRUMENTS.md) a rack's own inputs for the next samples, in place of what run is given: KNOBs 5 to 16
    // (0..100), KNOBs 2 and 3 when YZ is given (0..1), the song's clock, and another track's sound as its KEY (SD, one for
    // each sample until the next call; nullptr: none), both stepped a sample a call
    void setLive(const float* k12, const float* yz, double tempo, double pos, double inc, bool run, const float* sd = nullptr) {
        for (int i = 0; i < 12; ++i) lvK[i] = k12[i];
        lvYZ = yz != nullptr;
        if (yz) { lvK[12] = yz[0] * 100; lvK[13] = yz[1] * 100; }
        lvBpm = tempo; lvPos = pos; lvInc = inc; running = run; lvSide = sd; lvOn = true;
    }
    void liveSide(const float* s) { lvSide = s; }
    // (a rack in a slot: UnitRack.cpp) what its RECVs read and what its SENDs left, a number each: for a sample a call
    // (auxOut 8 to 15: a rack's AUX OUTs, a left and a right each, RackOuts.h)
    float auxIn[8] = {}, auxOut[16] = {};
    // (49.4, the USER insert) its KEY's signal for this block (mono, nullptr: none), read by BSIDE; the track's newest note
    // (KNOTE 2, -1 none) and whether the song plays (BCLOCK)
    void setSide(const float* s) { side = s; }
    void setTrack(int note, bool run) { trackNote = note; running = run; }
    // (a rack's lamps: RackLook.h) what is asked of this voice, or nullptr. A sample a call
    void setLook(RackLook* l) { look = l; }
    void setTapSink(TapGrSink* s, int sampleOff = 0) { tapSink = s; tapOff = sampleOff; }
    const Prog& prog() const { return pr; }
    // (49.6) the samples it delays the track (its frames'), and its frames and impulses (for the tests)
    int latency() const { return pr.ok ? pr.latency : 0; }
    const FrameMem* frames() const { return fm.get(); }
    bool ready() const { return pr.ok; }
    // (for the tests and the step-through: the registers as the last chunk left them)
    const double* k() const { return K; }
    const double* b(int i) const { return B[i]; }
    int hoistedCount() const { return ncold; } // (the scalars run only when their inputs move)
    int runCount() const { return int(dec.size()) - ncold; } // (the instructions run every chunk)
    int superCount() const { return nsuper; } // (fused block-rate superinstructions)
    int hoistedSampleCount() const { return nsampleHoist; } // (pure instructions auto-hoisted out of SAMPLE regions)
    static size_t decSize();

private:
    struct Nap;
    std::unique_ptr<Nap> nap;
    void decodeRest();
    void swapLists();
    bool memoryQuiet() const;
    void fallAsleep();
    void linesHeard();
    void noteStand();
    bool stands() const;
    bool tell(const float (&p)[NKNOB], double bpm, double pos16, double inc16);
    void restFor(int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16);

    static constexpr uint16_t NO_CACHE = 0xFFFFu;
    static constexpr size_t CACHE_STRIDE = 7;
    static constexpr uint8_t FLAG_DISJOINT = 1u << 0; // d does not alias a, b, or x[0]
    static constexpr uint8_t FLAG_WRITE_T1 = 1u << 1; // fused superinstruction: first temp is read later
    static constexpr uint8_t FLAG_WRITE_T2 = 1u << 2; // fused superinstruction: second temp is read later
    static constexpr uint8_t FLAG_IMM_K    = 1u << 3; // BSCALE_ADD uses imm; BLERP uses block x[0]

    // (the executor's speed: docs/STELLATE88.md 49.5) compact decoded instruction: operands are pointers into the
    // machine's own registers, loaded lazily by each opcode; per-op coefficient cache lives out-of-line in opCache.
    struct Dec {
        uint8_t op = NOP, f = 0;
        uint8_t os = 0;             // (between BUP and BDOWN: its rate, 1 + BUP's imm; 0 at the song's)
        uint8_t n = 0;              // (a vector instruction) its lanes; or instance index for BVCO/BCLEAN/BLADDER/BRING
        uint8_t flags = 0;          // FLAG_DISJOINT / FLAG_WRITE_T1 / FLAG_WRITE_T2 / FLAG_IMM_K
        uint8_t pad = 0;
        uint16_t mask = 0;          // (hoisted) the inputs it follows: K0..K7, gate, vel, trackNote, P5..P16; ONCE
        uint16_t ci = NO_CACHE;     // offset into opCache (stride CACHE_STRIDE), or NO_CACHE
        uint16_t insIdx = 0;        // index in pr.code
        union { double* d = nullptr; double* kd; }; // block dst (d) or scalar dst (kd); mutually exclusive per op
        const double* a = nullptr;  // block operands
        const double* b = nullptr;
        const double* ka = nullptr; // scalar operands (points to zero when unused)
        const double* kb = nullptr;
        double* k = nullptr;        // scalar state registers it keeps (BPHASE, BLAG, span ops)
        double* x[3] = {};          // extra block registers named by imm; a native block's second pair
        void* p = nullptr;          // biquad, line, native block, or state object
        double imm = 0;
    };
    double* cacheOf(Dec& xi) { return &opCache[xi.ci]; }
    const double* cacheOf(const Dec& xi) const { return &opCache[xi.ci]; }
    void decode();
    void findLook();
    void runLooked(Dec* from, Dec* to, double bpm, double pos, double inc16, int i0);
    RackLook* look = nullptr;
    uint32_t decoded = 0;          // (goes up when the instructions are laid out again)
    void execHeavy(Dec& xi, int m, double sr, double bpm, double pos16, double inc16, int i0);
    template <int M> void execSwitch(Dec* from, Dec* to, int m, double bpm, double pos, double inc16, int i0);
    template <int M> void exec(Dec* from, Dec* to, int m, double bpm, double pos, double inc16, int i0);
    static constexpr uint16_t ONCE = 1u << 15; // (a constant: worked out once, when the program starts)
    static constexpr int KX = KIN + 3;         // (the mask's bit for P5..P16, any of them)
    // (version 4) a SAMPLE region: where its END is in dec, the block registers it reads from outside (each sample copied
    // into S) and those it writes (each sample copied out of S). Its instructions' block operands point into S
    struct Region { size_t end = 0; uint8_t nin = 0, nout = 0; uint8_t in[NBUF] = {}, out[NBUF] = {}; };
    std::vector<Region> regs;
    alignas(64) double S[NBUF] = {};           // a region's registers, a sample of each: what it wrote last stays (its feedback)

    Prog pr;
    int renderLength = 0;
    double srate = 48000;
    alignas(64) double B[NBUF][CHUNK] = {};
    alignas(64) double K[NK] = {};
    Biquad Q[NBQ];
    Line L[NLINE];
    std::unique_ptr<Native> N[NNAT];
    std::unique_ptr<FrameMem, FrameFree> fm; // (49.6) its spectra and convolutions, made when it loads
    alignas(64) float nl[CHUNK] = {}, nr[CHUNK] = {};
    uint32_t salt = 0;
    int scaleMask = 0xFFF, scaleKey = 0;
    double gate = 1, vel = 1;
    std::vector<Dec> dec;          // the hoisted first (ncold of them), then the rest in order
    std::vector<double> opCache;   // out-of-line coefficient caches (CACHE_STRIDE doubles per stateful op)
    int ncold = 0;
    int nsuper = 0;
    int nsampleHoist = 0;
    uint16_t coldUsedMask = 0;     // OR of all dec[0..ncold-1].mask (skip dirty scan if 0)
    std::vector<float> ring;       // (BRING) the short line, nring of them in it, each at its own place
    int nring = 0;
    std::vector<Near> clean;       // (BCLEAN) each one's memory
    std::vector<Twice> ends;       // (BLADDER, BPOLES) each one's: its input and output at twice the rate
    std::vector<Corner> edges;     // (BVCO) each one's: what its last steps still have to add
    uint32_t ringAt[NRING] = {};
    uint8_t kw[NK] = {};           // the scalar registers it writes (kept finite), nkw of them
    int nkw = 0;
    uint16_t qused = 0;            // the biquads it runs
    bool coldK[NK] = {};           // (a hoisted instruction's result: gone to NaN and zeroed, it is worked out again)
    double seen[KIN + 3 + NKNOB - 4] = {}; // the inputs when the hoisted last ran (and the gate, the velocity, the track's note, P5..P16)
    bool fresh = true;             // (all of them to run)
    // (retune) what is on its way: an instruction's number (AT its place) or a scalar register (AT -1 less it)
    double juice = 0, push = 0, hertz = 48000; // (the samples a second)
    bool ownRate = false;              // (its rate is the samples a second: a track's program, not a voice's)
    struct Osc { double off = 0, y = 0, aim = 0, pace = 1; uint32_t s = 0; int left = 0, turn = 0; bool met = false; };
    double wander(Osc& o, int which, double hz, double pit, double& ph);
    static constexpr int NOSC = 24; // (the oscillators of a program that run free; one past them is perfect)
    Osc osc[NOSC];
    static constexpr int GLIDE_EVERY = 32, GLIDE_STEPS = 75, GLIDES = 96; // (50 ms at 48 kHz; more moved at once than GLIDES go at once)
    struct Glide { int at = 0; double from = 0, to = 0; bool now = false; };
    Glide gl[GLIDES], old[GLIDES];
    int glides = 0, gone = 0, wait = 0;
    void glideStep();
    void glideEnd();
    uint64_t refused = 0;          // (retune: the last program it was offered and could not take)
    int since = 0;                 // (the samples run since the registers were last looked at)
    bool hasOs = false;            // (a program with BUP: chunks of 32, so twice that fits a block register)
    int upShift = 0;               // (spec 74) its highest rate up, a power of two: chunks of CHUNK >> upShift
    uint32_t tick = 0;             // (spec 74) the samples run since reset, mod 8: where a rate down takes its samples
    int mlo = 0;                   // (spec 74) the samples this chunk at a rate down (BUP's, read inside and by BDOWN)
    bool inReg = false;            // (running a SAMPLE region's instructions: a sample at a time, whatever their rate)
    std::vector<double> rmem;      // (spec 74) the rates' half-band stages (13 numbers each, three) and a queue of 8, RMEM an instruction
    std::vector<uint32_t> rat;     //   each instruction's place in rmem
    bool live = false;             // (bound by bindLive: a sample a call, decoded for that)
    double cst[MAXLIVE] = {};      // (live) the numbers block registers would have been filled with, by place in the program
    uint16_t cmask[MAXLIVE] = {};  //   and what each follows
    const double zero = 0;
    float lvK[14] = {};            // (setLive)
    double lvBpm = 120, lvPos = 0, lvInc = 0;
    const float* lvSide = nullptr;
    bool lvOn = false, lvYZ = false;
    const float* side = nullptr;
    int trackNote = -1;
    bool running = true;
    TapGrSink* tapSink = nullptr;
    int tapOff = 0;
    void tapScalar(int sample);
    void tapTrigger(int sample, float v);
    float tapHitPrev = 0.f;
    // (49.4) the vector registers and the vector instructions' memory, made when a program that uses them loads
    std::vector<double> V, vst;
    std::vector<uint32_t> vat; // each instruction's place in vst
    std::vector<uint8_t> vn;   // each instruction's lanes
    double* vreg(int r, int lane) { return &V[size_t((r * NLANE + lane) * CHUNK)]; }
};

// 4-voice polyphonic SIMD execution: runs 4 LIVE voices sharing the same verified Prog (liveOk)
// in lockstep across 4-lane Simd.h d4 vectors with zero heap allocations on the audio thread.
class MachineQuad {
public:
    void reserveLive(double hz = 48000);
    bool bindLive(const Prog& p, double hz = 48000);
    void reset();
    void resetVoice(int v);
    void setRate(int v, double rate) { if (v >= 0 && v < 4) srate[v] = rate; }
    void setRates(const double r[4]) { for (int v = 0; v < 4; ++v) srate[v] = r[v]; }
    void setVoice(int v, uint32_t s) { if (v >= 0 && v < 4) salt[v] = s; }
    void setJuice(int v, double j, double hz, double hit = 1.0) {
        if (v >= 0 && v < 4) { juice[v] = j; hertz[v] = hz; push[v] = j * hit; }
    }
    void setScale(int mask, int key) { scaleMask = (mask & 0xFFF) ? (mask & 0xFFF) : 0xFFF; scaleKey = ((key % 12) + 12) % 12; }
    void setNote(int v, double g, double vl) { if (v >= 0 && v < 4) { gate[v] = g; vel[v] = vl; } }
    void setKnobs(const float (&p)[NKNOB]) {
        for (int v = 0; v < 4; ++v) std::memcpy(knobs[v], p, sizeof knobs[v]);
    }
    void setVoiceKnobs(int v, const float (&p)[NKNOB]) {
        if (v >= 0 && v < 4) std::memcpy(knobs[v], p, sizeof knobs[v]);
    }
    void setTrack(int note, bool run) { trackNote = note; running = run; }
    void run4v(const float* const inL[4], const float* const inR[4],
               float* const outL[4], float* const outR[4],
               int n, double bpm = 120.0, double pos16 = 0.0, double inc16 = 0.0,
               uint8_t activeMask = 0xF);
    void exec4(const float* const inL[4], const float* const inR[4],
               float* const outL[4], float* const outR[4],
               int n, double bpm = 120.0, double pos16 = 0.0, double inc16 = 0.0,
               uint8_t activeMask = 0xF) {
        run4v(inL, inR, outL, outR, n, bpm, pos16, inc16, activeMask);
    }
    bool ready() const { return pr.ok; }
    const Prog& prog() const { return pr; }
    double kLane(int v, int r) const { return K[r][v]; }
    double bLane(int v, int r, int s = 0) const { return B[r][s][v]; }

    float auxIn[4][8] = {};
    float auxOut[4][16] = {};

private:
    static constexpr uint16_t NO_CACHE = 0xFFFFu;
    static constexpr size_t CACHE_STRIDE = 7;
    struct Biquad4 {
        double b0[4] = { 1, 1, 1, 1 }, b1[4] = {}, b2[4] = {}, a1[4] = {}, a2[4] = {};
        double z1[2][4] = {}, z2[2][4] = {};
        void reset() {
            for (int v = 0; v < 4; ++v) { b0[v] = 1; b1[v] = b2[v] = a1[v] = a2[v] = 0; z1[0][v] = z1[1][v] = z2[0][v] = z2[1][v] = 0; }
        }
        void resetLane(int v) {
            b0[v] = 1; b1[v] = b2[v] = a1[v] = a2[v] = 0; z1[0][v] = z1[1][v] = z2[0][v] = z2[1][v] = 0;
        }
    };
    struct Osc { double off = 0, y = 0, aim = 0, pace = 1; uint32_t s = 0; int left = 0, turn = 0; bool met = false; };
    struct DecQ {
        uint8_t op = NOP, f = 0, os = 0, n = 0;
        uint16_t ci = NO_CACHE, insIdx = 0;
        double imm = 0;
    };
    void decode();
    double wander(Osc& o, int v, int which, double hz, double pit, double& ph);
    void runLaneOp(const DecQ& xi, const Ins& in, int m, int v, double bpm, double pos16, double inc16, int i0);

    Prog pr;
    std::vector<DecQ> dec;
    std::vector<double> opCache; // 4 * CACHE_STRIDE doubles per stateful op (lane-major: [ci + v * CACHE_STRIDE + j])
    std::vector<float> ring[4];
    std::vector<Near> clean[4];
    std::vector<Twice> ends[4];
    std::vector<Corner> edges[4];
    uint32_t ringAt[4][NRING] = {};
    int nring = 0;
    uint8_t kw[NK] = {};
    int nkw = 0;
    uint16_t qused = 0;

    alignas(64) double B[NBUF][2][4] = {};
    alignas(64) double K[NK][4] = {};
    Biquad4 Q[NBQ];
    double srate[4] = { 48000, 48000, 48000, 48000 };
    double gate[4] = { 1, 1, 1, 1 }, vel[4] = { 1, 1, 1, 1 };
    float knobs[4][NKNOB] = {};
    uint32_t salt[4] = {};
    double juice[4] = {}, push[4] = {}, hertz[4] = { 48000, 48000, 48000, 48000 };
    static constexpr int NOSC = 24;
    Osc osc[4][NOSC];
    int scaleMask = 0xFFF, scaleKey = 0;
    int trackNote = -1;
    bool running = true;
    int since = 0;
    uint32_t tick = 0;
    int renderLength = 1;
};

} // namespace mc
} // namespace s88
