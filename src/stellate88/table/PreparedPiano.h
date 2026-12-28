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
    static constexpr int SAID = KEYS + MOST_LAID + 3 + (KEYS + 7) / 8, ACTION = SAID + PianoLife::SAID, ENDS = ACTION + KEYS + (KEYS + 7) / 8, ALL = ENDS + PianoLife::ENDS;
    static_assert(MOST_LAID == prepared::MOST_OBJECTS && MOST_MORE >= ALL);
    prepared::Strings s;
    struct Body { float wet = 0, away = 0, yaw = 0, spin = 0, lean = 0; int lid = -1, leaf = -1; uint32_t boards = ~0u, leaves = ~0u; Pose at; PianoLife::Body life {}; } b; // (boards: which of its lid's are there. at: where the lid was led to)
    PianoLife life;                                  // what it plays by itself, and what becomes of it
    PianoBlow blow;                                  // and what a blow says beside its strings
    int fingers[FINGERS] = { -1, -1, -1, -1 };       // which key each finger that rests on a string is on
    float foot[3] = {};                              // the pedals as they are: soft, middle, sustain
    int covered = stuff::NONE; // what its hammers are covered with, NONE felt
    bool stood = false;                              // (the song begins with a foot where it is, not on its way down)

    // ---- the lid: how much is heard, how much of what is over 1.8 kHz, how much comes back off it and how late, and the air shut in under it
    struct Lid { float level, high, back, ms, shut; };
    static constexpr Lid LID[4] = { { 0.55f, 0.16f, 0, 0.6f, 1 }, { 0.86f, 0.74f, 0.20f, 1.1f, 0.25f }, { 1, 1, 0.17f, 2.1f, 0 }, { 0.93f, 0.88f, 0, 2.1f, 0 } };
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
    static constexpr float PUSH = 96, FLOW = 120, GIVES = 0.25f;
    float flowTarget = 0, flowEnv = 0, flow = 0, under = 0, flowing = 0;

    // ---- the plate: iron, struck
    static constexpr int IRON = 8;
    float iY1[IRON] = {}, iY2[IRON] = {}, iA1[IRON] = {}, iA2[IRON] = {}, iB[IRON] = {}, iX[IRON] = {}, rate = 48000;
    float loaded = 1, radiation = 1;
    int coveredFor = 0;
    int rings = 0;                                   // samples until it is still

    static constexpr float OVER = 89.2f, SHUT = 102.2f, FOOT_S = 0.05f;
    int asked(const World& w, int me = -1) const {
        const int i = me < 0 ? w.self : me;
        if (w.bodies && w.bodies->flying(i))
            return b.lid < 0 ? 3 : b.leaf >= 0 ? 0 : b.lean < 0.42f ? 1 : 2;
        return int(w.put[i].dial[D::LID] + 0.5f);
    }
    // (with less than half of its boards it is no lid any more)
    int lid(const World& w, int me = -1) const { return b.lid < 0 || part_(b.boards) * 2 >= forms::piano::LIST[forms::piano::LID].parts ? asked(w, me) : 3; }
    static int part_(uint32_t v) { int n = 0; for (v &= bonds(); v; v &= v - 1) ++n; return n; }
    static constexpr uint32_t bonds() { return (1u << 18) - 1; }
    // whether there is still a board of it there: so far along the piano, and so far out from the hinge
    bool board(float x, float out) const {
        if (part_(b.boards) == 18) return true;
        const Form& f = forms::piano::LIST[forms::piano::LID];
        for (int i = 0; i < f.parts; ++i) if (!(b.boards >> i & 1)) { const Solid& s_ = f.part[i].solid; if (std::fabs(x - s_.centre.x) < s_.half.x && std::fabs(out - s_.centre.y) < s_.half.y) return false; }
        return true;
    }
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
    float roof(float x, float y, int lid) const {
        const float lean = lid == 1 ? 0.227f : lid == 2 ? 0.628f : 0, out = y + 78.4f;
        if (lean == 0 || x < -86 || x > 137 || out < 0 || out > (bend(x) + 78.4f) * std::cos(lean)) return -1;
        if (!board(x, out / std::cos(lean))) return -1;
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
                if (over && now_ == 0) { on = part({ q.x, q.y, 90 }, 0); if (on.part != TOPLID || !board(q.x, q.y + 78.4f)) { any = false; break; } top = SHUT; }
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
                const float top = now_ ? roof(q.x, q.y, now_) : q.x > -118 && inside(q.x, q.y) && board(q.x, q.y + 78.4f) ? SHUT : -1, was = over;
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
        at = 0; blend = 0; lastSample[0] = lastSample[1] = 0;
        coveredFor = 0; loaded = radiation = 1;
        s.reset(keep); life.reset(); blow.reset();
        dueCount = 0;
        for (auto& row : off) std::fill(std::begin(row), std::end(row), 0.f);
        low[0] = low[1] = flowTarget = flowEnv = flow = under = 0; std::fill(iX, iX + IRON, 0.f); box[0][0] = box[0][1] = box[1][0] = box[1][1] = 0;
        std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); rings = 0;
        for (int& f : fingers) f = -1;
        fresh = true; stood = false;
    }
    void begin(World& w) override { b = {}; life.begin(w, b.life); }
    void seam(World& w) override { b = {}; life.begin(w, b.life); } // (what is worn is as the song says again, and what sounds rings on)

    // the lid, as a body: it turns about its bass edge, and is not there when it is taken off
    static constexpr float LEAN[4] = { 0, 0.227f, 0.628f, 0.628f };
    static Pose lies(const World& w, float lean) { const Pose p = w.bodies->stood(w, w.self); return { p.at + along(p.turn, { 0, -78.4f, SHUT - 2 }), after(p.turn, about({ 1, 0, 0 }, lean)) }; }
    void lids(World& w) {
        const int is = asked(w);
        const auto has = [&](int& body, int form, bool there) {
            if ((body >= 0) == there) return;
            if (!there) { w.bodies->take(body); body = -1; }
            else if ((body = w.bodies->put(w, forms::piano::LIST[form], lies(w, b.lean), Held::LED)) >= 0) w.bodies->faces(body);
        };
        const float more = LEAN[is] - b.lean, most = 2.5f * w.dt; // (nobody throws it open)
        if (!w.bodies->flying(w.self)) {
            b.lean += std::clamp(more, -most, most);
            has(b.lid, forms::piano::LID, is < 3);
            has(b.leaf, forms::piano::LEAF, is == 0);
        }
        b.boards = b.lid >= 0 ? w.bodies->parts(w.self, forms::piano::LID) & bonds() : bonds();
        b.leaves = b.leaf >= 0 ? w.bodies->parts(w.self, forms::piano::LEAF) : ~0u;
        if (b.lid < 0) return;
        const Pose to = lies(w, b.lean); // (it turns, or the piano goes down under it)
        const float went = length(to.at - b.at.at) + 100 * (std::fabs(to.turn.x - b.at.turn.x) + std::fabs(to.turn.y - b.at.turn.y) + std::fabs(to.turn.z - b.at.turn.z));
        if (went < 1e-3f) return;
        b.at = to; w.bodies->lead(b.lid, to);
        if (b.leaf >= 0) w.bodies->lead(b.leaf, to);
    }
    void builds(World& w) override { b.lid = b.leaf = -1; life.builds(w, b.life); b.lean = LEAN[asked(w)]; b.at = lies(w, b.lean); lids(w); }
    float frail(const World& w) const override {
        return !w.me().original && w.bodies->flying(w.self) ? PianoLife::often(w) : 0;
    }
    // it has come down
    bool met(World& w, const Strike& q) override {
        if (!w.bodies->of(q.body).whole) return false;
        if (!q.rub) {
            const float eJ = q.lost >= 0 ? q.lost : 0.5e-7f * q.grams * q.speed * q.speed * (1 - q.back * q.back);
            // At a corner the impulse also turns the frame. Its kinetic
            // energy change for an impulse J from rest is J²/(2 m_eff).
            // Use the RMS velocity over the body, bounded by available work.
            const float mass = std::max(1.f, w.bodies->of(q.body).grams);
            const float dv = std::min(q.push * 0.01f / std::sqrt(mass * std::max(1.f, q.grams)),
                                      std::sqrt(2000.f * eJ / mass));
            life.lands(w, b.life, s, eJ, int(q.when), dv, q.secs, 0.01f * q.speed);
        }
        return true;
    }

    Vec incline() const override {
        const auto h = PianoLife::hangs(b.life);
        return {h.up, h.x, h.y};
    }
    Vec travel() const override { return {b.away, 0, b.yaw}; }
    void step(World& w) override {
        // Only pressure normal to the soundboard enters the lid.
        flowTarget = 0;
        if (!w.silent && w.flying() && !w.bodies->settled(w.self)) {
            const Pose pose = w.bodies->stood(w, w.self);
            const Vec mid = point(pose, { 0, 0, 90 });
            const Vec wind = w.wind(mid, w.self) - w.bodies->velocityAt(w.self, mid);
            const float normal = along(inverse(pose.turn), wind).z * .01f;
            flowTarget = World::pressure(normal * normal);
        }
        if (w.running) b.away = std::min(65.f, b.away + float(w.inc16 * w.span / 16) * w.dial(D::CASTORS));
        if (b.spin) {
            b.yaw = std::clamp(b.yaw + w.dt * b.spin, -.16f, .16f);
            b.spin *= 1 - 6 * w.dt;
            World::settle(b.spin);
        }
        int bearings = 0;
        if (w.bodies->movingSlots()) for (int i = 0; i < w.things; ++i)
            bearings += w.bodies->foot(i).on == w.self;
        // A covered soundboard moves less air. Its added mass shunts
        // upper modes. Keep the played keys and direct contacts in full.
        // Leave time for a load to bounce and come down again.
        coveredFor = bearings >= 2 ? int(.45f * rate) : std::max(0, coveredFor - w.span);
        loaded = 1 / (1 + 1.35f * std::max(0, bearings - 1));
        // In a crowded room sample the sympathetic response across
        // the scale. A played note keeps all its modes.
        int grands = 0, thrown = 0;
        for (int i = 0; i < w.things; ++i) {
            grands += w.put[i].kind == w.me().kind;
            thrown += w.bodies->waiting(i) || w.bodies->flying(i);
        }
        s.listen = w.bodies->heavy() ? 2 : coveredFor ? 6 :
                   grands > 1 ? 9 : thrown >= 3 ? 14 : 37;
        lids(w);
        b.wet *= 1 - w.dt / 20;
        World::settle(b.wet);
        prepared::Laid list[MOST_LAID];
        const Put& p = w.me();
        const bool mine = w.track(w.self); // (the track's notes and pedals are its own)
        if (!w.silent) { for (int i = 0; i < p.laid; ++i) list[i] = { p.lies[i].what, p.lies[i].key, p.lies[i].at }; s.lay(list, p.laid); }
        if (!w.silent) {
            // Sample the load across the span, including both edges.
            prepared::Laid on[PianoLife::LOADS];
            float g[PianoLife::LOADS];
            const int count = std::min(b.life.loads, w.bodies->heavy() ? 2 : w.bodies->movingSlots() ? 4 : PianoLife::LOADS);
            for (int i = 0; i < count; ++i) {
                const auto& a = b.life.load[count == 1 ? 0 : i * (b.life.loads - 1) / (count - 1)];
                on[i] = { prepared::LOAD, float(a.key), a.at };
                g[i] = std::max(1.f, a.grams);
            }
            s.loads(on, g, count);
        }
        for (int i = 0; i < dueCount; ++i) if (due[i].stepAt < w.now) due[i].at = 0; // (only carry over hits left from an earlier step, never erase this step's solved sample)
        const bool arriving = !w.silent && !stood && b.life.roll.pumps;
        life.step(w, b.life, s);
        if (life.fell > 0) {
            Due fall;
            fall.at = life.fellAt;
            fall.stepAt = w.now;
            fall.n = b.life.blows * 7919u;
            fall.landing = life.fell;
            fall.speed = life.approach;
            fall.recoil = life.recoil;
            fall.duration = life.duration;
            land(fall);
            life.fell = 0;
        }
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
        if (lid(w) == 0) { // (shut, it is a table: what falls stays on it, and its strings are out of reach)
            for (int& f : fingers) if (f >= 0) { s.finger(int(&f - fingers), f, 0.5f, 0); f = -1; }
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

    void borne(World& w, float how) override {
        if (!w.silent) {
            // Intervening wood spreads a small energy share over the board (how ~ sqrt(E/80))
            const float eJ = how * how * 12.f;
            blow.panel(eJ * 0.6f, uint32_t(w.now));
            s.shake(.16f * how);
            s.thump(0.18f * std::sqrt(eJ * 0.4f));
        }
    }
    void knocked(World& w, float how) override { if (!w.silent && how > 0.02f) s.shake(w.bodies->movingSlots() ? .26f * how : how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }

    // so many grams at so many cm a second land on a part of it, with partJ joules allocated from the contact budget
    void hit(Place at_, float grams, float speed, float sharp, float wide = 1, float y = 0, float far = 0.98f, const uint32_t* on = nullptr, float partJ = -1.f) {
        const float energyJ = partJ >= 0 ? partJ : 0.5e-7f * grams * speed * speed;
        const float rootE = std::sqrt(std::max(0.f, energyJ));
        const float push = grams * speed * 1e-5f, how = std::clamp(rootE * 0.6f, 0.f, 1.f);
        switch (at_.part) {
        case KEY: { // Select recipient keys FIRST, then normalize energy and mass shares across them
            const auto under = [&](int i) { return on ? (on[i >> 5] >> (i & 31) & 1) != 0 : LOW + i == at_.key || std::fabs(PIANO_SCALE[i].key - y) < wide * 0.5f; };
            int rec[24], nRec = 0;
            for (int i = 0; i < KEYS && nRec < 24; ++i) if (under(i)) rec[nRec++] = i;
            if (!nRec && at_.key >= LOW && at_.key <= TOP) rec[nRec++] = at_.key - LOW;
            const float joules = energyJ / float(std::max(1, nRec));
            if (joules < 0.004f) { s.shake(0.05f); break; }
            const float fast = speed * grams / (grams + 100 * float(std::max(1, nRec))) / 50, touch = fast < 1 ? 0.05f + 0.95f * s88m::pow(fast, 0.6f) : std::min(1.6f, 1 + 0.45f * s88m::log(fast) / 2.3026f);
            for (int k = 0; k < nRec; ++k) s.strike(LOW + rec[k], touch, std::clamp(0.06f + 0.08f * push, 0.06f, 0.4f));
            if (energyJ > 0.05f) s.thump(0.12f * std::sqrt(energyJ * 0.25f));
            blow.bed(energyJ * 0.75f, nRec, uint32_t(at_.key) * 31u + uint32_t(speed));
            break;
        }
        case STRING: {
            // Select recipient courses FIRST (including mandatory primary course once), then divide mass/energy ONCE
            const float x = PIANO_SCALE[at_.key - LOW].x0 + (PIANO_SCALE[at_.key - LOW].x1 - PIANO_SCALE[at_.key - LOW].x0) * at_.along;
            const int from = at_.key < 41 ? 0 : 20, to = at_.key < 41 ? 20 : KEYS;
            int covered[KEYS], nCov = 0;
            for (int i = from; i < to; ++i) {
                const PianoLine& q = PIANO_SCALE[i];
                const float a = (x - q.x0) / (q.x1 - q.x0);
                if (a > 0.02f && a < 0.98f && std::fabs(q.y0 + (q.y1 - q.y0) * a - y) < wide * 0.5f) covered[nCov++] = i;
            }
            const int stride = s.compact() && on ? std::max(1, (nCov + 5) / 6) : 1;
            int rec[22]; float recA[22]; int nRec = 0;
            const auto addRec = [&](int idx, float a) {
                if (nRec >= 22) return;
                for (int r = 0; r < nRec; ++r) if (rec[r] == idx) return;
                rec[nRec] = idx; recA[nRec] = std::min(std::clamp(a, 0.02f, 0.98f), far); ++nRec;
            };
            if (at_.key >= LOW && at_.key <= TOP) addRec(at_.key - LOW, at_.along);
            for (int c = 0; c < nCov && nRec < 22; c += stride) {
                const int i = covered[c];
                const PianoLine& q = PIANO_SCALE[i];
                addRec(i, (x - q.x0) / (q.x1 - q.x0));
            }
            if (!nRec) break;
            // Exact normalized share per recipient: sum of mass shares = 1.0, sum of kinetic energies = energyJ
            const float eachMass = grams / float(nRec);
            const float vEach = std::min(40.f, std::sqrt(2.f * (energyJ / float(nRec)) / std::max(1e-4f, eachMass * 1e-3f)));
            for (int r = 0; r < nRec; ++r)
                s.drop(LOW + rec[r], recA[r], eachMass, vEach, sharp, on ? 0.02f : wide * 0.005f);
            break;
        }
        case SOUNDBOARD: s.thump(rootE); break;
        case PLATE: case PINS:
            for (int i = 0; i < IRON; ++i) { const float soft = (1 - std::min(1.f, sharp)) * float(i * i) * 0.12f; iX[i] += 0.28f * rootE * (0.35f + 0.85f * sharp) / (1 + soft); }
            rings = int(rate * 0.5f); s.thump(0.16f * rootE, true); break;
        case CASE: case LEGS: s.shake(std::min(1.f, how * 1.2f)); s.thump(0.05f * rootE); break;
        case TOPLID: s.shake(std::min(1.f, how)); s.thump(0.025f * rootE); break;
        default: break;
        }
        if (at_.part != KEY && at_.part < CASE && how > 0.25f) s.shake(how * 0.6f); // (what lies loose hears of it)
    }
    // a blow that is still to sound: at its own sample, carrying its single partitioned energy budget
    struct Due { int at = -1; long stepAt = -1; float woodJ = 0, panelJ = 0, bedJ = 0, partJ = 0, hard = 0; Place on; float grams = 0, speed = 0, sharp = 0, wide = 1, y = 0; uint32_t n = 0; uint32_t under[3] = {}; bool knows = false, dull = false; float recoil = 0, landing = 0, duration = 0; } due[MOST_BODIES];
    int dueCount = 0;
    void lands(const Due& q) {
        if (q.landing > 0) {
            // The plate, bridge and unloaded strings move at the same
            // sample as the frame. The keybed near the corner stops at
            // the local approach speed, the strings see the frame RMS.
            blow.falls_(q.n, q.landing * 0.30f, PianoLife::shaky(b.life), q.speed);
            const float plateDrive = 0.22f * std::sqrt(q.landing * 0.15f);
            for (int i = 0; i < IRON; ++i) iX[i] += plateDrive / (1 + float(i * i) * 0.08f);
            rings = std::max(rings, int(rate * 0.55f));
            s.ruin.jolt(s, q.recoil, q.duration);
            s.thump(0.20f * std::sqrt(q.landing * 0.20f));
            return;
        }
        // The local patch of spruce vibrates even under a loaded
        // bridge. At equal work its velocity goes as 1/sqrt(areal mass).
        if (q.woodJ > 0) {
            const float patch = q.on.part == SOUNDBOARD ? std::sqrt((2.f * made(Of::MAPLE_PLY).dense) /
                (0.9f * made(Of::SPRUCE).dense)) : 1.f;
            blow.wood(q.woodJ, q.dull ? 0.5f * q.hard : q.hard, PianoLife::shaky(b.life), q.n, q.dull ? 0.55f * patch : patch, s.compact(), 0, q.on.part == TOPLID);
        }
        if (q.panelJ > 0) blow.panel(q.panelJ, q.n);
        if (q.bedJ > 0) blow.settles(q.bedJ, q.speed, q.n, 0);
        if (q.recoil > 0) s.ruin.jolt(s, q.recoil, q.duration);
        hit(q.on, q.grams, q.speed, q.sharp, q.wide, q.y, 0.86f, q.knows ? q.under : nullptr, q.partJ);
    }
    void land(const Due& q) { if (dueCount < MOST_BODIES) due[dueCount++] = q; }
    // what falls on it: on its strings, or on whatever part is there
    bool meets(World& w, Loose& q) override {
        const Vec p = w.me().local(q.at);
        if (w.silent || q.v.z > -25) return false;
        Place at_ = part({ p.x, p.y, std::max(p.z, 61.f) }, lid(w));
        const float up = roof(p.x, p.y, lid(w));
        if (at_.part == TOPLID || (up > 0 && p.z > up - 4)) at_ = { TOPLID };
        hit(at_, q.grams, -q.v.z, at_.part == TOPLID ? 0.3f : 0.4f, q.r * 0.8f, p.y);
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
            if (q.body >= 0 && !w.me().original && !w.flying() && std::isfinite(kick)) b.spin += std::clamp(kick, -.25f, .25f);
        }
        const int now_ = lid(w);
        // (level, it meets the wall that it comes to. From above, whatever is there: an open lid first)
        const bool wall = std::fabs(w.me().original ? q.way.z : w.me().direction(q.way).z) < 0.45f && (p.z < 68 || !inside(p.x, p.y, 8));
        const float up = roof(p.x, p.y, now_);
        const Place at_ = met ? Place { Part(q.met.part), q.met.part == LEGS ? -1 : q.met.which, q.met.along } : wall ? Place { p.z < 60 ? LEGS : CASE } : up > 0 && p.z > up - 4 ? Place { TOPLID } : part({ p.x, p.y, std::max(p.z, 61.f) }, now_);
        if (!at_.part) return false;
        if (q.press > 0) { if (q.key >= LOW && q.key <= TOP) { b.life.finger = q.key + 1; b.life.holds = q.press; } return true; }
        // The flat of the object may settle on several courses after
        // the leading edge has already struck.
        Sole sole;
        if (q.body >= 0 && (at_.part == KEY || at_.part == STRING))
            sole = footprint(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self),
                at_.part == KEY ? 1.6f : 1.f, at_.part == KEY ? PianoLife::overKeys : PianoLife::overStrings);
        const float fracJ = harm(w, at_, q, p, sole);
        if (q.with == WRENCH) return true;
        const int when = std::clamp(int(q.when), 0, STEP - 1);
        if (w.unheard(when)) return true;
        // One shared post-fracture energy budget (J), partitioned ONCE across case/panel/bed/part (sum <= 1.0)
        float remJ = std::max(0.f, q.avail() - fracJ);
        if (w.bodies && w.bodies->availJ() >= 0) remJ = std::min(remJ, w.bodies->availJ());
        const bool fromFlying = q.from >= 0 && w.bodies->flying(q.from);
        const bool broadPanel = w.me().moving || fromFlying;
        const bool settlesOn = fromFlying && !s.compact() && q.speed < 110 && q.speed >= 5;
        float fWood = 0.50f, fPanel = broadPanel ? 0.25f : 0.f, fBed = settlesOn ? 0.15f : 0.f, fPart = 0.f;
        switch (at_.part) {
        case STRING:     fWood = 0.20f; fPanel = broadPanel ? 0.18f : 0.f; fBed = settlesOn ? 0.12f : 0.f; fPart = 1.f - fWood - fPanel - fBed; break;
        case KEY:        fWood = 0.15f; fPanel = broadPanel ? 0.10f : 0.f; fBed = 0.f; fPart = 1.f - fWood - fPanel; break;
        case SOUNDBOARD: fWood = 0.25f; fPanel = broadPanel ? 0.25f : 0.f; fBed = settlesOn ? 0.10f : 0.f; fPart = 1.f - fWood - fPanel - fBed; break;
        case PLATE: case PINS: fWood = 0.15f; fPanel = 0.f; fBed = 0.f; fPart = 0.85f; break;
        default:         fWood = 0.60f; fPanel = broadPanel ? 0.25f : 0.f; fBed = settlesOn ? 0.10f : 0.f; fPart = std::max(0.f, 1.f - fWood - fPanel - fBed); break;
        }
        const float hard = q.with >= BRASS ? 0.9f : q.with == WOOD ? 0.6f : 0.15f;
        const float sharp = q.with >= BRASS ? (at_.part == STRING ? 0.62f + 0.18f * q.sharp : std::max(0.5f, q.sharp)) : q.with == WOOD ? 0.4f : 0.1f;
        Due d { when, w.now, remJ * fWood, remJ * fPanel, remJ * fBed, remJ * fPart, hard, at_, q.grams, q.speed, sharp, across(q, w.me().turn), p.y, b.life.blows * 7919u + q.n };
        if (fromFlying && at_.part == STRING && remJ > 0 && !s.compact()) {
            const float grams = w.bodies->flown(w.self).grams;
            if (grams > 0) d.recoil = std::min(q.push * 0.01f / grams, std::sqrt(2000.f * d.partJ / grams));
            d.duration = q.secs;
        }
        if (q.body >= 0 && (at_.part == KEY || at_.part == STRING)) { // (all that it covers there, and not the corner alone that was first)
            const Sole& f = sole;
            if (at_.part == KEY) d.knows = f.z < 80 && PianoLife::keysUnder(f, d.under) > 0;
            else if (f.any() && f.z < 95) { // (its weight is on all of them at once, and they stop it)
                d.wide = std::max(d.wide, f.y1 - f.y0 + 1); d.y = (f.y0 + f.y1) * 0.5f; d.grams = q.grams; d.speed = q.speed; d.knows = true;
            }
        }
        if (q.body >= 0 && at_.part >= SOUNDBOARD) { const Moving& m = w.bodies->of(q.body); d.dull = m.like && m.like->part[0].of == Of::BRICK; } // (Rings.h, crumbs)
        land(d);
        return true;
    }
    // what a blow does to it that lasts; returns fracture work consumed (J)
    float harm(World& w, Place at_, const Blow& q, Vec p, const Sole& f) {
        using L = PianoLife;
        const L::What what = at_.part == KEY ? L::KEY : at_.part == STRING ? L::STRING : at_.part == PINS ? L::PIN : at_.part == PLATE ? L::IRON : at_.part == LEGS && L::leg(p) >= 0 ? L::LEG : L::WOOD;
        if (at_.part == TOPLID && q.with != WRENCH) if (const float much = PianoLife::often(w) * w.fragile(); much > 0) {
            const int on = p.x < -86 && b.leaf >= 0 ? b.leaf : b.lid;
            w.bodies->cracks(w, on, q.at, q.way, q.pushes(), q.secs, q.avail() * 1e7f, much);
        }
        int from = at_.key, to = at_.key;
        if (q.with == WRENCH && q.key >= LOW && what != L::WOOD) { return life.struck(w, b.life, w.silent ? nullptr : &s, q, L::PIN, q.key, q.key, at_.along); }
        if (what == L::PIN) { float near = 1e9f; for (int i = 0; i < KEYS; ++i) if (const float d = std::fabs(PIANO_SCALE[i].y0 - p.y); d < near) { near = d; from = to = LOW + i; } }
        else if (what == L::LEG) from = to = L::leg(p);
        else if (what == L::KEY || what == L::STRING) {
            // (a blade is as wide as it lies across them)
            float wide = across(q, w.me().turn) * 0.5f;
            // The initial load is over the solved manifold. A whole
            // footprint belongs to the keys and the later weight, not
            // the breaking stress under an edge.
            if ((what == L::KEY || w.me().original) && q.body >= 0 && w.bodies->of(q.body).launched && f.any() &&
                f.z < (what == L::KEY ? 80 : 95)) {
                wide = std::max(wide, (f.y1 - f.y0 + 1) * .5f);
                p.y = (f.y0 + f.y1) * .5f;
            }
            const auto off = [&](int k) { const PianoLine& l = PIANO_SCALE[k - LOW]; return std::fabs((what == L::KEY ? l.key : l.y0 + (l.y1 - l.y0) * at_.along) - p.y); };
            const int lo = what == L::STRING && at_.key >= 41 ? 41 : LOW, hi = what == L::STRING && at_.key < 41 ? 40 : TOP;
            while (from > lo && off(from - 1) < wide) --from;
            while (to < hi && off(to + 1) < wide) ++to;
        }
        Blow qf = q;
        if (w.bodies && w.bodies->availJ() >= 0) qf.lost = std::min(q.avail(), w.bodies->availJ());
        if (w.me().original) qf.lost = -1; // retain the load history of films
        const float spent = life.struck(w, b.life, w.unheard(int(q.when)) ? nullptr : &s, qf, what, from, to, at_.along);
        if (!w.me().original && w.bodies && spent > 0) w.bodies->spend(spent);
        return spent;
    }
    static float across(const Blow& q, float turn) { return std::max(0.6f, q.wide * (q.sharp > 0.5f ? std::fabs(s88m::sin(q.lies - turn)) : 1.f)); }
    // (look.js draws them there: pinAt. Under a shut lid none can be reached)
    int pins(const World& w, int me, Vec near, float far, Pin* to, int most) const override {
        const Put& p = w.put[me];
        if (lid(w, me) == 0) return 0;
        const PianoLife::Hang hang = PianoLife::hangs(b.life);
        // The pin tops descend with the same rotation as the key fronts.
        const float top = 89.8f * along(Keybed::pose(w, me).turn, {0,0,1}).z;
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
                to[n++] = { { p.x + x * c - y * t, p.y + x * t + y * c, top + hang.at(x, y) }, LOW + i, s_ };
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
        to = Keybed::from(Keybed::pose(w, me), Put{}).key(note);
        return true;
    }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        float hears[STEP];
        for (int i = 0; i < n; ++i) hears[i] = 0.5f * (in.l[0][i] + in.r[0][i]);
        const float loud = w.dial(D::LOUD);
        { // (it comes in through the lid as the piano's own sound goes out)
            float air[STEP] = {};
            const Lid& to = LID[std::clamp(lid(w), 0, 3)];
            Lid way = fresh ? to : now;
            // Budget feedback for the open lid throughout. Raising the
            // input gain as it closes cancels its acoustic attenuation.
            const float gives = std::max(GIVES, 0.75f * loud);
            if (s.listen < 37) {
                const auto a = w.heard(w.me().place({ 0, 0, 90 }), gives);
                std::copy_n(a.begin(), n, air);
            } else for (const Vec& p : EARS) {
                const auto a = w.heard(w.me().place(p), gives);
                for (int i = 0; i < n; ++i) air[i] += a[i] * (1.f / 3);
            }
            for (int i = 0; i < n; ++i) {
                air[i] += w.gust(flowEnv, flowTarget, i);
                under += (air[i] - under) * split; World::settle(under);
                flow += ((under + (air[i] - under) * way.high) * way.level - flow) * flowing; World::settle(flow);
                way.level += (to.level - way.level) * (1 / (0.09f * rate));
                way.high += (to.high - way.high) * (1 / (0.09f * rate));
                hears[i] += flow * (PUSH / prepared::Strings::LEADS);
            }
        }
        float *l = out.l[0], *r = out.r[0];
        const int into = w.into;
        for (int from = 0; from < n;) {
            int to = n;
            int left = 0;
            for (int i = 0; i < dueCount; ++i) {
                const Due& q = due[i];
                if (q.at <= into + from) lands(q);
                else {
                    to = std::min(to, q.at - into);
                    if (left != i) due[left] = q;
                    ++left;
                }
            }
            dueCount = left;
            // A break can wake a course. Collect active modes after it fires.
            if (const int at_ = s.ruin.fireDue(s, into + from); at_ >= 0) to = std::min(to, at_ - into);
            s.play(l + from, r + from, to - from, hears + from);
            caseSound(l + from, r + from, to - from);
            from = to;
        }
        through(w, l, r, n);
    }
    void caseSound(float* l, float* r, int n) {
        // The strings are buried, but a knock on the rim is in the open.
        if (radiation != loaded || loaded != 1) for (int i = 0; i < n; ++i) {
            radiation += (loaded - radiation) * .001f;
            l[i] *= radiation;
            r[i] *= radiation;
        }
        if (const float p = s.ruin.consumePlate(); p > 0) {
            for (int i = 0; i < IRON; ++i) iX[i] += p * 1.4f / (1 + float(i) * 0.15f);
            rings = std::max(rings, int(rate * 0.55f));
        }
        blow.play(l, r, n);
        if (rings > 0) { // the plate
            n = std::min(n, rings);
            rings -= n;
            for (int i = 0; i < n; ++i) {
                float y = 0;
                for (int j = 0; j < IRON; ++j) { const float v = iA1[j] * iY1[j] + iA2[j] * iY2[j] + iB[j] * iX[j]; iX[j] = 0; iY2[j] = iY1[j]; iY1[j] = v; y += v; }
                l[i] += y * 0.16f; r[i] += y * 0.16f;
            }
            if (rings <= 0) { std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); }
        }
    }
    void through(World& w, float* l, float* r, int n) {
        const float loud = w.dial(D::LOUD);
        // the lid. It moves as fast as a hand moves it
        const Lid& to = LID[std::clamp(lid(w), 0, 3)];
        if (fresh) { now = to; wait = std::clamp(now.ms * 0.001f * rate, 1.f, float(BACK - 2)); fresh = false; }
        const float k = 1 / (0.09f * rate);
        for (int i = 0; i < n; ++i) {
            now.level += (to.level - now.level) * k;
            now.high += (to.high - now.high) * k;
            now.back += (to.back - now.back) * k;
            now.shut += (to.shut - now.shut) * k;
            now.ms += (to.ms - now.ms) * k;
            wait = std::clamp(now.ms * 0.001f * rate, 1.f, float(BACK - 2));
            const float lev = now.level, hi = now.high, bk = now.back, sh = now.shut, d = wait;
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
    bool quiet() const override { if (flowEnv > 0 || dueCount || s.ruin.waiting()) return false; return life.quiet(b.life) && blow.quiet() && s.quiet() && rings <= 0; }
    int tell(float* to) const override { // how loud its strings are, all of them together
        float all = 0;
        for (int i = 0; i < KEYS; ++i) all += s.level(LOW + i);
        to[0] = std::min(1.f, all);
        const int n = 1 + life.tell(b.life, to + 1, foot[2]);
        to[n] = float((bonds() & ~b.boards) | (31u & ~b.leaves) << 18); // (which boards of the lid are gone, and of the leaf)
        to[n + 1] = to[10]; to[n + 2] = to[11];
        to[10] = b.away; to[11] = b.yaw;
        return n + 3;
    }
    int worn(float* to, int most) const override { return b.life.wear.said(to, most); }
    // a key: how far its strings swing, 0..63, 64 if it is down, 128 if its damper is up. Then what lies there: how high it is, half
    // millimetres. Then the three pedals, how far down; and a bit for each key that is another after every blow of its hammer. Then how worn each key is (PianoLife.h).
    // Last the loose ends of the strings that went last (Whip.h).
    // And of each key how far down it is, 0..15, and 16 times how high its damper stands, 0..15. And a bit for each key that is not there any more
    int more(uint8_t* to, int most) const override {
        if (most < ALL) return 0;
        for (int i = 0; i < KEYS; ++i) to[i] = uint8_t(int(s.level(LOW + i) * 63) | (s.down(LOW + i) ? 64 : 0) | (s.lifted(LOW + i) > 0.05f ? 128 : 0));
        for (int i = 0; i < MOST_LAID; ++i) to[KEYS + i] = uint8_t(std::clamp(s.height(i) * 20, 0.f, 255.f));
        uint8_t* q = to + KEYS + MOST_LAID;
        for (int i = 0; i < 3; ++i) *q++ = uint8_t(std::clamp(foot[i], 0.f, 1.f) * 255);
        for (int i = 0; i < KEYS; i += 8) { *q = 0; for (int j = 0; j < 8; ++j) *q |= uint8_t(s.blow(LOW + i + j) << j); ++q; }
        PianoLife::more(b.life, q);
        for (int i = 0; i < KEYS; ++i) to[ACTION + i] = uint8_t(int(s.depth(LOW + i) * 15 + 0.5f) | int(s.lifted(LOW + i) * 15 + 0.5f) << 4);
        uint8_t* gone = to + ACTION + KEYS;
        for (int i = 0; i < KEYS; i += 8) { *gone = 0; for (int j = 0; j < 8; ++j) *gone |= uint8_t((b.life.wear.key[i + j].gone & Wear::KEY ? 1 : 0) << j); ++gone; }
        life.ends(gone);
        if (most <= ALL) return ALL;
        to[ALL] = b.lid < 0 ? 255 : uint8_t(1 + 250 * b.lean);
        return ALL + 1;
    }
};

} // namespace tabletop
} // namespace s88
