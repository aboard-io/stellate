// THE FOURTH HAND's works (docs/FOURTH-HAND.md): what turns what, and what each arbor carries; and what the movement says of itself.
// The movement is Train.h, which nothing but the machine itself needs to know.
#pragma once
#include <cstdint>

namespace s88 {
namespace fourth {

constexpr int ARBORS = 40, DISCS = 1, PINS = 128, TONGUES = 49, CAMS = 8, FALLS = 16, BELLOWS = 2, REEDS = 4;
constexpr int DRUM = TONGUES;            // a lane past the tongues: a hammer's blow
constexpr double QUICK = 16;             // the most turns of an arbor for one of the first: a turn a sixteenth
constexpr int SEEN = 16;                 // times a release that the movement is kept for the picture

struct Pin { float turn = 0, high = 0.2f, len = 0.05f; int16_t lane = 0, id = 0; };       // len: how much of a turn, for another instrument. id: its place in the song's list
struct Disc { int arbor = -1, pins = 0; Pin pin[PINS]; };                                // pins by where they are
struct Fall { float turn = 0, high = 0.2f, len = 0.25f; int16_t id = 0; };               // len: how much of a turn a bellows is held up
// NAME: whose it is, so that it is known again when the plate is another (Train::graft)
struct Cam { int arbor = -1, falls = 0; float spring = 1; Fall fall[FALLS]; uint32_t name = 0; };
struct Bellow { int arbor = -1, falls = 0; Fall fall[FALLS]; uint32_t name = 0; };
struct Rod { int arbor = -1; float when = 0; };                                          // a pin off the middle, and the rod that it draws
enum LinkKind : uint8_t { NONE, TEETH, CHAIN, CROSS, ADDER, OVAL, CLUTCH };
// how an arbor is driven. In the order they are: a link's drivers come before what it drives
struct Link {
    LinkKind kind = NONE;
    int8_t a = -1, b = -1, to = -1;
    uint8_t slots = 4, hold = 1;         // a cross's arms, or the turns a clutch counts, and how many of them it holds
    float ra = 8, rb = 8, when = 0, ka = 0.5f, kb = 0.5f, lean = 0; // lean: how far an oval's axle is from its middle, 0 to 0.5
    float grip = 16;                     // a clutch: the most its faces pass on, force 8 mm out, when its spring has them shut
    double base = 0, stiff = 40, soft = 0.01; // base: what is driven, at the start, turns. stiff, soft: its teeth, force for a mm and for a mm/s
    double heart = 0, face = 0;          // a clutch that slips: how its heart piece draws, and its faces rub (or a star on its hub)
};
// what is driven by a way of its own, and not by a ratio
inline bool ways(LinkKind k) { return k == CROSS || k == OVAL || k == CLUTCH; }

struct Works {
    int arbors = 1, links = 0;
    float weighs[ARBORS] = {};           // each arbor's inertia, force mm s2
    uint32_t name[ARBORS] = {};
    Link link[ARBORS];
    Disc disc[DISCS];
    Cam cam[CAMS];
    Bellow bellow[BELLOWS];
    Rod rod;
    double gap = 0.04, stiff = 2;        // from the tongues to the disc; the comb's mounting, in tongues
    bool clamped = false;
    double pull = 1.6;                   // the weight's force, at the first wheel's rim
    double fly = 14, late = 0;           // how the flywheel swings, rad/s; how late every second release is, in releases
    double wheel = 0.002;                // the flywheel's mass at that rim
    // made of the above by plan(), off the audio thread
    double rate[ARBORS] = {};            // turns of each arbor for one of the first, over a long time
    int8_t from[ARBORS] = {};            // what drives it, or -1
    bool even[ARBORS] = {};              // it turns evenly: no cross, oval or clutch before it
    double loss = 0, whole = 0, rubs = 0, early = 0; // the escapement's damping; the train's mass at the rim, and its friction there; releases it goes before the song, for its flywheel
    static constexpr int WAVE = 100;     // points in two releases
    float way[WAVE + 1] = {}, speed[WAVE + 1] = {}; // the first wheel with no load, against an even one: releases, and mm/s
    void plan();
};

// LIFTED: the comb took the tongue off its pin. RATTLE: the hammer's bounce. BREATH, SHUT: a bellows is up, and down.
// OVER: a pin's or a hammer's note has lasted as long as it is written, for an instrument that holds it. SLIP, GRIPS: a clutch's faces
// rub, and hold (WHEEL: the arbor it drives. HOW: how much faster the one is than the other, turns for one of the first; how much was rubbed away)
enum Kind : uint8_t { TOUCH, LIFTED, PLUCK, MISS, STRIKE, RATTLE, BREATH, SHUT, OVER, SLIP, GRIPS };
struct Event {
    double at = 0;                       // releases from the start of the song
    double meant = 0;                    // where it stands on an even wheel
    float how = 0;                       // PLUCK: mm. MISS: mm it was short by. STRIKE, RATTLE: mm/s. BREATH: 0 to 1
    float spot = 0;                      // STRIKE: where the head lands, -1 to 1 of its play
    uint32_t key = 0;                    // PLUCK, STRIKE, BREATH: what the OVER or the SHUT that ends it has too
    uint32_t dice = 0;                   // the same one every time the song is there
    int16_t pin = 0, lane = 0;           // its place in the song's list; the tongue
    uint8_t wheel = 0;                   // which disc, cam or bellows
    Kind kind = PLUCK;
};
// 65536ths of a turn; thousandths of a mm, of a release; a bellows' height, thousandths
struct Frame { uint16_t turn[ARBORS] = {}; int16_t comb = 0, shaft = 0, hammer[CAMS] = {}, air[BELLOWS] = {}; };
constexpr int PARTS = 2 + CAMS + BELLOWS; // what a frame has beside its turns, in that order
inline int16_t partOf(const Frame& f, int k) { return k == 0 ? f.comb : k == 1 ? f.shaft : k < 2 + CAMS ? f.hammer[k - 2] : f.air[k - 2 - CAMS]; }

} // namespace fourth
} // namespace s88
