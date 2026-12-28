// The prepared piano (ui/table/things/piano): a concert grand. In C++ and not in SPL because each of its 243 strings is kept
// moving partial by partial, and a hammer, a hand and a bolt are solved against them inside the same sample. That is
// src/stellate88/PreparedStrings.h, and why it is as it is stands there. Here is where it stands on the table: which part of it lies
// where, what a ball or a machine does that hits it there, what the lid does to the sound, and what its picture is told.
#pragma once
#include "Keybed.h"
#include "PianoBlow.h"
#include "PianoLife.h"
#include "../PreparedStrings.h"

namespace s88 {
namespace tabletop {

class PreparedPiano : public Thing {
    using D = dials::piano;
    static constexpr int LOW = prepared::LOW, KEYS = prepared::KEYS, TOP = LOW + KEYS - 1, FINGERS = 4;
    static constexpr int SAID = KEYS + MOST_LAID + 3 + (KEYS + 7) / 8, ACTION = SAID + PianoLife::SAID, ALL = ACTION + KEYS;
    static_assert(MOST_LAID == prepared::MOST_OBJECTS && MOST_MORE >= ALL + 2);
    prepared::Strings s;
    struct Body { float wet = 0, away = 0, yaw = 0, spin = 0; PianoLife::Body life {}; } b;
    PianoLife life;                                  // what it plays by itself, and what becomes of it
    PianoBlow blow;                                  // and what a blow says beside its strings
    int fingers[FINGERS] = { -1, -1, -1, -1 };       // which key each finger that rests on a string is on
    float foot[3] = {};                              // the pedals as they are: soft, middle, sustain
    int covered = stuff::NONE; // what its hammers are covered with, NONE felt
    bool stood = false;                              // (the song begins with a foot where it is, not on its way down)

    // ---- the lid: how much is heard, how much of what is over 1.8 kHz, how much comes back off it and how late, and the air shut in under it
    struct Lid { float level, high, back, ms, shut; };
    static constexpr Lid LID[4] = { { 0.62f, 0.16f, 0, 0.6f, 1 }, { 0.86f, 0.74f, 0.20f, 1.1f, 0.25f }, { 1, 1, 0.17f, 2.1f, 0 }, { 0.93f, 0.88f, 0, 2.1f, 0 } };
    static constexpr int BACK = 1024;                // (samples: 2.1 ms and room to spare, at 192 kHz)
    Lid now = LID[2];
    float off[2][BACK] = {}, low[2] = {}, box[2][2] = {}, split = 0.2f, boxA = 0, boxB = 0, boxIn = 0, wait = 100;
    int at = 0;
    bool fresh = true;                               // the song begins with the lid where it is, not on its way there

    // ---- what sounds near it, through the air (World::heard), at three places over the board, as a push on the bridges in newtons.
    // The board takes from the air by the way that it gives to it (reciprocity): what a newton on the bridge is at a place, a source of so many
    // cubic metres a second there is on the bridge. A mf C4 is taken as 85 dB at a metre and 88 at 30 cm: then 1 of our sound is 25 Pa there, and at 233 Hz that is
    // 24 N. A source's pressure has its flow times the frequency in it, so over some 120 Hz the push goes down as the pitch goes up
    static constexpr Vec EARS[3] = { { -50, 30, 90 }, { -30, -35, 90 }, { 50, -38, 90 } };
    static constexpr float PUSH = 52, FLOW = 120, GIVES = 0.25f;
    float flow = 0, under = 0, flowing = 0;

    // ---- the plate: iron, struck
    static constexpr int IRON = 8;
    float iY1[IRON] = {}, iY2[IRON] = {}, iA1[IRON] = {}, iA2[IRON] = {}, iB[IRON] = {}, iX[IRON] = {}, rate = 48000;
    int rings = 0;                                   // samples until it is still

    static constexpr float OVER = 89.2f, SHUT = 102.2f, FOOT_S = 0.05f;
    int lid(const World& w, int me = -1) const { return int(w.put[me < 0 ? w.self : me].dial[D::LID] + 0.5f); }
    static float bend(float x) {
        const float f = std::clamp((x + 115) / 9, 0.f, 28.f);
        const int i = std::min(27, int(f));
        return PIANO_BEND[i] + (PIANO_BEND[i + 1] - PIANO_BEND[i]) * (f - i);
    }
    static bool inside(float x, float y, float in = 0) { return x > -137 + in && x < 137 - in && y > -78 + in && y < bend(x) - in; }

public:
    // ---- its parts, from above. The bass strings lie over the others
    enum Part { NOTHING, KEY, STRING, SOUNDBOARD, PLATE, PINS, CASE, LEGS, TOPLID };
    struct Place { Part part = NOTHING; int key = -1; float along = 0; };
    static Place stringAt(float x, float y, float reach = 0.9f) {
        Place best;
        for (int from : { 0, 20 }) {
            float near = reach;
            for (int i = from; i < (from ? KEYS : 20); ++i) {
                const PianoLine& q = PIANO_SCALE[i];
                const float a = (x - q.x0) / (q.x1 - q.x0);
                if (a < 0.01f || a > 0.99f) continue;
                const float d = std::fabs(y - q.y0 - (q.y1 - q.y0) * a);
                if (d < near) { near = d; best = { STRING, LOW + i, a }; }
            }
            if (best.part) return best;
        }
        return best;
    }
    static int keyAt(float x, float y) { // (a black one stands higher, and is met first)
        int best = -1; float near = 1.7f;
        if (x > -127.4f) for (int i = 0; i < KEYS; ++i) { const int n = (LOW + i) % 12; if ((n == 1 || n == 3 || n == 6 || n == 8 || n == 10) && std::fabs(y - PIANO_SCALE[i].key) < 0.6f) return LOW + i; }
        for (int i = 0; i < KEYS; ++i) {
            const int n = (LOW + i) % 12;
            if (n == 1 || n == 3 || n == 6 || n == 8 || n == 10) continue;
            const float d = std::fabs(y - PIANO_SCALE[i].key);
            if (d < near) { near = d; best = LOW + i; }
        }
        return best;
    }
    static Place part(Vec p, int lid) {
        if (!inside(p.x, p.y, -2)) return {};
        if (p.z < 60) return { LEGS };
        if (p.x < -118 && std::fabs(p.y) < 61.6f) return { KEY, keyAt(p.x, p.y), std::clamp((-118 - p.x) / 15, 0.f, 1.f) };
        if (lid == 0 && p.x > -118) return { TOPLID };
        if (p.x < -111 || !inside(p.x, p.y, 8)) return { CASE };
        const Place on = stringAt(p.x, p.y);
        if (on.part && on.key < 41) return on; // (the bass is over everything, then the bars, then the other strings)
        for (const PianoLine& q : PIANO_BARS) if (p.x > q.x0 && p.x < q.x1 && std::fabs(p.y - q.y0 - (q.y1 - q.y0) * (p.x - q.x0) / (q.x1 - q.x0)) < 0.95f) return { PLATE };
        if (on.part) return on;
        float front = -82;
        for (const PianoLine& q : PIANO_SCALE) if (std::fabs(q.y0 - p.y) < 1.6f) front = q.x0;
        if (p.x < front) return { PINS };
        const bool rim = !inside(p.x, p.y, 13);
        return { rim ? PLATE : SOUNDBOARD };
    }

    // the lid's upper side over a place on the piano, open on its short or its long prop; or under everything, where it is not
    static float roof(float x, float y, int lid) {
        const float lean = lid == 1 ? 0.227f : lid == 2 ? 0.628f : 0, out = y + 78.4f;
        if (lean == 0 || x < -86 || x > 137 || out < 0 || out > (bend(x) + 78.4f) * std::cos(lean)) return -1;
        return 101.5f + out * std::tan(lean);
    }

    // how high a part's upper side is over the floor, the piano standing level
    static float height(const Put& p, float x, float y, const Place& on) {
        switch (on.part) {
        case KEY: { const int n = on.key % 12; return n == 1 || n == 3 || n == 6 || n == 8 || n == 10 ? 75.2f : 74; }
        case STRING: return on.key < 41 ? 90.1f + 1.5f * on.along : OVER;
        case SOUNDBOARD: return 84.6f;
        case PLATE: return inside(x, y, 13) ? 91 : 88;
        case PINS: return 89.8f;
        case TOPLID: return SHUT;
        default: {
            float top = -1;
            p.each([&](const Solid& part, float out) { top = std::max(top, part.roof({ x - out, y, 0 })); });
            return top > 0 ? top : 100.6f;
        }
        }
    }
    // what a line meets on it, as it stands by now: on the legs it has, its lid where that is
    bool face(const World& w, int me, Vec from, Vec way, float far, Met& m) const override {
        const Put& p = w.put[me];
        const PianoLife::Hang hang = PianoLife::hangs(b.life);
        const int now_ = lid(w, me);
        const float c = s88m::cos(p.turn), s_ = s88m::sin(p.turn);
        const Vec o = p.local(from), go { way.x * c + way.y * s_, way.y * c - way.x * s_, way.z };
        const auto found = [&](Vec at_, const Place& on, Vec n) {
            n.x -= hang.x * n.z; n.y -= hang.y * n.z;
            n = n * (1 / std::max(1e-6f, length(n)));
            m.on = true; m.at = from + way * dot(at_ - o, go); m.normal = { n.x * c - n.y * s_, n.x * s_ + n.y * c, n.z };
            m.part = on.part; m.along = on.along;
            m.which = on.part == LEGS ? PianoLife::leg(at_) : on.key;
        };
        if (go.z < -0.7f) for (int over = now_ < 3; over >= 0; --over) { // (its lid, if it comes from over that; then what lies open)
            float d = (o.z - 101) / -go.z, top = 0;
            Place on; Vec n { 0, 0, 1 };
            bool any = true;
            for (int i = 0; i < 4 && any; ++i) {
                const Vec q = o + go * d;
                if (over && now_ == 0) { on = part({ q.x, q.y, 90 }, 0); if (on.part != TOPLID) { any = false; break; } top = SHUT; }
                else if (over) {
                    top = roof(q.x, q.y, now_); on = { TOPLID };
                    if (top < 0) { any = false; break; }
                    n = { 0, now_ == 1 ? -0.231f : -0.7265f, 1 };
                } else {
                    on = part({ q.x, q.y, 90 }, 3);
                    if (!on.part) { any = false; break; }
                    top = height(p, q.x, q.y, on);
                }
                d = (o.z - top - hang.at(q.x, q.y)) / -go.z;
            }
            if (!any || d < -0.5f) continue;
            if (d > far) return true;
            found(o + go * d, on, n);
            return true;
        }
        if (go.z < -0.7f) return true;
        // along the table: on until it is in a leg that is there, in the lyre, or in the wall. Aslant from above, over the wall or through the
        // open front: until it is in what lies there
        const bool falls = go.z < -0.2f;
        bool out = false; float over = 0;
        for (float d = 0; d <= far + 1e-3f; d += 0.5f) {
            const Vec q = o + go * d;
            const float z = q.z - hang.at(q.x, q.y);
            if (falls && now_ < 3) { // (its lid)
                const float top = now_ ? roof(q.x, q.y, now_) : q.x > -118 && inside(q.x, q.y) ? SHUT : -1, was = over;
                over = top > 0 ? z - top : 0;
                if (top > 0 && over <= 0 && (d > 0 ? was > 0 : over > -1)) { found(q, { TOPLID }, { 0, now_ == 0 ? 0 : now_ == 1 ? -0.231f : -0.7265f, 1 }); return true; }
            }
            if (z < 61.8f) {
                for (int i = 0; i < Wear::LEGS; ++i) {
                    const float x = q.x - PianoLife::FEET[i][0], y = q.y - PianoLife::FEET[i][1], half = z < 8 ? 5.5f : 6.8f;
                    if (b.life.wear.leg[i] == 255 || std::max(std::fabs(x), std::fabs(y)) > half) continue;
                    found(q, { LEGS }, std::fabs(x) > std::fabs(y) ? Vec { std::copysign(1.f, x), 0, 0 } : Vec { 0, std::copysign(1.f, y), 0 });
                    m.which = i;
                    return true;
                }
                if (z > 3 && std::fabs(q.x + 98) < 8 && std::fabs(q.y) < 19.5f) { found(q, { LEGS }, go * -1.f); m.which = -1; return true; }
                continue;
            }
            if (!inside(q.x, q.y)) { out = true; continue; }
            if (z > 101) { out = false; continue; }
            if (falls && (!out || (q.x < -133 && std::fabs(q.y) < 61.6f && z > 76))) {
                out = false;
                const Place on = part({ q.x, q.y, 90 }, 3);
                const float top = height(p, q.x, q.y, on);
                if (!on.part || z > top) continue;
                found(q, on, z > top - 2 ? Vec { 0, 0, 1 } : go * -1.f);
                return true;
            }
            const float in = 2; // (which wall: the nearest)
            const Vec n = q.y < -78 + in ? Vec { 0, -1, 0 } : q.x < -137 + in ? Vec { -1, 0, 0 } : q.x > 137 - in ? Vec { 1, 0, 0 } : Vec { (bend(q.x - 1) - bend(q.x + 1)) / 2, 1, 0 };
            found(q, { CASE }, n);
            return true;
        }
        return true;
    }

    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        s.provision(sr); blow.provision(sr);
        for (int i = 0; i < KEYS; ++i) { // (as look.js draws them: just beyond the hammers, long in the bass)
            static constexpr float FROM[4] = { 21, 40, 60, 90 }, LONG[4] = { 6.8f, 5.6f, 4.2f, 2.2f };
            const PianoLine& q = PIANO_SCALE[i];
            const float k = float(LOW + i); int j = 0; while (j < 2 && k > FROM[j + 1]) ++j;
            const float cm = LONG[j] + (LONG[j + 1] - LONG[j]) * std::min(1.f, (k - FROM[j]) / (FROM[j + 1] - FROM[j])), x = -81.3f + 1.6f - q.x0;
            s.dampers(LOW + i, x / (q.x1 - q.x0), (x + cm) / (q.x1 - q.x0));
        }
        rate = float(sr);
        split = float(1 - s88m::exp(-6.2831853 * 1800 / sr)); flowing = float(1 - s88m::exp(-6.2831853 * FLOW / sr));
        const double r = s88m::exp(-3.14159265 * 130 / 4 / sr); // the air under the shut lid: about 130 Hz, and soon gone
        boxA = float(2 * r * s88m::cos(6.2831853 * 130 / sr)); boxB = float(-r * r); boxIn = float(0.8 * (1 - r) * 2 * s88m::sin(6.2831853 * 130 / sr));
        static constexpr float HZ[IRON] = { 312, 547, 868, 1294, 1837, 2461, 3148, 4210 }, SECS[IRON] = { 0.26f, 0.22f, 0.19f, 0.16f, 0.13f, 0.11f, 0.09f, 0.07f }; // (twenty tons of strings hold it: it clanks, and does not ring)
        for (int i = 0; i < IRON; ++i) {
            const double q = s88m::exp(-6.9078 / (SECS[i] * sr)), a = 6.2831853 * HZ[i] / sr;
            iA1[i] = float(2 * q * s88m::cos(a)); iA2[i] = float(-q * q); iB[i] = float(s88m::sin(a)) * (0.5f / float(1 + i * 0.35f));
        }
    }
    float lastSample[2] = {}, edge[2] = {};
    int blend = 0;
    void reset() override { clear(nullptr); }
    void jump(const uint32_t* keep) override {
        std::copy_n(lastSample, 2, edge);
        clear(keep);
        if (edge[0] || edge[1]) blend = 128;
    }
    void clear(const uint32_t* keep) {
        blend = 0; lastSample[0] = lastSample[1] = 0;
        s.reset(keep); life.reset(); blow.reset();
        for (Due& q : due) q.at = -1;
        for (auto& row : off) std::fill(std::begin(row), std::end(row), 0.f);
        low[0] = low[1] = flow = under = 0; std::fill(iX, iX + IRON, 0.f); box[0][0] = box[0][1] = box[1][0] = box[1][1] = 0;
        std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); rings = 0;
        for (int& f : fingers) f = -1;
        fresh = true; stood = false;
    }
    void begin(World& w) override { b = {}; life.begin(w, b.life); }
    void seam(World& w) override { b = {}; life.begin(w, b.life); } // (what is worn is as the song says again, and what sounds rings on)

    Vec incline() const override {
        const auto h = PianoLife::hangs(b.life);
        return {h.up, h.x, h.y};
    }
    Vec travel() const override { return {b.away, 0, b.yaw}; }
    void step(World& w) override {
        if (w.running) b.away = std::min(65.f, b.away + float(w.inc16 * w.span / 16) * w.dial(D::CASTORS));
        if (b.spin) {
            b.yaw = std::clamp(b.yaw + w.dt * b.spin, -.16f, .16f);
            b.spin *= 1 - 6 * w.dt;
            World::settle(b.spin);
        }
        b.wet *= 1 - w.dt / 20;
        World::settle(b.wet);
        prepared::Laid list[MOST_LAID];
        const Put& p = w.me();
        const bool mine = w.track(w.self); // (the track's notes and pedals are its own)
        if (!w.silent) { for (int i = 0; i < p.laid; ++i) list[i] = { p.lies[i].what, p.lies[i].key, p.lies[i].at }; s.lay(list, p.laid); }
        for (Due& q : due) if (q.at >= 0) q.at = 0; // (a step that was cut short)
        const bool arriving = !w.silent && !stood && b.life.roll.pumps;
        life.step(w, b.life, s);
        if (life.fell) { if (life.fell > 1) blow.falls_(b.life.blows * 7919u); life.fell = 0; }
        if (!w.silent) { // (the strings are for whoever listens)
            Hold shoe {0,0,0}; w.held(PEDALS,shoe);
            const float to[3] = { std::max({ shoe.to, w.dial(D::SOFT) * 0.01f, mine ? w.soft : 0.f, life.soft(b.life) }), std::max({shoe.how, w.dial(D::SOSTENUTO) * 0.01f, mine && w.sostenuto ? 1.f : 0.f }),
                std::max({ w.dial(D::PEDAL) * 0.01f, mine ? w.pedal : 0.f, life.pedal(b.life), shoe.press }) };
            for (int i = 0; i < 3; ++i) foot[i] += stood ? std::clamp(to[i] - foot[i], -w.dt / FOOT_S, w.dt / FOOT_S) : to[i] - foot[i]; // (no foot is quicker)
            stood = true;
            s.slack(PianoLife::slack(b.life));
            if (const int m = w.me().of(0 /* HAMMERS */); m != covered) {
                using namespace stuff;
                covered = m; s.cover = {};
                if (m >= 0) s.cover = { double(OF[m].hard / OF[HAMMER_FELT].hard), OF[m].stiffens > 0 ? double(OF[m].stiffens) : 1.5, double(OF[m].loss / OF[HAMMER_FELT].loss) }; // (1.5: one round thing on another, Hertz)
            }
            s.action(std::clamp(w.dial(D::HAMMER) * 0.01f - 0.4f * b.wet, 0.f, 1.f), foot[0]);
            const uint32_t none[4] = {};
            uint32_t down[4];
            life.down(b.life, w.chosen==w.self ? w.down : none, down);
            if (arriving) life.resume(w, b.life, s);
            s.keys(down, foot[2], foot[1] > 0.5f);
        } else stood = false;
        for (Loose& q : w.loose) if (q.on && q.v.z < 0) { // (open, it is a roof that leans)
            const Vec l = p.local(q.at);
            const float up = roof(l.x, l.y, lid(w));
            if (up < 0 || q.at.z > up + q.r || q.at.z < up - 5) continue;
            q.at.z = up + q.r;
            if (q.v.z < -25 && !w.silent) hit({ TOPLID }, q.grams, -q.v.z, 0.3f);
            q.v.z *= -0.5f * q.bounce;
        }
        if (lid(w) == 0) { // (shut, it is a table: what falls stays on it, and its strings are out of reach)
            for (int& f : fingers) if (f >= 0) { s.finger(int(&f - fingers), f, 0.5f, 0); f = -1; }
            for (Loose& q : w.loose) if (q.on && q.v.z < 0 && q.at.z < SHUT + q.r && q.at.z > SHUT - 6) {
                const Vec l = p.local(q.at);
                if (l.x < -116 || !inside(l.x, l.y)) continue;
                q.at.z = SHUT + q.r;
                if (q.v.z < -25 && !w.silent) hit({ TOPLID }, q.grams, -q.v.z, 0.3f);
                q.v.z *= -0.55f * q.bounce;
            }
        }
    }
    void resumeKey(int note,float how,float age) override {
        if (note>=LOW && note<LOW+KEYS && !life.trapped(b.life,note) && !b.life.roll.holds(note))
            s.resume(note,how,age);
    }
    void keyUp(int note, int speed) override { s.keyUp(note, speed); }
    void key(World& w, int note, float how) override {
        if (w.silent || note<LOW || note>=LOW+KEYS || life.trapped(b.life,note) || b.life.roll.holds(note)) return;
        if (!w.pressing && (w.limbs[w.self].keys[note>>5] & (1u<<(note&31)))) return;
        s.strike(note,how);
    }
    void hand(World& w, Touch what, int note, float along, float how) override {
        if (lid(w) == 0 && how > 0) return;
        if (what == PLUCK) { s.pluck(note, along, how); return; }
        // (each finger has its own place: the one that is on this string already, or a free one)
        int f = -1;
        for (int i = 0; i < FINGERS; ++i) if (fingers[i] == note) f = i;
        if (f < 0 && how > 0) for (int i = 0; i < FINGERS && f < 0; ++i) if (fingers[i] < 0) f = i;
        if (f < 0) return;
        s.finger(f, note, along, how);
        fingers[f] = how > 0 ? note : -1;
    }

    void knocked(World& w, float how) override { if (!w.silent && how > 0.02f) s.shake(how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }

    // so many grams at so many cm a second land on a part of it
    void hit(Place at_, float grams, float speed, float sharp, float wide = 1, float y = 0, float far = 0.98f) {
        const float push = grams * speed * 1e-5f, how = std::clamp(push * 0.8f, 0.f, 1.f); // (newton seconds: a kilogram at a metre a second is 1)
        switch (at_.part) {
        case KEY: { // a key goes down as fast as it is hit, and so do those beside it
            const auto under = [&](int i) { return LOW + i == at_.key || std::fabs(PIANO_SCALE[i].key - y) < wide * 0.5f; };
            int many = 0, n = 0;
            for (int i = 0; i < KEYS; ++i) many += under(i);
            const float joules = 0.5e-7f * grams * speed * speed / float(std::max(1, many)); // (they share it)
            if (joules < 0.004f) { s.shake(0.05f); break; } // (too little to move a key: it clicks on it)
            const float touch = std::clamp(0.12f + 0.88f * s88m::pow(std::min(1.f, joules / 0.12f), 0.4f), 0.05f, 1.f);
            for (int i = 0; i < KEYS && n < 24; ++i) if (under(i)) { s.strike(LOW + i, touch, std::clamp(0.06f + 0.08f * push, 0.06f, 0.4f)); ++n; }
            if (how > 0.1f) s.thump(push * 0.15f);
            break;
        }
        case STRING: {
            int n = 0;
            const float x = PIANO_SCALE[at_.key - LOW].x0 + (PIANO_SCALE[at_.key - LOW].x1 - PIANO_SCALE[at_.key - LOW].x0) * at_.along;
            const int from = at_.key < 41 ? 0 : 20, to = at_.key < 41 ? 20 : KEYS;
            for (int i = from; i < to && n < 14; ++i) { // (each string that it covers takes its share)
                const PianoLine& q = PIANO_SCALE[i];
                const float a = (x - q.x0) / (q.x1 - q.x0), d = std::fabs(q.y0 + (q.y1 - q.y0) * a - y);
                if (LOW + i == at_.key || (a > 0.02f && a < 0.98f && d < wide * 0.5f)) { s.drop(LOW + i, std::min(a, far), std::min(grams / std::max(1.f, wide / 1.4f), 400.f), speed * 0.01f, sharp, wide * 0.005f); ++n; }
            }
            if (how > 0.15f) s.thump(push * 0.1f);
            break;
        }
        case SOUNDBOARD: s.thump(push); break;
        case PLATE: case PINS:
            for (int i = 0; i < IRON; ++i) { const float soft = (1 - std::min(1.f, sharp)) * float(i * i) * 0.12f; iX[i] += std::min(push, 6.f) * (0.25f + 1.2f * sharp) / (1 + soft); } // (what is soft does not wake the high ones)
            rings = int(rate * 0.5f); s.thump(push * 0.4f, true); break;
        case CASE: case LEGS: s.shake(std::min(1.f, how * 1.2f)); s.thump(push * 0.12f); break;
        case TOPLID: s.shake(std::min(1.f, how)); s.thump(push * 0.03f); break; // (it is not the board: what it says is PianoBlow.h's)
        default: break;
        }
        if (at_.part != KEY && at_.part < CASE && how > 0.25f) s.shake(how * 0.6f); // (what lies loose hears of it)
    }
    // a blow that is still to sound: at its own sample, and not at the step's first
    struct Due { int at = -1; float push = 0, hard = 0; Place on; float grams = 0, speed = 0, sharp = 0, wide = 1, y = 0; uint32_t n = 0; } due[12];
    void lands(const Due& q) { blow.wood(q.push, q.hard, PianoLife::shaky(b.life), q.n); if (q.push > 0.05f) blow.room(0.5f); hit(q.on, q.grams, q.speed, q.sharp, q.wide, q.y, 0.86f); }
    void land(const Due& q) { for (Due& d : due) if (d.at < 0) { d = q; return; } lands(q); }
    // what falls on it: on its strings, or on whatever part is there
    bool meets(World& w, Loose& q) override {
        const Vec p = w.me().local(q.at);
        if (w.silent || q.v.z > -25) return false;
        Place at_ = part({ p.x, p.y, std::max(p.z, 61.f) }, lid(w));
        if (at_.part == TOPLID) return false; // (dealt with, over it)
        hit(at_, q.grams, -q.v.z, 0.4f, q.r * 0.8f, p.y);
        return false;
    }
    // hit by a machine: docs/TABLE-THINGS.md, "A blow"
    bool struck(World& w, const Blow& q) override {
        // (what World found, on the piano as it hangs; or, asked with no more than a place, what is there)
        const bool met = q.met.on && q.met.part > NOTHING && q.met.slot == w.self;
        const Vec p = w.me().local(met ? q.met.at : q.at);
        if (!inside(p.x, p.y, -3)) return false;
        // A glancing blow turns the case. Angular impulse in g cm²/s.
        if (q.with != WRENCH && q.joules() > .08f) {
            for (int i=0;i<w.things;++i) if (w.thing[i] && i!=w.self)
                w.thing[i]->startled(w,w.self,q);
            const Vec v = w.me().local(q.at + q.way) - w.me().local(q.at);
            const float kick = (p.x * v.y - p.y * v.x) * q.grams * q.speed / 3.98e9f;
            if (std::isfinite(kick)) b.spin += std::clamp(kick, -.25f, .25f);
        }
        const int now_ = lid(w);
        // (level, it meets the wall that it comes to. From above, whatever is there: an open lid first)
        const bool wall = std::fabs(q.way.z) < 0.45f && (p.z < 68 || !inside(p.x, p.y, 8));
        const float up = roof(p.x, p.y, now_);
        const Place at_ = met ? Place { Part(q.met.part), q.met.part == LEGS ? -1 : q.met.which, q.met.along } : wall ? Place { p.z < 60 ? LEGS : CASE } : up > 0 && p.z > up - 4 ? Place { TOPLID } : part({ p.x, p.y, std::max(p.z, 61.f) }, now_);
        if (!at_.part) return false;
        if (q.press > 0) { if (q.key >= LOW && q.key <= TOP) { b.life.finger = q.key + 1; b.life.holds = q.press; } return true; }
        harm(w, at_, q, p);
        if (q.with == WRENCH) return true;
        const int when = std::clamp(int(q.when), 0, STEP - 1);
        if (w.unheard(when)) return true;
        // (what is heavy lies on what it hits, and its strings do not swing the more for it: PianoBlow.h has the rest of its weight)
        const float push = q.grams * q.speed * 1e-5f;
        land({ when, push, q.with >= BRASS ? 0.9f : q.with == WOOD ? 0.6f : 0.15f, at_, at_.part == STRING ? std::min(q.grams, 26 + 5 * across(q, w.me().turn) / 1.4f) * (q.with >= WOOD ? 1.f : 0.35f) : std::min(q.grams, 3e5f / std::max(1.f, q.speed)), at_.part == STRING ? std::min(q.speed, 420.f) : q.speed, q.with >= BRASS ? (at_.part == STRING ? 0.3f + 0.25f * q.sharp : std::max(0.5f, q.sharp)) : q.with == WOOD ? 0.4f : 0.1f, across(q, w.me().turn), p.y, b.life.blows * 7919u + q.n }); // (hard by the bridge a string does not give, and would only bang)
        return true;
    }
    // what a blow does to it that lasts
    void harm(World& w, Place at_, const Blow& q, Vec p) {
        using L = PianoLife;
        const L::What what = at_.part == KEY ? L::KEY : at_.part == STRING ? L::STRING : at_.part == PINS ? L::PIN : at_.part == PLATE ? L::IRON : at_.part == LEGS && L::leg(p) >= 0 ? L::LEG : L::WOOD;
        int from = at_.key, to = at_.key;
        if (q.with == WRENCH && q.key >= LOW && what != L::WOOD) { life.struck(w, b.life, w.silent ? nullptr : &s, q, L::PIN, q.key, q.key, at_.along); return; }
        if (what == L::PIN) { float near = 1e9f; for (int i = 0; i < KEYS; ++i) if (const float d = std::fabs(PIANO_SCALE[i].y0 - p.y); d < near) { near = d; from = to = LOW + i; } }
        else if (what == L::LEG) from = to = L::leg(p);
        else if (what == L::KEY || what == L::STRING) {
            // (a blade is as wide as it lies across them)
            const float wide = across(q, w.me().turn) * 0.5f;
            const auto off = [&](int k) { const PianoLine& l = PIANO_SCALE[k - LOW]; return std::fabs((what == L::KEY ? l.key : l.y0 + (l.y1 - l.y0) * at_.along) - p.y); };
            const int lo = what == L::STRING && at_.key >= 41 ? 41 : LOW, hi = what == L::STRING && at_.key < 41 ? 40 : TOP;
            while (from > lo && off(from - 1) < wide) --from;
            while (to < hi && off(to + 1) < wide) ++to;
        }
        life.struck(w, b.life, w.silent ? nullptr : &s, q, what, from, to, at_.along);
    }
    static float across(const Blow& q, float turn) { return std::max(0.6f, q.wide * (q.sharp > 0.5f ? std::fabs(s88m::sin(q.lies - turn)) : 1.f)); }
    // (look.js draws them there: pinAt. Under a shut lid none can be reached)
    int pins(const World& w, int me, Vec near, float far, Pin* to, int most) const override {
        const Put& p = w.put[me];
        if (lid(w, me) == 0) return 0;
        const PianoLife::Hang hang = PianoLife::hangs(b.life);
        const Vec q = p.local(near);
        const float c = s88m::cos(p.turn), t = s88m::sin(p.turn);
        int n = 0;
        for (int i = 0; i < KEYS; ++i) {
            const PianoLine& l = PIANO_SCALE[i];
            if (std::fabs(l.y0 - q.y) > far + 1 || std::fabs(l.x0 - 5 - q.x) > far + 3) continue;
            const int many = Wear::strings(LOW + i);
            for (int s_ = 0; s_ < many && n < most; ++s_) {
                const float x = l.x0 - 3.4f - float(s_) * 1.5f - float((LOW + i) % 2) * 0.4f, y = l.y0 + (float(s_) - float(many - 1) / 2) * 0.44f;
                if ((x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) > far * far) continue;
                to[n++] = { { p.x + x * c - y * t, p.y + x * t + y * c, 89.8f + hang.at(x, y) }, LOW + i, s_ };
            }
        }
        return n;
    }
    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override { // (its keys, for fingers)
        if (part != STOPS) return false;
        at = w.put[me].place({ -125, 0, 0 }); to = 0;
        return note < 0 || spot(w, me, note, at);
    }
    bool spot(const World& w, int me, int note, Vec& to) const override {
        if (note < LOW || note > TOP) return false;
        const Put& p = w.put[me];
        if (const Vec q = p.local(to); q.x > -100 && lid(w, me)) { // (over the strings: on the note's own, as near as it goes, and clear of its hammer)
            const PianoLine& l = PIANO_SCALE[note - LOW];
            const float a = std::clamp((q.x - l.x0) / (l.x1 - l.x0), 0.3f, 0.85f), c = s88m::cos(p.turn), t = s88m::sin(p.turn), x = l.x0 + (l.x1 - l.x0) * a, y = l.y0 + (l.y1 - l.y0) * a;
            to = { p.x + x * c - y * t, p.y + x * t + y * c, OVER + PianoLife::hangs(b.life).at(x, y) };
            return true;
        }
        to = Keybed::from(p, incline(), Put{}).key(note);
        return true;
    }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        float hears[STEP], loud = w.dial(D::LOUD);
        for (int i = 0; i < n; ++i) hears[i] = 0.5f * (in.l[0][i] + in.r[0][i]);
        { // (it comes in through the lid as the piano's own sound goes out)
            float air[STEP] = {};
            const Lid& way = fresh ? LID[std::clamp(lid(w), 0, 3)] : now;
            for (const Vec& p : EARS) { const auto a = w.heard(w.me().place(p), GIVES); for (int i = 0; i < n; ++i) air[i] += a[i] * (1.f / 3); }
            for (int i = 0; i < n; ++i) {
                under += (air[i] - under) * split; World::settle(under);
                flow += ((under + (air[i] - under) * way.high) * way.level - flow) * flowing; World::settle(flow);
                hears[i] += flow * (PUSH / prepared::Strings::LEADS);
            }
        }
        float *l = out.l[0], *r = out.r[0];
        for (int from = 0; from < n;) {
            int to = n;
            for (Due& q : due) if (q.at >= 0) { if (q.at <= w.into + from) { const Due now_ = q; q.at = -1; lands(now_); } else to = std::min(to, q.at - w.into); }
            s.play(l + from, r + from, to - from, hears + from);
            from = to;
        }
        if (s.ruin.loud()) blow.room(0.5f);
        blow.play(l, r, n, loud);
        if (rings > 0) { // the plate
            rings -= n;
            for (int i = 0; i < n; ++i) {
                float y = 0;
                for (int j = 0; j < IRON; ++j) { const float v = iA1[j] * iY1[j] + iA2[j] * iY2[j] + iB[j] * iX[j]; iX[j] = 0; iY2[j] = iY1[j]; iY1[j] = v; y += v; }
                l[i] += y * 0.16f; r[i] += y * 0.16f;
            }
            if (rings <= 0) { std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); }
        }
        // the lid. It moves as fast as a hand moves it
        const Lid& to = LID[std::clamp(lid(w), 0, 3)];
        if (fresh) { now = to; wait = std::clamp(now.ms * 0.001f * rate, 1.f, float(BACK - 2)); fresh = false; }
        const float k = std::min(1.f, float(n) / (0.09f * rate)), was = now.level, high = now.high, back = now.back, shut = now.shut, late = wait;
        now.level += (to.level - now.level) * k; now.high += (to.high - now.high) * k; now.back += (to.back - now.back) * k; now.shut += (to.shut - now.shut) * k; now.ms += (to.ms - now.ms) * k;
        wait = std::clamp(now.ms * 0.001f * rate, 1.f, float(BACK - 2));
        for (int i = 0; i < n; ++i) {
            const float f = float(i + 1) / n, lev = was + (now.level - was) * f, hi = high + (now.high - high) * f, bk = back + (now.back - back) * f, sh = shut + (now.shut - shut) * f, d = late + (wait - late) * f;
            const int whole = int(d); const float part_ = d - whole;
            for (int c = 0; c < 2; ++c) {
                float* o = c ? r : l;
                low[c] += (o[i] - low[c]) * split; World::settle(low[c]);
                const float x = low[c] + (o[i] - low[c]) * hi;
                off[c][at] = x - low[c]; // (a long wave goes round it)
                // (off the lid's underside: more of it to the side that it opens to)
                const float y = bk < 1e-4f ? 0.f : off[c][(at - whole + BACK) & (BACK - 1)] * (1 - part_) + off[c][(at - whole - 1 + BACK) & (BACK - 1)] * part_;
                const float air = sh < 1e-4f && std::fabs(box[c][0]) < 1e-9f ? 0.f : boxA * box[c][0] + boxB * box[c][1] + boxIn * low[c] * sh;
                box[c][1] = box[c][0]; box[c][0] = air;
                o[i] = (x + y * bk * (c ? 1.25f : 0.75f) + air * 0.8f) * lev * loud;
            }
            if (blend) {
                const float f = float(blend--) / 128;
                l[i] += f * (edge[0] - l[i]); r[i] += f * (edge[1] - r[i]);
            }
            lastSample[0] = l[i]; lastSample[1] = r[i];
            at = (at + 1) & (BACK - 1);
        }
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return life.quiet(b.life) && blow.quiet() && s.quiet() && rings <= 0; }
    int tell(float* to) const override { // how loud its strings are, all of them together
        float all = 0;
        for (int i = 0; i < KEYS; ++i) all += s.level(LOW + i);
        to[0] = std::min(1.f, all);
        life.tell(b.life, to + 1, foot[2]);
        to[10] = b.away; to[11] = b.yaw;
        return 12;
    }
    int worn(float* to, int most) const override { return b.life.wear.said(to, most); }
    // a key: how far its strings swing, 0..63, 64 if it is down, 128 if its damper is up. Then what lies there: how high it is, half
    // millimetres. Then the three pedals, how far down; and a bit for each key that is another after every blow of its hammer. Then how worn each key is (PianoLife.h).
    // And of each key how far down it is, 0..15, and 16 times how high its damper stands, 0..15
    int more(uint8_t* to, int most) const override {
        if (most < ALL) return 0;
        for (int i = 0; i < KEYS; ++i) to[i] = uint8_t(int(s.level(LOW + i) * 63) | (s.down(LOW + i) ? 64 : 0) | (s.lifted(LOW + i) > 0.05f ? 128 : 0));
        for (int i = 0; i < MOST_LAID; ++i) to[KEYS + i] = uint8_t(std::clamp(s.height(i) * 20, 0.f, 255.f));
        uint8_t* q = to + KEYS + MOST_LAID;
        for (int i = 0; i < 3; ++i) *q++ = uint8_t(std::clamp(foot[i], 0.f, 1.f) * 255);
        for (int i = 0; i < KEYS; i += 8) { *q = 0; for (int j = 0; j < 8; ++j) *q |= uint8_t(s.blow(LOW + i + j) << j); ++q; }
        PianoLife::more(b.life, q);
        for (int i = 0; i < KEYS; ++i) to[ACTION + i] = uint8_t(int(s.depth(LOW + i) * 15 + 0.5f) | int(s.lifted(LOW + i) * 15 + 0.5f) << 4);
        if (most >= ALL + 2 && (b.life.wear.leg[0] == 255 || b.life.wear.leg[1] == 255 || b.life.wear.leg[2] == 255)) {
            int falls = 32768;
            for (int i=0;i<3;++i) falls |= int(b.life.wear.fallen(i)*31+.5f) << (5*i);
            to[ALL] = falls & 255; to[ALL+1] = falls >> 8;
            return ALL + 2;
        }
        return ALL;
    }
};

} // namespace tabletop
} // namespace s88
