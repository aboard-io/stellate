// The pipes share a wind supply and a room. Tonewheels use the
// individual operator's own scanner, amplifier and speaker.
#pragma once
#include "Bore.h"
#include "Model.h"

namespace s88 {
inline bool wheel(const Op& o) {
    return o.type == OP_PHYS && o.wave == kind::PHYS_TONEWHEEL;
}
inline bool pipes(const Op& o) {
    return o.type == OP_PHYS && o.wave == kind::PHYS_PIPES;
}
inline bool rotary(const Op& o) {
    return wheel(o) || (o.type == OP_NET && o.rotaryKnob >= 0);
}

inline bool windOrgan(const Op& o) {
    return pipes(o) || (o.type == OP_PHYS && o.wave == 15);
}
inline bool organPatch(const Patch& p) {
    return std::any_of(p.ops.begin(), p.ops.end(), windOrgan);
}
inline bool organPatch(const Track& tr, int pg) {
    if (organPatch(tr.sound(pg))) return true;
    for (const auto& layer : tr.layersOf(pg))
        if (organPatch(layer.patch)) return true;
    return false;
}
inline bool manual(const Track& tr, int pg) {
    const auto& ops = tr.sound(pg).ops;
    if (std::any_of(ops.begin(), ops.end(), rotary)) return true;
    for (const auto& layer : tr.layersOf(pg))
        if (rotary(layer.patch.ops[size_t(layer.op)])) return true;
    return false;
}

struct OrganConsole {
    struct Room {
        std::vector<float> input, air;
        void prepare(double rate, int block) {
            input.assign(size_t(block), 0.f);
            air.assign(size_t(rate * .25), 0.f);
        }
        void clear() {
            std::fill(input.begin(), input.end(), 0.f);
            std::fill(air.begin(), air.end(), 0.f);
        }
    };
    Room* room = nullptr;
    int echo = 0, tap[4] = {};
    float wall[4] = {};
    double sr = 0;
    bool fed = false;
    // Chained notes have their own voice pool, outside the hand's
    // 32 slots. Count all sounding pallets when a rank is lifted.
    int pallets = -1;
    uint64_t changed = 0;
    float loss = 0;
    float pressure(uint64_t now) const;
    void load(int keys, uint64_t now);
    void prepare(double rate, int block);
    void clear();
    bool mix(float* left, float* right, int from, int to);
    void church(float in, float& l, float& r);
};
}
