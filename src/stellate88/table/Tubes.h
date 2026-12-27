// The marimba's tubes as air: thirty-seven pipes shut below, each a quarter of its bar's wave long. A blow on one sings, a bar or none over it.
// Each has its own first three shapes (once, three times and five times its lowest), and all of them are one bank (ModeBank.h).
#pragma once
#include "Press.h"

namespace s88 {
namespace tabletop {

struct Tubes {
    static constexpr int MANY = 37, EACH = 3, MODES = MANY * EACH;
    unit::ModeBank bank;
    Press<EACH> press;                       // (what lies on the mouth of one)
    struct Due { int at = -1, tube = 0; float force = 0, soft = 0; } due[8];
    double sr = 48000;
    bool rings = false;

    static double hertz(int tube) { return 130.8128 * std::pow(2.0, double(tube) / 12); }
    void provision(double rate) {
        static constexpr float LOUD[EACH] = { 1, 0.7f, 0.4f }, SECS[EACH] = { 0.42f, 0.3f, 0.2f };
        sr = rate; bank.prepare(MODES, sr);
        for (int i = 0; i < MODES; ++i) {
            const int k = i % EACH;
            bank.b[0][i] = 1; bank.op[0][i] = LOUD[k];
            bank.mode(i, hertz(i / EACH) * (2 * k + 1), 6.9 / double(SECS[k]) * std::pow(2.0, double(i / EACH) / 24)); // (a short one lets more of it out)
        }
        bank.count(MODES); rest();
    }
    void rest() { bank.rest(); press.rest(); for (Due& d : due) d.at = -1; rings = false; }
    void hit(int tube, float force, float soft, float when) {
        const int at = std::clamp(int(when), 0, STEP - 1);
        Due* q = due;
        for (Due& d : due) { if (d.at < 0) { d = { at, tube, force, soft }; return; } if (d.force < q->force) q = &d; }
        if (force > q->force) *q = { at, tube, force, soft };
    }
    void step() { if (rings) bank.still(); }
    float tick(int at) {
        for (Due& d : due) if (d.at >= 0 && d.at <= at) {
            float* kick = press.start(bank, d.tube * EACH, (d.tube + 1) * EACH, 0.00025 + 0.0045 * double(d.soft), sr);
            std::fill_n(kick, int(EACH), 1.6f * d.force);
            rings = true; d.at = -1;
        }
        if (!rings) return 0;
        press.tick(bank); bank.free(nullptr, 0);
        float o[1]; const unit::Real none = 0; bank.step(&none, 0, o, 1, false);
        return o[0];
    }
    void settle() { if (rings && press.left <= 0 && bank.energy() < 1e-9) { rings = false; bank.rest(); } }
    bool quiet() const { for (const Due& d : due) if (d.at >= 0) return false; return !rings; }
};

} // namespace tabletop
} // namespace s88
