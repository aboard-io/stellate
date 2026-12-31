#pragma once
#include "BowPlayer.h"
#include <algorithm>
#include <cstdint>

namespace s88 {
// The chest empties quickly through open pallets. The hand catches up more
// slowly. Keep both flows at key changes and evaluate between events without
// advancing either from a voice callback (the order of voices is immaterial).
struct ReedAir {
    float slotLoad[32] = {};
    float demand = 0, flow = 0, support = 0, accent = 0;
    uint64_t start = 0;
    uint32_t seed = 0;
    float direction = 1;

    float approach(float from, float t) const {
        return demand + (from - demand) / (1 + t * (1 + .5f * t));
    }
    void change(int slot, float load, float dt) {
        flow = approach(flow, dt / .027f);
        support = approach(support, dt / .26f);
        demand += load - slotLoad[slot];
        slotLoad[slot] = load;
    }
    void open(int slot, int key, float vel, float dt, uint64_t now,
              uint32_t stroke, bool phrase, bool chord, bool live) {
        if (phrase) {
            flow = support = 0;
            start = now;
            seed = stroke;
            // Live turns alternate. In a score choose the pair of banks
            // by the phrase's place, even if playback began at this rest.
            direction = live ? -direction : (bow::restless(seed ^ 0x47u, 0) < 0 ? -1.f : 1.f);
        }
        accent = chord ? std::max(accent, vel) : vel;
        // Bass pallets expose wider slots. Units of a middle C, in
        // sixteenths so replacing or stealing a slot leaves no residue.
        const int area = std::clamp(76 - key, 7, 48);
        change(slot, float(area) / 16, dt);
    }
    float pressure(uint64_t now, double sr, float dt, float since,
                   int wave, float touch) const {
        const float t = now > start ? float(double(now - start) / sr) : 0;
        const float draw = approach(flow, dt / .027f);
        const float hand = approach(support, dt / .26f);
        const float sag = std::clamp(.036f * draw - .031f * hand, -.04f, .29f);
        const float punch = .36f * (accent - .65f) / (1 + 55 * since * since);
        const float turn = .16f / (1 + 800 * t * t);
        const float rise = std::min(t * 2, 1.f);
        const float swell = rise * (.13f * bow::restless(seed, .83 * t)
            + .035f * bow::restless(seed ^ 0x963u, 3.7 * t));
        if (wave == 15) return 1 - .25f * sag + touch * (.21f * swell + .08f * punch);
        if (wave == 14) {
            const float breath = .044f * bow::restless(seed ^ 0x247u, 6.4 * t);
            const float spent = .025f * std::min(7.f, t);
            return 1 - .55f * sag + touch * (swell + punch + breath - spent);
        }
        return 1 - sag + touch * (swell + punch - turn + .024f * direction);
    }
};
} // namespace s88
