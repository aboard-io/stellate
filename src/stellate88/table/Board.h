// A thin spruce board or box that something on the Table stands on and shakes: forty modes, close together, as wood has them
// (ModeBank.h). `low` is its first, `spread` how far apart they lie. What goes in is a pull, what comes out is heard.
#pragma once
#include "World.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

struct Board {
    static constexpr int WOOD = 40;
    unit::ModeBank bank;
    void prepare(double sr, double low = 148, double spread = 1.092, double loss = 9, uint32_t which = 0) {
        bank.prepare(WOOD, sr);
        bank.count(WOOD);
        for (int i = 0; i < WOOD; ++i) {
            const double f = low * s88m::pow(spread, double(i)) * (1 + 0.035 * (World::some(uint32_t(i) * 77 + 5 + which) - 0.5));
            const float g = bank.mode(i, f, loss + 0.055 * f), a = World::some(uint32_t(i) * 131 + 9 + which), c = World::some(uint32_t(i) * 57 + 3 + which), slope = float(9 / std::sqrt(1 + f / 700));
            bank.b[0][i] = g * (0.35f + 0.9f * a) * slope;
            bank.op[0][i] = g * (c < 0.5f ? -1.f : 1.f) * (0.4f + 0.6f * c) * slope;
            bank.oq[0][i] = 0;
        }
    }
    float tick(float pull) {
        float none = 0, out = 0;
        bank.free(&none, 1);
        bank.step(&pull, 1, &out, 1, false);
        return out;
    }
    void rest() { bank.rest(); }
    void still() { bank.still(); }
};

} // namespace tabletop
} // namespace s88
