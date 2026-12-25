// Neural9's internal instruction set. Song operator ids remain a file format.
// Compile each slot at control rate so live edits, generated patches and kit pads
// use the same programs without changing the patch or allocating on the audio thread.
#pragma once
#include "Model.h"

namespace s88::n9 {
enum class Kernel : uint8_t {
    Silent, Analog, FM, Table, PhaseDistortion, String, PCM, Choir, Drum,
    Chip, LiveTable, Model, Graph, VocalGraph
};

// Keep the exact DSP for older instruments. A generic GM program would lose
// details such as sample slices, string coupling, or a chip's clock and noise.
constexpr Kernel program(int type) {
    using K = Kernel;
    switch (type) {
        case OP_OSC: return K::Analog;
        case OP_FM: return K::FM;
        case OP_TABLE: return K::Table;
        case OP_PD: return K::PhaseDistortion;
        case OP_PLUCK: return K::String;
        case OP_SAMPLE: return K::PCM;
        case OP_VOICE: return K::Choir;
        case OP_DRUM: return K::Drum;
        case OP_BUILT: return K::Graph;
        case OP_PHYS: case OP_ADD: case OP_SPECTRA: case OP_VECTOR:
        case OP_SPLICE: case OP_SHAPER: case OP_FORMANT: case OP_CHAOS:
        case OP_FM6: case OP_FM4: case OP_PIANO: case OP_WIND:
        case OP_BRASS: case OP_GUITAR: case OP_STRUCK: case OP_NET: case OP_WILD: case OP_HAND: return K::Model;
        default: return K::Silent;
    }
}
constexpr bool complete() {
    for (int i = 0; i < OP_TYPE_COUNT; ++i)
        if ((program(i) == Kernel::Silent) != (i == OP_OFF || i == OP_MANGLE)) return false;
    return true;
}
static_assert(complete(), "Every playable operator needs a Neural9 program");

inline Kernel compile(const Op& o, bool chip, bool live) {
    const Kernel k = program(o.type);
    if (k == Kernel::Analog && chip) return Kernel::Chip;
    if (k == Kernel::Table && live) return Kernel::LiveTable;
    if (k == Kernel::Graph && o.builtVoxMask) return Kernel::VocalGraph;
    return k;
}

constexpr bool vectorizable(Kernel k) {
    return k == Kernel::Silent || k == Kernel::Analog || k == Kernel::FM ||
           k == Kernel::PhaseDistortion || k == Kernel::Table || k == Kernel::PCM;
}
// has a phase that comes round, for another operator to be synced to
inline bool turns(Kernel k, int wave) {
    return (k == Kernel::Analog && wave != W_NOISE && wave != W_METAL && !isNoiseWave(wave)) || k == Kernel::FM || k == Kernel::PhaseDistortion ||
           k == Kernel::Table || k == Kernel::LiveTable;
}
} // namespace s88::n9
