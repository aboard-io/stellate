// THE STAGE (docs/BANDSTAND.md): the strips of a mix stand at places in front of a listener, and the places are heard. Two
// things: a StageSource for each strip that stands there, and one StageRoom behind them all.
//
// A source is a point with a little width. Its left-right is the strip's PAN and its near-far the strip's DEPTH, both on a
// floor of so many metres (StageSpace). What is worked out from the two:
//   - distance: softer, a little less than as 1 / r, against a player a quarter of the way in; the treble that air takes; its width narrower
//   - direction: the bass a little and the treble much softer at the far ear, and the bass later there. The lateness is a
//     difference of phase between two all-pass filters, one an ear: the ears' true 0.55 ms under 500 Hz, never past 81
//     degrees, nothing at the top. So the two sides can be added to one, and nothing is lost by more than 3 dB. Two delays
//     would comb it
//   - time: whoever stands further back is a little late, a third of what it would be. Walking there bends the pitch
//   - the walls: one echo each from the left, the right and the back, as late, soft and dull as its way and the wall make it
// The further back, the more it gives the room too, which answers after the way to a wall and back.
//
// Nothing jumps. Places are smoothed over 15 ms, every gain goes in a line over 16 samples, and a delay glides no faster
// than SLIDE, a third of a semitone. At rest a delay is a whole number of samples: no interpolation, nothing dulled.
#pragma once
#include "Model.h"
#include "Reverb.h"
#include <vector>

namespace s88 {

// Evaluate a voice's 3D Spatial LFO offset in Stage coordinates (pan -100..100, height -100..100, depth 0..100).
void spaceLfoAt(const SpaceLfo& lfo, double beats, double seconds, float& dx, float& dy, float& dz);

// the floor in metres, and the walls, from the settings as they are this moment
struct StageSpace {
    static constexpr float C = 343;
    float deep = 7.5f, wide = 10.5f, front = 5, par = 7; // par: the distance that is as loud as it was
    float walls = 0.4f, mix = 1, echo = 0.5f, dull = 0.3f, send = 0.2f, rt60 = 0.8f, gain = 1;
    void set(float size, float walls, float ear, float mix, float level, double sr, float aspect = 50.f);
};

class StageSource {
    friend struct SpaceTest;
public:
    void prepare(double sr);
    void reset();
    // made while a song sounds: it has what goes through it from now on, so it steps up from the plain sound and does not begin at its place
    void join();
    // L and R put at PAN (-100..100), DEPTH (0 front .. 100 back), and HEIGHT (-100 floor .. 100 overhead; 0 ear level),
    // or left as they are (on: false; it goes from one to the other in 20 ms).
    void process(const StageSpace& S, float pan, float depth, bool on, float* L, float* R, float* feed, int n, int late = 0, float height = 0.f);
    // the feed into the room, through the fader
    void give(const float* feed, float gain, float* roomL, float* roomR, int n);
    bool sleeping() const { return asleep; }
    bool standing() const { return blend > 0; }
    static constexpr float SLIDE = 0.02f, TIME = 0.35f; // samples a sample; how much of the true lateness

private:
    static constexpr int STEP = 16, WALLS = 3, GAINS = 24;
    enum { G_LL, G_LH, G_RL, G_RH, G_SL, G_SR, G_AIR, G_AP0, G_APL, G_APR, G_FEED, G_W0, G_W1 = G_W0 + 2, G_W2 = G_W1 + 2, G_WALLK = G_W2 + 2, G_BLEND, G_ELEV, G_ND, G_USED };
    static_assert(G_USED <= GAINS);
    struct Bq { float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
        float run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; } };
    void aim(const StageSpace& S, float pan, float depth, float height);
    double sr = 48000;
    std::vector<float> mid, side; // powers of two; the walls hear the middle alone
    int w = 0, quiet = 0;
    float opened = 1; // (stepping up as it plays: what goes into the lines opens first, and once it has come through the place is heard)
    bool fresh = true, asleep = true;
    float px = 0, py = 0, pz = 0, blend = 0, kPos = 0.02f, kLag = 0.006f, kSplit = 0.12f, kWarm = 0.04f, kAirShelf = 0.35f;
    float now[GAINS] = {}, to[GAINS] = {};
    float lag[1 + WALLS] = {}, lagTo[1 + WALLS] = {}; // the direct way's and each wall's, in samples
    struct { float space[10] = {}, x = 1e9f, y = 0, z = 0; } was; // what `to` was worked out from
    float airM = 0, airS = 0, low = 0, ap[3][2] = {}, wall[2] = {}, dir = 0, side0 = 0, gain = -1;
    Bq ntL, ntR;
    float ntW = -1, ntTargetW = 0, elLow[2] = {}, elHi[2] = {};
};

// what is behind them all: one feedback network, with what every source gives it
class StageRoom {
public:
    StageSpace space;
    std::vector<float> in; // L and R, a block each
    explicit StageRoom(double sr, int block) { prepare(sr, block); }
    void prepare(double sr, int block);
    void reset();
    void restart(); // at PLAY: its drift where a new one starts, so a song replays the same; the tail rings on
    // the settings as they are this block, before the sources; and, after them, the room into L and R
    void begin(const float set[5], int n, float aspect = 50.f);
    void finish(float* L, float* R, int n);

private:
    Reverb verb;
    std::vector<float> out;
    double sr = 48000;
    int block = 0, quiet = 0, roomAt = 0;
    float now[6] = { 0, 0, 0, 0, 0, 50.f }, rt = 0, hf = 0;
    std::vector<float> ahead[2]; // what waits to go into it
    int w = 0;
    float lag = 0, lagTo = 0, tone[2][3] = {}, kLow = 0, kHigh = 1;
    bool fresh = true;
};

// the drums of a kit, each at a place of its own (made for a kit that has one with a place)
struct StagePads {
    std::vector<StageSource> at;
    std::vector<float> feed; // what they give the room together, before the kit's fader: L and R, a block each
    float gain = -1;
    void give(float target, float* roomL, float* roomR, int n, double sr);
};

// The two renderers write the same timeline. Only the track advances the
// sources. Keep the last positions while a live edit removes the split.
struct StageVoices : StagePads {
    std::array<VoicePlace, maxVoicePlaces> places {};
    std::vector<float> input, plain, weight;
    int block = 0, warm = 0, pending = 0; // samples to fill the direct path, then to drain a delayed send
    float blend = 0;
    bool active = false;
    void prepare(double rate, int size, int count);
    void reset();
    void begin(const Track& tr, bool on, bool together, bool live, double rate, int n);
    float* slot(int index) { return input.data() + 2 * block * (index % int(at.size())); }
    bool render(const StageSpace& space, double beats, double sec, float* l, float* r, float* scratch, int start, int end);
};

} // namespace s88
