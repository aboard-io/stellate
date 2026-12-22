// The engine's own CPU meter (MEMORY's CPU, docs/STELLATE88.md 22.9): how long each part of a block took, added up on
// the audio thread and published once a second of audio for the screen. Its clock: steady_clock in the plugin; in the
// browser the page's (globalThis.__s88now: performance.now where the worklet has it, else Date.now, a millisecond
// clock, which still averages true over a second of blocks: a part that takes a tenth of a millisecond is seen to take
// one in a tenth of them).
#pragma once
#include "Model.h"
#include <atomic>

namespace s88 {

double profNowMs();

struct CpuReport {
    double seconds = 0;     // the audio the report covers
    double blockMs = 0;     // a block's length in time (its deadline), the last block's
    int blocks = 0;         // blocks in it
    int late = 0;           // blocks whose work took longer than the block lasts (each one a click, unless the host's buffer hides it)
    double total = 0;       // ms of work in the whole window
    double peak = 0;        // the longest block's ms
    double voices[numTracks] = {}; // each track's voices, or its AUDIO clips
    double inserts[numTracks] = {}; // each track's inserts and split pads (the MXA-88's and the DSP-88's pack)
    double strips = 0;      // the desk's trim, the REMIX on a track, the strips and their sends
    double groups = 0;      // the GROUP buses
    double sends = 0;       // the DSP-88's three send slots
    double master = 0;      // the master section, its REMIX, its limiter
    int slots = 0, slotsPeak = 0, pool = 0; // the chip's slots the voices took at the window's end, the most in it, and the pool
};

// the audio thread's sums, and the report as last published (a sequence lock: the reader copies and checks)
struct Prof {
    CpuReport acc;
    std::atomic<unsigned> seq { 0 };
    CpuReport pub;
    double windowMs = 1000;
    void publish() {
        seq.fetch_add(1, std::memory_order_acq_rel);
        pub = acc;
        seq.fetch_add(1, std::memory_order_acq_rel);
        acc = CpuReport();
    }
    bool read(CpuReport& out) const {
        for (int tries = 0; tries < 8; ++tries) {
            const unsigned a = seq.load(std::memory_order_acquire);
            if (a & 1) continue;
            out = pub;
            std::atomic_thread_fence(std::memory_order_acquire);
            if (seq.load(std::memory_order_acquire) == a) return true;
        }
        return false;
    }
};

} // namespace s88
