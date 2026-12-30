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
    struct Mark { uint8_t x, y, z, damage; };
    static constexpr int MARKS = 24;
    struct Body {
        Mark marks[MARKS] {};
        unsigned marked = 0;
        float wet = 0, away = 0, yaw = 0, spin = 0, lean = 0;
        int lid = -1, leaf = -1;
        uint32_t boards = ~0u, leaves = ~0u; // which boards are still there
        Pose at; // where the lid was led to
        PianoLife::Body life {};
        // Residual plate bending and damage in the glued pin block.
        float flex = 0, shear = 0;
        uint32_t grain = 0;
        float block[11] {};
    } b;
    static_assert(sizeof(Body) <= 2304); // Tabletop.cpp, BODY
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
    float loaded = 1, radiation = 1;
    int coveredFor = 0;
    int surge = 0;
    float owed = 0;   // a crash its strings have still to take, once the felts are off them
    float jumped = 0; // how far a crash has thrown its dampers up
    int owedWait = 0; // samples left before a pending crash impulse is delivered unconditionally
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
        return PIANO_BEND[i] + (PIANO_BEND[i + 1] - PIANO_BEND[i]) * (f - float(i));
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
        casting(false);
    }
    void casting(bool loose) {
        const double sr = rate;
        static constexpr float HZ[IRON] = { 312, 547, 868, 1294, 1837, 2461, 3148, 4210 }, SECS[IRON] = { 0.26f, 0.22f, 0.19f, 0.16f, 0.13f, 0.11f, 0.09f, 0.07f }; // (twenty tons of strings hold it: it clanks, and does not ring)
        // As the ribs split, the unsupported spans lose stiffness.
        // Friction between the fractured faces shortens the ring.
        int broken = 0;
        if (loose && b.shear >= 1)
            for (float web : b.block) broken += web < 0;
        const double loss = loose ? 34. / (1 + .19 * broken) : 1;
        for (int i = 0; i < IRON; ++i) {
            const double q = s88m::exp(-6.9078 / (SECS[i] * sr * loss));
            const double a = 6.2831853 * HZ[i] / sr / std::sqrt(1 + .031*broken);
            iA1[i] = float(2 * q * s88m::cos(a)); iA2[i] = float(-q * q); iB[i] = float(s88m::sin(a)) * (0.5f / float(1 + float(i) * 0.35f));
        }
    }
    void reset() override { clear(nullptr); }
    void jump(const uint32_t* keep) override { clear(keep); }
    void clear(const uint32_t* keep) {
        casting(false);
        coveredFor = 0; loaded = radiation = 1; surge = 0; owed = jumped = 0; owedWait = 0;
        s.reset(keep); life.reset(); blow.reset(); bears = 0;
        for (Due& q : due) q.at = -1;
        for (auto& row : off) std::fill(std::begin(row), std::end(row), 0.f);
        low[0] = low[1] = flow = under = 0; std::fill(iX, iX + IRON, 0.f); box[0][0] = box[0][1] = box[1][0] = box[1][1] = 0;
        std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); rings = 0;
        for (int& f : fingers) f = -1;
        fresh = true; stood = false;
    }
    void begin(World& w) override { b = {}; life.begin(w, b.life); }
    void seam(World& w) override {
        if (s.ruin.fractured) { s.reset(); casting(false); rings = 0; }
        else if (b.life.seen != w.me().wearing) s.ruin.reset();
        b = {}; life.begin(w, b.life);
    } // (what is worn is as the song says again, and what sounds rings on)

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
            if (!w.bodies->frameState(w.self)) b.lean += std::clamp(more, -most, most);
            has(b.lid, forms::piano::LID, is < 3);
            has(b.leaf, forms::piano::LEAF, is == 0);
        }
        b.boards = b.lid >= 0 ? w.bodies->parts(w.self, forms::piano::LID) & bonds() : bonds();
        b.leaves = b.leaf >= 0 ? w.bodies->parts(w.self, forms::piano::LEAF) : ~0u;
        if (b.lid < 0) return;
        if (b.boards && !b.life.burst && w.flying() && b.lean > 0) w.bodies->swing(b.lid, b.lean);
        const auto& lid = w.bodies->of(b.lid);
        if (lid.held == Held::FREE) {
            const Turn relative = after(inverse(w.bodies->stood(w, w.self).turn), lid.is.turn);
            // q and -q describe the same hinge. Use the shorter arc.
            const float sign = relative.w < 0 ? -1.f : 1.f;
            b.lean = std::clamp(2 * s88m::atan2(sign * relative.x, sign * relative.w), 0.f, 1.f);
            return;
        }
        const Pose to = lies(w, b.lean); // (it turns, or the piano goes down under it)
        const float went = length(to.at - b.at.at) + 100 * (std::fabs(to.turn.x - b.at.turn.x) + std::fabs(to.turn.y - b.at.turn.y) + std::fabs(to.turn.z - b.at.turn.z));
        if (went < 1e-3f) return;
        b.at = to; w.bodies->lead(b.lid, to);
        if (b.leaf >= 0) w.bodies->lead(b.leaf, to);
    }
    float fraction(int form, uint32_t parts = ~0u) const override {
        namespace F = forms::piano;
        if (form != F::TAIL) return form == F::LYRE ? .6f : 1.f;
        // Only the timber hull is hollow. Keep the full mass of the casting.
        const auto& tail = F::LIST[form];
        float filled = 0, all = 0;
        for (int i = 0; i < tail.parts; ++i) if (parts >> i & 1) {
            const auto& p = tail.part[i];
            const float grams = p.solid.mass(p.of);
            all += grams;
            filled += grams * (p.of == Of::CAST_IRON ? 1.f : .37f);
        }
        return all > 0 ? filled/all : 1.f;
    }
    uint32_t frameState() const override {
        return 1u + uint32_t(b.lean * 1000000) + (b.life.burst ? 1u << 20 : 0u);
    }
    void builds(World& w) override {
        b.lid = b.leaf = -1;
        life.builds(w, b.life);
        const uint32_t saved = w.bodies->frameState(w.self);
        // The collision envelopes include the air under the casting
        // and between the pedals. Use the same weights as at release.
        if (saved) for (int i = 0; i < MOST_BODIES; ++i) {
            const auto& p = w.bodies->of(i);
            if (p.on && p.piece && p.slot == w.self && fraction(p.form,p.parts) != 1)
                w.bodies->weighs(i, p.grams * fraction(p.form,p.parts));
        }
        b.life.burst = saved & (1u << 20);
        s.ruin.fractured = b.life.burst;
        const uint32_t angle = saved & 0xfffff;
        b.lean = angle ? std::min(1.f, (float(angle - 1)) / 1000000.f) : LEAN[asked(w)];
        b.at = lies(w, b.lean);
        lids(w);
    }
    float frail(const World&) const override {
        return 0; // the frame shares the blow across its feet in fails()
    }
    // With a broken support the frame and floor take the load. A
    // flexing bridge cannot transmit the whole stopping impulse to
    // the wires. Approach the elastic range of Strings::thump (12 Ns)
    // smoothly, before the cast-iron shock term kicks in.
    float bridge(float ns) const {
        return b.life.burst || b.life.wear.legs() ? ns / (1 + ns / 12) : ns;
    }
    // it has come down
    bool met(World& w, const Strike& q) override {
        const Moving& m = w.bodies->of(q.body);
        if (!m.whole) return false;
        if (!q.rub) {
            life.lands(w, b.life, s, q.push);
            // A launched/falling whole grand lifts its own dampers and drives the bridge
            // even during the frame in which it becomes a thrownFrame.
            if (m.launched && !w.unheard(int(q.when))) {
                const float push = q.push * 1e-5f;
                if (push > 0.7f) {
                    // Stopping a falling piano throws its free-resting dampers off the strings
                    // and drives the bridge in proportion to the real impact impulse.
                    const float j = std::min(1.f, push / 25.f);
                    jumped = std::max(jumped, j);
                    if (j >= 0.60f && foot[2] <= 0.55f) {
                        if (owed <= 0.f) owedWait = int(0.050f * rate);
                        owed += 0.40f * push;
                    } else s.thump(bridge(0.40f * push));
                }
            }
        }
        return true;
    }

    Vec incline() const override {
        const auto h = PianoLife::hangs(b.life);
        return {h.up, h.x, h.y};
    }
    Vec travel() const override { return {b.away, 0, b.yaw}; }
    // The track can move this action while the string bank sleeps.
    uint32_t playing[4] = {};
    uint8_t hammer[(KEYS + 7) / 8] = {};
    void step(World& w) override {
        for (int i = 0; i < 4; ++i) playing[i] = w.picture ? w.down[i] : 0;
        if (bears > 0) bears = bears < 1e-6f ? 0.f : bears * std::max(0.f, 1 - w.dt / 0.35f);
        if (w.running) b.away = std::min(65.f, b.away + float(w.inc16 * w.span / 16) * w.dial(D::CASTORS));
        if (b.spin != 0) {
            b.yaw = std::clamp(b.yaw + w.dt * b.spin, -.16f, .16f);
            b.spin *= 1 - 6 * w.dt;
            World::settle(b.spin);
        }
        surge = std::max(0, surge - w.span);
        jumped = std::max(0.f, jumped - w.dt / 0.8f);
        int bearings = 0;
        if (w.bodies->movingSlots()) for (int i = 0; i < w.things; ++i)
            bearings += w.bodies->foot(i).on == w.self;
        // A covered soundboard moves less air, but a few instruments on the rim
        // do not silence a two-metre spruce board by 80%.
        coveredFor = bearings >= 2 ? int(.45f * rate) : std::max(0, coveredFor - w.span);
        loaded = std::max(0.45f, 1.f / (1.f + 0.35f * float(std::max(0, bearings - 1))));
        // In a crowded room sample the sympathetic response across
        // the scale. A played note keeps all its modes.
        int grands = 0, thrown = 0;
        for (int i = 0; i < w.things; ++i) {
            grands += w.put[i].kind == w.me().kind;
            thrown += w.bodies->waiting(i) || w.bodies->flying(i);
        }
        s.crowded = w.bodies->heavy() || coveredFor;
        // Keep the sympathetic scale open while a falling grand is roaring or its dampers are lifted.
        const bool roaring = jumped > 0.01f || owed > 0.f || s.ruin.loud();
        s.listen = (b.life.burst && !roaring) ? 0 : s.crowded ? CROWD : grands > 1 ? 9 : thrown >= 3 ? 9 : 37;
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
        for (Due& q : due) if (q.at >= 0) q.at = 0; // (a step that was cut short)
        const bool arriving = !w.silent && !stood && b.life.roll.pumps;
        if (b.life.seen != w.me().wearing) { b.marked = 0; s.ruin.reset(); }
        life.step(w, b.life, s);
        if (b.life.burst && w.bodies->level(w.self) == CRUSHED) settle(w);
        if (b.life.burst && b.flex > 0 && ((w.now + w.self) & 31) == 0) {
            if (b.shear < 1) creep(w,32*w.dt);
            else relax(w,32*w.dt);
        }
        if (b.life.burst && !w.silent) {
            for (int i = 0; i < b.life.loads; ++i) s.ruin.choke(b.life.load[i].key);
        }
        if (life.fell > 0) {
            if (!b.life.burst && !w.bodies->thrownFrame(w.self)) blow.falls_(b.life.blows * 7919u, life.fell);
            life.fell = 0;
        }
        if (!w.silent) { // (the strings are for whoever listens)
            Hold shoe {0,0,0}; w.held(PEDALS,shoe);
            const float tip = tipped(w);
            const float to[3] = { std::max({ shoe.to, w.dial(D::SOFT) * 0.01f, mine ? w.soft : 0.f, life.soft(b.life) }), std::max({shoe.how, w.dial(D::SOSTENUTO) * 0.01f, mine && w.sostenuto ? 1.f : 0.f }),
                std::max({ w.dial(D::PEDAL) * 0.01f, mine ? w.pedal : 0.f, life.pedal(b.life), shoe.press, tip }) };
            for (int i = 0; i < 3; ++i) {
                // Inertial damper throw from a crash lifts in a few ms, faster than a foot on the pedal.
                const float rise = (i == 2 && tip > foot[2] && jumped > 0.05f) ? 0.004f : FOOT_S;
                foot[i] += stood ? std::clamp(to[i] - foot[i], -w.dt / FOOT_S, w.dt / rise) : to[i] - foot[i];
            }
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
            // A fallen but intact action puts the felts back as it
            // comes upright. The high register has no dampers.
            if (!b.life.burst && s.ruin.ringing() && foot[2] < .1f && !(w.now & 15))
                s.ruin.damp(s);
            if (owed > 0) {
                owedWait = std::max(0, owedWait - w.span);
                if (foot[2] > .55f || owedWait <= 0) { s.thump(bridge(owed)); owed = 0; owedWait = 0; }
            }
        } else stood = false;
        if (lid(w) == 0) { // (shut, it is a table: what falls stays on it, and its strings are out of reach)
            for (int& f : fingers) if (f >= 0) { s.finger(int(&f - fingers), f, 0.5f, 0); f = -1; }
        }
    }
    // Its dampers lie on the strings by their weight alone: on its side
    // they hardly touch, and upside down they hang away from them.
    // When the whole piano is stopped dead they jump, and fall back.
    float tipped(const World& w) const {
        if (!w.bodies->flying(w.self)) return jumped;
        const Vec up = along(inverse(w.bodies->stood(w, w.self).turn), { 0, 0, 1 });
        return std::max(jumped, std::clamp((0.8f - up.z) / 0.6f, 0.f, 1.f));
    }
    static constexpr int CROWD = 6; // courses of 37 that answer while much comes down
    void resumeKey(int note,float how,float age) override {
        if (note>=LOW && note<LOW+KEYS && !life.trapped(b.life,note) && !b.life.roll.holds(note))
            s.resume(note,how,age);
    }
    void keyUp(int note, int speed) override { s.keyUp(note, speed); }
    void key(World& w, int note, float how) override {
        if (w.picture && note >= LOW && note <= TOP) {
            const int i = note - LOW;
            playing[note >> 5] |= 1u << (note & 31);
            hammer[i >> 3] ^= uint8_t(1u << (i & 7));
        }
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
            // The intervening wood spreads the load over the board.
            blow.panel(3 * how, uint32_t(w.now));
            s.shake(.16f * how);
            s.thump(.18f * how);
        }
    }
    void knocked(World& w, float how) override { if (!w.silent && how > 0.02f) s.shake(w.bodies->movingSlots() ? .26f * how : how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }

    // so many grams at so many cm a second land on a part of it
    void hit(Place at_, float grams, float speed, float sharp, float wide = 1, float y = 0, float far = 0.98f, const uint32_t* on = nullptr, bool thumped = false) { // on: the engine said all that it comes down on, and of the keys, which
        const float push = grams * speed * 1e-5f, how = std::clamp(push * 0.8f, 0.f, 1.f); // (newton seconds: a kilogram at a metre a second is 1)
        switch (at_.part) {
        case KEY: { // a key goes down as fast as it is hit, and so do all those that it comes down on
            const auto underBlow = [&](int i) { return on ? (on[i >> 5] >> (i & 31) & 1) != 0 : LOW + i == at_.key || std::fabs(PIANO_SCALE[i].key - y) < wide * 0.5f; };
            int many = 0, n = 0;
            for (int i = 0; i < KEYS; ++i) many += underBlow(i);
            const float joules = 0.5e-7f * grams * speed * speed / float(std::max(1, many)); // (they share it)
            if (joules < 0.004f) { s.shake(0.05f); break; } // (too little to move a key: it clicks on it)
            // (a key with its hammer is some 100 g to whatever drives it at its front: what is heavy keeps its speed. Half a metre a second is as
            // hard as anyone plays, and past that the hammer's shank gives, so ten times as fast is not ten times as loud)
            const float fast = speed * grams / (grams + 100 * float(std::max(1, many))) / 50, touch = fast < 1 ? 0.05f + 0.95f * s88m::pow(fast, 0.6f) : std::min(1.6f, 1 + 0.45f * s88m::log(fast) / 2.3026f);
            for (int i = 0; i < KEYS && n < 24; ++i) if (underBlow(i)) { s.strike(LOW + i, touch, std::clamp(0.06f + 0.08f * push, 0.06f, 0.4f)); ++n; }
            if (how > 0.1f) s.thump(push * 0.15f);
            blow.bed(push, n, uint32_t(at_.key) * 31u + uint32_t(speed));
            break;
        }
        case STRING: {
            int n = 0, many = 0; float each = std::min(grams / std::max(1.f, wide / 1.4f), 400.f);
            const float x = PIANO_SCALE[at_.key - LOW].x0 + (PIANO_SCALE[at_.key - LOW].x1 - PIANO_SCALE[at_.key - LOW].x0) * at_.along;
            const int from = at_.key < 41 ? 0 : 20, to = at_.key < 41 ? 20 : KEYS;
            for (int i = from; i < to; ++i) { const PianoLine& q = PIANO_SCALE[i]; const float a = (x - q.x0) / (q.x1 - q.x0); many += a > 0.02f && a < 0.98f && std::fabs(q.y0 + (q.y1 - q.y0) * a - y) < wide * 0.5f; }
            if (on) each = std::min(grams / float(std::max(1, many)), 150.f);
            // A frame bearing on the strings through a pile spreads
            // the force. Sample that patch across its width.
            const int stride = s.compact() ? std::max(1, (many + 3) / 4) : 1;
            int over = 0;
            // A wide body hitting many strings simultaneously shares its compliance and momentum across them.
            const float spread = many > 6 ? s88m::pow(6.f / float(many), 0.85f) : 1.f;
            for (int i = from; i < to && n < 22; ++i) { // (each string that it covers takes its share)
                const PianoLine& q = PIANO_SCALE[i];
                const float a = (x - q.x0) / (q.x1 - q.x0), d = std::fabs(q.y0 + (q.y1 - q.y0) * a - y);
                if (LOW + i == at_.key || (a > 0.02f && a < 0.98f && d < wide * 0.5f && over++ % stride == 0)) { s.drop(LOW + i, std::min(a, far), each, speed * 0.01f * spread, sharp, on ? 0.02f : wide * 0.005f); ++n; }
            }
            if (!thumped && how > 0.15f) s.thump(push * (on ? 0.3f : 0.1f));
            break;
        }
        case SOUNDBOARD: if (!thumped) s.thump(push); break;
        case PLATE: case PINS: {
            const float ip = push <= 6.f ? push : 6.f * s88m::pow(push / 6.f, 0.5f);
            for (int i = 0; i < IRON; ++i) { const float soft = (1 - std::min(1.f, sharp)) * float(i * i) * 0.12f; iX[i] += ip * (0.25f + 1.2f * sharp) / (1 + soft); } // (what is soft does not wake the high ones)
            rings = int(rate * 0.5f); if (!thumped) s.thump(push * 0.4f, true); break;
        }
        case CASE: case LEGS: s.shake(std::min(1.f, how * 1.2f)); if (!thumped) s.thump(push * 0.12f); break;
        case TOPLID: s.shake(std::min(1.f, how)); if (!thumped) s.thump(push * 0.03f); break; // (it is not the board: what it says is PianoBlow.h's)
        default: break;
        }
        if (at_.part != KEY && at_.part < CASE && how > 0.25f) s.shake(how * 0.6f); // (what lies loose hears of it)
    }
    // a blow that is still to sound: at its own sample, and not at the step's first
    struct Due { int at = -1; float push = 0, hard = 0; Place on; float grams = 0, speed = 0, sharp = 0, wide = 1, y = 0; uint32_t n = 0; uint32_t under[3] = {}; bool knows = false, dull = false, thumped = false; } due[12];
    // What has come down bears on what it hit, and damps it: as it rocks and hops there, each touch is heard for what it adds to the
    // blow that is dying away, and no more. So a brick is one crash, and not a dozen in half a second.
    float bears = 0;                                   // newton seconds, eased as the steps go
    float adds(float push) {
        const float share = 1 - 0.95f * std::min(1.f, bears / std::max(push, 1e-6f));
        bears = std::max(bears, push);
        return share < 0.15f ? 0.f : share;
    }
    void lands(const Due& q) { blow.wood(b.life.burst ? .16f * q.push : q.push, q.dull ? 0.5f * q.hard : q.hard, PianoLife::shaky(b.life), q.n, q.dull ? 0.55f : 1.f, s.compact()); hit(q.on, q.grams, q.speed, q.sharp, q.wide, q.y, 0.86f, q.knows ? q.under : nullptr, q.thumped); }
    void land(const Due& q) { for (Due& d : due) if (d.at < 0) { d = q; return; } lands(q); }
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
    void pressed(World& w, const Blow& q) override {
        if (!b.life.burst) PianoLife::fatigue(w, b.life, q, false);
    }
    // A bent hitch rail releases different lengths at the individual
    // pins. Keep the offsets in Wear, including during silent catch-up.
    void buckle(World& w, Vec atImpact, float strain, uint32_t seed, float work = 0) {
        auto& wear = b.life.wear;
        int course = -1, wire = 0;
        float excess = 0;
        for (int i = 0; i < KEYS; ++i) {
            auto& key = wear.key[i];
            for (int j = 0; j < Wear::strings(i + LOW); ++j) {
                if (key.gone >> j & 1) continue;
                const uint32_t pin = seed * 977u + uint32_t(i * 3 + j) * 7919u;
                const float yield = World::some(pin + 1);
                if (World::some(uint32_t(w.self * 4096 + i*3 + j) + 379u) < .065f) continue;
                const float shift = yield < .23f ? 80 + 320 * World::some(pin + 5) :
                    -100 - 910 * World::some(pin + 5);
                const float cents = key.cents[j] + strain * shift;
                key.cents[j] = int16_t(std::clamp(cents,-900.f,400.f));
                // The first wire above its yield strain unloads the rail.
                // The remaining pins creep under the redistributed load.
                const float over = cents - (180 + 60 * World::some(pin + 11));
                if (over > excess && shift > 0) {
                    excess = over;
                    course = i;
                    wire = j;
                }
            }
        }
        if (course >= 0) wear.snap(course,wire,World::some(seed+17),seed,w.silent ? nullptr : &s);
        if (!w.silent) {
            for (int i = 0; i < KEYS; ++i) s.ruin.worn(s,LOW+i,wear.told(i));
            const float shock = std::sqrt(std::min(work,18000.f)/18000);
            if (shock > 0) {
                s.thump(11*shock);
                blow.panel(470*shock,seed);
                blow.wood(156*shock,.34f,0,seed,1,true);
            }
            s.ruin.burst(s, strain, seed);
            w.fracture(atImpact, work > 0 ? std::sqrt(std::min(1.f,work / 12500)) : strain, {w.me().wide(), w.me().deep(), 0});
        }
    }
    void detached(int form, uint32_t parts, float impulse) override {
        if (form != forms::piano::TAIL || !(parts & 4)) return;
        casting(true);
        const float speed = impulse / (impulse + 12);
        for (int i = 0; i < IRON; ++i) iX[i] += speed / (1 + .3f*float(i));
        rings = int(10*rate);
        // Pins travel with the casting. Each bounce drives the wires
        // still anchored to it, even after the timber has stopped.
        if (b.life.burst && impulse > .6f)
            s.ruin.burst(s,.52f*speed,b.grain + uint32_t(impulse*7919));
    }
    void transmitted(World&, const Blow& q, float dv) override {
        if (dv <= .08f) return;
        if (!b.life.burst) s.ruin.burst(s,.21f*dv,q.n,false);
        else if (b.shear < 1) s.ruin.burst(s,.52f*dv,q.n);
    }

    // The moving tip passes each pin once. A unison shares the
    // same wood, but each wire has its own purchase in the block.
    void slipPins(World& w, int first, uint32_t seed, float before, float after) {
        auto& wear = b.life.wear;
        for (int i = first; i < first+8; ++i) {
            const uint32_t course = seed + uint32_t(i)*1301u;
            const float knot = .22f + .66f*World::some(course);
            if (after < knot || before >= knot+.12f) continue;
            auto& key = wear.key[i];
            const auto held = prepared::Ruin::held(s,LOW+i);
            for (int j = 0; j < Wear::strings(LOW+i); ++j) {
                const uint32_t pin = course + uint32_t(j+1)*977u;
                const float bite = knot + .12f*World::some(pin);
                if (before >= bite || after < bite || (key.gone >> j & 1)) continue;
                const float tension = s88m::exp2(key.cents[j]/600.f);
                // As the pin tilts the bent plate springs back. A
                // stretched wire can part before the bushing slips.
                const bool part = tension > .62f && World::some(pin+3) < .32f*tension;
                const int slip = std::min(900+int(key.cents[j]),int(41+175*World::some(pin+7)));
                const float work = .001f*b.flex*held.newtons*tension +
                    held.joules*tension*tension*(part ? 1 : 1-s88m::exp2(float(-slip)/300.f));
                if (part) wear.snap(i,j,World::some(pin+11),pin,w.silent ? nullptr : &s);
                else key.cents[j] -= int16_t(slip);
                const bool action = wear.takes(i,Wear::KEY);
                if (action) wear.takes(i,Wear::HAMMER);
                if (w.silent) continue;
                const float recoil = std::sqrt(work);
                const auto& line = PIANO_SCALE[i];
                const Vec pinPoint = w.carriedPoint({line.x0,line.y0,88});
                w.tear(pinPoint,1.22f*recoil,action);
                s.ruin.worn(s,LOW+i,wear.told(i));
                s.ruin.burst(s,1.35f*recoil,pin,true,std::max(0,i-6),std::min(KEYS,i+7),recoil);
                blow.panel(154*recoil,pin);
                blow.wood(36*recoil,.68f,.4f,pin,1,true);
                s.thump(3*recoil);
            }
        }
    }
    // The plate separates from the rim with the hitch pins still
    // pulling on it. Each web between ribs carries eight courses.
    // A split frees a group of wires and bends the neighboring webs.
    void relax(World& w, float dt) {
        namespace F = forms::piano;
        auto& wear = b.life.wear;
        auto& e = *w.bodies;
        bool underLoad = false;
        for (int k = 0; k < 11; ++k) {
            float& crack = b.block[k];
            if (crack < 0) continue;
            const int first = k*8;
            const uint32_t seed = b.grain + uint32_t(k)*7919u;
            float pull = 0, free = 0;
            for (int i = first; i < first+8; ++i) {
                const auto& key = wear.key[i];
                const auto held = prepared::Ruin::held(s,LOW+i);
                for (int j = 0; j < Wear::strings(LOW+i); ++j) {
                    if (key.gone >> j & 1) continue;
                    free += held.newtons;
                    pull += held.newtons*s88m::exp2(key.cents[j]/600.f);
                }
            }
            if (!(pull > 0)) { crack = -1; continue; }
            underLoad = true;
            const float section = World::some(seed+17);
            const float strength = 1.4f + 14.f*section;
            const float stress = .54f*b.flex + .72f*pull/free;
            const float before = crack;
            crack += dt*stress/strength;
            // Sliding faces catch even between pins. Resolve 2 mm
            // of draw into rough steps, each paid for by the remaining
            // pull. One motion tick may cross several ridges.
            constexpr int ridges = 48;
            if (!w.silent) for (int tooth = int(before*ridges);
                tooth < ridges && float(tooth) <= crack*ridges; ++tooth) {
                const uint32_t edge = seed + uint32_t(tooth)*2659u;
                const float limit = (float(tooth) + World::some(edge))/ridges;
                if (before >= limit || limit > crack) continue;
                const float work = .002f*pull*b.flex/ridges;
                const float bite = World::some(edge+1);
                const float force = std::sqrt(work)*(.33f+1.76f*bite*bite);
                const auto& line = PIANO_SCALE[first+tooth*8/ridges];
                const Vec pin = w.carriedPoint({line.x0,line.y0,88});
                w.tear(pin,force,false);
                blow.panel(117*force,edge);
                s.ruin.burst(s,.81f*force,edge,true,std::max(0,first-4),std::min(KEYS,first+12));
            }
            slipPins(w,first,seed,before,crack);
            if (crack < 1) continue;
            crack = -1;
            // Work released by the bent web and the loss of tension.
            // Elastic energy varies as tension squared. Wires on the
            // torn lip part together, the rest slip in their bushings.
            float joules = .002f*pull*b.flex;
            const int lip = first + int(6*World::some(seed+3));
            for (int i = first; i < first+8; ++i) {
                auto& key = wear.key[i];
                const float stored = prepared::Ruin::held(s,LOW+i).joules;
                for (int j = 0; j < Wear::strings(LOW+i); ++j) {
                    if (key.gone >> j & 1) continue;
                    const uint32_t pin = seed + uint32_t(i*3+j)*131u;
                    const float energy = stored*s88m::exp2(key.cents[j]/300.f);
                    if (i >= lip && i <= lip+1 && key.cents[j] > -820) {
                        wear.snap(i,j,World::some(pin),pin,w.silent ? nullptr : &s);
                        joules += energy;
                    } else {
                        const int slip = std::min(key.cents[j]+900, int(95+610*World::some(pin)));
                        key.cents[j] -= int16_t(slip);
                        joules += energy*(1-s88m::exp2(float(-slip)/300.f));
                    }
                }
                if (!w.silent) s.ruin.worn(s,LOW+i,wear.told(i));
            }
            const float recoil = std::min(1.8f,std::sqrt(joules/21));
            for (int j : {k-1,k+1}) if (j >= 0 && j < 11 && b.block[j] >= 0) {
                const float beforeShift = b.block[j];
                b.block[j] += .085f*recoil;
                slipPins(w,j*8,b.grain + uint32_t(j)*7919u,beforeShift,b.block[j]);
            }
            const Pose pose = e.stood(w,w.self);
            const auto& line = PIANO_SCALE[lip];
            const Vec breakPoint = point(pose,{line.x0,line.y0,88});
            // A surviving joint takes the sideways pull of the web.
            const int leg = PianoLife::leg({line.x0,line.y0,0});
            const int form = leg >= 0 && e.bearing(w.self,F::LEG0+leg) > 0 ?
                F::LEG0+leg : F::RIM;
            if (!e.off(w.self,form))
                e.cracks(w,w.self,form,breakPoint,along(pose.turn,{1,0,0}),
                    pull*400,.004f,joules*1e7f,PianoLife::often(w),true);
            if (w.silent) continue;
            w.creak(breakPoint,.93f*recoil);
            w.fracture(breakPoint,.91f*recoil,{64,32,0},true);
            casting(true);
            for (int i = 0; i < IRON; ++i)
                iX[i] += recoil*(World::some(seed+i)-.5f)/(1+.45f*float(i));
            rings = int(5*rate);
            blow.panel(195*recoil,seed);
            blow.wood(45*recoil,.28f,0,seed,1,true);
            s.thump(7*recoil);
            s.ruin.burst(s,.63f*recoil,seed);
            s.ruin.burst(s,1.6f*recoil,seed+37,true,
                std::max(0,first-9),std::min(KEYS,first+17),recoil);
            transmit(w,pose,.36f*recoil,seed);
        }
        if (!underLoad) b.flex = 0;
    }
    // The common rim transmits a fraction of the recoil into the
    // other bridge. The contact area shrinks with the overlap.
    void transmit(World& w, const Pose& pose, float load, uint32_t seed) {
        for (int i = 0; i < w.things; ++i) {
            if (i == w.self || !w.thing[i] || w.put[i].kind != w.me().kind) continue;
            auto& other = *static_cast<PreparedPiano*>(w.thing[i]);
            if (!other.b.life.burst) continue;
            const Vec gap = w.bodies->stood(w,i).at - pose.at;
            const float reach = w.me().wide();
            const float near = 1 - dot(gap,gap)/(reach*reach);
            if (near > 0) {
                other.s.ruin.burst(other.s,load*near,seed);
                other.s.thump(4*load*near);
            }
        }
    }
    // Integrate stress even after the rigid bodies sleep: the wires
    // are still pulling. Each section holds eight adjacent courses.
    void creep(World& w, float dt) {
        namespace F = forms::piano;
        auto& e = *w.bodies;
        auto& wear = b.life.wear;
        const Pose pose = e.stood(w,w.self);
        const int legs = wear.legs();
        const float load = b.flex * (1 + .09f*float(__builtin_popcount(unsigned(legs))));
        const float fatigue = .84f + .16f*std::sqrt(PianoLife::often(w));
        float total = 0;
        for (int k = 0; k < 11; ++k) {
            const int first = k*8;
            float pull = 0;
            for (int i = first; i < first+8; ++i) {
                const auto& key = wear.key[i];
                const float tension = prepared::Ruin::held(s,LOW+i).newtons;
                for (int j = 0; j < Wear::strings(LOW+i); ++j)
                    if (!(key.gone >> j & 1)) pull += tension*s88m::exp2(float(key.cents[j])/600);
            }
            total += pull;
            if (pull <= 0 || b.block[k] < 0) continue;
            const uint32_t seed = b.grain + uint32_t(k)*7919u;
            const float resistance = 3400 + 12300*World::some(seed);
            const int adjacent = (k > 0 && b.block[k-1] < 0) + (k < 10 && b.block[k+1] < 0);
            const float stress = pull / resistance * (.55f+.45f*load) * (1 + .28f*float(adjacent));
            b.block[k] += .069f * dt * stress * fatigue;
            if (b.block[k] < 1) continue;
            b.block[k] = -1;
            // Local crack. Pins slip in the grain direction. Those on
            // the far lip of the split are instead pulled past yield.
            float energy = 0;
            for (int i = first; i < first+8; ++i) {
                auto& key = wear.key[i];
                const auto held = prepared::Ruin::held(s,LOW+i);
                for (int j = 0; j < Wear::strings(LOW+i); ++j) {
                    if (key.gone >> j & 1) continue;
                    const uint32_t n = seed + uint32_t(i*3+j)*131u;
                    if (World::some(n) < .12f && key.cents[j] > -520) {
                        wear.snap(i,j,World::some(n+1),n,w.silent ? nullptr : &s);
                        energy += held.joules;
                    } else {
                        const int slip = int(80 + 390*World::some(n+37));
                        const int lost = std::min(slip,key.cents[j]+900);
                        key.cents[j] -= int16_t(lost);
                        energy += held.joules*(1-s88m::exp2(-float(lost)/300));
                    }
                }
                if (!w.silent) s.ruin.worn(s,LOW+i,wear.told(i));
            }
            if (!w.silent) {
                const auto& line = PIANO_SCALE[first];
                const Vec pin = point(pose,{line.x0,line.y0,93});
                const float strain = std::min(1.f,std::sqrt(energy/32));
                // A portion of the release travels along the whole
                // rail. The largest motion stays near the torn pins.
                s.ruin.burst(s,.18f*strain,seed);
                s.ruin.burst(s,.95f*strain,seed+13,true,std::max(0,first-4),std::min(KEYS,first+12));
                w.fracture(pin,.48f*strain,{48,12,0},true);
            }
        }

        // Bending moment on the rail. Loss of a foot increases the
        // unsupported span. The string load also pries up the casting.
        if (b.shear < 1) {
            const float before = b.shear;
            b.shear += dt * fatigue * (.062f*load + .037f*total/120000);
            // A tearing rail drags the action across several courses
            // at once. Each section catches at different amounts of
            // deflection. The stored bend pays for the slip and recoil.
            if (!w.silent) for (int k = 0; k < 11; ++k) {
                const uint32_t section = b.grain + uint32_t(k)*3911u;
                for (uint32_t tooth = 0; tooth < 5; ++tooth) {
                    const uint32_t seed = section + tooth*977u;
                    const float limit = .055f + .94f*World::some(seed);
                    if (before >= limit || b.shear < limit) continue;
                    const int first = k*8;
                    const float bite = World::some(seed+1);
                    const float lift = load * (.18f + .91f*bite*bite);
                    const auto& line = PIANO_SCALE[first];
                    const Vec pin = point(pose,{line.x0,line.y0,93});
                    w.creak(pin,lift);
                    w.tear(pin,1.04f*lift,false);
                    s.thump(2.3f*lift*lift);
                    s.ruin.burst(s,.95f*lift,seed,true,first,first+8,lift);
                }
            }
            if (b.lid >= 0 && b.boards) {
                const auto& lidForm = F::LIST[F::LID];
                const Pose lidPose = lies(w,b.lean);
                const Vec normal = along(lidPose.turn,{0,0,1});
                for (int i = 0; i < lidForm.holds; ++i) {
                    const Vec hinge = lidForm.hold[i].at;
                    const float limit = .48f + .49f*World::some(b.grain+uint32_t(i)*17u);
                    if (before >= limit || b.shear < limit) continue;
                    const float push = load*total*400;
                    e.cracks(w,b.lid,point(lidPose,hinge),normal,push,.004f,push*28,PianoLife::often(w));
                    if (b.leaf >= 0) e.cracks(w,b.leaf,point(lidPose,{-88,78+hinge.x,1}),normal,push*.6f,.004f,push*15,PianoLife::often(w));
                }
            }
            if (b.shear < 1) return;
            if (!e.off(w.self,F::TAIL) && e.spill(w,F::TAIL,1,2,1.f)) {
                const Vec plate = point(pose,{72,-32,85});
                buckle(w,plate,.58f,b.grain+911u,3100*load);
                if (!w.silent) {
                    transmit(w,pose,.63f*load,b.grain+71);
                    blow.panel(180*load,b.grain);
                    detached(F::TAIL,4,7*load);
                    w.crush(plate,load);
                }
            }
        }
        // The separated rail no longer loads the case supports.
        if (!e.off(w.self,F::TAIL)) b.flex = 0;
        // The wood no longer shares the tension. A web beneath an
        // already split pin block starts with a larger flaw.
        for (float& crack : b.block) crack = crack < 0 ? .21f : .08f*crack;
        for (auto& pin : b.life.more) if (pin.tries == 10) pin.joules = 0;
    }
    // Recompute load distribution as the case tips or loses a support.
    void settle(World& w) {
        auto& e = *w.bodies;
        const Pose pose = e.stood(w, w.self);
        const float wear = PianoLife::often(w);
        if (!(wear > 0) || e.settled(w.self)) return;
        for (int i = 0; i < 3; ++i) {
            const int form = forms::piano::LEG0+i;
            const float load = e.bearing(w.self,form);
            if (!(load > 0)) continue;
            float& loss = b.life.fatigue[i];
            // Creep under the measured reaction, including any weight above.
            const float before = loss;
            loss += w.dt * std::min(load, 1.e9f) * std::sqrt(wear) / 2.4e8f;
            if (loss < .8f) continue;
            const auto& leg = PianoLife::FEET[i];
            const Vec footAt = point(pose,{leg[0],leg[1],6});
            if (!w.silent && int(before*15) != int(loss*15))
                w.creak(footAt,std::sqrt(std::min(1.f,load / 1.e9f)));
            if (loss < 1) continue;
            e.tires(w,form,.99f);
            // The last centimeter of slip pays for the fracture.
            if (e.cracks(w,w.self,form,footAt,along(pose.turn,{1,0,0}),load*.04f,.008f,load,wear,true)) {
                if (!w.silent) s.ruin.jolt(s,.75f);
                buckle(w, footAt, std::sqrt(std::min(1.f,load / 1.e9f)), uint32_t(w.self) * 31u + uint32_t(form));
                for (auto& pin : b.life.more) if (pin.tries == 10) pin.sharp += .09f;
            }
            // Once a plate tears loose the remaining supports unload
            // elastically, then take up the new weight of the case.
            for (float& fatigue : b.life.fatigue) fatigue *= .65f;
            loss = 0;
            break;
        }
    }
    void fails(World& w, const Blow& q, int level) override {
        const float j = q.joules(), wear = PianoLife::often(w);
        namespace F = forms::piano;
        auto& e = *w.bodies;
        const Pose pose = e.stood(w,w.self);
        const Vec local = along(inverse(pose.turn), q.at - pose.at);
        if (!(wear > 0)) return;
        const float strength = wear;
        const auto legLoaded = [&](int n) {
            const auto& leg = PianoLife::FEET[n];
            // The fixed stand is released just before fails(), before
            // the solver has had its first step on the freed feet.
            const bool direct = local.z >= -1 && local.z < 62 && PianoLife::leg(local) == n;
            return direct || e.bearing(w.self,F::LEG0+n) > 0 ||
                (q.way.z < -.5f && std::fabs(point(pose,{leg[0],leg[1],0}).z) < 1);
        };
        // The work that bent the frame stays in the mounts until
        // they slip. Saved piles start with no fresh bending work.
        b.flex = std::max(b.flex,std::sqrt(j/(j+750)));
        b.grain = uint32_t(w.self)*977u + uint32_t(j*11) + uint32_t(std::fabs(local.y)*37);
        if (level == CRUSHED) {
            for (int n = 0; n < 3; ++n) {
                const auto& leg = PianoLife::FEET[n];
                // When a support is already missing, the same moment
                // levers the remaining mounting plates off the rail.
                if (legLoaded(n) && (wear >= 1 || b.life.wear.legs()))
                    e.cracks(w,w.self,F::LEG0+n,point(pose,{leg[0],leg[1],6}),along(pose.turn,{1,0,0}),q.pushes()*.15f,.008f,j*1e6f,wear,true);
                const float distance = std::hypot(local.x - leg[0], local.y - leg[1]);
                const float strain = j / (j + 400 + distance * 65);
                b.life.fatigue[n] = std::min(.69f, std::max(e.tired(w.self,F::LEG0+n), strain));
            }

            if (!e.off(w.self, F::LYRE)) e.spill(w, F::LYRE, 1, 1, 1.f);
            if (b.life.burst) for (auto& key : b.life.wear.key) key.gone |= Wear::HAMMER;
        }
        if (b.life.burst) {
            if (level == CRUSHED) buckle(w, q.at, std::sqrt(j / (300 + j)), uint32_t(w.self) + 211u, j);
            return;
        }
        float far;
        const int i = PianoLife::nearest(b.life, local, far);
        if (level == BROKEN && i >= 0 && legLoaded(i) && !b.life.wear.legs()) {
            const auto& leg = PianoLife::FEET[i];
            e.cracks(w,w.self,F::LEG0+i,point(pose,{leg[0],leg[1],6}),along(pose.turn,{1,0,0}),q.pushes()*.22f,.008f,j*2.5e6f,strength);
        }
        e.cracks(w,w.self,F::RIM,point(pose,{-21,-73,96}),along(pose.turn,{0,-1,0}),q.pushes()*.32f,.006f,j*2.5e6f,strength);
        if (b.lid >= 0) {
            const Pose lidPose = lies(w,b.lean);
            const Vec normal = along(lidPose.turn, {0,0,1});
            e.cracks(w, b.lid, point(lidPose, {-38,120,1}), normal, q.pushes()*.28f, .004f, j*1.5e6f, strength);
            // The opposite end is still loaded as the lid comes free.
            // A panel pressed against the plate can split across its grain.
            if (!w.me().original) for (int n = 0; n < MOST_BODIES; ++n) {
                const auto& board = e.of(n);
                if (board.piece && board.slot == w.self && board.form == F::LID && (board.parts & 4)) {
                    e.cracks(w, n, point(lidPose, {-70,149,1}), normal, q.pushes()*.3f, .004f, j*2e6f, strength);
                    break;
                }
            }
        }
        PianoLife::wreck(w, b.life, q, keyAt(-130, std::clamp(local.y, -61.f, 61.f)));
        if (level == CRUSHED) for (auto& key : b.life.wear.key) key.gone |= Wear::HAMMER;
        buckle(w, q.at, std::sqrt(j / (300 + j)), uint32_t(w.self), j);
    }
    bool struck(World& w, const Blow& q) override {
        // (what World found, on the piano as it hangs; or, asked with no more than a place, what is there)
        const bool met = q.met.on && q.met.part > NOTHING && q.met.slot == w.self;
        const Vec p = w.me().local(met ? q.met.at : q.at);
        if (!inside(p.x, p.y, -3)) return false;
        // A glancing blow turns the case. Angular impulse in g cm²/s.
        if (q.with != WRENCH && q.joules() > .08f) {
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
        // Use the same loaded span for the break and for the sound.
        Sole sole;
        if (q.body >= 0 && (at_.part == KEY || at_.part == STRING))
            sole = footprint(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self),
                at_.part == KEY ? 1.6f : 1.f, at_.part == KEY ? PianoLife::overKeys : PianoLife::overStrings);
        if (q.with != WRENCH && w.bodies->of(q.body).flung && q.joules() > .04f && PianoLife::often(w) > 0) {
            const auto byte = [](float x) { return uint8_t(std::clamp(x, 0.f, 255.f)); };
            // In the struck board's frame, so a mark follows the prop.
            const bool top = at_.part == TOPLID;
            const Vec a = top ? along(about({1,0,0},-b.lean),p - Vec{0,-78.4f,SHUT-2}) : p;
            const int size = std::clamp(int(std::sqrt(q.joules()) * 5), 1, 127);
            b.marks[b.marked++ % MARKS] = {byte(a.x*.9f+128),byte(a.y+(top?0:90)),byte(a.z*2),uint8_t(size + (top?128:0))};
        }
        harm(w, at_, q, p, sole);
        if (q.with == WRENCH) return true;
        const int when = std::clamp(int(q.when), 0, STEP - 1);
        if (w.unheard(when)) return true;
        // (what is heavy lies on what it hits, and its strings do not swing the more for it: PianoBlow.h has the rest of its weight)
        const float whole = q.pushes() / 1.3f * 1e-5f, share = adds(whole), push = whole * share;
        if (!(push > 0)) return true;
        // The frame radiator already took the stopping impulse. At the
        // soundboard only a local patch moves, bounded by its own mass.
        // A broken bridge no longer drives the board as a single panel.
        // Keep debris-panel suppression separate from the grand's own landing roar.
        const bool thrown = w.bodies->thrownFrame(w.bodies->of(q.body).slot) || w.bodies->thrownFrame(q.from) || w.bodies->thrownFrame(w.self);
        const bool wholeLanding = q.body >= 0 && w.bodies->of(q.body).whole && w.me().moving;
        const bool localOnly = b.life.burst || thrown;
        if (localOnly) {
            const float grams = b.life.burst ? 8.f : 16.f;
            const float local = push * grams / (grams + q.grams);
            blow.wood(local, q.sharp, PianoLife::shaky(b.life), q.n);
            if (!wholeLanding) s.thump(.1f * local);
            if (!wholeLanding && at_.part != KEY && at_.part != STRING) return true;
        }
        if (!localOnly && q.from >= 0 && w.bodies->flying(q.from) && !s.compact())
            blow.settles(push, q.speed, q.n, when);
        // A broad load drives the bridge as well as the strings it covers.
        if (!localOnly && (w.me().moving || (q.from >= 0 && w.bodies->flying(q.from))))
            blow.panel(push, q.n, when);
        // Its own weight, when it is the piano that comes down: the
        // whole frame stops (against the floor or another body), and every string in it goes on.
        bool didThump = localOnly && !wholeLanding;
        if ((!localOnly || wholeLanding) && w.me().moving) {
            if (push > 0.7f) {
                const float j = std::min(1.f, push / 25.f);
                jumped = std::max(jumped, j);
                if (j >= 0.60f && foot[2] <= 0.55f) {
                    if (owed <= 0.f) owedWait = int(0.050f * rate);
                    owed += 0.40f * push;
                } else s.thump(bridge(0.40f * push));
                didThump = true;
            }
        } else if (!localOnly && q.from >= 0 && w.bodies->flying(q.from) && push > 0.7f) {
            // Physically consistent bridge transfer for small blows (<= 15 N s), scaling smoothly for heavy crashes.
            const float drive = std::min(3.3f, 0.22f * push) + 0.35f * std::max(0.f, push - 15.f);
            if (push > 40.f) {
                const float j = std::min(1.f, (push - 30.f) / 100.f);
                jumped = std::max(jumped, j);
                if (j >= 0.60f && foot[2] <= 0.55f) {
                    if (owed <= 0.f) owedWait = int(0.050f * rate);
                    owed += drive;
                } else s.thump(bridge(drive));
            } else s.thump(bridge(drive));
            didThump = true;
            if (at_.part == STRING && !surge && !s.compact()) {
                s.ruin.jolt(s, std::min(0.10f, push * 0.018f));
                surge = int(0.7f * rate);
            }
        } // (all here was heard with what comes, and not with what goes back as well)
        Due d { when, localOnly ? 0.f : push, q.with >= BRASS ? 0.9f : q.with == WOOD ? 0.6f : 0.15f, at_, at_.part == STRING ? std::min(q.grams, 26 + 5 * across(q, w.me().turn) / 1.4f) * (q.with >= WOOD ? 1.f : 0.35f) : std::min(q.grams, 3e5f / std::max(1.f, q.speed)), at_.part == STRING ? std::min(q.speed, 420.f) : q.speed, q.with >= BRASS ? (at_.part == STRING ? 0.3f + 0.25f * q.sharp : std::max(0.5f, q.sharp)) : q.with == WOOD ? 0.4f : 0.1f, across(q, w.me().turn), p.y, b.life.blows * 7919u + q.n }; // (hard by the bridge a string does not give, and would only bang)
        d.thumped = didThump;
        d.speed *= share;
        if (q.body >= 0 && (at_.part == KEY || at_.part == STRING)) { // (all that it covers there, and not the corner alone that was first)
            const Sole& f = sole;
            if (at_.part == KEY) d.knows = f.z < 80 && PianoLife::keysUnder(f, d.under) > 0;
            else if (f.any() && f.z < 95) { // (its weight is on all of them at once, and they stop it)
                d.wide = std::max(d.wide, f.y1 - f.y0 + 1); d.y = (f.y0 + f.y1) * 0.5f; d.grams = q.grams; d.speed = std::min(q.speed, 450.f) * share; d.knows = true;
            }
        }
        if (q.body >= 0 && at_.part >= SOUNDBOARD) { const Moving& m = w.bodies->of(q.body); d.dull = m.like && m.like->part[0].of == Of::BRICK; } // (Rings.h, crumbs)
        land(d);
        return true;
    }
    // what a blow does to it that lasts
    void harm(World& w, Place at_, const Blow& q, Vec p, const Sole& f) {
        using L = PianoLife;
        const L::What what = at_.part == KEY ? L::KEY : at_.part == STRING ? L::STRING : at_.part == PINS ? L::PIN : at_.part == PLATE ? L::IRON : at_.part == LEGS && L::leg(p) >= 0 ? L::LEG : L::WOOD;
        if (at_.part == TOPLID && q.with != WRENCH) if (const float much = PianoLife::often(w); much > 0) {
            const int on = p.x < -86 && b.leaf >= 0 ? b.leaf : b.lid;
            // A yielding panel spreads a projectile's load over about
            // 22 ms. A split along the grain reduces that time.
            const float span = w.bodies->of(q.body).flung ? std::max(q.secs, .022f * (1 - b.life.wear.crack)) : q.secs;
            w.bodies->cracks(w, on, q.at, q.way, q.pushes(), span, q.joules() * 1e7f, much);
        }
        int from = at_.key, to = at_.key;
        if (q.with == WRENCH && q.key >= LOW && what != L::WOOD) { life.struck(w, b.life, w.silent ? nullptr : &s, q, L::PIN, q.key, q.key, at_.along); return; }
        if (what == L::PIN) { float near = 1e9f; for (int i = 0; i < KEYS; ++i) if (const float d = std::fabs(PIANO_SCALE[i].y0 - p.y); d < near) { near = d; from = to = LOW + i; } }
        else if (what == L::LEG) from = to = L::leg(p);
        else if (what == L::KEY || what == L::STRING) {
            // (a blade is as wide as it lies across them)
            float wide = across(q, w.me().turn) * 0.5f;
            if (q.body >= 0 && w.bodies->of(q.body).launched && f.any() &&
                f.z < (what == L::KEY ? 80 : 95)) {
                wide = std::max(wide, (f.y1 - f.y0 + 1) * .5f);
                p.y = (f.y0 + f.y1) * .5f;
            }
            const auto distanceOff = [&](int k) { const PianoLine& l = PIANO_SCALE[k - LOW]; return std::fabs((what == L::KEY ? l.key : l.y0 + (l.y1 - l.y0) * at_.along) - p.y); };
            const int lo = what == L::STRING && at_.key >= 41 ? 41 : LOW, hi = what == L::STRING && at_.key < 41 ? 40 : TOP;
            while (from > lo && distanceOff(from - 1) < wide) --from;
            while (to < hi && distanceOff(to + 1) < wide) ++to;
        }
        life.struck(w, b.life, w.silent ? nullptr : &s, q, what, from, to, at_.along);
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
    bool grip(const World& w, int me, Limb part, int note, Vec& position, float& to) const override { // (its keys, for fingers)
        if (part != STOPS) return false;
        position = w.put[me].place({ -125, 0, 0 }); to = 0;
        return note < 0 || spot(w, me, note, position);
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

    Lid lidTarget(const World& w) const {
        const int lidIdx = std::clamp(lid(w), 0, 3);
        Lid to = LID[lidIdx];
        if (b.lid >= 0 && lidIdx < 3) {
            const float keep = float(part_(b.boards)) / float(forms::piano::LIST[forms::piano::LID].parts);
            if (keep < 1.f) {
                const Lid& open_ = LID[3];
                to.level = open_.level + (to.level - open_.level) * keep;
                to.high  = open_.high  + (to.high  - open_.high)  * keep;
                to.back  = open_.back  + (to.back  - open_.back)  * keep;
                to.shut  = open_.shut  + (to.shut  - open_.shut)  * keep;
                to.ms    = open_.ms    + (to.ms    - open_.ms)    * keep;
            }
        }
        return to;
    }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        float hears[STEP];
        for (int i = 0; i < n; ++i) hears[i] = 0.5f * (in.l[0][i] + in.r[0][i]);
        if (!b.life.burst) { // (it comes in through the lid as the piano's own sound goes out)
            float air[STEP] = {};
            const Lid to = lidTarget(w);
            Lid way = fresh ? to : now;
            if (s.listen < 37) {
                const auto a = w.heard(w.me().place({ 0, 0, 90 }), GIVES);
                std::copy_n(a.begin(), n, air);
            } else for (const Vec& p : EARS) {
                const auto a = w.heard(w.me().place(p), GIVES);
                for (int i = 0; i < n; ++i) air[i] += a[i] * (1.f / 3);
            }
            for (int i = 0; i < n; ++i) {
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
            for (Due& q : due) if (q.at >= 0) { if (q.at <= into + from) { const Due now_ = q; q.at = -1; lands(now_); } else to = std::min(to, q.at - into); }
            s.play(l + from, r + from, to - from, hears + from);
            caseSound(w,l + from, r + from, to - from,from);
            from = to;
        }
        through(w, l, r, n);
    }
    void caseSound(World& w,float* l, float* r, int n,int start) {
        // The strings are buried, but a knock on the rim is in the open.
        if (radiation != loaded || loaded != 1) for (int i = 0; i < n; ++i) {
            radiation += (loaded - radiation) * .001f;
            l[i] *= radiation;
            r[i] *= radiation;
        }
        // A separated case transmits only a fraction of the local
        // bridge and hammer shock. The open wires radiate independently.
        if (b.life.burst) {
            float blowL[STEP] {}, blowR[STEP] {};
            blow.play(blowL, blowR, n);
            for (int i = 0; i < n; ++i) {
                // The wood under the strings still bears on the frame, while ringing strings stay unattenuated.
                w.conduct(start + i, .25f * (blowL[i] + blowR[i]));
                l[i] += .29f * blowL[i];
                r[i] += .29f * blowR[i];
            }
        } else {
            blow.play(l, r, n);
        }
        if (s.ruin.ringing()) {
            float a[STEP] {}, c[STEP] {};
            s.ruin.resonate(a,c,n);
            for (int i = 0; i < n; ++i) {
                l[i] += a[i]; r[i] += c[i];
                w.conduct(start+i,.38f*(a[i]+c[i]));
            }
        }
        if (rings > 0) { // the plate
            n = std::min(n, rings);
            rings -= n;
            for (int i = 0; i < n; ++i) {
                float y = 0;
                for (int j = 0; j < IRON; ++j) { const float v = iA1[j] * iY1[j] + iA2[j] * iY2[j] + iB[j] * iX[j]; iX[j] = 0; iY2[j] = iY1[j]; iY1[j] = v; y += v; }
                if (b.shear >= 1) w.conduct(start+i,.11f*y);
                l[i] += y * 0.16f; r[i] += y * 0.16f;
            }
            if (rings <= 0) { std::fill(iY1, iY1 + IRON, 0.f); std::fill(iY2, iY2 + IRON, 0.f); }
        }
    }
    void through(World& w, float* l, float* r, int n) {
        const float loud = w.dial(D::LOUD);
        // the lid. It moves as fast as a hand moves it; missing boards let sound out proportionally
        const Lid to = lidTarget(w);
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
            const int whole = int(d); const float part_ = d - float(whole);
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
            at = (at + 1) & (BACK - 1);
        }
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !(b.life.burst && b.flex > 0) && life.quiet(b.life) && blow.quiet() && s.quiet() && !s.ruin.ringing() && rings <= 0; }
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
        for (int i = 0; i < KEYS; i += 8) { *q = hammer[i >> 3]; for (int j = 0; j < 8; ++j) *q ^= uint8_t(s.blow(LOW + i + j) << j); ++q; }
        PianoLife::more(b.life, q);
        for (int i = 0; i < KEYS; ++i) to[ACTION + i] = uint8_t(int(s.depth(LOW + i) * 15 + 0.5f) | int(s.lifted(LOW + i) * 15 + 0.5f) << 4);
        for (int i = 0; i < KEYS; ++i) {
            const int key = LOW + i;
            if (playing[key >> 5] >> (key & 31) & 1) {
                to[i] |= 64 | 128 | 16;
                to[ACTION + i] = 255;
            }
        }
        uint8_t* gone = to + ACTION + KEYS;
        for (int i = 0; i < KEYS; i += 8) { *gone = 0; for (int j = 0; j < 8; ++j) *gone |= uint8_t((b.life.wear.key[i + j].gone & Wear::KEY ? 1 : 0) << j); ++gone; }
        life.ends(gone);
        if (most <= ALL) return ALL;
        to[ALL] = b.lid < 0 ? 255 : uint8_t(1 + 250 * b.lean);
        if (most < ALL + 2 + int(sizeof b.marks) || !b.marked) return ALL + 1;
        to[ALL+1] = uint8_t(std::min<unsigned>(MARKS, b.marked));
        std::memcpy(to + ALL + 2, b.marks, sizeof b.marks);
        return ALL + 2 + sizeof b.marks;
    }
};

} // namespace tabletop
} // namespace s88
