// THE SINGER's net (docs/SINGER.md, "In the engine"): what is sung, to 5 ms frames. tools/sing/learned/net.py is its
// trainer's side, and tools/sing/engine/card.py writes the card read here.
//
// Convolutions only. A frame at the end hears the sounds of the 30 frames before it and after it, no further, so each
// layer keeps its last frames and works out one more when it is asked. step() is one layer of one frame, the unit of
// work: the caller spreads the units evenly over the samples. Whole-number sums (RowMat), the same on every machine.
#pragma once
#include "PlayerNet.h"
#include "SingerPlan.h"
#include "SingerList.h"
#include <memory>

namespace s88 {
namespace singer {

constexpr int BINS = 64, BANDS = 20, WIDTH = 160, BLOCKS = 7, KERNEL = 5, CURVES = 5, HIDDEN = 16;
constexpr int MOVES = 6, MANNERS = 3, WAYS = MOVES + MANNERS;
int opened(int sound);                      // the more open vowel that a close one goes to when it is held, or -1
constexpr int SHAPES = 12, KEYS = SHAPES + 3;
constexpr int NUMBERS = 21, AROUND = 5, NAMED = 32;
constexpr int INPUTS = AROUND * NAMED + NUMBERS + WAYS;
constexpr int REACH = 30;                   // frames either side of one that it hears
constexpr int APART[BLOCKS] = { 1, 2, 4, 1, 2, 4, 1 }; // the blocks' dilations
constexpr int GOAL = 64;                    // frames worked out ahead of the one that sounds: with fewer, where the voice
                                            // of a long consonant begins is judged before its end is known
// How far layer k must be ahead of the end for the layers after it: begin, the blocks, the end
constexpr int aheadOf(int k) {
    int far = 0;
    for (int b = BLOCKS - 1; b >= std::max(0, k); --b) far += KERNEL / 2 * APART[b];
    return far;
}

// Enough to finish the last frame after a song releases its card.
struct Pulse {
    float swell[2][BANDS] = {};            // breath modulation in each band, cosine and sine components
};
// Everything learned for one singer, packed by tools/sing/engine/card.py.
struct Card : Pulse {
    Who who = SOPRANO;
    float throat = 1, opens = 0, home = 0, spread = 0;
    uint8_t vowel = AA;
    std::array<float, BINS> warp {};
    float much = 0, slow = 0;               // how far her movements and her manner wander
    float gain = 0;                         // dB: to the level the other instruments have
    float lowest = 0, highest = 0, most = 0;
    std::vector<float> sound, stress, part; // the names' places: 24, 4 and 4 numbers each
    pnet::RowMat begin, turn, out;
    // Some ranges use the same convolutions with different vowel and pitch data.
    struct Layers { pnet::RowMat hear[BLOCKS], say[BLOCKS]; };
    std::shared_ptr<const Layers> layers;
    std::vector<float> beginB, hearB[BLOCKS], sayB[BLOCKS], turnB, outB;
    std::vector<float> envMean, envSpread, noiseMean, noiseSpread;
    std::vector<float> pitchA, pitchAB, pitchB, pitchBB;
    float manner[MANNERS] = {};
    std::vector<float> force;               // dB: what a step of effort does to each level and band
    float stronger = 1;                     // the sign of an effort that is more, on this card's own axis
    Habits habits;
    // what she does with a vowel as she climbs (tools/sing/learned/height.py): dB for each of KEYS sounds, twelve vowels and
    // the nasals, at so many pitches a tone apart, and the shape of each vowel, by which a frame is known. `much`: how far she
    // goes that way, 0 to 1
    struct High {
        float from = 262, alike = 3.5f, much = 1; // Hz; dB
        int steps = 0;
        std::vector<float> shapes, table;   // SHAPES * BINS, KEYS * steps * BINS
    } high;
    std::vector<float> intake;              // dB: a breath before each vowel, in each band
    // what a living singer adds (SingerLife.h): cents, dB and seconds, and the shape of a breath she takes
    struct Life {
        float quick = 0, slow = 0;          // the pitch: a stray soon forgotten, and one that lasts
        float sway = 0, spent = 0, airy = 0, dip = 0; // the level: any time, at a phrase's end, its breath there, at its start
        float rest = 1, inhale = 0;         // a rest this long has a breath in it, no longer than that
        float rate = 0, depth = 0, grows = 1, grown = 1; // a vibrato's cycles, as shares; what it begins at, and until when
        float beat = 0, furthest = 0, pace = 0, consonant = 0; // how far off the beat; how much a consonant's length differs
        float taken = 0;                    // dB: how loud a breath is when the plan does not say
        float flicker[BINS] = {};
    } life;
    bool load(const uint8_t* data, size_t size);
    bool sane() const;                      // every number is one, and one that can be
    static bool is(const uint8_t* data, size_t size);
};
void prepareNet();                          // what is worked out once: before any sound, and not on the audio thread
// The shelf keeps weak references. Loading and acquiring a song's cards happen off the audio thread.
std::shared_ptr<const Card> card(Who who);
std::shared_ptr<const Card> loadCard(const uint8_t* data, size_t size, int expected = -1);

// What the net is told of a frame: tools/sing/learned/sheet.py, line for line
// opens: how far a close vowel that is held goes toward an open one (0..1), as singers let it
void told(const Planner& plan, const Card& card, int frame, int& near, float* x, float opens = 0);

// Her small movements: a slow unsteady walk for each way she moves. The same for a seed, wherever it is begun
class Walk {
public:
    void reset(uint32_t seed);
    void at(int frame, const Card& c, float* moves, float* manner);
private:
    static constexpr int KEPT = GOAL + 2 * (REACH + 6) + 8, SOFT = 6;
    void grow(int to);
    std::array<std::array<float, WAYS>, KEPT> raw;
    uint32_t seed = 1;
    int made = 0;
};

// Where each layer keeps its frames: those that may be asked for again after a change, and no more
struct Rooms {
    int ahead[BLOCKS + 2] = {}, keeps[BLOCKS + 1] = {}, at[BLOCKS + 2] = {};
    constexpr Rooms() {
        for (int k = 0; k <= BLOCKS; ++k) { ahead[k] = aheadOf(k); keeps[k] = GOAL + 2 * ahead[k] + 2; at[k + 1] = at[k] + keeps[k]; }
    }
};
constexpr Rooms ROOMS {};

class Net {
public:
    struct Told { virtual ~Told() = default; virtual void input(int frame, float* x) = 0; };
    void reset();
    int done() const { return next[BLOCKS + 1]; }     // frames that are ready, from the start
    int wants(int k) const { return next[k]; }
    // one layer of one frame, on the way to frame `goal`. False when there is nothing left to do
    bool step(const Card& c, Told& t, int goal);
    // what is told of `frame` and after it has changed; frames before `keep` are not wanted again
    void again(int frame, int keep);
    // A frame that is ready: env and noise, both in the net's own units. They are kept for as long as one of a group may
    // be behind, and how sure the net is that the voice is on for longer
    const float* frame(int j) const { return &made[size_t(j % FRAMES) * SHOWN]; }
    float sure(int j) const { return voice[size_t(j % SURE)]; }
    static constexpr int SHOWN = BINS + BANDS, SIZE = SHOWN + 1, SURE = GOAL + 112, FRAMES = GOAL + 24;
private:
    int16_t* layer(int k, int j) { return &x[size_t(ROOMS.at[k] + j % ROOMS.keeps[k]) * WIDTH]; }
    int next[BLOCKS + 2] = {};              // each layer's next frame: begin, the blocks, the end
    std::array<int16_t, size_t(ROOMS.at[BLOCKS + 1]) * WIDTH> x;
    std::array<float, size_t(FRAMES) * SHOWN> made;
    std::array<float, SURE> voice;
};

// The pitch's own say: dB to add to each level and band
void pitched(const Card& c, float f0, float* env, float* noise);

} // namespace singer
} // namespace s88
