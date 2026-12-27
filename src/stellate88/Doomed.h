// DSP-88: the effects that were obviously bad in retrospect (docs/STELLATE88.md 37.1; roadmap "The doomed workstation").
// Kept because they are funny, and now and then right.
//   PING-PONG II  the ping-pong, improved: BOUNCE (each repeat sooner than the last, as a dropped ball settles, into a
//                 buzz roll), CLICK (each repeat clickier: its attack sharper, its bits fewer) or TABLE TENNIS (now and
//                 then the ball misses the table, or hits the net)                                      the ring
//   MAIL ECHO     an echo lost in the mail: six repeats in time, come back in the wrong order          the ring
//   WIDER         wider than the room: the mid moved into the side, so it vanishes on a mono cable feed; MONO proves it
//   SPONSOR DUCK  the music ducks every few bars for an announcement that never comes
//   LAUGH TRACK   a studio audience, on the downbeats or on the drops
//   VHS           a video cassette's sound: tracking wobble, head-switch ticks, a dropout now and then  the ring
//   SHOEBOX       a cathedral in a shoebox: a small ROOM whose tail swells louder than the note (the room is the send's;
//                 the swell is here)
// AUTO-TALENT (pitch correction to the station's key) is the HARMONIZER's shifter (FxPack.cpp, Harmonizer::autoTalent).
// The ring is the insert's own (the CHOPPER's): without it (a pad's strip) the ring's three pass the track dry. Memory is
// allocated in prepare(); process() does not allocate. Nothing here draws a random number but from the seed.
#pragma once
#include "Fx.h"
#include "FxPack.h"
#include "Model.h"
#include "Tempo.h"
#include <cstdint>
#include <vector>

namespace s88 {

class Doomed {
public:
    static constexpr int TAPS = 16, LAUGHERS = 16;
    void prepare(double sr, std::vector<int16_t>* ring);
    void reset();
    // in place: the effect against the track by MIX (wet glides to wetTarget)
    void process(int type, const float* p, float* L, float* R, int n, const FxCtx& c, float wetTarget, float& wet);
    // SHOEBOX: the room's output (yl, yr) swelled after each note of the track (xl, xr)
    void swell(const float* p, const float* xl, const float* xr, float* yl, float* yr, int n);
    // (for the tests)
    float duckGain() const { return dkG; }
    int laughing() const;
    float swellGain() const { return swG; }
    struct Tap { double d = 0; float g = 0, side = 0; };
    int taps(int type, const float* p, double bpm, Tap* out) const; // PING-PONG II's and MAIL ECHO's taps now

private:
    void pingpong(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void mail(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void wider(const float* p, float* L, float* R, int n, float wt, float& wet);
    void sponsor(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void laugh(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void vhs(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void spawn(int count, uint32_t seed);
    double sr = 48000;
    float wk = 0;
    uint64_t t = 0; // samples since reset (what decides when the clock is not running)
    std::vector<int16_t>* ring = nullptr;
    size_t rW = 0;
    // PING-PONG II, MAIL ECHO: each tap's gain now (glided), its last input (CLICK), its low-pass (the net, the post)
    float tG[TAPS] = {}, tPrev[TAPS] = {}, tLp[TAPS][2] = {};
    TempoStand stand;   // (both: the tempo their taps stand at)
    int perm[6] = { 0, 1, 2, 3, 4, 5 };
    long epoch = -1;
    // WIDER: the mid, late (the fake side), its high-pass
    DelayLine wMid;
    Biquad wHp;
    float wHz = -1, wKa = -1, wKb = 0; // (what it did last: -1, nothing yet)
    double wD = 0;
    // SPONSOR DUCK
    float dkG = 1;
    // LAUGH TRACK: the audience, the bar it last thought about, the track's level (the drops)
    struct Laugher { bool on = false; double at = 0, f0 = 200, rate = 5, ph = 0; int syl = 6; float amp = 0, pan = 0.5f; uint32_t rs = 1; Svf f1, f2; };
    Laugher crowd[LAUGHERS];
    long lastBar = -1;
    float lEnv = 0;
    double quietS = 0;
    // VHS: the tracking's wander, the head switch's clock, a dropout
    double vPh = 0, vFl = 0, vWander = 0, vWanderTo = 0, vTick = 0;
    float vTickEnv = 0, vDrop = 1, vSign = 1;
    double vDropLeft = 0;
    Biquad vLp;
    float vHz = -1, vTr = -1; // (vTr: TRACKING as the last block left it)
    uint32_t vRs = 0x2545F491u;
    // SHOEBOX: the track's level, fast and slow, the note's, the hall's, the swell's clock and gain
    float sFast = 0, sSlow = 0, sNote = 0, sWet = 0, swG = 1;
    double swT = 1e9;
    bool sArmed = true;
};

} // namespace s88
