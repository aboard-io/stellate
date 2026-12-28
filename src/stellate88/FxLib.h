// Shared processing interface for the labs, experiments and grain engine.
// Each is made when a song first asks for it (InsertProc::provisionLib, off the audio thread). Memory in prepare();
// process() does not allocate. Maths through s88m:: (native and wasm alike).
#pragma once
#include "Fx.h"
#include "FxPack.h"
#include "Model.h"
#include <memory>

namespace s88 {
struct TapGrSink;
namespace fxl {

// Library storage packs the two contiguous groups of inserts together.
constexpr int COUNT = INS_COUNT - INS_FUZZLAB;
inline bool isLib(int t) { return isLab(t); }
inline int place(int t) { return t - INS_FUZZLAB; }
struct Fx;
std::unique_ptr<Fx> space(bool hall);

struct Fx {
    virtual ~Fx() = default;
    virtual void prepare(double sr) = 0;
    virtual void reset() = 0;
    // The host supplies settings, inputs and space for both wet channels.
    virtual void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) = 0;
    // the sound in, as late as the wet is, when the wet is late (it runs a curve: Shaper.h); a channel of up to 256
    // Per-sample offset from a local wave, in Mix units (0..1).
    virtual const float* mixOffset() const { return nullptr; }
    virtual const float* lateDry(int) const { return nullptr; }
    // what its picture shows of the sound, 16 numbers at most (FURNACE: Furnace.h, METERS); how many
    virtual void effective(float*,int) const {}
    virtual int meters(float*) const { return 0; }
    // is there more to come of it, however long it has been silent
    virtual bool waiting() const { return false; }
    // Provision on the control thread and receive on the sound thread.
    virtual void reclaim() {} // control thread
    virtual void receive() {} // sound thread
    virtual void provision(const InsertSlot&) {}
    virtual bool provided(const InsertSlot&) const { return true; }
    // it was not run for a while (its MIX at 0): nothing that rang then may come back
    virtual void missed() {}
    // optional live tap sink (nullptr when unwatched)
    virtual float reduction() const { return 0; }
    virtual void setTapSink(TapGrSink* /*sink*/, int /*sampleOff*/ = 0) {}
};
std::unique_ptr<Fx> makeGranular();     // (GrainFx.cpp)
std::unique_ptr<Fx> makeLab(int type);
std::unique_ptr<Fx> make(int insType); // nullptr for a type not of this library

// ---- for the tests: the parameters in their units
float hall16Time(float p);      // DECAY: the mid band's RT60, s (0.3 .. 30)
float hall16Mult(float p, int band); // LOW (band 0): x0.25 .. x4 of the mid's; HIGH (band 2): x0.05 .. x1
double granularBack(float p, double sr);  // GRANULAR's POSITION: how far back, samples (0 .. 3 s)
double granularSize(float p, double sr);  // SIZE: a grain's length, samples (10 .. 600 ms)
double granularRate(float p);             // DENSITY: grains a second (1 .. 200)
// the omega function (y + log y = x), to about 2e-6 relative

} // namespace fxl
} // namespace s88
