// DSP-88: the three effect slots every track sends to (the master is Master.h).
// Native equivalents of the WebAudio graphs in engine.js's buildFx(). All memory is
// allocated in prepare(); process() does not allocate. The engine makes a slot for the one program its song has there
// (only): a hall has no echo's three seconds of line.
#pragma once
#include "Shaper.h"
#include "Model.h"
#include <algorithm>
#include <memory>
#include <vector>

namespace s88 {

struct Biquad {
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1[2] = { 0, 0 }, z2[2] = { 0, 0 };
    void lowpass(double hz, double q, double sr);
    void allpass(double hz, double q, double sr);
    void highpass(double hz, double q, double sr);
    void coefs(const Biquad& o) { b0 = o.b0; b1 = o.b1; b2 = o.b2; a1 = o.a1; a2 = o.a2; } // another's coefficients, its own state
    void reset() { z1[0] = z1[1] = z2[0] = z2[1] = 0; }
    void settle() { for (double* z : { z1, z2 }) for (int c = 0; c < 2; ++c) if (z[c] < 1e-30 && z[c] > -1e-30) z[c] = 0; } // (once a block: a tail that has died is nothing. A browser has no switch for the smallest numbers)
    float run(float x, int c) {
        const double y = b0 * x + z1[c];
        z1[c] = b1 * x - a1 * y + z2[c];
        z2[c] = b2 * x - a2 * y;
        return float(y);
    }
};

struct DelayLine {
    std::vector<float> buf;
    size_t w = 0;
    void init(size_t n) { buf.assign(n + 4, 0.f); w = 0; }
    void clear() { std::fill(buf.begin(), buf.end(), 0.f); }
    void free() { std::vector<float>().swap(buf); w = 0; }
    void push(float x) { buf[w] = x; if (++w == buf.size()) w = 0; }
    float at(size_t d) const { // d whole samples ago (1 .. size - 2), 1 = the last sample pushed
        const size_t n = buf.size();
        return buf[w >= d ? w - d : w + n - d];
    }
    float tap(double d) const { // d samples ago (fractional), 1 = the last sample pushed
        const size_t n = buf.size();
        d = d < 1 ? 1 : d > double(n - 2) ? double(n - 2) : d;
        const size_t i = size_t(d);
        const float fr = float(d - double(i));
        size_t ia = w + n - i; // in [2, 2n): one subtraction, no division (the reverbs read 20 taps a sample)
        if (ia >= n) ia -= n;
        const size_t ib = ia == 0 ? n - 1 : ia - 1;
        const float a = buf[ia], b = buf[ib];
        return a + (b - a) * fr;
    }
    // a tap that stands still for a block, its place worked out once
    struct Still { size_t i = 1; float fr = 0; };
    Still still(double d) const {
        const size_t n = buf.size();
        d = d < 1 ? 1 : d > double(n - 2) ? double(n - 2) : d;
        const size_t i = size_t(d);
        return { i, float(d - double(i)) };
    }
    float tap(const Still& t) const {
        const size_t n = buf.size();
        const size_t ia = w >= t.i ? w - t.i : w + n - t.i, ib = ia == 0 ? n - 1 : ia - 1;
        const float a = buf[ia], b = buf[ib];
        return a + (b - a) * t.fr;
    }
};

class Reverb; // (Reverb.h)
class Spring; class Harmonizer; class Rotary; class Space; class Resonator; struct FxCtx; // the effects pack (FxPack.h)
class Echo;
class Reverse;

class FxSlotProc {
public:
    FxSlotProc();
    ~FxSlotProc();
    static constexpr int ALL = -1;
    void prepare(double sr, int only = ALL); // only: the one program it will run (another passes nothing)
    int madeFor() const { return only; }
    // called every block; cheap when nothing changed
    void set(const FxSlot& slot, double bpm);
    void setClock(double pos16, double inc16) { clkPos = pos16; clkInc = inc16; } // musical time, for synced rates
    void setCtx(const FxCtx* c) { ctx = c; } // the song as it plays (the pack's programs: its key, its chord), or nullptr
    void process(const float* inL, const float* inR, float* outL, float* outR, int n);
    void reset();
    bool sleeping() const { return asleep; } // asleep on silence (Fx.cpp process)
    void restart(); // at PLAY: its oscillators where a new slot's start, so a song replays the same (its tails ring on)
    static bool sleepOn;                      // (tests: off, to compare)

private:
    double lfoInc(double freeHz, int k); // per sample; synced: locked to the clock (and phase set from it)
    void ensemble(const float* inL, const float* inR, float* outL, float* outR, int n);
    void run(const float* inL, const float* inR, float* outL, float* outR, int n); // the program, awake
    double holds() const; // samples a sound can be inside with nothing heard (the echoes, REVERSE)
    bool asleep = false;
    double quietN = 0;
    int sleptType = -1;
    double clkPos = 0, clkInc = 0;
    // HALL PLATE ROOM GATED SHIMMER are Reverb, ECHO PING-PONG TAPE ECHO are Echo (Reverb.cpp)
    std::unique_ptr<Reverb> verb;
    std::unique_ptr<Echo> echo;
    std::unique_ptr<Reverse> rvs; // REVERSE (Reverb.cpp)
    // the effects pack's send programs (FxPack.h): their parameters as the slot has them (raw: a list's index)
    std::unique_ptr<Spring> spring;
    std::unique_ptr<Harmonizer> harm;
    std::unique_ptr<Rotary> rotary;
    std::unique_ptr<Space> dim;
    std::unique_ptr<Resonator> reso;
    bool has(int type) const; // it was made with what the program needs
    float raw[4] = { 50, 50, 50, 50 };
    const FxCtx* ctx = nullptr;

    double sr = 48000;
    int type = FX_OFF, only = ALL;
    float p[4] = { 0.5f, 0.5f, 0.5f, 0.5f };
    double bpm = 120;
    int sync = 0, div = 0;
    bool dirty = true;

    // chorus, flanger
    DelayLine dl[2], ens[2];
    Biquad lp2, tone;
    Near bend[2]; // the DRIVE's curve, half a sample late: a send always stands beside its own dry sound
    double lfo[3] = { 0, 0, 0 };
    double ensSlow = 0, ensFast = 0; // ENSEMBLE: its two oscillators' phases (the voices are offsets of them)
    // phaser
    Biquad aps[10];
    float was[4] = { 0.5f, 0.5f, 0.5f, 0.5f };   // p as the last block left it: a setting turned goes on from there, sample by sample
    int phOld = 0, phNow = 0; float phIn = 1;    // the PHASER's stages before the knob moved, those now, and how far in they are
    float phFb[2] = { 0, 0 };
    // crusher
    float hold[2] = { 0, 0 };
    int holdN = 0;
};

} // namespace s88
