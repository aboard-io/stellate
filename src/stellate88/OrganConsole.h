// One console per track. Only carriers feed the speaker. The dry signal
// remains available to the algorithm, including operators in later slots.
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
inline const Op* manual(const Patch& p) {
    for (const Op& o : p.ops) if (wheel(o) && o.level > 0) return &o;
    return nullptr;
}
inline bool organPatch(const Patch& p) {
    for (const Op& o : p.ops) {
        const bool harmonium = o.type == OP_PHYS && o.wave == 15;
        if (wheel(o) || pipes(o) || harmonium) return true;
    }
    return false;
}

// An operator with a note chain is lifted from the main algorithm.
// Its original slot still owns the controls and automation addresses.
inline const Op* manual(const Track& tr, int pg) {
    const auto& p = tr.sound(pg);
    if (const Op* o = manual(p)) return o;
    for (const auto& layer : tr.layersOf(pg))
        if (manual(layer.patch)) return &p.ops[size_t(layer.op)];
    return nullptr;
}

inline bool organPatch(const Track& tr, int pg) {
    if (organPatch(tr.sound(pg))) return true;
    for (const auto& layer : tr.layersOf(pg))
        if (organPatch(layer.patch)) return true;
    return false;
}

struct OrganConsole {
    struct Motor {
        double phase = 0, speed = 0, target = 0, rate = 0;
        void skip(double samples);
        float step();
    } horn, drum;
    struct Frame { float keys = 0, room = 0; };
    std::vector<Frame> input;
    std::vector<float> air;
    float delay[2048] = {};
    wind::Biquad cab, bass, treble, coupling;
    std::vector<float> reflections;
    int returnTap[4] = {}, returnLength[4] = {};
    float previous = 0, shaped = 0, loadPower = 0, supplyRate = 0;
    int w = 0, tail = 0, echo = 0, tap[4] = {};
    float wall[4] = {};
    double sr = 0, scanner = 0;
    float drive = 0, chorus = 0, turn = 0, brake = 0, target = -1;
    float driveTo = 0, chorusTo = 0, slew = 0;
    bool rock = false, fed = false;
    // Chained notes have their own voice pool, outside the hand's
    // 32 slots. Count all sounding pallets when a rank is lifted.
    int pallets = -1;
    uint64_t changed = 0;
    float loss = 0;
    float pressure(uint64_t now) const;
    void load(int keys, uint64_t now);
    void prepare(double rate, int block);
    void clear();
    void settings(const Patch&, const Op&, float mod, float lane);
    void speed(float z);
    void locate(Song&, int track, int pg, double beats,
                double outside, float& mod);
    bool mix(float* left, float* right, int from, int to);
    void speaker(float in, float& l, float& r);
    void silenceSpeaker();
    void church(float in, float& l, float& r);
};
}
