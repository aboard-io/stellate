// A clip fitted to the song (docs/machine/recording.md 44.9): warp markers, transposition apart from time, reversed, and
// five ways of reading a take at another speed. A clip with none of this and a 16-bit take never comes here: Audio.cpp's
// renderClip plays it as it always has. No allocation in renderWarp (the audio thread).
#pragma once
#include "Take.h"
#include <memory>
#include <utility>
#include <vector>

namespace s88 {
class Json;
struct Clip;
struct TempoClock;

enum WarpMode {
    WM_AUTO,    // TONES
    WM_BEATS,   // slices from attack to attack, each at its own speed: what is between them repeats or is cut short
    WM_TONES,   // overlapping pieces, each lined up with the one before (WSOLA): one voice or instrument
    WM_TEXTURE, // grains, scattered a little: pads and noise
    WM_FULL,    // a phase vocoder, its phases locked to their peaks and begun again at each attack: full mixes
    WM_REPITCH, // as tape: the pitch goes with the speed
    WM_COUNT
};
extern const char* const WARP_MODES[WM_COUNT]; // "AUTO" .. "REPITCH"

struct WarpRt; // (what a stretched clip remembers between blocks)
// a track's clips' memories: as many as sound at once in a crossfade of two, and two to spare
struct WarpPool { WarpPool(); ~WarpPool(); static constexpr int count = 4; std::unique_ptr<WarpRt> rt[count]; uint64_t clock = 0; };

struct ClipWarp {
    // ---- as the song says (warpFromJson)
    int mode = WM_AUTO, rev = 0, curve = 0;            // curve: the fades: 0 smooth (sin squared), 1 equal power, 2 straight
    float semi = 0, grain = 100, flux = 25;            // semitones; a TEXTURE grain's ms, and how far it strays (% of a grain)
    std::vector<std::pair<double, double>> marks;      // (frame of the take, sixteenths from any origin), in order
    std::vector<double> hits;                          // the take's attacks (frames), in order
    // ---- worked out for its take (resolveWarp). v: frames from where a pass begins, as it is played (reversed: from its
    // end). q: how far into the pass the song is, in sixteenths, or in seconds for a clip that keeps its own speed
    struct Point { double v, q; };
    bool freeRun = false, even = true;                 // even: one speed from end to end
    double v1 = 0, q1 = 0, pitch = 1;                  // a pass's length in each; the transposition as a ratio
    std::vector<Point> map, segs;                      // v against q; where each attack is
    std::shared_ptr<WarpPool> pool;
};

// a clip's warp from its JSON: mode, rev, curve, semi, cents, grain, flux, marks [[frame, sixteenths]], hits [frame]; null when it has none of them
std::shared_ptr<const ClipWarp> warpFromJson(const Json& c);
// c.warp worked out for c's take (a take in floating point always has one)
void resolveWarp(Clip& c);
double warpSteps(const Clip& c, double secPerStep); // the clip's length on the song, in sixteenths
// as renderClip
void renderWarp(const Clip& c, double s0, double ds, int n, double sr, double secPerStep, float* L, float* R, const TempoClock* bend);
bool warpNeedsPool(const Clip& c);

} // namespace s88
