// THE RABBITS' WALKS on the Tape Mountain (docs/TAPE-MOUNTAIN.md): where each one stands, at any sample, and with it the
// loudspeaker or the microphone on its cart, or the wheel it holds the tape at. A walk is a list of places with their times,
// found by the commands (ui/os/core/tape-walk.js) and kept in the song; what is here follows it, and nothing else does.
//   An order at a bar is a function of the song's place alone. One given by hand is walked at once, from where it stands,
// and the next time the song is played it is done already: where it was sent is where it is. A round (there and back) goes with
// the song's place, and on by itself while the song is stopped.
// Everything is worked out every `grid` samples, whatever the block. No allocation, no locks. Pure: tests/s88tapewalk.cpp.
#pragma once
#include "TapeAir.h"
#include <cstdint>
#include <memory>
#include <vector>

namespace s88 {

constexpr int walkRabbits = 8, walkThings = 48, walkHeads = 4;
constexpr int walkMics = airSpeakers, walkWheels = walkMics + airMics, walkFree = walkWheels + walkThings, walkSlots = walkFree + walkRabbits;

struct WalkSpot { float x = 0, y = 0, turn = 0; }; // centimetres; turn in degrees from x towards y
struct WalkLeg {
    int slot = -1;            // who: a speaker, a microphone, a wheel or a rabbit (walkMics.. above)
    double at = -1;           // the sixteenth of the song it sets off at; under 0: by hand
    double beat = 0.125;      // the seconds of a sixteenth when it was ordered: the walk keeps to the song
    double lead = 0, loop = 0; // a round: how long until it begins, and how long it is (0: there and no farther)
    int64_t n = 0;            // the order's own number
    std::vector<float> rows;  // t, x, y, turn: seconds from its start
    std::vector<float> heads; // for each row, how far each head stands from its place, as a part of the loop
};
struct WalkSet {
    uint32_t serial = 0;      // which one this is: every one made is another
    bool hilly = false;
    double x = 0, y = 0, h = 0, w = 1, seed = 0; // the mountain
    WalkSpot home[walkSlots];
    bool there[walkSlots] = {};
    std::vector<WalkLeg> legs;
    double ground(double px, double py) const; // (ui/os/core/tape-ground.js, line for line)
    double over(const double a[3], const double b[3]) const;
};

class TapeWalk {
public:
    static constexpr int grid = 64;
    static constexpr double speakerHigh = 52, micHigh = 46; // (ui/os/app/tape-mountain.js HIGH)
    void prepare(double sr);
    // one block: the song's place at its start in sixteenths (it stands still while stopped), samples a sixteenth
    void begin(const WalkSet* set, bool playing, double p0, double sps, int n, bool turning);
    void end(); // (after the block)
    // where one stands at sample i of the block
    WalkSpot place(int slot, int i) const;
    bool walks(int slot) const { return slot >= 0 && slot < walkSlots && used[slot]; }
    // sample i is one of those everything is worked out at
    bool due(int i) const { return (count + uint32_t(i)) % grid == 0; }
    uint32_t samples() const { return count; }
    void resetGrid() { count = 0; }
    bool airs() const { return airy; }
    bool wheels() const { return rolls; }
    // the speakers and microphones where they are now, and whether one has been put somewhere else at once
    bool stand(int i, const AirSettings& s, AirSpeaker* speakers, AirMic* mics);
    void headsAt(int i, float* shift) const; // how far the wheels' walks move each head
    uint32_t doing(int slot) const { return used[slot] ? moving[slot] : 0; } // 1 it is not at home, 2 it walks
    WalkSpot now(int slot) const { return last[slot]; }

private:
    struct Live { int64_t n = 0; double t = 0, p = 0; bool on = false; } live[walkSlots]; // an order by hand, being walked
    int64_t seen[walkSlots] = {};
    const WalkSet* set = nullptr;
    uint32_t was = 0;
    bool used[walkSlots] = {}, known[walkSlots] = {};
    uint32_t moving[walkSlots] = {};
    WalkSpot last[walkSlots];
    bool airy = false, rolls = false, playing = false, wasPlaying = false, turning = false, first = true, fresh = true;
    double sr = 48000, sps = 1, p0 = 0, clock = 0, time = 0, pEnd = 0;
    int n = 0;
    uint32_t count = 0;
    WalkSpot stood[airSpeakers + airMics];
    bool stoodOk = false;
    float overs[airSpeakers][airMics] = {};
    int turnOf = 0;
    const WalkLeg* legOf(int slot, int i, double& t) const;
};

} // namespace s88
