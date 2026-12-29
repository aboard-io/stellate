// The clips of an AUDIO track, played (docs/machine/recording.md 44.9): on the song's bars or at their own speed, trimmed, looped,
// faded, reversed, transposed, and fitted to the tempo by markers in one of five ways. No allocation in renderClip (the
// audio thread).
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
    WM_BEATS,   // slices from attack to attack, each at its own speed: what is between them repeats or is cut short
    WM_TONES,   // overlapping pieces, each lined up with the one before (WSOLA): one voice or instrument
    WM_TEXTURE, // grains, scattered a little: pads and noise
    WM_FULL,    // a phase vocoder, its phases locked to their peaks and begun again at each attack: full mixes
    WM_REPITCH, // as tape: the pitch goes with the speed
    WM_COUNT
};
extern const char* const WARP_MODES[WM_COUNT]; // "BEATS" .. "REPITCH"

struct WarpRt; // (what a stretched clip remembers between blocks)
// a track's clips' memories: as many as sound at once in a crossfade of two, and two to spare
// (the FULL mode's spectra are most of it, half a megabyte in all at 48 kHz: only for a track that has such a clip)
struct WarpPool {
    WarpPool();
    ~WarpPool();
    void full(double rate);
    static constexpr int count = 4;
    std::unique_ptr<WarpRt> rt[count];
    uint64_t clock = 0;
    int N = 0;              // the size of the spectra (0: none)
    std::vector<int> media; // the takes it was made for
};

struct ClipWarp {
    // ---- as the song says (warpFromJson)
    int mode = WM_FULL, rev = 0, curve = 0;            // curve: the fades: 0 smooth (sin squared), 1 equal power, 2 straight
    bool joinedIn = false, joinedOut = false, keep = false;
    int seam = 0, phase = -1;
    struct Tempo { double at, seconds, speed; };
    std::shared_ptr<const std::vector<Tempo>> tempo;
    double seconds(double at) const;
    std::vector<std::pair<double,double>> gainEnv;
    double curveIn = 0, curveOut = 0;
    std::vector<long> cuts; // internal edit boundaries in the source recording
    double envelope = 1;
    float semis = 0, grain = 100, flux = 25;            // semitones; a TEXTURE grain's ms, and how far it strays (% of a grain)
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

// a clip's warp from its JSON: mode, rev, curve, pitch (semitones), grain, flux, marks [[frame, sixteenths]], hits [frame]
std::shared_ptr<const ClipWarp> warpFromJson(const Json& c);
// c.warp worked out for c's take (null: it has none, or there is nothing of it to play)
void resolveWarp(Clip& c);
double clipSteps(const Clip& c, double secPerStep); // the clip's length on the song, in sixteenths (free: at secPerStep)
// clip c over n output samples at sample rate sr, from song position s0 (sixteenths from the song's first bar) advancing ds
// a sample; secPerStep: a sixteenth's seconds now (a free clip's speed). Adds into L and R. Sample-exact on the grid: a clip
// at a sixteenth starts on the sample the song reaches it, its first frame. bend: the song's tempo curve, its places the
// song's (null: a steady tempo, ds and secPerStep say it)
void renderClip(const Clip& c, double s0, double ds, int n, double sr, double secPerStep, float* L, float* R, const TempoClock* bend = nullptr, bool stepped = false);
bool warpNeedsPool(const Clip& c);
// p made right for a track's clips, off the audio thread: kept while a take it was made for is still there, so an edit as it plays
// goes on from where it was; another song's is let go, and none is kept for a track that needs none
void warpPoolFor(std::shared_ptr<WarpPool>& p, const std::vector<Clip>& clips, double rate);
// the frames of its take that it reads while the song goes from s0 to s1 (StudioStreams.cpp)
struct TakeSpan { const Take* take; long a, b; };
struct ClipPlan { std::vector<std::pair<int, Clip>> clips; int loop[2] = { 0, 0 }; }; // (a song's clips of the long takes, by track; the bars it goes round)
void clipReach(const Clip& c, double s0, double s1, double secPerStep, std::vector<TakeSpan>& out);

} // namespace s88
