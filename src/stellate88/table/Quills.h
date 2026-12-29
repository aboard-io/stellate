// The tremolo wheel (ui/table/things/quills). In C++ and not in SPL because its quills pass the strings where a belt has turned them
// within these same sixteen samples, and the strings are the engine's measured mandolin's (Played.h, Guitar.h).
//
//   the wheel  has quills all round it, set by hand: no two are as long, as stiff or as far from the next. Its shaft stands over the strings and along them, so each quill
//              crosses first one pair of strings and then the other
//   let down   it plucks them. A little way, and only the longest quills reach; farther, and all do, and each bends more before it lets
//              go. So how far it is let down is how loud it is, and that is what a cam moves
//   along      the strings it slides on its shaft: near the bridge hard and bright, over the middle round and hollow
//   the string goes on under each new pluck: the quill takes a little of what it had, and gives more
#pragma once
#include "Played.h"

namespace s88 {
namespace tabletop {

class Quills : public Thing {
    using D = dials::quills;
    static constexpr float ROUND = 31.4f, APART = 1.96f; // cm round the wheel's quills, and from one pair of strings to the other
    struct Body {
        double turn = 0;
        float belt = 0, rev = 0, spin = 0, hit[2] = {}, wet = 0, shake = 0;
        int held[2] = { -1, -1 };     // the notes that keys hold the strings down at
        int next = 0; uint32_t plucks = 0;
    } b;
    struct Due { int at = -1, course = 0; float force = 0, place = 0, stiff = 0, note = 60; uint32_t n = 0; } due[16];
    Played strings;
    float loud = 0;
    int lasted = STEP;
    float stopped[2] = { -1, -1 }; // (for the picture)
    bool sounding = false;

    static float gearOf(float k) { static constexpr float G[] = { 0.5f, 1, 2, 3, 4, 6, 8, 12 }; return G[std::clamp(int(k), 0, 7)]; }
    // what a pair of strings is stopped at. -1: it is let alone
    float noteOf(const World& w, int course) const {
        if (w.dial(D::KEYS) > 0) return b.held[course] >= 0 ? float(b.held[course]) : -1.f;
        const int d = int(w.dial(course ? D::SECOND : D::FIRST));
        return d <= 0 ? -1.f : w.degree(d - 1, int(w.dial(D::OCTAVE)));
    }
    void pluck(World& w, int course, int64_t cell, int at, float swift) {
        const float note = noteOf(w, course);
        if (note < 0) return;
        const int many = int(w.dial(D::QUILLS)), quill = int(((cell % many) + many) % many);
        const uint32_t n = uint32_t(cell & 0xffff) * 73u + uint32_t(course) * 40503u + w.seed * 104729u + uint32_t(w.self) * 7919u;
        const float short_ = 0.34f * w.dice(uint32_t(quill) * 17u + 60u), deep = w.dial(D::DOWN) * 0.01f + 0.08f * b.shake * (World::some(n + 5u) * 2 - 1);
        const float bites = std::min(1.f, 1.22f * deep - short_ + 0.05f * (World::some(n) * 2 - 1));
        if (bites <= 0.02f) return;
        const float force = std::clamp((0.10f + 0.80f * bites) * (0.86f + 0.14f * std::min(1.f, swift / 60)) * (course ? 0.92f : 1.f) * (1 + 0.10f * (World::some(n + 9u) * 2 - 1)), 0.03f, 1.f);
        ++b.plucks;
        b.hit[course] = std::max(b.hit[course], force);
        w.hit(int(note + 0.5f), force, float(at));
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, course, force, 0.22f * (w.dice(uint32_t(quill) * 29u + 90u) - 0.5f), 0.34f * (w.dice(uint32_t(quill) * 37u + 190u) - 0.5f), note, n }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { strings.prepare(rate, 4); reset(); }
    void reset() override { strings.rest(); for (Due& q : due) q = {}; loud = 0; lasted = STEP; sounding = false; }
    void begin(World& w) override { b = Body(); b.spin = w.dial(D::SPEED); }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        for (int c = 0; c < 2; ++c) stopped[c] = noteOf(w, c);
        for (float& h : b.hit) { h *= 1 - std::min(1.f, dt * 9); World::settle(h); }
        b.shake *= 1 - std::min(1.f, dt * 6); World::settle(b.shake);
        b.wet *= 1 - dt * 0.04f; World::settle(b.wet);
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        // ---- the belt turns it through a gear; without one, somebody at the crank
        if (std::fabs(b.belt) > 1e-5f) b.spin = b.belt * gearOf(w.dial(D::GEAR));
        else { b.spin += (w.dial(D::SPEED) - b.spin) * std::min(1.f, dt * 5); World::settle(b.spin); }
        b.belt = 0;
        const double was = b.turn;
        b.turn += double(b.spin) * dt;
        const double many = double(w.dial(D::QUILLS));
        for (int c = 0; c < 2; ++c) {
            const double p = (was - c * double(APART / ROUND)) * many, q = (b.turn - c * double(APART / ROUND)) * many;
            // (each quill stands a little before or after its place, and always the same one. A step is far shorter than from one to the next)
            for (int64_t cell = int64_t(std::floor(std::min(p, q))); cell <= int64_t(std::floor(std::max(p, q))) + 1; ++cell) {
                const int n = int(many), quill = int(((cell % n) + n) % n);
                const double at = double(cell) + 0.20 * (double(w.dice(uint32_t(quill) * 53u + 300u)) - 0.5) - 1e-6;
                if (q > p ? at >= p && at < q : at < p && at >= q) pluck(w, c, cell, int(std::clamp(std::fabs((at - p) / (q - p)), 0., 0.99) * w.span), std::fabs(b.spin) * ROUND);
            }
        }
    }
    // a finger stops one pair at the note, and the next key's the other
    void key(World&, int note, float) override { int n = note; while (n < 50) n += 12; while (n > 96) n -= 12; const int c = b.held[0] < 0 ? 0 : b.held[1] < 0 ? 1 : b.next; b.held[c] = n; b.next = 1 - c; }
    void held(World&, bool down) override { if (!down) b.held[0] = b.held[1] = -1; }
    void transmitted(World& w, const Blow& q, float dv) override {
        const float place = std::clamp(w.me().local(q.at).x/68,-.45f,.45f);
        for (int c = 0; c < 2; ++c) {
            const float note = noteOf(w,c);
            if (note < 0) continue;
            const uint32_t seed = q.n + uint32_t(c)*7919u;
            for (Due& d : due) if (d.at < 0) {
                d = {int(q.when+w.sr*.018*World::some(seed)),c,
                     dv*(.24f+.32f*World::some(seed+1)),place,-.12f,note,seed};
                break;
            }
        }
    }
    void knocked(World&, float how) override { b.shake = std::min(1.f, b.shake + how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0) strings.block();
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 1.9f;
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                Played::Blow how;
                how.hard = std::clamp(0.80f * w.dial(D::HARD) * 0.01f + q.stiff * 0.8f, 0.f, 1.f); how.place = std::clamp(w.dial(D::PLACE) * 0.01f + q.place, 0.f, 1.f); how.body = 0;
                how.ring = w.dial(D::RING) * (1 - 0.5f * b.wet); how.set = 50; how.more = 40; how.string = true; how.loose = 1.8f; how.twin = 0;
                strings.strike(kind::GUITAR_MANDOLIN, q.course, q.note - 0.4f * b.wet, 0.15f + 0.66f * q.force, how, q.n);
                q.at = -1;
            }
            float l = 0, r = 0;
            strings.tick([&](int c, float v) { const float side = c ? 0.18f : -0.18f; l += v * (1 - side); r += v * (1 + side); });
            if (w.thrown()) w.conduct(x,1.16f*(l+r));
            l *= gain; r *= gain;
            peak = std::max(peak, std::max(std::fabs(l), std::fabs(r)));
            out.l[0][x] = l; out.r[0][x] = r;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        sounding = !strings.still();
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !sounding; }
    // the wheel, in turns, and how fast it goes; each pair's last pluck, dying; the belt's wheel; what the pairs are stopped at
    int tell(float* to) const override { to[0] = float(b.turn - std::floor(b.turn)); to[1] = b.spin; to[2] = b.hit[0]; to[3] = b.hit[1]; to[4] = b.shake; to[5] = b.wet; to[6] = b.rev; to[7] = stopped[0]; to[8] = stopped[1]; return 9; }
};

} // namespace tabletop
} // namespace s88
