// THE FOURTH HAND (docs/FOURTH-HAND.md): a clockwork that plays. Its works are
// fourth/Works.h, its movement fourth/Train.h, its steel, board, drum, bell and
// block fourth/Steel.h. It lives in an insert as the Drone Lab does: a USER insert whose slot holds `fourth`, the machine as text:
// not the plate a person sees, but what turns what (ui/os/core/fourth-plate.js finds that from where the gears are). While the song
// plays and the track holds its lowest notes (under 12), the train goes with the song's own place. Any other note plucks a tongue.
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
    int discs = 0;                           // how many combs there are (at least one: the keys have it)
    float note[DISCS][TONGUES] = {};         // what each tongue is tuned to, keys
    enum Anvil : uint8_t { SKIN, BELL, BLOCK };
    struct { Anvil what = SKIN; float hz = 62, pad = 0.2f; } anvil[CAMS]; // what each hammer falls on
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
    uint8_t ring[DISCS][TONGUES] = {};       // how far each tongue swings, 255 a loud one
    float struck[CAMS] = {}, out = 0;
};

class Unit {
public:
    Unit(); ~Unit();
    void provision(const Spec& s, double sr); // off the audio thread
    void prepare(double sr);                  // another sample rate, while the audio thread is not here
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
