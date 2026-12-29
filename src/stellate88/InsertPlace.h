// Where an insert stands in the engine: its processor, and what the engine keeps beside it. A song has one for each effect
// in it and none besides, so a row may be as long as anybody likes. The song the engine plays points at them
// (InsertSlot::at), and one goes with the last song that has it, off the audio thread. An effect that is moved in its row,
// or has others put before it or taken from before it, keeps its place, and with it its tails and delays (Engine::seat).
#pragma once
#include "Insert.h"
#include "Part.h"
#include "Pdc.h"
#include <atomic>
#include <memory>

namespace s88 {

struct ExternalHostSlot;

// Ownership stays on the control thread. A render borrows the published
// pointer for at most one outer process() call, including all its workers.
struct ExternalSlot {
    std::shared_ptr<ExternalHostSlot> owner;
    std::atomic<ExternalHostSlot*> published { nullptr };
};

struct InsertPlace {
    Part<InsertProc> proc;
    Part<PdcLine> key; // the PDC: the delay of the KEY it listens to
    // ---- for the page: a USER program's levels in and out (prog -1: it does not run), and whether low latency passes it by
    std::atomic<int> prog { -1 };
    std::atomic<float> input { 0 }, output { 0 };
    std::atomic<bool> passedBy { false };
    ExternalSlot outside;
    // ---- the message thread: what the newest song has here
    uint64_t sum = 0;
};

inline InsertProc* procOf(const InsertSlot& s) { return s.at ? s.at->proc.get() : nullptr; }

} // namespace s88
