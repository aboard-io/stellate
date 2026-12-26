// THE FOURTH HAND's works (docs/FOURTH-HAND.md): what turns what, and what each arbor carries; and what the movement says of itself.
// The movement is Train.h, which nothing but the machine itself needs to know.
#pragma once
#include <cstdint>

namespace s88 {
namespace fourth {

constexpr int ARBORS = 20, DISCS = 4, PINS = 48, TONGUES = 25, CAMS = 4, FALLS = 8, STAIRS = 8;
constexpr int DRUM = TONGUES;            // a lane past the tongues: a hammer's blow
constexpr int SEEN = 16;                 // times a release that the movement is kept for the picture

struct Pin { float turn = 0, high = 0.2f; int16_t lane = 0, id = 0; };                    // id: its place in the song's list
struct Disc { int arbor = -1, pins = 0; Pin pin[PINS]; };                                // pins by where they are
struct Fall { float turn = 0, high = 0.2f; int16_t id = 0; };
struct Cam { int arbor = -1, falls = 0; float spring = 1; Fall fall[FALLS]; };
struct Snail { int arbor = -1, stairs = 0; float start = 0; int8_t stair[STAIRS] = {}; };
enum LinkKind : uint8_t { NONE, TEETH, CHAIN, CROSS, ADDER };
// how an arbor is driven. In the order they are: a link's drivers come before what it drives
struct Link { LinkKind kind = NONE; int8_t a = -1, b = -1, to = -1; uint8_t slots = 4; float ra = 8, rb = 8, when = 0, ka = 0.5f, kb = 0.5f; double base = 0, stiff = 40, soft = 0.01; }; // base: the star's place at the start, turns. stiff, soft: its teeth, force for a mm and for a mm/s

struct Works {
    int arbors = 1, links = 0;
    float weighs[ARBORS] = {};           // each arbor's inertia, force mm s2
    Link link[ARBORS];
    Disc disc[DISCS];
    Cam cam[CAMS];
    Snail snail;
    double gap = 0.04, stiff = 2;        // from the tongues to the disc; the combs' mounting, in tongues
    bool clamped = false;
    double pull = 1.6;                   // the weight's force, at the first wheel's rim
    double fly = 14, late = 0;           // how the flywheel swings, rad/s; how late every second release is, in releases
    double wheel = 0.002;                // the flywheel's mass at that rim
    // made of the above by plan(), off the audio thread
    double rate[ARBORS] = {};            // turns of each arbor for one of the first, over a long time
    bool even[ARBORS] = {};              // it turns evenly: no cross before it
    double loss = 0, whole = 0, rubs = 0, early = 0; // the escapement's damping; the train's mass at the rim, and its friction there; releases it goes before the song, for its flywheel
    static constexpr int WAVE = 100;     // points in two releases
    float way[WAVE + 1] = {}, speed[WAVE + 1] = {}; // the first wheel with no load, against an even one: releases, and mm/s
    void plan();
};

enum Kind : uint8_t { TOUCH, LIFTED, PLUCK, MISS, STRIKE, RATTLE }; // LIFTED: the comb took the tongue off its pin. RATTLE: the hammer's bounce
struct Event {
    double at = 0;                       // releases from the start of the song
    double meant = 0;                    // where it stands on an even wheel
    float how = 0;                       // PLUCK: mm. MISS: mm it was short by. STRIKE, RATTLE: mm/s
    uint32_t dice = 0;                   // the same one every time the song is there
    int16_t pin = 0, lane = 0;           // its place in the song's list; the tongue
    uint8_t wheel = 0;                   // which disc, or which cam
    Kind kind = PLUCK;
};
struct Frame { uint16_t turn[ARBORS] = {}; int16_t comb = 0, shaft = 0, hammer[CAMS] = {}; int8_t slid = 0; }; // 65536ths of a turn; thousandths of a mm, of a release

} // namespace fourth
} // namespace s88
