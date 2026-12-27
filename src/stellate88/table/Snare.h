// The snare drum (ui/table/things/snare). In C++ and not in SPL because it is the engine's own measured drum (Struck.h, JAZZSNARE), whose skin is
// changed here by what lies on it, and a skin has sixty-four shapes that each feel it otherwise.
//
//   two sticks  play the track's notes in turn. Held with ROLL up they go on, never quite alike. C# (a drummer's 37) is the stick laid over the rim
//   the skin    each of its shapes is lower by as much of what lies on it as it moves there: a coin in the middle holds the round ones, and
//               not those that are still there. A slit lets it slack and takes its ring
//   a coin      is thrown by the blow and falls, and each time it lands it is a blow of its own
//   the wires   lie against the lower skin. Off, it is a small tom
#pragma once
#include "Rung.h"
#include "../Struck.h"

namespace s88 {
namespace tabletop {

class Snare : public Thing {
    using D = dials::snare;
    enum Takes { COIN, CLOTH, WATER, SLIT };
    static constexpr int DRUM = 10, SIDE = 15, COINS = 6; // (StruckTables.h)
    static constexpr float WIDE = 17.8f, SKIN = 75, HIGH = 72; // cm to the rim; grams, with the air that goes along; cm over the table
    static constexpr Rung::Shape SHAPE[7] = { { 318, 0.16f, 1.2f, 0 }, { 474, 0.22f, 1, 1 }, { 905, 0.2f, 0.8f, 2 }, { 1480, 0.16f, 0.6f, 3 }, { 2210, 0.12f, 0.5f, 4 }, { 3150, 0.1f, 0.4f, 5 }, { 4700, 0.06f, 0.3f, 6 } };
    struct Body {
        struct Coin { float up = 0, way = 0; } coin[COINS]; // cm over the skin, cm a second
        float next = 0, how = 0.7f, rung = 0;
        int note = -1; uint32_t blows = 0, side = 0;
    } b;
    struct Lies { int what = -1; float key = 0, at = 0; } lies[COINS]; // (the coins, in the order they were laid)
    int coins = 0;
    std::vector<struck::Skin> skin;          // as it is now, and the stick over the rim
    alignas(16) float head[kind::memLen], over[kind::memLen];
    bool rings = false, sides = false;
    Rung shell, change;                      // the shell, and the coins themselves
    double sr = 48000;
    float heard = 0, was[4 * 4 + 6] = {};
    int since = 0;

    static double bessel(int m, double x) { double t = 1; for (int i = 1; i <= m; ++i) t *= x / (2 * i); double sum = t; for (int k = 1; k < 24; ++k) { t *= -x * x / (4.0 * k * (k + m)); sum += t; } return sum; }
    // how far the shape nearest this pitch moves at a place, squared, over its mean on the whole skin
    static float moves(double ratio, double at) {
        static constexpr struct { int m; double x; } SHAPES[] = { { 0, 2.4048 }, { 1, 3.8317 }, { 2, 5.1356 }, { 0, 5.5201 }, { 3, 6.3802 }, { 1, 7.0156 }, { 4, 7.5883 }, { 2, 8.4172 }, { 0, 8.6537 }, { 5, 8.7715 }, { 3, 9.761 }, { 1, 10.1735 } };
        int best = 0; for (int i = 1; i < 12; ++i) if (std::fabs(SHAPES[i].x / 2.4048 - ratio) < std::fabs(SHAPES[best].x / 2.4048 - ratio)) best = i;
        const double x = SHAPES[best].x; const int m = SHAPES[best].m;
        const double j = bessel(m, x * at), n = bessel(m + 1, x);
        return float(j * j / (n * n)); // (round: J0 squared over J1 squared. The others lie two together, a sine and a cosine: half of each, and the mean is half too)
    }
    struck::Play play(const World& w, float vel, float hard, float place) const {
        struck::Play p;
        p.sr = sr; p.vel = vel; p.hard = hard; p.place = 1 - 0.95f * place; p.damp = 0.5f - 0.4f * (w.dial(D::RING) * 0.01f - 0.5f); p.press = 0;
        p.tune = s88m::exp2(double(w.dial(D::TIGHT)) / 12); p.loose = 1.2f; p.seed = p.hit = (b.blows * 7919u + w.seed) | 1u; p.held = false;
        p.spot = 0.5f * place;
        return p;
    }
    // what was done to it, as a skin
    void altered(World& w) {
        const Put& p = w.me();
        float now[4 * 4 + 6] = { w.dial(D::WIRES), w.dial(D::LUG), float(p.laid) };
        int n = 3; for (int i = 0; i < p.laid && n + 3 <= int(sizeof now / sizeof *now); ++i) { now[n++] = float(p.lies[i].what); now[n++] = p.lies[i].key; now[n++] = p.lies[i].at; }
        coins = 0; for (int i = 0; i < p.laid && coins < COINS; ++i) if (p.lies[i].what == COIN) lies[coins++] = { COIN, p.lies[i].key, p.lies[i].at };
        if (std::memcmp(now, was, sizeof now) == 0) return;
        std::memcpy(was, now, sizeof now);
        const struck::Skin& o = struck::skinOf(DRUM); struck::Skin& s = skin[0];
        const float wires = now[0] * 0.01f, lug = now[1] * 0.01f;
        float water = 0, slit = 0;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == WATER) water += 10 * p.lies[i].key; else if (p.lies[i].what == SLIT) slit += p.lies[i].key; }
        slit = std::min(1.f, slit / (2 * WIDE));
        for (int j = 0; j < o.nMode; ++j) {
            const double ratio = o.hz[j] / 200;
            double more = 1 + double(water) / SKIN, lost = 0;
            for (int i = 0; i < p.laid; ++i) {
                if (p.lies[i].what != COIN && p.lies[i].what != CLOTH) continue;
                const float m = moves(ratio, std::min(0.97f, p.lies[i].at));
                if (p.lies[i].what == COIN) { more += double(p.lies[i].key) / SKIN * m; lost += 0.12 * double(p.lies[i].key) * m; }
                else { more += 0.1 * double(p.lies[i].key) / 10 * m; lost += 9 * double(p.lies[i].key) * (0.3 + m); }
            }
            // (a lug let go: half of the shapes lie across it and drop, the others hardly know)
            const double slack = (1 - 0.42 * double(slit)) * (1 - double(lug) * (j & 1 ? 0.16 : 0.03));
            s.hz[j] = o.hz[j] * slack / std::sqrt(more);
            s.loss[j] = (o.loss[j] + lost + 0.25 * double(water)) * (1 + 7 * double(slit) + 0.8 * double(lug));
        }
        // the wires are what is heard over a kilohertz or so after the stick has left: gone, or loose and long, or drawn tight and short
        for (int k = 0; k < struck::NBAND; ++k) {
            const float in = std::clamp((float(k) - 4) / 3, 0.f, 1.f), off = wires <= 0.005f ? 1 : 0;
            for (int q = 0; q < struck::NSTROKE; ++q) s.band[q][k] = o.band[q][k] < -150 ? o.band[q][k] : o.band[q][k] + double(in * (off * -26 + (1 - off) * (3 * (0.5f - wires))) - 9 * slit * in - 0.02f * water * in + (1 - in) * 5 * slit);
            const float quick = off > 0 ? 1 + 4 * in : 1 + in * (s88m::exp2(2 * (wires - 0.5f)) - 1);
            s.fast[k] = o.fast[k] * double(quick) * (1 + 0.8 * double(slit)); s.slow[k] = o.slow[k] * double(quick);
        }
        s.glide = 14 * (1 + 2 * double(slit)); s.glideMs = 60;
        shell.tuned(0.02f * water, 1);
    }
    // vel 0..1; place 0 the middle, 1 the rim
    void blow(World& w, float vel, float hard, float place, float force, bool stick) {
        ++b.blows; if (stick) ++b.side;
        b.rung = 1; altered(w);
        for (int i = 0; i < coins; ++i) if (b.coin[i].up < 0.5f) b.coin[i].way = std::max(b.coin[i].way, 260 * vel * std::sqrt(force) / std::sqrt(1 + lies[i].key / 12) * (0.35f + 0.65f * std::sqrt(std::min(1.f, 0.4f * moves(1, std::min(0.95f, lies[i].at))))) * (0.8f + 0.4f * World::some(b.blows * 31u + uint32_t(i))));
        if (w.silent) return;
        const struck::Play p = play(w, vel, hard, place);
        if (rings) struck::again(head, skin[0], p, force); else struck::start(head, skin[0], p, force);
        rings = true;
    }
    void strike(World& w, int note, float how) {
        const float some = World::some(b.blows * 977u + 5) * 2 - 1;
        const float hard = std::clamp(w.dial(D::STICK) * 0.01f + 0.05f * some, 0.f, 1.f), place = std::clamp(w.dial(D::PLACE) * 0.01f + 0.05f * some, 0.f, 1.f);
        if (note % 12 == 1) {
            ++b.blows; ++b.side; b.rung = 0.5f;
            if (!w.silent) { struck::Play p = play(w, how, hard, 0.5f); if (sides) struck::again(over, skin[1], p, 1); else struck::start(over, skin[1], p, 1); sides = true; shell.hit(0.10f * how, 0.4f, 0.1f, 0, b.blows); }
            return;
        }
        blow(w, how, hard, place, 1, true);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; skin.assign(2, struck::skinOf(DRUM)); skin[1] = struck::skinOf(SIDE); shell.provision(rate, SHAPE, 7);
        static constexpr Rung::Shape METAL[4] = { { 5230, 0.09f, 1, 0 }, { 7990, 0.07f, 0.7f, 1 }, { 11200, 0.05f, 0.5f, 1 }, { 14100, 0.03f, 0.3f, 2 } };
        change.provision(rate, METAL, 4); was[2] = -1;
    }
    void reset() override { rings = sides = false; shell.rest(); change.rest(); heard = 0; was[2] = -1; }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        b.note = note; b.how = std::clamp(how, 0.05f, 1.f); b.next = 0;
        strike(w, note, b.how);
    }
    void step(World& w) override {
        const float dt = STEP / float(sr), roll = w.dial(D::ROLL) * 0.01f;
        if (b.note >= 0 && !(w.chosen == w.self && (w.down[b.note >> 5] >> (b.note & 31) & 1))) b.note = -1;
        if (b.note >= 0 && roll > 0.005f) { b.next += dt * (5 + 21 * roll); if (b.next >= 1) { b.next -= 1 + 0.12f * (World::some(b.blows * 61u) * 2 - 1); strike(w, b.note, b.how * (0.62f + 0.16f * World::some(b.blows * 13u))); } }
        b.rung *= 1 - 7 * dt;
        for (int i = 0; i < COINS; ++i) {
            Body::Coin& q = b.coin[i];
            if (i >= coins) { q = {}; continue; }
            if (q.up <= 0 && q.way <= 0) continue;
            q.way -= 981 * dt; q.up += q.way * dt;
            if (q.up > 0 || q.way >= 0) continue;
            const float fast = -q.way; q.up = 0; q.way = fast * (0.42f + 0.2f * World::some(uint32_t(i) * 7u + b.blows * 3u + uint32_t(fast * 10)));
            if (q.way < 6) q.way = 0;
            if (w.silent) continue;
            change.hit(std::min(0.5f, fast * lies[i].key * 0.00018f), 0.3f, 0, 0, uint32_t(fast * 97));
            struck::Play p = play(w, 0.45f, 0.75f, lies[i].at); p.hit = uint32_t(fast * 131) | 1u;
            const float force = std::min(0.4f, fast * lies[i].key * 0.00016f);
            if (rings) struck::again(head, skin[0], p, force); else { struck::start(head, skin[0], p, force); rings = true; }
        }
        if (w.silent) return;
        if (++since >= 8) {
            since = 0; altered(w);
            if (rings) { if (struck::done(head)) rings = false; else struck::control(head, skin[0], play(w, b.how, 0.5f, w.dial(D::PLACE) * 0.01f)); }
            if (sides && struck::done(over)) sides = false;
        }
        shell.step(); change.step();
    }
    // ---- struck: on the skin, or on the shell
    void hit(World& w, const Blow& q) {
        const auto at = w.me().local(q.at); const float r = std::sqrt(at.x * at.x + at.y * at.y) / WIDE, force = Rung::force(q.grams, q.speed, 300), soft = Rung::softOf(q.with);
        if (at.z > HIGH - 4 || q.way.z < -0.7f) blow(w, 0.85f, 0.95f - 0.8f * soft, std::min(1.f, r), std::min(3.f, 1.6f * force), false);
        else { ++b.blows; b.rung = 0.4f; if (!w.unheard(int(q.when))) shell.hit(force, r, soft, q.when, b.blows * 7919u + w.seed); }
    }
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) blow(w, 0.25f + 0.7f * how, 0.35f, std::clamp(at, 0.f, 1.f), 1, false); }
    bool struck(World& w, const Blow& q) override { if (q.with != WRENCH) hit(w, q); return true; }
    void knocked(World& w, float how) override { for (int i = 0; i < coins; ++i) if (b.coin[i].up <= 0) b.coin[i].way = 90 * how; if (!w.silent) shell.hit(0.2f * how, 0, 0.6f, 0, ++b.blows); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), off = 1 - 9 / float(sr);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            float sum = 0.16f * shell.tick(at) + 0.05f * change.tick(at);
            if (rings) sum += struck::tick(head);
            if (sides) sum += struck::tick(over);
            heard = std::max(heard * off, std::fabs(sum));
            const float z = sum * gain, a = std::fabs(z);
            out.l[0][i] = out.r[0][i] = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        shell.settle(); change.settle();
    }
    bool quiet() const override { return !rings && !sides && shell.quiet() && change.quiet(); }
    int tell(float* to) const override { // (how many strokes the sticks have made, how far the skin swings, and where the coins are)
        to[0] = float(b.side % 1024); to[1] = b.rung; to[2] = b.how; to[3] = float(b.note >= 0 && b.note % 12 == 1);
        for (int i = 0; i < COINS; ++i) to[4 + i] = b.coin[i].up;
        return 4 + COINS;
    }
};

} // namespace tabletop
} // namespace s88
