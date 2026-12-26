// THE FOURTH HAND (docs/FOURTH-HAND.md): a mechanical sequencer. Its movement is fourth/Train.h, its steel, board and drum
// fourth/Steel.h. It lives in an insert as the Drone Lab does: a USER insert whose slot holds `fourth`, the machine as text
// (ui/os/core/lab-fourth.js writes it). While the song plays and the track holds its lowest notes (under 12), the wheels
// turn with the song's own place. Any other note plucks a tongue by hand.
#pragma once
#include "fourth/Train.h"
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
    int low = 60;                    // the lowest tongue's note
    float felt = 0;                  // 0 off the steel, 1 pressed on it
    float board = 0.5f;              // how much of the sound is the wood's
    float skin = 62, pad = 0.2f;     // the drum: Hz, and the felt on it
    float level = 1;
    uint32_t serial = 0;             // (each one read is another)
};
std::shared_ptr<const Spec> read(const std::string& text); // (never null)

struct Report {
    static constexpr int FRAMES = 20, EVENTS = 12, STEEL = WHEELS * TONGUES;
    bool on = false, turning = false;
    double pos16 = 0;                // how far the sound has come
    double from16 = 0;               // the first frame's place; the rest are 1/25 of a release apart
    int frames = 0, events = 0;
    Frame frame[FRAMES];
    Event event[EVENTS];             // the newest, oldest first
    float ring[STEEL] = {}, drum = 0, out = 0;
};

class Unit {
public:
    Unit(); ~Unit();
    void provision(const Spec& s, double sr); // off the audio thread
    void prepare(double sr);                  // another sample rate, while the audio thread is not here
    void process(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c);
    void report(Report& r) const;
    bool asleep() const;                      // nobody at the crank, and what rang has died away
    struct Hit { int at = 0, lane = 0; float how = 0; };
    static constexpr int HITS = 16;
    int hits(Hit* out) const;                 // what the wheels plucked and the hammer struck in the last process(), in its order
    void reset();
    struct State;
private:
    std::atomic<State*> state { nullptr };
};

// what happens between two places of the song, worked out as the sound has it: for writing notes, and for the tests
std::vector<Event> happens(const Spec& s, double from16, double to16);

} // namespace fourth
} // namespace s88
