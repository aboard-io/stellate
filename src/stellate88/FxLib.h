// The DSP-88's library inserts (docs/STELLATE88.md section 71): eight programs rebuilt from published methods, each an
// insert type of its own after MULTIMODE (Model.h INS_HALL16 .. INS_GRANULAR), each a NATIVE block in DESIGN.
//
//   HALL 16     a 16-line feedback delay network: a Hadamard matrix, every read modulated, a decay time for each of
//               three bands (two first-order splits in each line set its low, mid and high gains from the times)
//   TANK        a figure-eight plate: four input diffusers, two cross-coupled halves (a modulated allpass, a delay, a
//               damping low-pass, a decay allpass, a delay), seven output taps a side (the 1997 effect-design tutorial)
//   CLOUD       a diffusing delay: a long line in a loop through four modulated allpasses a side, damped, cross-fed
//   MULTIBAND   three bands on 4th-order Linkwitz-Riley crossovers (the low band through the upper crossover's
//               allpass, so the bands sum flat), a compressor on each, stereo-linked
//   LIMITER     a look-ahead brickwall limiter: the gain each peak needs, its sliding minimum over the look-ahead,
//               smoothed by a box of the same length (so the gain is down before the peak), a release; the dry delayed
//   FREQ SHIFT  a Hilbert pair (two chains of seven first-order allpasses, 90 degrees apart from 15 Hz to 20 kHz)
//               turned by a quadrature carrier: every partial moved by the same number of hertz (single sideband)
//   DIODE CLIP  a wave-digital diode clipper (a source resistance, a capacitor, an antiparallel diode pair solved in
//               closed form through the omega function), at twice the rate
//   GRANULAR    the track's last four seconds scattered as grains (GrainFx.cpp): position, size, density, pitch,
//               spread, feedback, and a freeze that keeps what it has; it reads seven of the slot's settings
//   POST OFFICE every note a letter: weighed, sorted, delivered late (PostOffice.h); seven settings
//   AMP         a guitar amplifier and its cabinet (AmpFx.cpp): two triodes, the tone stack, a push-pull pair on a
//               supply that sags, a loudspeaker in its box; it reads six of the slot's settings
//
// Each is made when a song first asks for it (InsertProc::provisionLib, off the audio thread). Memory in prepare();
// process() does not allocate. Maths through s88m:: (native and wasm alike).
#pragma once
#include "Fx.h"
#include "FxPack.h"
#include "Model.h"
#include <memory>

namespace s88 {
struct TapGrSink;
namespace post { struct Report; }
namespace fxl {

// the types of this library: INS_HALL16 .. INS_POST, FURNACE, MORTAR, SAWMILL and CAMSHAFT
inline bool isLib(int t) { return (t >= INS_HALL16 && t <= INS_POST) || t == INS_FURNACE || t == INS_MORTAR || t == INS_SAWMILL || t == INS_CAMSHAFT || isLab(t); }
constexpr int COUNT = INS_POST - INS_HALL16 + 5 + (INS_COUNT-INS_FUZZLAB);
inline int place(int t) { return isLab(t) ? COUNT - (INS_COUNT-t) : t >= INS_FURNACE && t <= INS_CAMSHAFT ? INS_POST-INS_HALL16+1+(t-INS_FURNACE) : t - INS_HALL16; } // (where one is kept)

struct Fx {
    virtual ~Fx() = default;
    virtual void prepare(double sr) = 0;
    virtual void reset() = 0;
    // p: the slot's settings (0..100, a list's place): four, but a GRANULAR's seven, an AMP's six; the wet into yl, yr. xl, xr the track: an effect with a
    // look-ahead (LIMITER) delays it in place, so MIX lines up
    virtual void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) = 0;
    // the sound in, as late as the wet is, when the wet is late (it runs a curve: Shaper.h); a channel of up to 256
    // Per-sample offset from a local wave, in Mix units (0..1).
    virtual const float* mixOffset() const { return nullptr; }
    virtual const float* lateDry(int) const { return nullptr; }
    // (a POST OFFICE: what a hand does there, on the audio thread; and what its page draws)
    virtual void act(int /*what*/, int /*a*/, int /*b*/) {}
    virtual const post::Report* report() const { return nullptr; }
    // what its picture shows of the sound, 16 numbers at most (FURNACE: Furnace.h, METERS); how many
    virtual int meters(float*) const { return 0; }
    // is there more to come of it, however long it has been silent
    virtual bool waiting() const { return false; }
    // more memory where the slot's own settings ask for it (CAMSHAFT: a lane that has steps): off the audio thread, taken up on it
    virtual void reclaim() {} // control thread
    virtual void receive() {} // sound thread
    virtual void provision(const InsertSlot&) {}
    virtual bool provided(const InsertSlot&) const { return true; }
    // it was not run for a while (its MIX at 0): nothing that rang then may come back
    virtual void missed() {}
    // optional live tap sink (nullptr when unwatched)
    virtual void setTapSink(TapGrSink* /*sink*/, int /*sampleOff*/ = 0) {}
};
std::unique_ptr<Fx> makeGranular();     // (GrainFx.cpp)
std::unique_ptr<Fx> makeAmp();          // (AmpFx.cpp)
std::unique_ptr<Fx> makePost();         // (PostOffice.cpp)
std::unique_ptr<Fx> makeFurnace();      // (Furnace.cpp)
std::unique_ptr<Fx> makeMortar();       // (Mortar.cpp)
std::unique_ptr<Fx> makeSawmill();      // (Sawmill.cpp)
std::unique_ptr<Fx> makeLab(int type);
std::unique_ptr<Fx> makeCamshaft();     // (Camshaft.cpp)
std::unique_ptr<Fx> make(int insType); // nullptr for a type not of this library

// ---- for the tests: the parameters in their units
float hall16Time(float p);      // DECAY: the mid band's RT60, s (0.3 .. 30)
float hall16Mult(float p, int band); // LOW (band 0): x0.25 .. x4 of the mid's; HIGH (band 2): x0.05 .. x1
float limiterCeilingDb(float p); // -24 .. 0 dB
int limiterLook(float p, double sr); // the look-ahead, samples
double granularBack(float p, double sr);  // GRANULAR's POSITION: how far back, samples (0 .. 3 s)
double granularSize(float p, double sr);  // SIZE: a grain's length, samples (10 .. 600 ms)
double granularRate(float p);             // DENSITY: grains a second (1 .. 200)
float shiftHz(float p);          // FREQ SHIFT's SHIFT: -2047 .. +2047 Hz (50: none)
// the omega function (y + log y = x), to about 2e-6 relative
float omega(float x);

} // namespace fxl
} // namespace s88
