// A PATCH AS AN EFFECT (docs/RACK-CUBE.md): a rack, or any Neural 9 patch, in an insert. One voice of it, always playing: the
// track's sound is its in.audio (a rack's IN), the insert's KEY its in.track, P1 to P3 its knob.x, y and z, P5 to P16 its
// knob.1 to 12. The key is the track's newest note and its gate; where nothing is played, middle C held down.
//
// Made off the audio thread when the song reaches the engine, as an insert's program is: the same patch with other numbers
// is the same voice with other Numbers, another patch another voice, which fades in.
#pragma once
#include "Net.h"
#include <atomic>
#include <memory>

namespace s88 {
struct InsertSlot;
struct FxCtx;
struct Clock;

class NetInsert {
public:
    NetInsert(); ~NetInsert();
    const std::string& madeFor() const { return key; } // (the patch's)
    void forget() { delete old.exchange(nullptr, std::memory_order_acq_rel); } // (as InsertProc's)
    void provision(InsertSlot& s, double sr); // (reads s.net; leaves the slot its numbers)
    // the wet side of N samples of L and R, into OL and OR: false when there is none yet
    bool process(const InsertSlot& s, const float* L, const float* R, float* OL, float* OR, int n, const Clock& clk, const FxCtx& c);
private:
    struct Host;
    std::unique_ptr<Host> host;
    std::atomic<Host*> made { nullptr }, old { nullptr };
    std::string key; double rate = 0; // (provision's: the patch last made)
};

} // namespace s88
