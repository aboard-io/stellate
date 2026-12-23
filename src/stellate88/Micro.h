// The microcode's machine: a program loaded and running (its instructions and the verifier: MicroProg.h).
#pragma once
#include "MicroProg.h"
#include "Ring.h"
#include "Shaper.h"
#include "MicroFrame.h"
#include "Fx.h"
#include <cmath>
#include <cstring>
#include <memory>
#include <vector>

namespace s88 {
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

// a program loaded and running: its registers and memory, made in load() (never in run())
class Machine {
public:
    bool load(const Prog& p, double sr); // a verified program; false (and silent) otherwise
    void prepare(double sr);             // the lines remade at a new rate, the state reset
    void reset();
    // one block: in and out may be the same buffers. p: the slot's sixteen knobs (0..100). pos16, inc16: the song's clock.
    void run(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16);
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
    void reserveLive() { ring.assign(size_t(RING), 0.f); clean.assign(size_t(NCLEAN), Near()); ends.assign(size_t(NCLEAN), Twice()); edges.assign(size_t(NCLEAN), Corner()); pr.code.reserve(MAXLIVE); pr.tables.reserve(NTAB); dec.reserve(MAXLIVE); }
    bool bindLive(const Prog& p) {
        if (!liveOk(p) || p.code.size() > pr.code.capacity()) { pr.ok = false; dec.clear(); return false; }
        if (pr.ok && live && pr.hash == p.hash && pr.code.size() == p.code.size()) { reset(); return true; } // (the same program again: decoded already)
        glides = 0;
        pr.code.assign(p.code.begin(), p.code.end());
        std::memcpy(pr.init, p.init, sizeof pr.init);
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

private:
    // (the executor's speed: docs/STELLATE88.md 49.5) a program decoded when it loads: each instruction's operands made
    // pointers into the machine's own registers, and the scalars that follow only the inputs (the knobs, the rate, the
    // key) and constants hoisted out of the program, run at a chunk's start only when what they follow has moved
    struct Dec {
        uint8_t op = NOP, f = 0;
        uint8_t os = 0;             // (between BUP and BDOWN: its rate, 1 + BUP's imm; 0 at the song's)
        uint8_t n = 0;              // (a vector instruction) its lanes; p its memory in vst
        uint16_t mask = 0;          // (hoisted) the inputs it follows: a bit each of K0..K7, the gate, the velocity, the track's note, P5..P16 (one); ONCE
        double srScale = 1.0;       // (cached from os: 1, 2, 4, 8, 0.5, 0.25 — avoids branching in exec)
        const Ins* in = nullptr;    // the instruction as written
        double* d = nullptr;        // its block register (a block instruction)
        const double* a = nullptr;  // its block operands
        const double* b = nullptr;
        const double* ka = nullptr; // its scalar operands (a zero when it has none)
        const double* kb = nullptr;
        double* kd = nullptr;       // its scalar result (a scalar instruction)
        double* k = nullptr;        // the scalar registers it keeps (THE RACKS' run from K b; BPHASE's, BLAG's)
        double* x[3] = {};          // the other block registers its immediate names; a native block's second pair
        void* p = nullptr;          // its biquad, line or native block
        double imm = 0;
        double c[8] = {};           // what it worked out last (a filter's coefficients, 2^pitch), and from what: kept from call to call
    };
    void decode();
    template <int M> void exec(Dec* from, Dec* to, int m, double bpm, double pos, double inc16, int i0);
    static constexpr uint16_t ONCE = 1u << 15; // (a constant: worked out once, when the program starts)
    static constexpr int KX = KIN + 3;         // (the mask's bit for P5..P16, any of them)
    // (version 4) a SAMPLE region: where its END is in dec, the block registers it reads from outside (each sample copied
    // into S) and those it writes (each sample copied out of S). Its instructions' block operands point into S
    struct Region { size_t end = 0; uint8_t nin = 0, nout = 0; uint8_t in[NBUF] = {}, out[NBUF] = {}; };
    std::vector<Region> regs;
    double S[NBUF] = {};           // a region's registers, a sample of each: what it wrote last stays (its feedback)

    Prog pr;
    int renderLength = 0;
    double srate = 48000;
    double B[NBUF][CHUNK] = {};
    double K[NK] = {};
    Biquad Q[NBQ];
    Line L[NLINE];
    std::unique_ptr<Native> N[NNAT];
    std::unique_ptr<FrameMem, FrameFree> fm; // (49.6) its spectra and convolutions, made when it loads
    float nl[CHUNK] = {}, nr[CHUNK] = {};
    uint32_t salt = 0;
    int scaleMask = 0xFFF, scaleKey = 0;
    double gate = 1, vel = 1;
    std::vector<Dec> dec;          // the hoisted first (ncold of them), then the rest in order
    int ncold = 0;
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
    double juice = 0, push = 0, hertz = 48000;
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
    // (49.4) the vector registers and the vector instructions' memory, made when a program that uses them loads
    std::vector<double> V, vst;
    std::vector<uint32_t> vat; // each instruction's place in vst
    std::vector<uint8_t> vn;   // each instruction's lanes
    double* vreg(int r, int lane) { return &V[size_t((r * NLANE + lane) * CHUNK)]; }
};

} // namespace mc
} // namespace s88
