#pragma once
#include "Fx.h"
#include "FxPack.h"
#include "Model.h"
#include "Tempo.h"
#include <cstdint>
#include <vector>

namespace s88 {

/**
 * Render the LAUGH TRACK insert and shape the room tail for VERBLAB.
 *
 * See section 37.1 for the audience controls. Call prepare() before audio
 * starts. A fixed seed and timing give the same voices on each playback.
 */
class Doomed {
public:
    static constexpr int TAPS = 16, LAUGHERS = 16;
    void prepare(double sr, std::vector<int16_t>* ring);
    void reset();
    /** Add the audience in place while smoothing the wet gain toward wetTarget. */
    void process(int type, const float* p, float* L, float* R, int n, const FxCtx& c, float wetTarget, float& wet);
    /** Detect note attacks in xl and xr and swell the room output in yl and yr. */
    void swell(const float* p, const float* xl, const float* xr, float* yl, float* yr, int n);
    /** Return the number of active audience voices. */
    int laughing() const;
    float swellGain() const { return swG; }
    struct Tap { double d = 0; float g = 0, side = 0; };

private:
    void laugh(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet);
    void spawn(int count, uint32_t seed);
    double sr = 48000;
    float wk = 0;
    uint64_t t = 0; // samples since reset (what decides when the clock is not running)
    std::vector<int16_t>* ring = nullptr;
    size_t rW = 0;
    float tG[TAPS] = {}, tPrev[TAPS] = {}, tLp[TAPS][2] = {};
    TempoStand stand;   // (both: the tempo their taps stand at)
    int perm[6] = { 0, 1, 2, 3, 4, 5 };
    long epoch = -1;
    DelayLine wMid;
    Biquad wHp;
    float wHz = -1, wKa = -1; // (what it did last: -1, nothing yet)
    // LAUGH TRACK: the audience, the bar it last thought about, the track's level (the drops)
    struct Laugher { bool on = false; double at = 0, f0 = 200, rate = 5, ph = 0; int syl = 6; float amp = 0, pan = 0.5f; uint32_t rs = 1; Svf f1, f2; };
    Laugher crowd[LAUGHERS];
    long lastBar = -1;
    float lEnv = 0;
    double quietS = 0;
    double vPh = 0, vFl = 0, vWander = 0, vWanderTo = 0, vTick = 0;
    float vTickEnv = 0, vDrop = 1, vSign = 1;
    double vDropLeft = 0;
    Biquad vLp;
    float vHz = -1;
    uint32_t vRs = 0x2545F491u;
    // SHOEBOX: the track's level, fast and slow, the note's, the hall's, the swell's clock and gain
    float sFast = 0, sSlow = 0, sNote = 0, sWet = 0, swG = 1;
    double swT = 1e9;
    bool sArmed = true;
};

} // namespace s88
