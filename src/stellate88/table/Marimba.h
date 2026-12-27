// The marimba (ui/table/things/marimba). In C++ and not in SPL because its bars are the engine's measured ones (StruckKeys.cpp by way of Played.h), given
// what has been done to each as weight, a saw cut and water (Deeds.h).
//
//   a bar      is rosewood, cut hollow under its middle until its second shape is two octaves over the first
//   its tube   is as long as a quarter of its note's wave, and stays so: when the bar goes flat the tube no longer answers it
//   clay       in the middle of a bar goes along with its first shape, and less with the next: it is lower, and out of tune with itself
//   a saw      under the middle makes it bend more easily there, for ever
//   four       mallets on two carriages take the notes, each hand its own and none across another. What four cannot strike at once is
//              rolled: the first that is up again takes it. Where a bar is off, they hit the rail
//   its cords  wear under steel. One gives way, and the bar tips, rings the tubes on its way down, and lies on the floor until the round
//              begins again
#pragma once
#include "Played.h"
#include "Rung.h"

namespace s88 {
namespace tabletop {

class Marimba : public Thing {
    using D = dials::marimba;
    enum Takes { CLAY, SAW, WATER, CLOTH, LIFTED };
    enum Made { BAR };
    static constexpr int BARS = 37, LOW = 48, HANDS = 4;
    static constexpr Rung::Shape SHAPE[8] = { { 74, 0.2f, 1, 0 }, { 128, 0.16f, 1, 1 }, { 205, 0.14f, 0.9f, 2 }, { 331, 0.12f, 0.7f, 1 }, { 520, 0.1f, 0.6f, 3 }, { 868, 0.07f, 0.5f, 4 }, { 1420, 0.05f, 0.4f, 5 }, { 2300, 0.04f, 0.3f, 6 } };
    static constexpr int OPENS = 12;
    static constexpr float AGAIN = 0.045f, ONE = 0.012f, DOWN = 1.1f; // s: until a hand is up for its next note; what is struck together; that a bar takes to come to rest
    // a tube, struck: the air in it, a pipe that is shut below (at C3's length; a shorter one is higher), and its brass
    static constexpr Rung::Shape AIR[4] = { { 130.8f, 0.42f, 1, 0 }, { 392.4f, 0.3f, 0.7f, 0 }, { 654, 0.2f, 0.4f, 1 }, { 915.6f, 0.14f, 0.2f, 1 } },
        SHEET[5] = { { 1180, 0.34f, 1, 1 }, { 1910, 0.3f, 0.8f, 2 }, { 3070, 0.24f, 0.7f, 3 }, { 4630, 0.18f, 0.5f, 2 }, { 6890, 0.1f, 0.4f, 5 } };
    struct Body {
        int8_t at[HANDS] = { 7, 14, 21, 28 }; uint8_t hits[HANDS] = {};
        float ago[HANDS] = { 9, 9, 9, 9 };      // s since each struck
        struct { int8_t bar; float how; } waits[6] = {}; int waiting = 0;
        uint32_t blows = 0; float how = 0;
        float loose[BARS] = {}, fall[BARS] = {}; // how far its cords have given, 1 all the way; s since it went, 0 while it hangs
    } b;
    static_assert(sizeof(Body) <= 1024);
    std::vector<Deeds> deeds;
    Played bars;
    Rung frame, air, brass;
    double sr = 48000;
    uint64_t off = 0;
    float lows[BARS] = {}, cloth[BARS] = {}; // how far down each one is, and whether a cloth lies there
    int turn = 0;

    // where a bar lies: the two rows of a keyboard, low on the left (look.js has them too)
    static bool sharp(int bar) { return 0x54a >> (bar % 12) & 1; }
    static Vec lies(int bar) {
        static constexpr float WHITE[12] = { 0, 0.5f, 1, 1.5f, 2, 3, 3.5f, 4, 4.5f, 5, 5.5f, 6 };
        const float w = float(bar / 12 * 7) + WHITE[bar % 12] + 0.5f;
        return { -60 + 6 * w - 0.025f * w * w, sharp(bar) ? -16.f : 12.f, 0 };
    }
    // a note that it has not, so many octaves up or down
    static int home(int note) {
        if (note < LOW) return note + (LOW - note + 11) / 12 * 12;
        if (note >= LOW + BARS) return note - (note - LOW - BARS + 12) / 12 * 12;
        return note;
    }
    static int under(Vec at) { int best = 0; float near = 1e9f; for (int k = 0; k < BARS; ++k) { const Vec q = lies(k); const float d = std::fabs(q.x - at.x) + (std::fabs(q.y - at.y) > 14 ? 5.f : 0.f); if (d < near) { near = d; best = k; } } return best; }

    // (a bar that rings takes up what is laid on it: it goes down with the weight, and a cloth or a hand that lifts it stops it)
    void done(World& w) {
        const Put& p = w.me();
        off = 0;
        float water = 0;
        for (int i = 0; i < p.laid; ++i) if (p.lies[i].what == WATER) water += p.lies[i].key;
        for (int k = 0; k < BARS; ++k) {
            Deeds& d = deeds[size_t(k)];
            float held = 0;
            d.spots = 0; d.cut = 0; d.shorter = water;
            d.other = {};
            if (const int m = p.of(BAR, k); m >= 0) { // (cut to the same shape, and not tuned again: its tube is still the old bar's)
                using namespace stuff;
                const Material &a = OF[ROSEWOOD], &o = OF[m];
                d.other = { speed(m) / speed(ROSEWOOD), o.density / a.density, a.loss, a.slope, o.loss, o.slope, 1, true };
            }
            const float grams = 420 * d.other.weighs * s88m::exp2(-float(k) / 17); // (from C3's to C6's)
            for (int i = 0; i < p.laid; ++i) {
                const auto& q = p.lies[i]; const int bar = int(q.at * (BARS - 1) + 0.5f);
                if (q.what == CLAY && bar == k && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.5f, 0, 0.006f * q.key, q.key / grams };
                else if (q.what == SAW && bar == k) d.cut = std::min(1.f, d.cut + q.key / 15);
                else if (q.what == CLOTH && std::abs(bar - k) <= 3 && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.1f, 0, 1.2f * q.key, 0.02f }, held = 1;
                else if (q.what == LIFTED && k >= bar && k < bar + int(q.key + 0.5f)) off |= uint64_t(1) << k;
            }
            // (its lowest shape, as StruckKeys.cpp has it: sin and sinh are near enough a cosine there)
            float low = d.other.pitch * (1 - 0.4f * d.cut);
            for (int i = 0; i < d.spots; ++i) { const float there = s88m::cos(3.14159265f * 1.5f * (d.spot[i].at - 0.5f)); low /= std::sqrt(1 + 2 * d.spot[i].share * there * there); }
            if (low != lows[k] || held != cloth[k] || (off >> k & 1)) for (Played::Slot& s : bars.slots) if (s.model && s.what == k) {
                s.hz *= double(low / lows[k]);
                if (held > cloth[k] || (off >> k & 1)) s.goes = true;
            }
            lows[k] = low; cloth[k] = held;
        }
    }
    bool bare(int bar) const { return (off >> bar & 1) || b.fall[bar] > 0; }
    // when: samples into the step, -1 at once
    void strike(World& w, int bar, float how, float hard, float place, float when = -1) {
        const uint32_t n = ++b.blows; b.how = how;
        if (w.silent || (when >= 0 && w.unheard(int(when)))) return;
        done(w);
        if (bare(bar)) { frame.hit(0.7f * how, float(bar) / BARS, 0.35f, when, n * 7919u + w.seed); return; }
        Played::Blow q;
        q.hard = hard; q.place = place; q.ring = w.dial(D::RING); q.set = 50; q.loose = 1.2f; q.gain = s88m::exp2((hard - 0.45f) * 2.4f); q.mouth = w.dial(D::TUBES) * 0.01f; q.deeds = &deeds[size_t(bar)]; q.when = when;
        bars.strike(kind::STRUCK_MARIMBA, bar, float(LOW + bar), how, q, n * 7919u + w.seed);
    }
    // ---- the hands
    // the one that is up, near, and not across another; one that has just struck is slower to come again. -1: none can, as yet
    int hand(int bar) const {
        int best = -1; float far = 1e9f;
        for (int i = 0; i < HANDS; ++i) {
            if (b.ago[i] < AGAIN) continue;
            float d = float(std::abs(b.at[i] - bar)) + 14 * s88m::exp(-b.ago[i] / 0.16f);
            for (int j = 0; j < HANDS; ++j) if (j != i && b.ago[j] < AGAIN && b.ago[j] > ONE && (j < i ? b.at[j] > bar : b.at[j] < bar)) d += 40;
            // (two are held in one fist, and that opens an octave)
            if (b.ago[i ^ 1] < AGAIN && std::abs(b.at[i ^ 1] - bar) > OPENS) d += 40;
            if (d < far) { far = d; best = i; }
        }
        return far < 40 ? best : -1;
    }
    void plays(World& w, int i, int bar, float how) {
        b.at[i] = int8_t(bar); b.ago[i] = 0; ++b.hits[i];
        // (a chord is struck by whoever comes, and each of its notes belongs to the hand that lies in that order)
        for (int j = 0; j < HANDS; ++j) for (int k = j + 1; k < HANDS; ++k) if (b.at[j] > b.at[k] && b.ago[j] <= ONE && b.ago[k] <= ONE) std::swap(b.at[j], b.at[k]);
        int8_t& with = b.at[i ^ 1];
        if (b.ago[i ^ 1] > ONE) with = int8_t(std::clamp<int>(with, std::max(0, bar - OPENS), std::min(BARS - 1, bar + OPENS)));
        // (the others make room)
        for (int j = i - 1; j >= 0; --j) if (b.at[j] > b.at[j + 1] && b.ago[j] >= AGAIN) b.at[j] = int8_t(std::max(0, b.at[j + 1] - 1));
        for (int j = i + 1; j < HANDS; ++j) if (b.at[j] < b.at[j - 1] && b.ago[j] >= AGAIN) b.at[j] = int8_t(std::min(BARS - 1, b.at[j - 1] + 1));
        strike(w, bar, how, w.dial(D::HARD) * 0.01f, w.dial(D::PLACE) * 0.01f);
    }
    // ---- a bar that comes off
    void shaken(World& w, int bar, float joules) {
        const float worn = w.dial(D::CORDS) * 0.01f;
        if (worn <= 0 || b.fall[bar] > 0) return;
        b.loose[bar] = std::min(1.f, b.loose[bar] + std::min(0.6f, s88m::pow(worn, 1.2f) * joules / 0.4f * (0.7f + 0.6f * w.dice(b.blows * 53u + uint32_t(bar))))); // (no one blow takes it off)
        if (b.loose[bar] >= 1) b.fall[bar] = 1e-6f;
    }
    void falling(World& w, int bar) {
        // it tips and meets its tube, slides down between the others, and comes to the floor flat, and once more
        static constexpr float WHEN[8] = { 0.05f, 0.15f, 0.24f, 0.36f, 0.44f, 0.55f, 0.715f, 0.935f }, HOW[8] = { 0.75f, 0.5f, 0.62f, 0.4f, 0.5f, 0.3f, 1, 0.4f };
        const float from = b.fall[bar], to = from + w.dt;
        b.fall[bar] = std::min(9.f, to);
        for (int k = 0; k < 8; ++k) {
            const uint32_t n = uint32_t(bar) * 97u + uint32_t(k) * 13u;
            const float at = WHEN[k] + (k < 6 ? 0.03f * (w.dice(n) - 0.5f) : 0.f), how = HOW[k] * (0.8f + 0.4f * w.dice(n + 1));
            if (!(from < at && at <= to)) continue;
            const bool floor = k > 5;
            if (floor) w.knock(0.3f * how);
            if (w.silent) continue;
            if (floor) frame.hit(0.35f * how, 0.3f, 0.2f, 0, n + w.seed);
            else {
                air.tuned(0, s88m::exp2(float(bar) / 12)); brass.tuned(0, s88m::exp2(float(bar - 12) / 40));
                air.hit(1.1f * how, 0.2f, 0.12f, 0, n + w.seed); brass.hit(0.32f * how, w.dice(n + 2), 0.03f, 0, n + 7 + w.seed);
            }
            Played::Blow q; // (and the bar itself, loose in the air: short, and with no tube under it)
            q.hard = 0.85f; q.place = 0.15f + 0.8f * w.dice(n + 3); q.ring = floor ? 0.f : 22.f; q.set = 50; q.loose = 2; q.mouth = 0; q.gain = 1.3f; q.deeds = &deeds[size_t(bar)];
            bars.strike(kind::STRUCK_MARIMBA, bar, float(LOW + bar), 0.75f * how, q, n * 31u + w.seed);
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; bars.prepare(rate, 8); deeds.assign(BARS, Deeds {}); std::fill_n(lows, BARS, 1.f); frame.provision(rate, SHAPE, 8); air.provision(rate, AIR, 4); brass.provision(rate, SHEET, 5); }
    void reset() override { std::fill_n(lows, BARS, 1.f); std::fill_n(cloth, BARS, 0.f); bars.rest(); frame.rest(); air.rest(); brass.rest(); }
    void begin(World&) override { b = {}; }
    void seam(World&) override { std::fill_n(b.loose, BARS, 0.f); std::fill_n(b.fall, BARS, 0.f); } // (somebody has put the bars back)
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        note = home(note);
        how = std::clamp(how, 0.05f, 1.f);
        const int bar = note - LOW, i = hand(bar);
        if (i >= 0) plays(w, i, bar, how);
        else if (b.waiting < 6) b.waits[b.waiting++] = { int8_t(bar), how };
    }
    void step(World& w) override {
        for (float& t : b.ago) t = std::min(9.f, t + w.dt);
        while (b.waiting > 0) {
            const int bar = b.waits[0].bar, i = hand(bar);
            if (i < 0) break;
            const float how = b.waits[0].how;
            --b.waiting; for (int k = 0; k < b.waiting; ++k) b.waits[k] = b.waits[k + 1];
            plays(w, i, bar, how);
        }
        for (int bar = 0; bar < BARS; ++bar) if (b.fall[bar] > 0 && b.fall[bar] < DOWN) falling(w, bar);
        if (w.silent) return;
        if (++turn >= 8) { turn = 0; done(w); bars.open(w.dial(D::TUBES) * 0.01f); } // (the slide is one for all the tubes)
        bars.block(); frame.step(); air.step(); brass.step();
    }
    // part 0 a bar, 1 the frame
    void hand(World& w, Touch what, int part, float at, float how) override {
        if (what != HIT) return;
        if (part == 1) { const uint32_t n = ++b.blows; if (!w.silent) frame.hit(0.2f + 0.7f * how, at, 0.5f, 0, n * 7919u + w.seed); return; }
        strike(w, std::clamp(int(at * BARS), 0, BARS - 1), 0.2f + 0.7f * how, 0.6f, 0.5f);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec at = w.me().local(q.at); const float force = Rung::force(q.grams, q.speed, 250), soft = Rung::softOf(q.with);
        const bool top = q.way.z < -0.7f || at.z > 70; // (from above it falls on the bars, whatever height it says)
        const uint32_t n = ++b.blows;
        if (!w.unheard(int(q.when))) frame.hit(top ? 0.25f * force : force, at.x / 90 + 0.5f, soft, q.when, n * 7919u + w.seed);
        if (top) {
            const int bar = under(at);
            strike(w, bar, std::min(1.f, 0.3f + 0.6f * force), 0.95f - 0.8f * soft, 0.6f, q.when);
            if (q.with == BRASS || q.with == STEEL) shaken(w, bar, q.joules());
        }
        return true;
    }
    bool spot(const World& w, int me, int note, Vec& at) const override { // (so that other mallets find it: a row of them on a drum of pins)
        note = home(note);
        const Put& p = w.put[me]; const Vec q = lies(note - LOW); const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + c * q.x - s * q.y, p.y + s * q.x + c * q.y, 0 };
        return true;
    }
    void knocked(World& w, float how) override { const uint32_t n = ++b.blows; if (!w.silent) frame.hit(0.3f * how, 0, 0.7f, 0, n); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD);
        for (int i = 0; i < n; ++i) {
            float l = 0, r = 0;
            bars.tick([&](int bar, float y) { const float side = (float(bar) / (BARS - 1) - 0.5f) * 0.5f; l += y * (1 - side); r += y * (1 + side); });
            const int at = std::min(STEP - 1, w.into + i);
            const float f = 0.2f * frame.tick(at) + 0.3f * air.tick(at) + 0.12f * brass.tick(at);
            const auto held = [](float z) { const float a = std::fabs(z); return a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z); };
            out.l[0][i] = held((l + f) * gain); out.r[0][i] = held((r + f) * gain);
        }
        frame.settle(); air.settle(); brass.settle();
    }
    bool quiet() const override { return bars.still() && frame.quiet() && air.quiet() && brass.quiet(); }
    int tell(float* to) const override { for (int i = 0; i < HANDS; ++i) { to[i] = b.at[i]; to[HANDS + i] = b.hits[i]; } to[8] = b.how; to[9] = 0; for (float t : b.fall) to[9] += t > 0; return 10; }
    // a bar: 0..99 how far its cords have given; 100..200 on its way down; 255 on the floor
    int more(uint8_t* to, int most) const override {
        if (most < BARS) return 0;
        for (int i = 0; i < BARS; ++i) to[i] = b.fall[i] >= DOWN ? 255 : b.fall[i] > 0 ? uint8_t(100 + 100 * b.fall[i] / DOWN) : uint8_t(99 * b.loose[i]);
        return BARS;
    }
};

} // namespace tabletop
} // namespace s88
