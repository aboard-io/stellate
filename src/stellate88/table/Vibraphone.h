// The vibraphone (ui/table/things/vibraphone). In C++ and not in SPL because the vanes that open and shut its tubes stand where a belt
// from another wheel has turned them within these same sixteen samples, and the bars are the engine's measured ones (Played.h).
//
//   a bar      is aluminium, cut under its middle until its second mode is two octaves over the first. It rings for some ten seconds
//   a tube     under it is as long as a quarter of its note's wave, and gives nearly all that is heard of that note, and nothing of the
//              others. So a vane that stands across its mouth takes the note away and leaves the bar's own thin ring
//   the shaft  goes through all the tubes with a vane in each: open twice in a turn. Its motor turns it, or a belt through a gear, or a
//              wind if there is neither, or a hand that has hold of it. No vane was fixed quite like the next
//   the barrel on the belt's wheel has a peg for each stroke, and lets the mallets fall in one of a few orders. Each peg has its own
//              height, the same at every turn
#pragma once
#include "Played.h"
#include "Rung.h"
#include "Under.h"

namespace s88 {
namespace tabletop {

class Vibraphone : public Thing {
    using D = dials::vibraphone;
    static constexpr int MANY = 6;
    static constexpr float HIGH = 74, APART = 5.6f; // cm: the bars over the table, and one from the next (look.js has them too)
    struct Body {
        double arm = 0, vane = 0;     // turns: the belt's wheel, the shaft
        float belt = 0, rev = 0, spin = 0, spins = 0; // turns a second; and the shaft's
        float sweep = 0, wet = 0, shake = 0, hit[MANY] = {};
        uint32_t blows = 0;
        float loose[MANY] = {};       // how far the cords of each bar have given: at 1 it is off, and lies in the frame
        bool stuck = false;           // the shaft of its vanes is bent
    } b;
    struct Due { int at = -1, bar = 0; float force = 0; uint32_t n = 0; } due[24];
    Played bars;
    float loud = 0;
    int lasted = STEP;
    bool sounding = false;

    static float noteOf(const World& w, int k) { return w.tuned(k, int(w.dial(D::TUNED)), int(w.dial(D::DEGREE)), int(w.dial(D::OCTAVE))); }
    static float gearOf(float k) { static constexpr float G[] = { 0.25f, 0.5f, 1, 2, 3, 4, 6, 8 }; return G[std::clamp(int(k), 0, 7)]; }
    // how far tube k is open: a flat vane, a little smaller than the tube
    float open(const World& w, int k) const {
        const double a = b.vane + double(w.dial(D::SHAFT)) * 0.01 + 0.012 * (double(w.dice(uint32_t(k) + 40u)) - 0.5) + 0.25;
        const float s = std::fabs(s88m::sin(float((a - std::floor(a)) * 6.283185307)));
        return 0.06f + 0.94f * s;
    }
    void blow(World& w, int bar, float force, int at = 0, float late = 0) {
        if (b.loose[bar] >= 1) return; // (there is nothing there to strike)
        force = std::clamp(force, 0.02f, 1.f);
        ++b.blows;
        b.hit[bar] = std::max(b.hit[bar], force);
        w.hit(int(noteOf(w, bar) + 0.5f), force, float(at));
        at += int((0.022f * w.dice(b.blows * 7u + 900u) + 0.012f * w.dice(uint32_t(bar) + 950u)) * float(w.sr) * late); // (no mallet falls from quite the same height)
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, bar, force, b.blows * 2654435761u + w.seed }; return; }
    }
    // the bars that the barrel's n-th peg lets the mallets fall on
    void peg(World& w, int64_t n, int at) {
        static constexpr int8_t ORDER[5][16] = {
            { 0, 1, 2, 3, 4, 5, -1 }, { 0, 1, 2, 3, 4, 5, 4, 3, 2, 1, -1 }, { 0, 2, 4, 1, 3, 5, -1 }, { 0, 3, 1, 4, 2, 5, -1 }, { 0, -1 } };
        const int how = std::clamp(int(w.dial(D::BARREL)) - 1, 0, 4);
        int many = 0; while (many < 16 && ORDER[how][many] >= 0) ++many;
        const int i = int(((n % many) + many) % many);
        const auto force = [&](int bar) { return (i == 0 ? 0.66f : 0.46f) + 0.34f * (w.dice(uint32_t(i * 7 + bar) + 200u) - 0.5f) + 0.16f * (w.dice(uint32_t(n & 1023) * 3u + uint32_t(bar) + 700u) - 0.5f); };
        if (how == 4) for (int k = 0; k < MANY; ++k) blow(w, k, force(k) * 0.8f, at, 1.6f); // (all of them)
        else if (how == 3) { blow(w, ORDER[how][i], force(0), at, 0.6f); blow(w, (ORDER[how][i] + 2) % MANY, force(1) * 0.85f, at, 1); }
        else blow(w, ORDER[how][i], force(0), at, 0.6f);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { bars.prepare(rate, MANY * 2 + 2); reset(); }
    int finger = -1;
    void hand(World&, Touch what, int, float at, float how) override {
        if (what == FINGER) finger = how > 0 ? std::clamp(int(at*MANY),0,MANY-1) : -1;
    }
    void reset() override { finger = -1; bars.rest(); for (Due& q : due) q = {}; loud = 0; lasted = STEP; sounding = false; }
    void begin(World& w) override { b = Body(); b.sweep = w.dial(D::SWEEP); b.spin = b.spins = std::fabs(w.dial(D::MOTOR)); }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        for (float& h : b.hit) { h *= 1 - std::min(1.f, dt * 5); World::settle(h); }
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        b.wet *= 1 - dt * 0.03f; World::settle(b.wet);
        // ---- the shaft
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        const bool belted = std::fabs(b.belt) > 1e-5f;
        const double was = b.arm;
        b.arm += double(b.belt) * dt;
        const float gear = gearOf(w.dial(D::GEAR));
        if (belted) { b.vane += double(b.belt * gear) * dt; b.spin = b.belt * gear; b.spins = b.spin; }
        else {
            float to = w.dial(D::MOTOR);
            if (to <= 0) { const Vec u = w.wind({ w.me().x, w.me().y, HIGH - 8 }, w.self); to = std::min(4.f, std::sqrt(u.x * u.x + u.y * u.y) / 90); if (to < 0.02f) to = 0; }
            b.spin += (to - b.spin) * std::min(1.f, dt * 3); World::settle(b.spin);
            if (b.stuck) b.spin = 0;
            b.vane += double(b.spin) * dt; b.spins = b.spin;
        }
        if (std::fabs(b.vane) > 4096) b.vane -= std::copysign(4096., b.vane);
        b.belt = 0;
        // ---- the barrel
        if (w.dial(D::BARREL) > 0 && belted) {
            const double many = double(w.dial(D::STROKES)), p = was * many, q = b.arm * many;
            const double from = std::floor(p - 1e-6), to = std::floor(q - 1e-6);
            if (from != to) { const double cell = std::max(from, to); peg(w, int64_t(cell), int(std::clamp(std::fabs((cell - p) / (q - p)), 0., 0.99) * w.span)); }
        }
        // ---- a mallet drawn across them
        const float to = w.dial(D::SWEEP);
        const int at = int(std::floor(b.sweep / 100 * MANY)), now = int(std::floor(to / 100 * MANY));
        if (at != now) blow(w, std::clamp(now, 0, MANY - 1), 0.30f + 0.6f * std::sqrt(std::min(1.f, std::fabs(to - b.sweep) / dt / 700)));
        b.sweep = to;
    }
    void transmitted(World& w, const Blow& q, float dv) override {
        const float at = .5f + w.me().local(q.at).y/w.me().kind->d;
        for (int i = 0; i < MANY; ++i) {
            const float d = at - (float(i)+.5f)/MANY;
            const float force = dv*(.25f+.75f/(1+24*d*d));
            if (b.loose[i] < 1) blow(w,i,.42f*force,int(q.when));
        }
    }
    void key(World& w, int note, float how) override {
        int best = 0; float off = 1e9f;
        for (int k = 0; k < MANY; ++k) { const float d = std::fabs(noteOf(w, k) - float(note)), e = std::fmod(d, 12.f), f = std::min(e, 12 - e) * 100 + d; if (f < off) { off = f; best = k; } }
        blow(w, best, std::clamp(0.2f + 0.8f * how, 0.f, 1.f));
    }
    bool meets(World& w, Loose& q) override {
        if (q.at.z > HIGH - 3 && q.v.z < -25) blow(w, std::clamp(int(std::floor(w.me().local(q.at).y / APART + MANY / 2.f)), 0, MANY - 1), std::min(1.f, -q.v.z / 260 * std::sqrt(q.grams / 5)));
        return false;
    }
    // a blow: every bar that it covers, and a hard one tears them off their cords, or bends the shaft of the vanes in the tubes
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec at = w.me().local(q.met.on ? q.met.at : q.at); const float force = Rung::force(q.grams, q.speed, 250), hard = q.joules();
        if (at.z > HIGH - 4) {
            float y0 = at.y - q.wide * 0.5f, y1 = at.y + q.wide * 0.5f;
            if (q.body >= 0) { const Sole f = footprint(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self), 1.5f, [](Vec) { return true; }); y0 = f.y0; y1 = f.y1; }
            int n = 0;
            for (int pass = 0; pass < 2; ++pass) for (int k = 0; k < MANY; ++k) if (const float y = (float(k) + 0.5f - MANY / 2.f) * APART; b.loose[k] < 1 && y > y0 - APART * 0.45f && y < y1 + APART * 0.45f) {
                if (!pass) { ++n; continue; }
                blow(w, k, std::min(1.f, 0.35f + 0.5f * force), int(q.when));
                if (q.body >= 0) b.loose[k] += hard / float(n) / 20;
            }
        } else if (hard > 20) b.stuck = true;
        b.shake = std::min(1.f, b.shake + force);
        return true;
    }
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        if (how > 0.08f) blow(w, int(w.dice(uint32_t(w.now) * 3u) * 5.99f), how * 0.4f);
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0) {
            for (int k = 0; k < MANY; ++k) bars.open(k, open(w, k));
            if (sounding && w.thrown() && !(w.now & 15)) {
                for (Played::Slot& s : bars.slots) if (s.model && !s.goes) {
                    const float y = (float(s.what)+.5f-MANY/2.f)*APART;
                    if (s.what == finger || padded(w,{0,y,HIGH},{w.me().kind->w*.45f,APART*.45f,2}))
                        s.goes = true;
                }
            }
            bars.block();
        }
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.9f;
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                Played::Blow how;
                how.hard = 0.12f + 0.62f * w.dial(D::HARD) * 0.01f; how.ring = w.dial(D::RING) * (1 - 0.6f * b.wet); how.set = 40; how.loose = 3; how.twin = 0.14f; how.mouth = open(w, q.bar);
                bars.strike(kind::STRUCK_VIBES, q.bar, noteOf(w, q.bar) - 0.3f * b.wet, 0.25f + 0.72f * q.force, how, q.n);
                q.at = -1;
            }
            float l = 0, r = 0;
            bars.tick([&](int bar, float v) { const float side = 0.11f * float(2 * bar - MANY + 1); l += v * (1 - side); r += v * (1 + side); });
            l *= gain; r *= gain;
            peak = std::max(peak, std::max(std::fabs(l), std::fabs(r)));
            out.l[0][x] = l; out.r[0][x] = r;
        }
        loud = std::max(peak, loud * (1 - 0.0006f * float(n)));
        sounding = !bars.still();
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !sounding; }
    // the shaft, in turns, and how fast it goes; the barrel, in turns, and how fast; each bar's last blow, dying; water
    int tell(float* to) const override { to[0] = float(b.vane - std::floor(b.vane)); to[1] = b.spins; to[2] = float(b.arm - std::floor(b.arm)); to[3] = b.rev; for (int k = 0; k < MANY; ++k) to[4 + k] = b.hit[k]; to[10] = b.wet; to[11] = b.shake; to[12] = b.stuck ? 64.f : 0.f; for (int k = 0; k < MANY; ++k) if (b.loose[k] >= 1) to[12] += float(1 << k); return 13; } // (last which bars are off, a bit each, and whether the shaft is bent)
};

} // namespace tabletop
} // namespace s88
