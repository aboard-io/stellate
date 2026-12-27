// THE FOURTH HAND (docs/FOURTH-HAND.md): a clockwork that plays. Its works are
// fourth/Works.h, its movement fourth/Train.h, its steel, board, drums, metal
// and reeds fourth/Steel.h. It lives in an insert as the Drone Lab does: a USER insert whose slot holds `fourth`, the machine as text:
// not the plate a person sees, but what turns what (ui/os/core/fourth-plate.js finds that from where the gears are). While the song
// plays and the track holds its lowest notes (under 12), the train goes with the song's own place. Any other note plucks a tongue.
//
// A box, a hammer or a bellows may play another track instead (Spec, `to`). A note for another track has to be known before that
// track's voices are made, and an insert comes after them. So the engine moves the works first (ahead), presses what falls in the
// block on its own sample, and process() then sounds that same movement.
#pragma once
#include "fourth/Works.h"
#include <atomic>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
struct FxCtx;
struct Clock;

namespace fourth {

struct Spec {
    Works works;
    enum Lock : uint8_t { FREE, SCALE, CHORD };
    Lock lock = FREE;                        // where the pins' notes are drawn to, as each lets go
    int low = 48, to = -1;                   // the comb's lowest key, a tongue for each from there; the track it plays, or -1
    // what a hammer falls on. From HAT on it is metal
    enum Anvil : uint8_t { SKIN, SNARE, BELL, BLOCK, COWBELL, HAT, OPENHAT, CRASH, RIDE, TAMBOURINE };
    struct { Anvil what = SKIN; float hz = 62, pad = 0.2f; int to = -1, note = 48; bool drum = false; } anvil[CAMS]; // drum: NOTE is a pad, not a key
    struct { int to = -1, low = 48, voices = 3; } bellow[BELLOWS];
    float felt = 0;                          // 0 off the steel, 1 pressed on it
    float board = 0.5f;                      // how much of the sound is the wood's
    float level = 1;
    uint32_t serial = 0;                     // (each one read is another)
};
std::shared_ptr<const Spec> read(const std::string& text); // (never null)

struct Report {
    static constexpr int FRAMES = 12, EVENTS = 12;
    bool on = false, turning = false, stalled = false;
    double pos16 = 0;                        // how far the sound has come
    double from16 = 0;                       // the first frame's place; the rest are 1/16 of a release apart
    int frames = 0, events = 0, arbors = 0;
    Frame frame[FRAMES];
    Event event[EVENTS];                     // the newest, oldest first
    float owed = 0;                          // releases the escapement has let go that the train has not made
    float load[ARBORS] = {};                 // what each arbor takes of the weight
    uint8_t ring[TONGUES] = {};              // how far each tongue swings, 255 a loud one
    float struck[CAMS] = {}, out = 0, rod = 0; // rod: where it is, -1 to 1
};

class Unit {
public:
    Unit(); ~Unit();
    void provision(const Spec& s, double sr); // off the audio thread
    void prepare(double sr);                  // another sample rate, while the audio thread is not here
    // the works go on to the end of the block that comes, before its voices are made. NOTES has what is to be pressed on other tracks:
    // or let go there, `in` samples from the block's start, in order. C.struck has the crank's keys of this block, C.held what it was
    struct Note { int to = -1, note = 0, vel = 0, in = 0; };     // vel: 0 lets it go
    static constexpr int NOTES = 192, LET = -2; // LET, as C.lowest: the crank's key goes up in this block
    int ahead(const Spec& s, int n, const Clock& clk, const FxCtx& c, Note* notes);
    float rod() const;                        // -1 to 1; 0 where there is none
    void process(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c);
    void report(Report& r) const;
    bool asleep() const;                      // it stands still, and what rang has died away
    // A finger on an arbor's wheel, FAR mm from its middle: TURN is how far it has been drawn since it was set down, radians forward.
    // From the audio thread. It is live: no song keeps it
    void touch(bool down, int arbor, float turn, float far);
    struct Hit { int at = 0; bool blow = false; float note = 60, how = 0; };
    static constexpr int HITS = 16;
    int hits(Hit* out) const;                 // what the pins plucked and the hammers struck in the last process(), in its order
    void reset();
    struct State;
    static size_t bytes();                    // what one takes, all of it
private:
    std::atomic<State*> state { nullptr };
};

// what happens between two places of the song, worked out as the sound has it: for writing notes, and for the tests
std::vector<Event> happens(const Spec& s, double from16, double to16);

} // namespace fourth
} // namespace s88
