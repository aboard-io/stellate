// The kick drum (ui/table/things/kick). In C++ and not in SPL because it is the engine's own measured drum (Struck.h, JAZZKICK and ROOMKICK),
// whose two skins are changed here by what stands in the shell and by what has been done to them.
//
//   the beater   plays the track's notes, on the skin that looks at the player. Felt is on the skin for some thousandths of a second, wood for
//                one. Held down it stays in the skin (BURY), and the skin has no room to ring; let off, it has
//   two skins    and the air between them. A blow on the one is a push on the other, a thousandth of a second later. With a hole in the front
//                one the air goes out there, once, and that is the thump; whole, it is a spring, and the drum is a slow bell. With none it is a tub
//   the pillow   lies against both of them, and what it touches is still
//   water        stands in the shell as high as the front lets it, and wets the feet of both skins. A coin lies in there too, and jumps
//   the skin     is not for ever: what is too hard for it goes through, and it is a flap with a hole in it
//   it hears     what is led into it moves both skins, as far as their lowest shapes will go
#pragma once
#include "Rung.h"
#include "Under.h"
#include "Rough.h"
#include "../Struck.h"

namespace s88 {
namespace tabletop {

class Kick : public Thing {
    using D = dials::kick;
    enum Takes { COIN, WATER, SLIT };
    enum Fronts { NONE, HOLED, WHOLE };
    static constexpr int NEAR = 8, FAR = 9, COINS = 6, CUTS = 3; // (StruckTables.h: what the two skins are)
public:
    // cm, look.js has the same: the shell's radius and half its depth, how high its middle is, how far its skins go, the hole and where it is
    static constexpr float WIDE = 25.4f, HALF = 18, HIGH = 28.4f, HOOP = 27.2f, HOLE = 6.4f, HOLE_X = 9.5f, HOLE_Z = -8.5f, SKIN = 260;
private:
    static constexpr Rung::Shape SHAPE[9] = { { 131, 0.10f, 1, 0 }, { 188, 0.085f, 1, 1 }, { 263, 0.07f, 0.9f, 2 }, { 377, 0.055f, 0.8f, 1 }, { 541, 0.04f, 0.65f, 3 }, { 802, 0.028f, 0.5f, 4 }, { 1240, 0.018f, 0.4f, 3 }, { 1910, 0.012f, 0.3f, 5 }, { 3050, 0.008f, 0.2f, 6 } };
    struct Body {
        struct Coin { float up = 0, way = 0; } coin[COINS];
        float ago = 9, in = 0, how = 0.7f, rung = 0, place = 0; // s since the beater struck; how far it is held in the skin; the last blow, how far the skin swings, and where it fell
        int note = -1; uint32_t blows = 0, hits = 0;
        float lugs = 0;                             // how much looser than LUG says a bent hoop has left them
        float torn = 0, sore = 0;                   // cm of a hole that a beater has made; what the skin has borne towards it, joules
        struct Cut { float x = 0, y = 0, turn = 0, cm = 0; } cut[CUTS]; int cuts = 0;
    } b;
    std::vector<struck::Skin> skin;                 // the two, as they are now
    alignas(16) float head[kind::memLen], back[kind::memLen];
    bool finger = false;
    bool rings = false, answers = false;
    struct Due { int at = -1; float vel = 0, hard = 0, place = 0, force = 0; uint32_t n = 0; } due[6];
    Rung shell;
    Rough<8> coins;
    Fizz wet;
    double sr = 48000;
    static constexpr int SEEN = 12;
    float was[SEEN] = {}, shakes = 0;
    uint32_t turned = 0;
    int since = 0;
    float water = 0, lies[COINS] = {}; int many = 0;

    static float up(const World& w) { return w.dial(D::PLACE) * 0.0079f; } // (its shaft is let down so far)
    // what was done to it, as two skins
    void altered(World& w) {
        const Put& p = w.me();
        const int front = std::clamp(int(w.dial(D::FRONT) + 0.5f), 0, 2);
        float slit = 0, litres = 0; many = 0;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == WATER) litres += p.lies[i].key; else if (p.lies[i].what == SLIT) slit += p.lies[i].key; else if (many < COINS) lies[many++] = p.lies[i].key; }
        for (int i = 0; i < b.cuts; ++i) slit += b.cut[i].cm;
        water = front == NONE ? 0 : front == HOLED ? std::min(litres, 9.7f) : litres; // (it runs out where there is a way)
        const float in = std::floor(b.in * 8 + 0.5f) / 8;
        const float now[SEEN] = { float(front), w.dial(D::PILLOW), std::min(100.f, w.dial(D::LUG) + b.lugs), water, slit, b.torn, in, w.dial(D::RING) };
        if (std::memcmp(now, was, sizeof now) == 0) return;
        std::memcpy(was, now, sizeof now); ++turned;
        const float soft = w.dial(D::PILLOW) * 0.01f, lug = std::min(100.f, w.dial(D::LUG) + b.lugs) * 0.01f, tear = std::min(1.f, (slit + 2.5f * b.torn) / (2 * WIDE)), low = std::min(1.f, water / 22);
        const float ring = s88m::exp2((0.5f - w.dial(D::RING) * 0.01f) * 3);
        // ---- the one that is struck. The table's was recorded from in front, in a room. Whoever stands by it has more of what is over its bottom
        const struck::Skin& o = struck::skinOf(NEAR); struck::Skin& s = skin[0];
        for (int j = 0; j < o.nMode; ++j) {
            const double f = o.hz[j], u = std::clamp(std::log2(f / 100) / 2.2, 0., 1.);
            // (air shut in is a spring: it holds the round shapes, which push it, and not those that only stir it)
            const double air = front == WHOLE && j % 3 == 0 ? 1.06 : front == NONE ? 1.04 : 1;
            const double slack = air * (1 - 0.45 * double(tear)) * (1 - double(lug) * (j & 1 ? 0.17 : 0.04)) / std::sqrt(1 + 0.9 * double(low) + 0.05 * double(in));
            s.hz[j] = f * slack;
            const double lost = (front == NONE ? 9. : front == HOLED ? 6. : 0.) + double(soft) * (8 + 55 * u) + double(in) * (22 + 40 * u) + 30 * double(low);
            s.loss[j] = (o.loss[j] * (0.8 + 0.5 * u) + lost) * double(ring) * (1 + 5 * double(tear) + 0.7 * double(lug));
            s.g[0][j] = o.g[0][j] * std::pow(10., BODY * std::sin(3.14159265 * std::clamp(std::log2(f / 105) / 4.6, 0., 1.)) / 20) * (front == NONE && j ? 1.25 : 1) * (1 - 0.35 * double(tear) * (j ? 0 : 1));
        }
        for (int k = 0; k < struck::NBAND; ++k) {
            const double hz = 125 * std::pow(2., 0.5 * k), mid = std::clamp((hz - 170) / 200, 0., 1.) * std::clamp((5200 - hz) / 2600, 0., 1.);
            s.band[0][k] = o.band[0][k] < -150 ? -200 : o.band[0][k] + (15 + 6 * std::clamp((hz - 900) / 900, 0., 1.)) * mid - (hz < 180 ? 12 : 0) - (hz > 5200 ? 8 : 0) - 4 * double(soft) * mid + 5 * double(tear);
            s.fast[k] = std::min(420., o.fast[k]) * (1 + 0.5 * double(soft)) * (1 + 0.5 * double(tear)); s.slow[k] = std::max(18., o.slow[k]) * (1 + double(soft));
        }
        s.glide = 95 * (1 + 0.8 * double(tear)); s.glideMs = 42; // (a slack skin driven far is a tighter one for a moment)
        s.contact = 1.15; s.wire = 0.35 * double(tear);
        // ---- the front one: slow, and only its first shapes, as air pushes it
        const struck::Skin& q = struck::skinOf(FAR); struck::Skin& z = skin[1];
        for (int j = 0; j < q.nMode; ++j) {
            const double f = q.hz[j], u = std::clamp(std::log2(f / 90) / 2, 0., 1.);
            z.hz[j] = f * (front == HOLED ? 0.94 : 0.9) / std::sqrt(1 + 0.8 * double(low));
            z.loss[j] = (q.loss[j] * 0.9 + (front == HOLED ? 26 + 30 * u : 2.5 + 10 * u) + double(soft) * (18 + 50 * u) + 24 * double(low)) * double(ring);
            z.g[0][j] = q.g[0][j] * std::exp2(-1.6 * u);
        }
        for (double& v : z.band[0]) v = -200;
        z.glide = 25; z.glideMs = 60; z.contact = 5;
        shell.tuned(0.5f * soft + 2 * low, 1 / std::sqrt(1 + 0.6f * low));
    }
    static constexpr double BODY = 21;  // dB: how much more of what lies between its bottom and a kilohertz is heard from where the player sits
    struck::Play play(const World& w, float vel, float hard, float place, uint32_t n) const {
        struck::Play p;
        p.sr = sr; p.vel = vel; p.hard = hard; p.place = 0; p.damp = 0.5f; p.press = 0;
        p.tune = s88m::exp2(double(w.dial(D::TIGHT)) / 12) * (1 + 3e-6 * double(turned & 1));
        p.loose = 1.3f; p.seed = p.hit = n | 1u; p.held = false; p.spot = 0.5f * place; p.noise = 0.5f;
        return p;
    }
    void starts(World& w, const Due& d) {
        altered(w);
        struck::Play p = play(w, d.vel, d.hard, d.place, d.n);
        p.noise = 0.22f + 0.66f * d.hard + 0.14f * World::some(d.n * 5u + 3u);
        const auto one = [&](float* m, const struck::Skin& s, bool& on, float force) { if (on) struck::again(m, s, p, force); else struck::start(m, s, p, force); on = true; };
        one(head, skin[0], rings, d.force);
        if (was[0] > 0.5f) { p.hard = 0.2f; p.spot = 0.15f; one(back, skin[1], answers, d.force * (was[0] > 1.5f ? 0.55f : 0.42f)); }
    }
    // vel 0..1; place 0 the middle, 1 the rim
    void blow(World& w, float vel, float hard, float place, float force, float when, bool heard) {
        const uint32_t n = ++b.blows * 7919u + w.seed;
        b.rung = 1; b.place = place;
        for (int i = 0; i < many; ++i) if (b.coin[i].up < 0.5f) b.coin[i].way = std::max(b.coin[i].way, 210 * vel * std::sqrt(force) / std::sqrt(1 + lies[i] / 14) * (0.7f + 0.6f * World::some(n + uint32_t(i))));
        if (w.silent || !heard) return;
        for (Due& d : due) if (d.at < 0) { d = { std::clamp(int(when), 0, STEP - 1), vel, hard, place, force, n }; break; }
        shell.hit(0.34f * vel * force * (0.6f + 0.6f * hard), 0.2f + 0.3f * World::some(n + 2), 0.75f - 0.55f * hard, when, n + 5);
        if (water > 0) wet.pop(0.8f + 2.2f * World::some(n + 7), sr);
    }
    // what a beater does to a skin that was not made for it
    void harm(float joules, float hard) {
        const float too = joules * (0.35f + 0.65f * hard) - 0.9f;
        if (too <= 0) return;
        if (b.torn > 0) { b.torn = std::min(17.f, b.torn + 0.5f * too); return; }
        if ((b.sore += too) > 14) b.torn = std::min(17.f, 3 + 0.07f * std::max(0.f, too - 14)); // (what comes through it is as wide as a brick)
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; skin.assign(2, struck::skinOf(NEAR)); skin[1] = struck::skinOf(FAR); shell.provision(rate, SHAPE, 9); coins.provision(rate, 0.05f); reset();
    }
    void reset() override { finger = false; rings = answers = false; shell.rest(); coins.reset(); wet.rest(); for (Due& d : due) d.at = -1; was[0] = -1; shakes = 0; }
    void begin(World&) override { b = {}; }
    void fails(World&, const Blow&, int level) override {
        b.torn = level == CRUSHED ? 17.f : 9.f;
    }
    void seam(World&) override { b.torn = b.sore = b.lugs = 0; b.cuts = 0; } // (somebody has put a new skin on)
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        // (one that comes soon after another finds the beater not yet all the way back)
        const uint32_t n = b.blows * 977u + 13u; const float recovery = 1 - 0.45f * s88m::exp(-b.ago * 11), d = World::some(n) + World::some(n + 57u) - 1, e = World::some(n + 131u) + World::some(n + 191u) - 1;
        b.note = note; b.ago = 0; ++b.hits; b.how = std::clamp(how * recovery * (1 + 0.09f * d), 0.04f, 1.f);
        altered(w);
        blow(w, b.how, std::clamp(w.dial(D::BEATER) * 0.01f * 0.9f + 0.06f + 0.06f * e + 0.45f * (b.how - 0.62f), 0.f, 1.f), std::clamp(up(w) + 0.03f * d, 0.f, 1.f), 1, 0, true);
    }
    void step(World& w) override {
        const float dt = w.dt;
        b.ago = std::min(9.f, b.ago + dt); b.rung *= 1 - 7 * dt; World::settle(b.rung);
        if (b.note >= 0 && !(w.chosen == w.self && (w.down[b.note >> 5] >> (b.note & 31) & 1))) b.note = -1;
        Hold h; const float to = std::max(w.held(DRUMHEAD, h) ? h.to : 0.f, // (a machine leaves its beater in it)
            b.note >= 0 ? w.dial(D::BURY) * 0.01f : 0.f);
        b.in += (to - b.in) * std::min(1.f, dt * (to > b.in ? 90 : 40)); if (b.in < 0.01f && to <= 0) b.in = 0;
        for (int i = 0; i < COINS; ++i) {
            Body::Coin& q = b.coin[i];
            if (i >= many) { q = {}; continue; }
            if (q.up <= 0 && q.way <= 0) continue;
            q.way -= 981 * dt; q.up += q.way * dt;
            if (q.up > 0 || q.way >= 0) continue;
            const float fast = -q.way; q.up = 0; q.way = fast * (0.35f + 0.2f * World::some(uint32_t(i) * 7u + b.blows * 3u + uint32_t(fast * 10)));
            if (q.way < 8) q.way = 0;
            if (w.silent) continue;
            // (it falls on maple)
            coins.contact(std::min(0.5f, fast * std::sqrt(lies[i]) * 0.0011f), 2.6f - 0.02f * lies[i], 0.7f, 0.1f, uint32_t(fast * 97) + uint32_t(i));
            shell.hit(std::min(0.3f, fast * lies[i] * 0.00005f), 0.4f, 0.1f, 0, uint32_t(fast * 53));
        }
        if (w.silent) return;
        if (++since >= 8) {
            since = 0; altered(w);
            if (w.thrown()) {
                const Vec pad {WIDE,2,WIDE};
                if (rings) struck::choke(head,finger || padded(w,{0,-HALF,HIGH},pad) ? 26 : 0);
                if (answers) struck::choke(back,padded(w,{0,HALF,HIGH},pad) ? 26 : 0);
            }
            const struck::Play p = play(w, b.how, 0.5f, up(w), 1);
            if (rings) { if (struck::done(head)) rings = false; else struck::control(head, skin[0], p); }
            if (answers) { if (struck::done(back)) answers = false; else struck::control(back, skin[1], p); }
        }
        shell.step();
    }
    // ---- struck: on a skin, or on the shell. part: 0 the skin that the player has, 1 the front, 2 the shell
    bool face(const World& w, int me, Vec from, Vec way, float far, Met& m) const override {
        const Put& p = w.put[me];
        const Vec a = p.local(from); const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        const Vec d { way.x * c + way.y * s, way.y * c - way.x * s, way.z };
        float best = far + 1e-3f;
        const auto take = [&](float t, int part, Vec n) { if (t < best && t > -4) { best = std::max(0.f, t); m.on = true; m.part = part; m.normal = { n.x * c - n.y * s, n.x * s + n.y * c, n.z }; } };
        for (int i = 0; i < 2; ++i) { // (the skins)
            const float side = i ? -1.f : 1.f;
            if (d.y * side >= -1e-4f) continue;
            const float t = (side * HALF - a.y) / d.y, x = a.x + d.x * t, z = a.z + d.z * t - HIGH, r = std::hypot(x, z);
            if (i && (w.put[me].dial[D::FRONT] < 0.5f || (w.put[me].dial[D::FRONT] < 1.5f && std::hypot(x - HOLE_X, z - HOLE_Z) < HOLE))) continue;
            if (r < WIDE - 0.5f) take(t, i, { 0, side, 0 });
        }
        const float A = d.x * d.x + d.z * d.z, B = a.x * d.x + (a.z - HIGH) * d.z, C = a.x * a.x + (a.z - HIGH) * (a.z - HIGH) - HOOP * HOOP;
        if (const float q = B * B - A * C; A > 1e-6f && q > 0) {
            const float t = (-B - std::sqrt(q)) / A, y = a.y + d.y * t;
            if (std::fabs(y) < HALF + 1) take(t, 2, { (a.x + d.x * t) / HOOP, 0, (a.z + d.z * t - HIGH) / HOOP });
        }
        if (m.on) { m.at = from + way * best; if (m.part < 2) m.along = std::min(1.f, std::hypot(p.local(m.at).x, m.at.z - HIGH) / WIDE); }
        return true;
    }
    // its middle, for whoever wants to strike it as a drum is struck
    bool spot(const World& w, int me, int, Vec& at) const override {
        const Put& p = w.put[me]; const Vec l = p.local(at); const float side = l.y < 0 ? -1.f : 1.f, x = std::clamp(l.x, -9.f, 9.f), y = side * HALF, c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + x * c - y * s, p.y + x * s + y * c, HIGH };
        return true;
    }
    void detached(int, uint32_t, float impulse) override {
        const float energy = impulse/(impulse+2);
        shell.hit(.55f*energy,.43f,.7f,0,++turned);
        if (b.torn != 0 && energy > .1f) {
            for (Due& d : due) if (d.at < 0) {
                d = {0,.56f,.18f,.84f,.5f*energy,turned};
                break;
            }
        }
    }
    void hit(World& w, const Blow& q) {
        const bool heard = !w.unheard(int(q.when)); const float soft = Rung::softOf(q.with);
        altered(w);
        if (q.met.part == 0 || q.met.part == 1) {
            // (as fast as a foot drives it, some two to five metres a second, it is as loud as it is with its own)
            const float vel = std::clamp(q.speed * s88m::pow(std::min(3.f, std::max(5.f, q.grams) / 90), 0.4f) / 560, 0.04f, 1.f), force = std::clamp(q.joules() / 2.2f, 1.f, 1.7f);
            const Vec l = w.me().local(q.met.at);
            if (q.sharp > 0.5f && q.joules() > 0.5f) { const float cm = std::min(q.wide * 1.3f, 6 + 5 * q.joules()); if (b.cuts < CUTS) b.cut[b.cuts++] = { l.x, l.z - HIGH, World::some(q.n) * 3.14159f, cm }; else b.cut[CUTS - 1].cm = std::min(2 * WIDE, b.cut[CUTS - 1].cm + 0.5f * cm); }
            else if (q.met.part == 0) harm(q.joules(), 1 - soft);
            b.how = vel;
            blow(w, vel, 0.95f - 0.85f * soft, q.met.along, force, q.when, heard);
        } else {
            const float j = q.joules();
            if (w.me().moving) {
                harm(0.3f * j, 1 - soft);
                const float eRoot = std::sqrt(std::max(0.005f, j));
                const float vel = std::clamp(0.18f + 0.16f * eRoot, 0.10f, 1.f);
                const float force = std::min(5.f, 0.36f * eRoot);
                blow(w, vel, 0.35f, 0.9f, force, q.when, heard);
            }
            ++b.blows; b.rung = 0.35f;
            if (q.body >= 0 && j > 25) b.lugs = std::min(100.f, b.lugs + 0.45f * j); // (the hoop is bent, and the claws there hold nothing)
            for (int i = 0; i < many; ++i) b.coin[i].way = std::max(b.coin[i].way, 60.f);
            if (heard) {
                const float sf = w.me().moving ? std::min(6.f, 0.32f * std::sqrt(std::max(0.005f, j))) : 1.5f * Rung::force(q.grams, q.speed, 900);
                shell.hit(sf, 0.5f, soft, q.when, b.blows * 7919u + w.seed);
            }
        }
    }
    bool struck(World& w, const Blow& q) override { if (q.with != WRENCH) hit(w, q); return true; }
    bool grip(const World& w, int me, Limb part, int, Vec& at, float&) const override { if (part != DRUMHEAD) return false; at = w.put[me].place({ 0, HALF, HIGH }); return true; }
    void hand(World& w, Touch what, int, float at, float how) override {
        if (what == FINGER) finger = how > 0;
        if (what == HIT) { altered(w); blow(w, 0.2f + 0.75f * how, 0.25f, std::clamp(at, 0.f, 1.f), 1, 0, true); } }
    void knocked(World& w, float how) override { for (int i = 0; i < many; ++i) if (b.coin[i].up <= 0) b.coin[i].way = 80 * how; ++b.blows; if (!w.silent) shell.hit(0.2f * how, 0, 0.7f, 0, b.blows); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD);
        float rough[2][STEP] = {};
        coins.play(rough[0], rough[1], n, 0.5f, 0.5f);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            for (Due& d : due) if (d.at >= 0 && d.at <= at) { starts(w, d); d.at = -1; }
            const float sung = 0.5f * (in.l[0][i] + in.r[0][i]);
            if (std::fabs(sung) > 1e-5f && !(rings && answers)) { // (it was still: now it is shaken)
                altered(w); const struck::Play p = play(w, 0.02f, 0, 0, b.blows + 1);
                if (!rings) { struck::start(head, skin[0], p, 1e-4f); rings = true; }
                if (!answers && was[0] > 0.5f) { struck::start(back, skin[1], p, 1e-4f); answers = true; }
            }
            float sum = 0.30f * shell.tick(at) + rough[0][i] + 0.6f * wet.tick();
            if (rings) sum += 1.15f * struck::tick(head, 0.0007f * sung);
            if (answers) sum += 1.15f * struck::tick(back, 0.0007f * sung);
            if (w.thrown()) w.conduct(i,.22f*sum);
            const float z = sum * gain, a = std::fabs(z);
            const bool flown = w.flying();
            out.l[0][i] = out.r[0][i] = flown ? z : (a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z));
        }
        if (w.ends(n)) shell.settle();
    }
    bool quiet() const override { for (const Due& d : due) if (d.at >= 0) return false; return !rings && !answers && shell.quiet() && coins.quiet() && wet.quiet(); }
    // how often its own beater struck, how far the skin swings, how hard and where the last blow fell; how far the beater is in; how high the coins are; how wide the hole is that was beaten in
    int tell(float* to) const override {
        to[0] = float(b.hits % 1024); to[1] = b.rung; to[2] = b.how; to[3] = b.place; to[4] = b.in;
        for (int i = 0; i < COINS; ++i) to[5 + i] = b.coin[i].up;
        to[11] = b.torn;
        return 12;
    }
    // how many cuts, and of each its place (cm, 128 the middle), its turn (0..255 half round) and its length
    int more(uint8_t* to, int most) const override {
        if (most < 1 + 4 * CUTS) return 0;
        const auto byte = [](float v) { return uint8_t(std::clamp(v, 0.f, 255.f)); };
        to[0] = uint8_t(b.cuts);
        for (int i = 0; i < CUTS; ++i) { const auto& c = b.cut[i]; uint8_t* q = to + 1 + 4 * i; q[0] = byte(128 + 4 * c.x); q[1] = byte(128 + 4 * c.y); q[2] = byte(255 * c.turn / 3.14159265f); q[3] = byte(5 * c.cm); }
        return 1 + 4 * CUTS;
    }
};

} // namespace tabletop
} // namespace s88
