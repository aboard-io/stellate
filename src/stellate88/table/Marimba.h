// The marimba (ui/table/things/marimba). In C++ and not in SPL because its bars are the engine's measured ones (StruckKeys.cpp by way of Played.h), given
// what has been done to each as weight, a saw cut and water (Deeds.h).
//
//   a bar      is rosewood, cut hollow under its middle until its second shape is two octaves over the first
//   its tube   is as long as a quarter of its note's wave, and stays so: when the bar goes flat the tube no longer answers it
//   clay       in the middle of a bar goes along with its first shape, and less with the next: it is lower, and out of tune with itself
//   a saw      under the middle makes it bend more easily there, for ever
//   four       mallets on two carriages take the notes in turn. Where a bar has been lifted off, they hit the rail
#pragma once
#include "Played.h"
#include "Rung.h"

namespace s88 {
namespace tabletop {

class Marimba : public Thing {
    using D = dials::marimba;
    enum Takes { CLAY, SAW, WATER, CLOTH, LIFTED };
    static constexpr int BARS = 37, LOW = 48, HANDS = 4;
    static constexpr Rung::Shape SHAPE[8] = { { 74, 0.2f, 1, 0 }, { 128, 0.16f, 1, 1 }, { 205, 0.14f, 0.9f, 2 }, { 331, 0.12f, 0.7f, 1 }, { 520, 0.1f, 0.6f, 3 }, { 868, 0.07f, 0.5f, 4 }, { 1420, 0.05f, 0.4f, 5 }, { 2300, 0.04f, 0.3f, 6 } };
    struct Body { int8_t at[HANDS] = { 7, 14, 21, 28 }; uint8_t hits[HANDS] = {}; int next = 0, gone = 0; uint32_t blows = 0; float how = 0; } b;
    std::vector<Deeds> deeds;
    Played bars;
    Rung frame;
    double sr = 48000;
    uint64_t off = 0;
    int since = 0;

    // where a bar lies: the two rows of a keyboard, low on the left (look.js has them too)
    static bool sharp(int bar) { return 0x54a >> (bar % 12) & 1; }
    static Vec lies(int bar) {
        static constexpr float WHITE[12] = { 0, 0.5f, 1, 1.5f, 2, 3, 3.5f, 4, 4.5f, 5, 5.5f, 6 };
        const float w = float(bar / 12 * 7) + WHITE[bar % 12] + 0.5f;
        return { -60 + 6 * w - 0.025f * w * w, sharp(bar) ? -16.f : 12.f, 0 };
    }
    static int under(Vec at) { int best = 0; float near = 1e9f; for (int k = 0; k < BARS; ++k) { const Vec q = lies(k); const float d = std::fabs(q.x - at.x) + (std::fabs(q.y - at.y) > 14 ? 5.f : 0.f); if (d < near) { near = d; best = k; } } return best; }

    void done(World& w) {
        const Put& p = w.me();
        off = 0;
        float water = 0;
        for (int i = 0; i < p.laid; ++i) if (p.lies[i].what == WATER) water += p.lies[i].key;
        for (int k = 0; k < BARS; ++k) {
            Deeds& d = deeds[size_t(k)];
            d.spots = 0; d.cut = 0; d.shorter = water;
            const float grams = 420 * s88m::exp2(-float(k) / 17); // (from C3's to C6's)
            for (int i = 0; i < p.laid; ++i) {
                const auto& q = p.lies[i]; const int bar = int(q.at * (BARS - 1) + 0.5f);
                if (q.what == CLAY && bar == k && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.5f, 0, 0.006f * q.key, q.key / grams };
                else if (q.what == SAW && bar == k) d.cut = std::min(1.f, d.cut + q.key / 15);
                else if (q.what == CLOTH && std::abs(bar - k) <= 3 && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.1f, 0, 1.2f * q.key, 0.02f };
                else if (q.what == LIFTED && k >= bar && k < bar + int(q.key + 0.5f)) off |= uint64_t(1) << k;
            }
        }
    }
    void strike(World& w, int bar, float how, float hard, float place, float when) {
        ++b.blows; b.how = how;
        if (w.silent) return;
        done(w);
        if (off >> bar & 1) { frame.hit(0.7f * how, float(bar) / BARS, 0.35f, when, b.blows * 7919u + w.seed); return; }
        Played::Blow q;
        q.hard = hard; q.place = place; q.ring = w.dial(D::RING); q.set = 50; q.loose = 1.2f; q.gain = s88m::exp2((hard - 0.45f) * 2.4f); q.mouth = w.dial(D::TUBES) * 0.01f; q.deeds = &deeds[size_t(bar)];
        bars.strike(kind::STRUCK_MARIMBA, bar, float(LOW + bar), how, q, b.blows * 7919u + w.seed);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; bars.prepare(rate, 10); deeds.assign(BARS, Deeds {}); frame.provision(rate, SHAPE, 8); }
    void reset() override { bars.rest(); frame.rest(); }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        while (note < LOW) note += 12;
        while (note >= LOW + BARS) note -= 12;
        // the hand that is nearest, and not the one that has just struck
        const int bar = note - LOW; int best = 0, far = 1000;
        for (int i = 0; i < HANDS; ++i) { const int d = std::abs(b.at[i] - bar) + (i == b.next && b.at[i] != bar ? 5 : 0); if (d < far) { far = d; best = i; } }
        b.at[best] = int8_t(bar); b.next = best; ++b.hits[best];
        strike(w, bar, std::clamp(how, 0.05f, 1.f), w.dial(D::HARD) * 0.01f, w.dial(D::PLACE) * 0.01f, 0);
    }
    void step(World& w) override {
        if (w.silent) return;
        if (++since >= 8) { since = 0; bars.open(b.at[b.next], w.dial(D::TUBES) * 0.01f); }
        bars.block(); frame.step();
    }
    void hand(World& w, Touch what, int part, float at, float how) override { if (what == HIT) strike(w, std::clamp(int(at * BARS), 0, BARS - 1), 0.2f + 0.7f * how, 0.6f, 0.5f, 0); (void) part; }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec at = w.me().local(q.at); const float force = Rung::force(q.grams, q.speed, 250), soft = Rung::softOf(q.with);
        const bool top = q.way.z < -0.7f || at.z > 70; // (from above it falls on the bars, whatever height it says)
        if (top) strike(w, under(at), std::min(1.f, 0.3f + 0.6f * force), 0.95f - 0.8f * soft, 0.6f, q.when);
        if (!w.unheard(int(q.when))) frame.hit(top ? 0.25f * force : force, at.x / 90 + 0.5f, soft, q.when, ++b.blows * 7919u + w.seed);
        return true;
    }
    bool spot(const World& w, int me, int note, Vec& at) const override { // (so that other mallets find it: a row of them on a drum of pins)
        while (note < LOW) note += 12;
        while (note >= LOW + BARS) note -= 12;
        const Put& p = w.put[me]; const Vec q = lies(note - LOW); const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + c * q.x - s * q.y, p.y + s * q.x + c * q.y, 0 };
        return true;
    }
    void knocked(World& w, float how) override { ++b.blows; if (!w.silent) frame.hit(0.3f * how, 0, 0.7f, 0, b.blows); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD);
        for (int i = 0; i < n; ++i) {
            float l = 0, r = 0;
            bars.tick([&](int bar, float y) { const float side = (float(bar) / (BARS - 1) - 0.5f) * 0.5f; l += y * (1 - side); r += y * (1 + side); });
            const float f = 0.2f * frame.tick(std::min(STEP - 1, w.into + i));
            const auto held = [](float z) { const float a = std::fabs(z); return a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z); };
            out.l[0][i] = held((l + f) * gain); out.r[0][i] = held((r + f) * gain);
        }
        frame.settle();
    }
    bool quiet() const override { return bars.still() && frame.quiet(); }
    int tell(float* to) const override { for (int i = 0; i < HANDS; ++i) { to[i] = b.at[i]; to[HANDS + i] = b.hits[i]; } to[8] = b.how; return 9; }
};

} // namespace tabletop
} // namespace s88
