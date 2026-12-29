// The snare drum (ui/table/things/snare). In C++ and not in SPL because it is the engine's own measured drum (Struck.h, JAZZSNARE), whose skin is
// changed here by what lies on it, and a skin has sixty-four shapes that each feel it otherwise.
//
//   two sticks  play the track's notes: the right one leads and they take turns, the soft notes between are the left's. Each hand has its own way,
//               and no stroke comes from quite the same height, to the same place, at the same angle or out of the same grip. A loud one may
//               catch the hoop. C# (a drummer's 37) is the left stick laid over the rim
//   a roll      is their bouncing. Each hand in turn drops its stick and lets it: every bounce is lower and comes sooner than the one before.
//               With ROLL low it is held after the first, and those are single strokes
//   the skin    each of its shapes is lower by as much of what lies on it as it moves there: a coin in the middle holds the round ones, and
//               not those that are still there. A slit lets it slack and takes its ring
//   a coin      is thrown by the blow and falls, and each time it lands it is a blow of its own. While it is in the air the skin does not carry it
//   the wires   lie against the lower skin. Off, it is a small tom. The lever on its side drops them, and so does a held D sharp
//   what sounds near it, or comes by a string, moves the skins, and they the wires: Wires.h
#pragma once
#include "Rung.h"
#include "Swing.h"
#include "Wires.h"
#include "../Struck.h"

namespace s88 {
namespace tabletop {

class Snare : public Thing {
    using D = dials::snare;
    enum Made { STICKS };
    enum Takes { COIN, CLOTH, WATER, SLIT };
    static constexpr int DRUM = 10, SIDE = 15, COINS = MOST_LAID; // (StruckTables.h)
    static constexpr int LUGS = 8, CUTS = 4, MORE = LUGS + 1 + 4 * CUTS + COINS;
    static constexpr float WIDE = 17.8f, RODS = 18.9f, SKIN = 75, HIGH = 72; // cm to the rim; grams, with the air that goes along; cm over the table
    static constexpr Rung::Shape SHAPE[7] = { { 318, 0.16f, 1.2f, 0 }, { 474, 0.22f, 1, 1 }, { 905, 0.2f, 0.8f, 2 }, { 1480, 0.16f, 0.6f, 3 }, { 2210, 0.12f, 0.5f, 4 }, { 3150, 0.1f, 0.4f, 5 }, { 4700, 0.06f, 0.3f, 6 } };
    struct Body {
        struct Coin { float up = 0, way = 0; } coin[COINS]; // cm over the skin, cm a second
        struct Stick { Swing arm; float pull = 0, ago = 9; int left = 0; uint32_t hits = 0; } stick[2]; // in a roll it is a body on a hinge; pull: how fast the finger brings it down again; left: how often it may still bounce
        float turn = 0, how = 0.7f, strong = 0.7f, rung = 0, grip = 0, place = 0.25f; // (turn: s until the other hand drops its stick)
        float bounce=0, flam=0;
        bool missed=false, returned=false;
        int head = -1;                              // the skin, as a stick in a hand meets it
        int note = -1, last = 1, last_drop = 1; uint32_t blows = 0;
        float lug[LUGS] = {};                       // semitones that a wrench has drawn each of them tighter
        struct Cut { float x = 0, y = 0, turn = 0, cm = 0; } cut[CUTS]; int cuts = 0; // what a blade has done to the skin
        bool fresh = true; float thrown = 1;                           // the lever: 0 the wires hang, 1 they are held to the skin
    } b;
    struct Lies { float key = 0, at = 0; int which = 0; } lies[COINS]; // (the coins, in the order they were laid)
    int coins = 0;
    std::vector<struck::Skin> skin;          // as it is now, and the stick over the rim
    alignas(16) float head[kind::memLen], over[kind::memLen];
    bool rings = false, sides = false, fresh = true;
    struct Due { int at = -1, on = 0; struck::Play p; float force = 0; } due[16]; // (what falls within this step)
    Wires wires;
    bool lain = true;                        // the wires are on the skin
    Clash sticks;
    Rung shell, change;                      // the shell, and the coins themselves
    double sr = 48000;
    static constexpr int SEEN = 8 + 3 * MOST_LAID;
    float was[SEEN] = {};
    float bends[MOST_LAID][struck::NMODE] = {}; // how far each shape moves where each thing lies
    uint32_t flown = 0, turned = 0;          // which of the coins are in the air, and how often the skin has changed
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
        p.sr = sr; p.vel = vel; p.hard = hard; p.place = 1 - 0.95f * place; p.damp = std::clamp(0.5f - 0.4f * (w.dial(D::RING) * 0.01f - 0.5f) + 0.045f * b.grip, 0.f, 1.f); p.press = 0;
        p.tune = s88m::exp2(double(w.dial(D::TIGHT)) / 12) * (1 + 3e-6 * double(turned & 1)); // (so that struck::control sees that the skin is another)
        p.loose = 1.2f; p.seed = p.hit = (b.blows * 7919u + w.seed) | 1u; p.held = false;
        p.spot = 0.5f * place;
        return p;
    }
    // the coins as they lie now. One that flies goes on flying when another is taken away: it is known by its weight and its place
    void counted(World& w) {
        const Put& p = w.me();
        Lies now[COINS]; int n = 0;
        for (int i = 0; i < p.laid && n < COINS; ++i) if (p.lies[i].what == COIN) now[n++] = { p.lies[i].key, p.lies[i].at, i };
        const auto same = [](const Lies& a, const Lies& c) { return a.key == c.key && a.at == c.at; };
        bool moved = n != coins; for (int i = 0; i < n && !moved; ++i) moved = !same(now[i], lies[i]);
        if (moved && !fresh) {
            Body::Coin old[COINS]; std::copy_n(b.coin, COINS, old);
            bool used[COINS] = {}, found[COINS] = {};
            for (Body::Coin& c : b.coin) c = {};
            for (int pass = 0; pass < 2; ++pass) for (int i = 0; i < n; ++i) for (int j = 0; j < coins && !found[i]; ++j)
                if (!used[j] && (pass ? n == coins && i == j : same(now[i], lies[j]))) { b.coin[i] = old[j]; used[j] = found[i] = true; } // (the second time: one that was moved, or is heavier now)
        }
        coins = n; std::copy_n(now, COINS, lies);
    }
    // what was done to it, as a skin
    void altered(World& w) {
        const Put& p = w.me();
        float now[SEEN] = { lain ? std::max(1.f, w.dial(D::WIRES)) : 0.f, w.dial(D::LUG), float(p.laid) };
        for (int i = 0; i < p.laid && i < MOST_LAID; ++i) { now[3 + 3 * i] = float(p.lies[i].what); now[4 + 3 * i] = p.lies[i].key; now[5 + 3 * i] = p.lies[i].at; }
        float mean = 0, apart = 0, cut = 0;
        for (float l : b.lug) mean += l / LUGS;
        for (float l : b.lug) apart += std::fabs(l - mean) / LUGS;
        for (int i = 0; i < b.cuts; ++i) cut += b.cut[i].cm;
        now[SEEN - 5] = w.dial(D::TIGHT); now[SEEN - 4] = w.dial(D::RING); now[SEEN - 3] = mean; now[SEEN - 2] = apart; now[SEEN - 1] = cut;
        uint32_t air = 0; for (int i = 0; i < coins; ++i) if (b.coin[i].up > 0.05f) air |= 1u << lies[i].which;
        const bool laid = std::memcmp(now + 2, was + 2, sizeof now - 2 * sizeof *now) != 0;
        if (!laid && air == flown && now[0] == was[0] && now[1] == was[1]) return;
        std::memcpy(was, now, sizeof now); flown = air; ++turned;
        if (laid) for (int i = 0; i < p.laid && i < MOST_LAID; ++i) if (p.lies[i].what == COIN || p.lies[i].what == CLOTH)
            for (int j = 0; j < struck::skinOf(DRUM).nMode; ++j) bends[i][j] = moves(struck::skinOf(DRUM).hz[j] / 200, std::min(0.97f, p.lies[i].at));
        const struck::Skin& o = struck::skinOf(DRUM); struck::Skin& s = skin[0];
        const float tight = now[0] * 0.01f, lug = now[1] * 0.01f;
        float water = 0, slit = cut;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == WATER) water += 10 * p.lies[i].key; else if (p.lies[i].what == SLIT) slit += p.lies[i].key; }
        slit = std::min(1.f, slit / (2 * WIDE));
        for (int j = 0; j < o.nMode; ++j) {
            double more = 1 + double(water) / SKIN, lost = 0;
            for (int i = 0; i < p.laid; ++i) {
                if ((p.lies[i].what != COIN && p.lies[i].what != CLOTH) || (air >> i & 1)) continue;
                const float m = bends[i][j];
                if (p.lies[i].what == COIN) { more += double(p.lies[i].key) / SKIN * m; lost += 0.12 * double(p.lies[i].key) * m; }
                else { more += 0.1 * double(p.lies[i].key) / 10 * m; lost += 9 * double(p.lies[i].key) * (0.3 + m); }
            }
            // (a lug let go: half of the shapes lie across it and drop, the others hardly know)
            const double slack = (1 - 0.42 * double(slit)) * (1 - double(lug) * (j & 1 ? 0.16 : 0.03))
                * s88m::exp2(double(mean) / 12) * (1 - double(std::min(1.f, apart / 6)) * (j & 1 ? 0.12 : 0.02));
            s.hz[j] = o.hz[j] * slack / std::sqrt(more);
            s.loss[j] = (o.loss[j] + lost + 0.25 * double(water)) * (1 + 7 * double(slit) + 0.8 * double(lug));
        }
        // the wires are what is heard over a kilohertz or so after the stick has left: gone, or loose and long, or drawn tight and short
        // They are thrown off the lower skin and land with its swing, and buzz: the looser, the more
        const float buzz = tight <= 0.005f ? 0 : std::clamp(0.9f - 0.7f * tight, 0.15f, 0.9f);
        s.wire = double(buzz);
        for (int k = 0; k < struck::NBAND; ++k) {
            const float in = std::clamp((float(k) - 4) / 3, 0.f, 1.f), off = tight <= 0.005f ? 1 : 0;
            for (int q = 0; q < struck::NSTROKE; ++q) s.band[q][k] = o.band[q][k] < -150 ? o.band[q][k] : o.band[q][k] + double(in * (off * -26 + (1 - off) * (3 * (0.5f - tight) - 4.5f * buzz)) - 9 * slit * in - 0.02f * water * in + (1 - in) * 5 * slit);
            const float quick = off > 0 ? 1 + 4 * in : 1 + in * (s88m::exp2(2 * (tight - 0.5f)) - 1);
            s.fast[k] = o.fast[k] * double(quick) * (1 + 0.8 * double(slit)); s.slow[k] = o.slow[k] * double(quick);
        }
        s.glide = 20 * (1 + 2 * double(slit)); s.glideMs = 60;
        shell.tuned(0.02f * water, 1);
        const float ring = std::clamp(w.dial(D::RING) * 0.01f - 0.1f * slit, 0.f, 1.f);
        wires.skins(s.hz, s.loss, s.nMode, double(s88m::exp2(w.dial(D::TIGHT) / 12)), ring);
        wires.drawn(lain, w.dial(D::WIRES) * 0.01f);
    }
    // ---- a blow
    void falls(int on, const struck::Play& p, float force, float when) {
        const int at = std::clamp(int(when), 0, STEP - 1);
        Due* q = nullptr;
        for (Due& d : due) if (d.at < 0) { d = { at, on, p, force }; return; } else if (d.on == on && (!q || std::abs(d.at - at) < std::abs(q->at - at))) q = &d;
        // (more than can be kept apart within one step: they are one blow, and none is lost)
        if (q) { q->force = std::sqrt(q->force * q->force + force * force); q->p.vel = std::max(q->p.vel, p.vel); }
    }
    void starts(const Due& d) {
        float* m = d.on ? over : head; bool& on = d.on ? sides : rings;
        if (on) struck::again(m, skin[size_t(d.on)], d.p, d.force); else struck::start(m, skin[size_t(d.on)], d.p, d.force);
        on = true;
    }
    // vel 0..1; place 0 the middle, 1 the rim
    void blow(World& w, float vel, float hard, float place, float force, float when = 0, float wireLevel = 0.5f, float loose = 1.2f, bool heard = true) {
        ++b.blows; b.rung = 1; b.place = place;
        for (int i = 0; i < coins; ++i) if (b.coin[i].up < 0.5f) b.coin[i].way = std::max(b.coin[i].way, 260 * vel * std::sqrt(force) / std::sqrt(1 + lies[i].key / 12) * (0.35f + 0.65f * std::sqrt(std::min(1.f, 0.4f * moves(1, std::min(0.95f, lies[i].at))))) * (0.8f + 0.4f * World::some(b.blows * 31u + uint32_t(i))));
        if (w.silent || !heard) return;
        altered(w);
        struck::Play p = play(w, vel, hard, place);
        p.noise = wireLevel; p.loose = loose;
        falls(0, p, force, when);
    }
    // a stick: 0 the left, 1 the right. bounce: how many times it has come up already
    void strike(World& w, int note, float how, int hand, int bounce = 0, float when = 0) {
        const uint32_t n = ++b.blows * 977u;
        const auto d = [&](uint32_t k) { return (World::some(n + k * 131u) + World::some(n + k * 131u + 57u)) - 1; }; // (-1..1, mostly near 0)
        Body::Stick& q = b.stick[hand];
        ++q.hits; q.ago = 0; b.last = hand; b.how = how;
        // (the harder, the wilder: the arm comes from further off. The left hand is held under, a little lighter, nearer the middle)
        const float wild = 0.6f + 0.8f * how, left = hand ? 0.f : 1.f;
        const float high = s88m::exp2((0.17f * d(1) - 0.10f * left) * wild), angle = d(2), at = d(3);
        b.grip = d(4) + 0.3f * left;
        const float vel = std::clamp(how * high, 0.03f, 1.f);
        // (a stick of iron is as thick and eleven times as heavy. The same arm swings it slower, and it gives the skin more)
        float push = 1, tip = 0, ring = 1;
        if (const int m = w.me().of(STICKS); m >= 0) {
            using namespace stuff;
            const float much = OF[m].density / OF[BEECH].density, own = 45, now = own * much, arm = 300;
            push = std::sqrt((arm + own) / (arm + now)) * (now / (now + SKIN)) / (own / (own + SKIN));
            tip = std::clamp(0.2f * std::log10(OF[m].hard / OF[BEECH].hard), 0.f, 0.4f); ring = speed(m) / speed(BEECH);
        }
        // (a flat stick lies on its shoulder, which is broader; a steep one is all tip)
        const float hard = std::clamp(w.dial(D::STICK) * 0.01f + (0.11f * angle - 0.05f * left + 0.05f * b.grip) * wild, 0.f, 1.f);
        const float place = std::clamp(std::fabs(w.dial(D::PLACE) * 0.01f + (0.15f * at - 0.04f * left) * wild + 0.02f * float(bounce)), 0.f, 1.f);
        if (note % 12 == 1) {
            b.rung = 0.5f; b.place = 1;
            if (w.silent) return;
            struck::Play p = play(w, vel, hard, 0.5f + 0.25f * at);
            p.loose = 2; p.tune *= double(ring) * s88m::exp2(double(0.05f * d(6))); // (it lies a little further over each time, and that is its pitch)
            falls(1, p, push, when); shell.hit(0.10f * vel * push, 0.4f + 0.2f * angle, 0.1f, when, n);
            return;
        }
        blow(w, vel, tip > 0 ? std::min(1.f, hard + tip) : hard, place, push * (how > 0.9f ? 0.9f + 0.1f * high : 1.f), when, 0.5f + 0.10f * d(5), 1.4f + 1.4f * how);
        // (a low hand and a loud stroke: the shaft meets the hoop as well)
        const float hoop = std::max(0.f, how - 0.6f) * std::max(0.f, 0.55f - angle);
        if (hoop > 0.02f && bounce == 0 && !w.silent) shell.hit(1.1f * hoop * push, 0.3f + 0.4f * World::some(n + 9), 0.12f, when, n + 3);
    }
    // whose turn it is
    int hand(int note, float how) const {
        if (note % 12 == 1) return 0;
        if (b.stick[b.last].ago < 0.3f) return 1 - b.last;
        return how < 0.42f ? 0 : 1;
    }
    static constexpr float ARM = 30, BEAD = 0.55f, BACK = 0.76f, SWINGS = 620, LIES = 30, LEANS = 0.7f; // cm; what the skin gives back; cm a second for the loudest; slower than that it lies; how far under the skin the finger means to go
    // the skin throws it back about its hinge, so long ago
    void bounces(World& w, Body::Stick& q, float fast, float ago) {
        const float out = -BACK * fast / ARM, at = (out + 0.5f * q.pull * ago) * ago - 0.0005f, goes = out + q.pull * ago;
        w.bodies->flies(w, q.arm.body, q.arm.pose(at), cross(q.arm.axis * goes, Swing::about_(q.arm.arm, q.arm.axis, at)), q.arm.axis * goes);
    }
    void lifts(World& w, Body::Stick& q) { if (q.arm.body >= 0) w.bodies->take(q.arm.body); q.arm.body = -1; } // (the hand has it up again)
    // a hand drops its stick, and lets it bounce so many times
    void drops(World& w, int hand, float how, float when) {
        const float roll = w.dial(D::ROLL) * 0.01f, some = World::some(b.blows * 61u + 5) * 2 - 1;
        Body::Stick& q = b.stick[hand];
        b.last_drop = hand;
        strike(w, b.note, how, hand, 0, when);
        q.left = int(7.5f * std::max(0.f, roll - 0.12f) + 0.5f * (some + 1));
        // (how hard the finger leans on it is how soon it is back: a stick that is thrown back so fast, in so long)
        const float gap = (0.082f - 0.036f * roll) * (1 + 0.10f * some) * (0.8f + 0.25f * how), fast = SWINGS * how;
        lifts(w, q);
        if (q.left > 0) {
            Swing& a = q.arm;
            const bool rim = b.note % 12 == 1;
            const float side = hand ? 1.f : -1.f, out = rim ? WIDE - 0.5f : 0.8f * WIDE * w.dial(D::PLACE) * 0.01f, turn = side * 0.6f;
            const Vec from { s88m::sin(turn), -s88m::cos(turn), 0 }, tip { side * 1.6f, -out, HIGH + BEAD };
            a = {}; a.at = w.me().place(tip + from * ARM); a.arm = w.me().place(tip) - a.at;
            a.axis = { -a.arm.y / ARM, a.arm.x / ARM, 0 }; a.zero = 0;
            a.body = w.bodies->put(w, forms::snare::LIST[forms::snare::STICK], a.pose(0));
            if (a.body < 0) q.left = 0;
            else {
                w.bodies->weighs(a.body, 46, ARM); w.bodies->balanced(a.body, 0); w.bodies->hinge(a.body, a.at, a.axis);
                q.pull = 2 * BACK * fast / (ARM * gap);
                w.bodies->springs(a.body, std::sqrt(q.pull / (39.478f * LEANS)), 0.02f, LEANS);
                bounces(w, q, fast, float(w.bodies->ahead(w)) - when / float(sr));
            }
        }
        b.turn = (0.24f - 0.12f * roll) * (1 + 0.05f * (World::some(b.blows * 67u) * 2 - 1));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; skin.assign(2, struck::skinOf(DRUM)); skin[1] = struck::skinOf(SIDE); sticks.make(rate); shell.provision(rate, SHAPE, 7); wires.provision(rate);
        static constexpr Rung::Shape METAL[4] = { { 5230, 0.09f, 1, 0 }, { 7990, 0.07f, 0.7f, 1 }, { 11200, 0.05f, 0.5f, 1 }, { 14100, 0.03f, 0.3f, 2 } };
        change.provision(rate, METAL, 4); reset();
    }
    void reset() override { rings = sides = false; fresh = true; lain = true; wires.rest(); shell.rest(); change.rest(); sticks.rest(); for (Due& d : due) d.at = -1; was[2] = -1; }
    void begin(World&) override { b = {}; }
    void builds(World& w) override {
        for (Body::Stick& q : b.stick) { q.arm.body = -1; q.left = 0; }
        b.head = w.bodies->put(w, forms::snare::LIST[forms::snare::HEAD], { w.me().place({ 0, 0, 0 }), about({ 0, 0, 1 }, w.me().turn) }, Held::STILL);
    }
    bool met(World& w, const Strike& s) override {
        for (int i = 0; i < 2; ++i) if (Body::Stick& q = b.stick[i]; q.arm.body >= 0) {
            if (s.other == q.arm.body && s.body == b.head) return true; // (the skin, which is told of it too)
            if (s.body != q.arm.body || s.other != b.head) continue;
            if (s.rub) return true;
            if (--q.left < 0 || s.speed < LIES || b.note < 0) { lifts(w, q); q.left = 0; return true; }
            strike(w, b.note, std::clamp(s.speed / SWINGS, 0.05f, 1.f), i, 1, s.when);
            bounces(w, q, s.speed, s.ago);
            return true;
        }
        return false;
    }
    void fails(World&, const Blow&, int level) override {
        std::fill_n(b.lug, LUGS, level == CRUSHED ? -12.f : -6.f);
        cuts({}, 0, level == CRUSHED ? 2 * WIDE : WIDE);
    }
    void seam(World&) override { std::fill_n(b.lug, LUGS, 0.f); b.cuts = 0; } // (somebody has put a new skin on, and tuned it)
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        if (note % 12 == 3 || sung(w)) return; // (the lever; and notes that are played beside it)
        const auto& r=w.reflex();
        if (r.waits(1.12f)) return;
        how = std::clamp(how, 0.05f, 1.f); b.note = note;
        if (b.missed && r.strength != 0) {
            b.missed=false;
            b.returned=true;
            how=1;
        } else if (b.returned && r.strength != 0) {
            b.returned=false;
            b.flam=.035f*r.surprise;
            how*=.6f;
        } else how=Nerves::unit(how*r.push());
        const int i = hand(note, how); b.stick[i].left = 0;
        if (w.dial(D::ROLL) > 0.5f) { drops(w, i, how, 0); b.strong = how; } else strike(w, note, how, i);
    }
    void step(World& w) override {
        const float dt = STEP / float(sr);
        counted(w); fresh = false;
        const auto& r=w.reflex();
        if (r.strength == 0 || !w.running) {
            b.missed=b.returned=false;
            b.flam=b.bounce=0;
        } else if (r.shaken()) {
            if (r.first) {
                b.missed=true;
                b.returned=false;
                b.flam=0;
                b.note=-1;
            }
            if (r.tick && r.strokes<=3) {
                const int h=r.side>0;
                if (r.strokes==1) strike(w,37,.98f,h);
                else if (r.strokes==2) {
                    if (!w.silent) sticks.hit(1.55f*r.strength,.12f,.04f,0,uint32_t(w.now));
                    b.bounce=r.side*r.strength;
                } else strike(w,37,.64f,1-h);
            }
            if (r.tick && r.strokes==4 && !w.silent) {
                sticks.hit(.58f*r.strength,.4f,.14f,0,uint32_t(w.now));
            }
            if (b.flam>0 && (b.flam-=dt)<=0) strike(w,38,.94f,1-b.last);
            b.bounce*=1-6*dt;
        }
        if (b.note >= 0 && !(w.chosen == w.self && (w.down[b.note >> 5] >> (b.note & 31) & 1))) b.note = -1;
        // the lever goes over in a twentieth of a second. As it passes the middle the wires drop, or are back on the skin
        bool down = w.dial(D::LEVER) < 0.5f;
        if (w.chosen == w.self && !sung(w)) for (int n = 3; n < 128; n += 12) if (w.down[n >> 5] >> (n & 31) & 1) { down = !down; break; }
        if (Hold h; w.held(WIRES, h)) down = h.to < 0.5f; // (a machine has hold of it)
        if (b.fresh) { b.thrown = down ? 0.f : 1.f; b.fresh = false; }
        const float before = b.thrown; b.thrown = std::clamp(b.thrown + (down ? -20 : 20) * dt, 0.f, 1.f);
        if ((before < 0.5f) != (b.thrown < 0.5f) && !w.silent) shell.hit(0.10f, 0.7f, 0.1f, 0, uint32_t(w.now) | 1u);
        lain = b.thrown >= 0.5f;
        for (Body::Stick& q : b.stick) q.ago = std::min(9.f, q.ago + dt);
        if (b.note >= 0 && w.dial(D::ROLL) > 0.5f) {
            // (only the left hand can lay its stick over the rim: that roll is all its own)
            if (b.note % 12 == 1) lifts(w, b.stick[1]);
            if ((b.turn -= dt) <= 0) drops(w, b.note % 12 == 1 ? 0 : 1 - b.last_drop, b.strong * (0.72f + 0.16f * World::some(b.blows * 17u)), float(sr) * std::max(0.f, b.turn + dt));
        } else for (Body::Stick& q : b.stick) { lifts(w, q); q.left = 0; }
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
            falls(0, p, force, 0);
        }
        if (w.silent) return;
        if (++since >= 8) {
            since = 0; altered(w);
            if (rings) { if (struck::done(head)) rings = false; else struck::control(head, skin[0], play(w, b.how, 0.5f, w.dial(D::PLACE) * 0.01f)); }
            if (sides && struck::done(over)) sides = false;
        }
        shell.step(); change.step(); sticks.step(); wires.settle();
    }
    // a blade goes through the skin. A fifth cut, and those after it, only make the last one longer
    void cuts(Vec at, float turn, float cm) {
        if (b.cuts < CUTS) b.cut[b.cuts++] = { at.x, at.y, turn, cm };
        else b.cut[CUTS - 1].cm = std::min(2 * WIDE, b.cut[CUTS - 1].cm + 0.5f * cm);
    }
    static Vec rod(int i) { const float a = 3.14159265f * (float(i) + 0.5f) * 2 / LUGS; return { s88m::cos(a) * RODS, s88m::sin(a) * RODS, HIGH + 1.2f }; }
    // a wrench: on the lug that it says, or on the nearest
    using Thing::turns;
    void turns(World& w, const Blow& q) {
        const Vec at = w.me().local(q.at);
        int i = q.key >= 0 && q.key < LUGS ? q.key : -1; float d = 2;
        for (int k = 0; i < 0 && k < LUGS; ++k) { const Vec r = rod(k); if (const float off = std::hypot(at.x - r.x, at.y - r.y); off < d) { d = off; i = k; } }
        if (i >= 0) b.lug[i] = std::clamp(b.lug[i] + 0.8f * q.twist, -12.f, 12.f);
    }
    // ---- struck: on the skin, or on the shell
    void hit(World& w, const Blow& q) {
        const auto at = w.me().local(q.met.on ? q.met.at : q.at); const float r = std::sqrt(at.x * at.x + at.y * at.y) / WIDE, force = Rung::force(q.grams, q.speed, 300), soft = Rung::softOf(q.with);
        // A ball settling on the head can tap it many times.
        if (w.reflex().shaken() && q.body>=0 && q.joules()<.012f) return;
        const bool heard = !w.unheard(int(q.when)), top = at.z > HIGH - 4 || w.me().direction(q.way).z < -0.7f;
        if (w.me().moving && !top) {
            // A hoop driven out of round slackens its nearest lug.
            int lug = 0;
            for (int i = 1; i < LUGS; ++i) if (length(at - rod(i)) < length(at - rod(lug))) lug = i;
            b.lug[lug] = std::max(-12.f, b.lug[lug] - 0.08f * q.joules());
            blow(w, 0.55f, 0.45f, 0.9f, std::min(1.f, force), q.when, 0.8f, 1, heard);
        }
        // (beside the drum there is only its stand. On the hoop it is both)
        if (r > 1.15f) { ++b.blows; if (heard) shell.hit(0.3f * force, 0.5f, soft, q.when, b.blows * 7919u + w.seed); return; }
        if (top && r > 0.97f && heard) shell.hit(0.8f * force, 0.5f, soft, q.when, b.blows * 7919u + w.seed);
        if (top && q.sharp > 0.5f && r < 0.97f && q.joules() > 0.5f) cuts(at, q.lies - w.me().turn, std::min(q.wide * 1.3f, 5 + 4 * q.joules()));
        // (what is blunt and heavy stretches the skin, and the rods round there lose their hold; heavier still it goes through, and on the shell it bends the hoop)
        if (q.body >= 0 && q.sharp <= 0.5f) {
            const float hard = q.joules(), most = top ? std::min(3.f, 0.10f * hard) : hard > 25 ? 5.f : 0.f;
            for (int i = 0; most > 0 && i < LUGS; ++i) { const Vec o = rod(i); const float near = std::max(0.f, 1 - std::hypot(o.x - at.x, o.y - at.y) / (top ? 45.f : 22.f)); b.lug[i] = std::max(-12.f, b.lug[i] - most * near * (0.6f + 0.8f * World::some(q.n + uint32_t(i)))); }
            if (top && hard > 50 && r < 0.97f) cuts(at, q.lies - w.me().turn, std::min(26.f, 6 + 0.12f * hard));
        }
        // (a stick in a machine's hand is as light as in anybody's: how fast it is, is how loud, and past the hoop it is a shaft on the rim)
        if (top && r <= 1 && q.with == WOOD && q.grams < 80) blow(w, std::clamp(q.speed / 620, 0.03f, 1.f), 0.38f + 0.24f * World::some(q.n * 7u + 1), r, 1 + std::max(0.f, q.speed / 620 - 1), q.when, 0.4f + 0.2f * World::some(q.n * 11u), 1.4f + 1.4f * std::min(1.f, q.speed / 620), heard);
        else if (top) blow(w, 0.85f, 0.95f - 0.8f * soft, std::min(1.f, r), std::min(3.f, 1.6f * force), q.when, 0.5f, 1.2f, heard);
        else { ++b.blows; b.rung = 0.4f; if (heard) shell.hit(force, r, soft, q.when, b.blows * 7919u + w.seed); }
    }
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) blow(w, 0.25f + 0.7f * how, 0.35f, std::clamp(at, 0.f, 1.f), 1); }
    bool struck(World& w, const Blow& q) override { if (q.press > 0) return true; if (q.with == WRENCH) turns(w, q); else hit(w, q); return true; }
    int pins(const World& w, int me, Vec near, float far, Pin* to, int most) const override {
        const Put& p = w.put[me];
        const Vec q = p.local(near);
        const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        int n = 0;
        for (int i = 0; i < LUGS && n < most; ++i) {
            const Vec r = rod(i);
            if (std::hypot(r.x - q.x, r.y - q.y) < far) to[n++] = { { p.x + r.x * c - r.y * s, p.y + r.x * s + r.y * c, r.z }, i, 0 };
        }
        return n;
    }
    bool grip(const World& w, int me, Limb part, int, Vec& at, float& to) const override {
        if (part == DRUMHEAD) at = w.put[me].place({ 0, 0, HIGH });
        else if (part == WIRES) { to = 1; at = w.put[me].place({ -14.1f, 14.1f, 64 }); }
        else return false;
        return true;
    }
    void knocked(World& w, float how) override { for (int i = 0; i < coins; ++i) if (b.coin[i].up <= 0) b.coin[i].way = 90 * how; ++b.blows; if (!w.silent) shell.hit(0.2f * how, 0, 0.6f, 0, b.blows); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f;
        std::array<float, STEP> air {};
        if (hears > 0) air = w.heard(w.me().place({ 0, 0, HIGH }), 0.75f);
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            for (Due& d : due) if (d.at >= 0 && d.at <= at) { starts(d); d.at = -1; }
            float sum = 0.16f * shell.tick(at) + 0.05f * change.tick(at);
            if (w.reflex().strength != 0) sum+=.65f*sticks.tick(at);
            if (rings) sum += struck::tick(head);
            if (sides) sum += struck::tick(over);
            const Wires::Out near = wires.tick(hears * std::clamp(0.5f * (in.l[0][i] + in.r[0][i]) + air[size_t(i)], -2.f, 2.f));
            const float z = (sum + near.hum + near.buzz) * gain, a = std::fabs(z);
            out.l[0][i] = out.r[0][i] = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        if (w.ends(n)) { shell.settle(); change.settle(); sticks.settle(); }
    }
    bool quiet() const override { for (const Due& d : due) if (d.at >= 0) return false; return !rings && !sides && wires.quiet() && shell.quiet() && change.quiet(); }
    int tell(float* to) const override { // (how often each stick has struck, how far the skin swings, how hard and where the last one fell; the lever, how far what it hears moves the skin, and how far the wires fly)
        to[0] = float(b.stick[0].hits % 1024); to[1] = b.rung; to[2] = b.how; to[3] = float(b.note >= 0 && b.note % 12 == 1);
        to[4] = b.thrown; to[5] = std::min(1.f, 4 * wires.hum); to[6] = std::min(1.f, 400 * wires.lift); std::fill_n(to + 7, 3, 0.f);
        to[10] = float(b.stick[1].hits % 1024); to[11] = b.place;
        to[12]=b.bounce;
        return 13;
    }
    // how far each lug was turned, 128 not at all; then how many cuts, and of each its place (cm, 128 the middle), its turn (0..255 half round) and its length; then how high each coin is, 10 to a cm
    int more(uint8_t* to, int most) const override {
        if (most < MORE) return 0;
        const auto byte = [](float v) { return uint8_t(std::clamp(v, 0.f, 255.f)); };
        for (int i = 0; i < LUGS; ++i) to[i] = byte(128 + 10 * b.lug[i]);
        to[LUGS] = uint8_t(b.cuts);
        for (int i = 0; i < CUTS; ++i) {
            const auto& c = b.cut[i]; const float half = c.turn / 3.14159265f;
            uint8_t* q = to + LUGS + 1 + 4 * i;
            q[0] = byte(128 + 6 * c.x); q[1] = byte(128 + 6 * c.y); q[2] = byte(255 * (half - std::floor(half))); q[3] = byte(5 * c.cm);
        }
        for (int i = 0; i < COINS; ++i) to[LUGS + 1 + 4 * CUTS + i] = byte(10 * b.coin[i].up);
        return MORE;
    }
};

} // namespace tabletop
} // namespace s88
