// What the engine keeps to play other makers' plug-ins (ExternalSlots.cpp; docs/PLUGIN-HOSTING.md 2). A slot's own side of it
// is ExternalNode.h's.
#pragma once
#include "ExternalNode.h"
#include "KeyOwners.h"
#include "Model.h"

namespace s88 {

// Every slot of every track, of the song that plays and of the one that waits for its bar (Studio::replaceSong): each song has
// its own, by its number (Snapshot::generation). The message thread makes a whole new table for each change, and the audio
// thread takes it as it is
struct ExternalTable {
    struct Slots {
        uint32_t generation = 0;
        std::array<std::array<std::shared_ptr<ExternalHostSlot>, maxPluginSlots>, numTracks> at;
    } of[2];
};

// a block's notes, controllers and parameters on their way to the plug-ins, and what those have been told already
struct ExternalRt {
    static constexpr int maxMidi = 512, maxParams = 128;
    enum { CC_COUNT = 8, SENT_BEND = CC_COUNT, SENT_PRESSURE, SENT_COUNT };
    struct Slot {
        ExternalParamEvent params[maxParams]; // first those set by hand, one a parameter: the last value it was given
        int nHand = 0, nParams = 0;           // then the song's lanes, in the block's order
        struct Said { uint32_t id = 0; float value = 0; bool on = false, now = false; } said[maxPluginLanes]; // the parameters that lanes move, and where they have them. now: in this block too
        uint64_t serial = 0;                  // whose they are (0: nobody's)
        int late = 0;                         // its latency, this block
        // An effect after others hears the song as late as they are, so what its lanes say waits for the sound it was meant for
        // (a ring: the lines put their points further apart where they would not all fit, so the oldest is only lost where it
        // suddenly comes to wait much longer: Engine::extLanes)
        struct Wait { int64_t due = 0; uint32_t id = 0; float value = 0; };
        struct Queue {
            static constexpr int most = 2048;
            Wait all[most];
            int first = 0, n = 0;
            Wait& at(int i) { return all[(first + i) % most]; }
            void push(const Wait& w) { if (n == most) drop(1); at(n++) = w; }
            void drop(int k) { first = (first + k) % most; n -= k; }
            void clear() { n = 0; }
            void without(uint32_t id) { int k = 0; for (int i = 0; i < n; ++i) if (at(i).id != id) at(k++) = at(i); n = k; }
        } waiting;
        int nTold = 0;                        // (an instrument that waits: what is due in this block)
        uint32_t anew = 0;                    // ExternalHostSlot's: the last state it was given that the lines have heard of
        int before = 0;                       // before: how late the track was when it came here, the last block (an instrument: what it waits for)
        int64_t clock = 0;                    // its frames so far
        bool hush = false;                    // to forget what rings
        bool idle = true;                     // it was not run: what it was told is out of date
    };
    struct Track {
        Slot slots[maxPluginSlots];
        ExternalMidiMsg midi[maxMidi];
        int nMidi = 0;
        // an instrument that listens to another hosted one plays as late as that one answers, so its notes wait too
        static constexpr int maxWaiting = 4 * maxMidi;
        struct Wait { int64_t due = 0; ExternalMidiMsg m; } waiting[maxWaiting];
        int nWaiting = 0;
        int64_t clock = 0;                    // its frames so far
        KeyOwners held[128];                  // the instrument's notes down, and whose each is
        int16_t sent[SENT_COUNT] = {};        // each controller's value + 1 (0: not yet)
        int instrument = 0;                   // its slot
        ExternalBlock block;                  // what it is working on, between begin and finish
    } at[numTracks];

    // the block's place in the song: cut in two where the song goes back to its top
    ExternalTransport from[2];
    bool placed = false; // the song is playing, and this is a place in it
    int cut = 0;         // the second part's first frame (0: there is none)
    int64_t sample = 0;  // the next block's, if the song only goes on
    double expect = -1;  // and its place, sixteenths
};

} // namespace s88
