// BUILT (docs/INSTRUMENT.md 11): the modelled instrument as an operator kind. Every BUILT instrument is one engine
// (Instrument.h's parts and joins) and a description: a shipped one from the library (BuiltLib.h, written from the SPL
// scripts in ui/spl/instruments by tools/instrument_build.mjs), picked by the operator's MODEL, or the user's own,
// carried in the song (the operator's "inst", put there by design.instrument).
//
// A voice of the graph is too big for a kind's state and must not be built on the audio thread, so each instrument the
// song plays gets a POOL of voices, as many as its notes can take (a drum: one, and two on their way out), built when
// the song reaches the engine (Engine::setSnapshot, off the audio thread: the same path the inserts' memory takes). The
// kind's note takes a voice from its operator's pool (a free one, else the one taken longest ago: stolen), and gives it
// back when its note has died away. Nothing on the audio thread allocates, locks or frees: a pool only grows (its voices
// made before it says it has them) and is dropped by the message thread once no song holds it and nothing has played it
// for a second.
#pragma once
#include <atomic>
#include <chrono>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
struct Song;
namespace inst { struct Instrument; struct Voice; }
namespace built {

// the most a BUILT voice may cost: slots of the pool (section 22, a slot about 10 ns a sample natively)
constexpr int maxSlots = 40;
constexpr int maxVoices = 64; // a pool's voices at most (up to 64 per shared Neural9 instrument)

// a description checked once (Instrument::load and the cost), kept by its text
struct Checked {
    std::shared_ptr<const inst::Instrument> inst; // null: refused
    std::string error;                            // why, as a sentence
    int slots = 0;                                // its estimated cost a voice
    double ns = 0;                                //   ... in ns a sample (the estimate the slots come from)
};
const Checked& check(const std::string& json);
// the estimate of a description's cost a voice, ns a sample (natively; docs/INSTRUMENT.md 11.4 has the table)
double estimateNs(const inst::Instrument& I);

// the shipped library (BuiltLib.h): its descriptions in the MODEL row's order
int libraryCount();
const char* libraryJson(int i);
// an operator's description: its own (inst) or the library's at wave
const std::string& descOf(const std::string& inst, int wave);

struct Slot {
    int track = -1, chokeGroup = 0;
    bool choke = false;
    inst::Voice* v = nullptr; // (the pool's: made by provision, deleted with the pool)
    uint32_t gen = 0;         // bumped at every claim: a note holding an older one has been stolen from
    const void* owner = nullptr;
    uint64_t used = 0;        // the sample clock of its owner's last block (the audio thread's)
    uint64_t taken = 0;       // when it was claimed
};
struct Pool {
    std::shared_ptr<const inst::Instrument> inst;
    std::string key;          // the description's text
    double sr = 48000;
    int slots = 0;
    Slot slot[maxVoices];
    size_t each = 0; // (bytes, once one is made)
    std::atomic<int> n { 0 }; // voices made (the message thread makes them, then says so)
    std::atomic<uint64_t> used { 0 };
    uint64_t seenUsed = 0;                                   // (the message thread's: when it last saw a note play it)
    std::chrono::steady_clock::time_point seenAt = std::chrono::steady_clock::now();
    // (the audio thread) a voice for a note: free, or idle (no block for a while), or the one taken longest ago
    Slot* claim(const void* owner, uint64_t now);
    void release(Slot* s, const void* owner) { if (s != nullptr && s->owner == owner) s->owner = nullptr; }
    Pool() = default;
    Pool(const Pool&) = delete;
    Pool& operator=(const Pool&) = delete;
    ~Pool();
};

// A private voice for a Room player, provisioned off the audio thread.
std::shared_ptr<Pool> roomVoice(const std::string& key, double sr);

// the engine's pools, by description and rate (the message thread's)
struct Registry {
    std::vector<std::shared_ptr<Pool>> pools;
    // every BUILT operator of the song given its pool (made, or grown to the voices the song may ask of it)
    void provision(Song& s, double sr, uint64_t clock); // (clock: the samples made so far)
    std::vector<int> silent; bool fewer = false; // (there was no memory left: the tracks that have no voice, and whether some have fewer)
    size_t lacked = 0;                           // (and what all of those voices would take)
    bool others(uint64_t clock); // are there pools still that no song has? (one that is quiet is let go)
};

} // namespace built
} // namespace s88
