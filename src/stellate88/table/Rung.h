// The body of an instrument, hit: its wood or metal rings in some shapes of its own, for as long as it is let, and whatever plays it is
// thrown by the blow (Deeds.h shake). A blow comes at its own sample, lasts as long as what hits is soft, and is no two times the same.
#pragma once
#include "Press.h"

namespace s88 {
namespace tabletop {

// the track sounds on the table itself, through the way in: its notes are what is played there, and are not struck here as well. (The page lays
// something in the way in to say so: `spec`, ui/os/core/tabletop.js)
inline bool sung(const World& w) {
    for (int i = 0; i < w.things; ++i) if (w.put[i].kind && w.put[i].laid > 0 && std::strcmp(w.put[i].kind->id, "in") == 0) return true;
    return false;
}

struct Rung {
    static constexpr int MODES = 12;
    struct Shape { float hz, secs, loud, turns; }; // (turns: how often it changes sides from one end of the body to the other)
    unit::ModeBank bank;
    Press<MODES> press;
    struct Due { int at = -1; float force = 0, place = 0, soft = 0, secs = -1; uint32_t n = 0; } due[8];
    const Shape* shape = nullptr;
    int many = 0;
    double sr = 48000;
    float jolt = 0, thrown = 0, deaden = -1, down = 0;
    bool rings = false;

    void provision(double rate, const Shape* list, int n) {
        sr = rate; shape = list; many = std::min(n, MODES);
        bank.prepare(many, sr); tuned(0, 1);
        for (int i = 0; i < many; ++i) { bank.b[0][i] = 1; bank.op[0][i] = list[i].loud; bank.op[1][i] = 0; }
        bank.count(many); rest();
    }
    void rest() { bank.rest(); press.rest(); for (Due& d : due) d.at = -1; jolt = thrown = 0; rings = false; }
    // what lies on it or stands round it: it rings shorter by so much, and lower
    void tuned(float damp, float lower) {
        if (damp == deaden && lower == down) return;
        deaden = damp; down = lower;
        for (int i = 0; i < many; ++i) bank.mode(i, double(shape[i].hz) * double(lower), 6.9 / double(shape[i].secs) * (1 + double(damp)));
    }
    void hit(float force, float place, float soft, float when, uint32_t n, float secs = -1) {
        const int at = std::clamp(int(when), 0, STEP - 1);
        for (Due& d : due) if (d.at < 0) { d = { at, force, std::clamp(place, 0.f, 1.f), soft, secs, n }; return; }
        // (more than it can keep apart within a third of a millisecond: the two that are nearest are one blow, and none is lost)
        Due* q = due;
        for (Due& d : due) if (std::abs(d.at - at) < std::abs(q->at - at)) q = &d;
        if (force > q->force) { q->place = std::clamp(place, 0.f, 1.f); q->soft = soft; q->secs = secs; q->n = n; }
        q->force = std::sqrt(q->force * q->force + force * force);
    }
    static float softOf(int with) { return with == FELT ? 1.f : with == RUBBER ? 0.55f : with == WOOD ? 0.16f : with == BRASS ? 0.04f : 0.f; }
    // how hard something so heavy hits something that weighs so much (linear in momentum, no hard cap)
    static float force(float grams, float speed, float own) { return 1.33f * grams / (grams + own) * speed / 400; }
    // The rigid body's impulse includes translation and rotation.
    // Local bending gets at most the remaining work. Reference velocity
    // is the same 4 m/s / 1.33 as for a hand blow above.
    static float bending(const Blow& q, float grams) {
        const float kg = grams * .001f;
        const float impulse = std::min(q.push * 1e-5f, std::sqrt(2 * kg * q.avail()));
        return impulse * 1.33f / (4 * kg);
    }
    // Hertzian contact duration: scales with m_eff^(2/5) * v^(-1/5) and material softness
    static float contactSecs(float grams, float speed, float own, float soft) {
        const float meff = std::clamp(grams * own / std::max(1.f, grams + own), 1.f, 1200.f);
        const float base = 0.00025f + 0.0045f * std::clamp(soft, 0.f, 1.f);
        return std::clamp(base * s88m::pow(meff / 250.f, 0.4f) * s88m::pow(std::max(30.f, speed) / 300.f, -0.2f), 0.00015f, 0.025f);
    }
    void step() { bank.still(); }
    float tick(int at) {
        for (Due& d : due) if (d.at >= 0 && d.at <= at) {
            const double dur = d.secs > 0 ? double(d.secs) : 0.00025 + 0.0045 * double(d.soft);
            float* kick = press.start(bank, 0, many, dur, sr);
            float norm = 0;
            for (int i = 0; i < many; ++i) {
                kick[i] = s88m::cos(3.14159265f * d.place * shape[i].turns) * (0.75f + 0.5f * World::some(d.n * 31u + uint32_t(i)));
                norm += kick[i] * kick[i];
            }
            const float scale = 1.6f * d.force / std::sqrt(std::max(1.f, norm));
            for (int i = 0; i < many; ++i) kick[i] *= scale;
            thrown -= std::min(d.force, 4.f) * 40; rings = true; d.at = -1;
        }
        // (it is thrown, and its holder brings it back, a dozen times a second)
        const float dt = 1 / float(sr);
        thrown += (-jolt * 5600 - thrown * 45) * dt; jolt += thrown * dt;
        if (std::fabs(jolt) + std::fabs(thrown) < 1e-9f) jolt = thrown = 0;
        if (!rings) return 0;
        press.tick(bank); bank.free(nullptr, 0);
        float o[2]; const unit::Real none = 0; bank.step(&none, 0, o, 2, false);
        return o[0];
    }
    void settle() { if (rings && press.left <= 0 && bank.energy() < 1e-9) { rings = false; bank.rest(); } }
    bool quiet() const { for (const Due& d : due) if (d.at >= 0) return false; return !rings && std::fabs(jolt) < 1e-6f; }
};

// Air that comes up through water: each bubble rings on the air in it, 3.26 m a second over its radius
struct Fizz {
    struct Bubble { float a = 0, c = 1, s = 0, dc = 1, ds = 0, up = 0, dies = 1; } bubble[6];
    void rest() { for (Bubble& q : bubble) q = {}; }
    void pop(float cm, double sr) {
        Bubble* q = &bubble[0];
        for (Bubble& o : bubble) if (o.a < q->a) q = &o;
        const float hz = std::min(4000.f, 326 / cm), wv = 6.2831853f * hz / float(sr);
        *q = { 0.05f + 0.035f * cm, 0, 1, s88m::cos(wv), s88m::sin(wv), 0, 1 - (6 + 0.055f * hz) / float(sr) };
    }
    float tick() {
        float sum = 0;
        for (Bubble& q : bubble) if (q.a > 1e-5f) {
            const float c = q.c * q.dc - q.s * q.ds; q.s = q.c * q.ds + q.s * q.dc; q.c = c;
            q.up += (1 - q.up) * 0.01f; q.a *= q.dies; sum += q.a * q.c * q.up;
        } else q.a = 0;
        return sum;
    }
    bool quiet() const { for (const Bubble& q : bubble) if (q.a > 1e-5f) return false; return true; }
};

} // namespace tabletop
} // namespace s88
