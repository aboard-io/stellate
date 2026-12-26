// DSP-88 TRANSITION (docs/STELLATE88.md section 12; the code keeps its old name, REMIX): the master's (or one track's)
// performance remixer, replacing the old STUTTER. It keeps a rolling few bars of its source (RemixRing). Pressed (quant END), it is
// a transition: it arms for the end of the scene playing (`endAt16`, the engine's Engine::sceneEnd16), starts
// `length` (1/4 bar .. 8 bars) before it and runs until it, fading out over the 3 ms before it so the next scene
// starts clean; with less than the length left it starts at once. Held (or with a grid `quant`) it starts on the next
// grid point and runs for its length or while held, handing back on the grid with a 3 ms crossfade. Every mode is
// tempo-synced; the random ones are deterministic per `seed`.
//   STUTTER      the last slice repeated: 1/4 -> 1/8 -> 1/16 -> 1/32 over the length (SHRINK), or a fixed size
//   SLOWDOWN     a tape stop over the length (curve LIN: the speed falls in a line; EXP: the pitch falls away fast)
//   SPEED UP     a tape start from stopped, arriving back in time with the live signal at the end
//   HALF TIME    each bar's first half at half speed (an octave down);  DOUBLE TIME: each beat's last beat twice
//   REVERSE      the last bar (the last beat when shorter than a bar) backwards
//   SHUFFLE      the last bar's 1/16s (or 1/8s: slice 1/8) in a seeded order
//   SCRATCH      the playhead pushed back and forth over the last beat, an eighth a stroke
//   GATE         a seeded 16-step pattern of mutes on the live signal
//   BUILD        retriggers accelerating toward the end with a rising high-pass and level: a snare-roll riser
//   ECHO OUT     a throw: the dry cut, the echoes (a dotted 1/8) carry on and fade
//   FILTER DROP  a resonant low-pass swept down and back up over the length
//   PICKUP       the bar's last 1/16 caught and echoed a 1/16 apart, each echo softer and darker, over the length;
//                then play comes back on the grid (Paul's)
//   AUTO         a chain of the above by seed, a bar (or a beat) each, ending on a fill
//   CHOPPER      the whole mix cut into pieces on the grid (slice 1/4 .. 1/32; SHRINK: 1/16), each piece by seed played
//                live, cut out, repeated, reversed or an octave up or down, some cut short; a new rhythm every bar;
//                `amount` from a few cuts (0) to shredded (1)
//   SPLICER      the first bar recorded as it plays, cut into eighths (slice 1/8) or sixteenths on the grid (each cut
//                moved onto a transient within 3 ms of it), then played back rearranged the bar after: an `edit` from
//                REMIX_EDITS, or RANDOM by seed (a new edit each bar). Held, each bar plays the bar before it spliced.
// The rings are lent (Engine::eachPart); process() does not allocate.
#pragma once
#include "Insert.h"
#include "TxProgram.h"
#include <cstdint>
#include <vector>

namespace s88 {

enum RemixMode { RM_STUTTER, RM_SLOWDOWN, RM_SPEEDUP, RM_HALF, RM_DOUBLE, RM_REVERSE, RM_SHUFFLE, RM_SCRATCH, RM_GATE, RM_BUILD,
                 RM_ECHOOUT, RM_FILTERDROP, RM_PICKUP, RM_AUTO, RM_CHOPPER, RM_SPLICER, RM_DRY = -2, RM_REST = -3 };
#include "Transitions.inc"
constexpr int numRemixLen = 6, numRemixQuant = 5, numRemixSlice = 5, numRemixCurve = 2, numRemixEdit = 6;
extern const char* const REMIX_LENGTHS[numRemixLen]; // 1/4 BAR, 1/2 BAR, 1 BAR, 2 BARS, 4 BARS, 8 BARS
extern const double REMIX_LEN16[numRemixLen];       // the same in sixteenths
extern const char* const REMIX_QUANTS[numRemixQuant]; // NOW, 1/16, BEAT, BAR, END (a transition: until the scene's end)
constexpr int RQ_END = 4;
extern const char* const REMIX_SLICES[numRemixSlice]; // SHRINK, 1/4, 1/8, 1/16, 1/32
extern const char* const REMIX_CURVES[numRemixCurve]; // LIN, EXP
extern const char* const REMIX_EDITS[numRemixEdit];   // SPLICER: RANDOM, SWAP 2+4, KICK PUSH, LAST BEAT, HALF REVERSE, ONE TWICE
// SPLICER's edits, in sixteenths: the slice each slot plays, and the slots played backwards (bit j). Eighths: slot j
// plays SPLICE_EDITS[e][2j] / 2.
struct SpliceEdit { int8_t src[16]; uint16_t rev; };
extern const SpliceEdit SPLICE_EDITS[numRemixEdit]; // [0], RANDOM, unused
int remixIndex(const char* const* names, int n, const std::string& s, int fallback);
int remixModeIndex(const std::string& s, int fallback); // (an older song's AUTO REMIX is AUTO)

struct RemixOpts {
    TxProgram program;
    bool preview = false;
    const TxProgram& score() const { return program.count ? program : TX_PROGRAMS[mode]; }
    int mode = RM_STUTTER, length = 2, quant = 2, target = -1, slice = 0, curve = 1, hold = 0, edit = 0;
    float mix = 1, amount = 0.5f; // amount: CHOPPER's, 0..1
    uint32_t seed = 1;
    double duration16 = 0; // placed transitions may span any whole number of beats
    double endAt16 = -1; // quant END: the scene's end on the transport (-1: none, stopped; then the next bar)
};

struct RemixStatus {
    bool preview = false;
    int state = 0;        // 0 idle, 1 armed (waiting for the grid), 2 running, 3 handing back
    int mode = -1;        // the mode sounding (AUTO: the one it picked now)
    int target = -1;      // -1 the master, else the track
    float progress = 0;   // 0..1 through the length (held: through the bar)
    bool transition = false; // it ends with the scene (quant END)
    double startIn = 0, left = 0; // sixteenths until it starts (armed), until it ends (running, not held)
};

// What a remix plays from: the source's last bars, and the echo's line. As long as the song wants at its slowest
// tempo (Remix::frames).
struct RemixRing {
    explicit RemixRing(size_t frames, size_t echoFrames) { for (auto& b : buf) b.assign(frames, 0.f); for (auto& e : echo) e.assign(echoFrames, 0.f); }
    std::vector<float> buf[2], echo[2];
};

class Remix {
public:
    void prepare(double sr);
    static size_t frames(double longest16, double slowestBpm, double sr);
    static size_t echoFrames(double slowestBpm, double sr);
    void lend(RemixRing* to); // (the audio thread) what the one before had is carried over; none: the source as it is
    const RemixRing* lent() const { return ring_; }
    void leaveSection(); // discard a scheduled transition when the playhead jumps
    void trigger(const RemixOpts& o); // quant END: a transition to endAt16; else starts at the next grid point (or now, NOW)
    void release();                   // a held remix ends at the next grid point
    void stop();                      // ends now (with the crossfade)
    void setMix(float m) { opts.mix = clampf(m, 0, 1); }
    // the source: -1 the master, else a track; while idle it follows the song's choice (and keeps its ring filled)
    int source() const { return opts.target; }
    void setSource(int t) { if (state == 0 && !pendingStart) opts.target = t; }
    // the source in place: L and R are captured, then replaced by the remix while it runs
    void process(float* L, float* R, int n, const Clock& clk);
    RemixStatus status() const { return st; }
    bool active() const { return state != 0 || pendingStart; }

private:
    struct Chunk { bool sequence = false; int pad = 0; double start16 = 0, len16 = 16, curve16 = 16; int mode = 0; double anchor = 0, read = 0, turn16 = 16; }; // turn16: what of curve16 a SLOWDOWN or SPEEDUP takes
    void startChunk(double start16, int k, double s16);
    double where(double e16, double s16, float& seam) const; // the read position of the reading modes
    float ring(int c, double pos) const; // absolute sample position, Hermite
    double sr = 48000;
    RemixRing* ring_ = nullptr;
    int64_t wTotal = 0, wEnd = 0; // the source's frames so far; the last one in the ring, and one
    double keep = 1e300;          // where what the chunk reads over and over begins: the ring is not written over it
    RemixOpts opts, pendingOpts;
    int state = 0;
    double startAt = 0, endAt = 1e300, runLen16 = 16;
    bool pendingStart = false, pendingRelease = false, pendingStop = false, restart = false;
    bool trans = false; // the one armed or running is a transition (it ends with the scene, fading out before it)
    RemixStatus st;
    Chunk ch;
    int chunkIdx = 0, lastAutoMode = -1;
    double quick = 1; // a bar too long for the ring: the remix goes 2, 4, 8.. times as fast as the song, in step with it (set as it starts)
    double g = 0, fadeStep = 0; // the crossfade into and out of the remix (linear, 3 ms)
    // per mode
    int perm[16] = {};
    uint32_t gateBits = 0xFFFF;
    float gateEnv = 1;
    float svf[2][2] = {}; // ic1, ic2 per channel (BUILD's high-pass, FILTER DROP's low-pass)
    float fa1 = 0, fa2 = 0, fa3 = 0, fk = 1;
    int coefN = 0;
    size_t ew = 0;
    float echoLp[2] = {};
    float pickLp[2] = {}; // PICKUP's darkening
    // CHOPPER: the piece sounding (its index from the start) and its neighbours' kinds, for the seams
    struct Piece { int kind = 0; float duty = 1; };
    Piece piece(int64_t g, int perBar) const;
    int64_t chopG = -1;
    Piece chopCur, chopPrev, chopNext;
    float chopper(int c, double e16, double s16, float dry);
    // SPLICER: the bar playing (from the start), the source bar's start in the ring, its cuts, the arrangement
    void spliceBar(int bar, double barStart, double s16);
    float splicer(int c, double e16, double s16, float dry) const;
    int splBar = -1, splN = 16;
    double splStart = 0, splSrc = 0;
    double splCut[17] = {};
    int8_t splSlot[16] = {};
    uint16_t splRev = 0;
};

} // namespace s88
