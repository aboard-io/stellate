// WHAT A MACHINE HITS WITH, as a body of the engine's (Bodies.h). The machine says where it aims, how fast, and when it is to land; from there on
// it goes by itself. What it meets, when, how hard and how it comes back is the engine's: if somebody has pushed the thing aside it lands later,
// or on something else, and so it sounds. World::strikes tells the instrument of each blow.
//
//   Swing   a head on an arm that turns at a joint, with a weight at its other end, so that it falls neither faster nor slower on its way:
//           let go at the right moment it is there on the beat. Then a spring takes it back
//   Drop    a weight on a rope. It is wound up, let go, and falls as things fall
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

// whose own surface that is, if it knows it better than its solids do: -1 if not
inline int knows(const World& w, const Met& q, Vec from, Vec way, float far) { Met own; return q.on && q.slot >= 0 && w.thing[q.slot] && w.thing[q.slot]->face(w, q.slot, from, way, far, own) ? q.slot : -1; }

// plain, in a machine's body
struct Swing {
    enum State : int8_t { NONE, RESTS, FLIES };
    int body = -1, tile = -1;
    State state = NONE;
    uint32_t stroke = ~0u;              // the last one it went for
    Vec at, axis { 0, 0, 1 }, arm;      // its joint, on the table; what it turns about; from there to the head's own middle, at rest
    Turn turn;                          // how the head lies at rest
    float zero = 0;                     // the angle at which its hinge was made (Bodies::hinge)
    float to = 0, over = 0;             // how far it turns until it meets something; and since it went, seconds
    float back = 0;                     // where it rests: less than nothing is drawn back

    struct Way { Vec at, axis, arm; Turn turn; }; // as above, for one stroke
    struct Aim : Way {
        float most = 1.5f;              // no farther than so many radians
        int past = -1;                  // whose solids it goes by, for a tile in the surface that thing says it has (`met`)
        Met met;
    };

    // an arm from a joint that comes down on a place, on the surface that lies there (from `high`): its head's middle is then `r` over it. up: how far it is lifted when it rests
    static Aim down(const World& w, Vec joint, Vec place, float high, float r, float up) {
        Aim a;
        Blow b; b.at = { place.x, place.y, 0 }; b.high = high;
        a.met = w.meet(b);
        a.past = knows(w, a.met, { place.x, place.y, high }, { 0, 0, -1 }, high);
        const float land = a.met.on ? a.met.at.z : 0;
        a.at = { joint.x, joint.y, machine::Works::clears(w, joint, { place.x, place.y, 0 }, land, r, joint.z) };
        const Vec there = Vec { place.x, place.y, land + r } - a.at;
        const float far = std::max(0.1f, std::hypot(there.x, there.y));
        a.axis = { -there.y / far, there.x / far, 0 };
        a.arm = about_(there, a.axis, -up); a.turn = after(about(a.axis, -up), about({ 0, 0, 1 }, s88m::atan2(there.y, there.x)));
        a.most = up + 0.5f;
        return a;
    }
    static Vec about_(Vec v, Vec axis, float a) { return along(about(axis, a), v); }
    Pose pose(float a) const { return { at + about_(arm, axis, a), after(about(axis, a), turn) }; }
    float angle(const World& w) const { // where it is by now
        if (!w.bodies->there(body)) return 0;
        const Turn q = w.bodies->of(body).is.turn, r = after(q, { -turn.x, -turn.y, -turn.z, turn.w });
        return std::remainder(2 * s88m::atan2(r.x * axis.x + r.y * axis.y + r.z * axis.z, r.w), 6.2831853f);
    }
    // in builds()
    void rests(World& w, const Form& f, float grams, const Aim& a, float back_ = 0, float big = 1) {
        *this = {};
        at = a.at; axis = a.axis; arm = a.arm; turn = a.turn; back = back_;
        body = w.bodies->put(w, f, pose(back), Held::FREE, {}, {}, 0, big);
        if (body < 0) return;
        w.bodies->weighs(body, grams, length(arm)); w.bodies->balanced(body, 0);
        w.bodies->hits(body, {});
        settles(w); w.bodies->sleeps(body);
    }
    // it comes back to where it rests, and stays there
    void settles(World& w) {
        state = RESTS; over = 0;
        zero = angle(w);
        w.bodies->hinge(body, at, axis); w.bodies->springs(body, 4, 1.2f, back - zero, std::min(back, 0.f) - 0.12f - zero);
    }
    void draws(World& w, float back_) { if (state != RESTS || std::fabs(back_ - back) < 0.02f) return; back = back_; w.bodies->springs(body, 4, 1.2f, back - zero, -0.62f - zero); }

    // in every step in which one is to come: which, in so many seconds from the beginning of this step, and how fast. aim: asked once for each stroke
    template <class F> void comes(World& w, uint32_t n, double left, float speed, F&& aim) {
        if (body < 0 || !w.bodies->there(body) || n == stroke) return;
        if (planned != n) {
            if ((left - w.bodies->ahead(w)) * speed > 2 * std::max(1.f, length(arm))) return; // (there is time)
            planned = n;
            if (tile >= 0) { w.bodies->take(tile); tile = -1; }
            const Aim a = aim();
            const float is = angle(w);
            next = a;
            // (as if it lay there already, and in the same place on its way)
            const Swing was = *this;
            at = a.at; axis = a.axis; arm = a.arm; turn = a.turn;
            if (a.past >= 0) tile = w.bodies->tile(w, body, a.past, a.met.at, a.met.normal); else w.bodies->past(body, -1);
            to = a.most;
            for (float u = std::min(0.f, is), step = 0.06f; u < a.most; u += step) if (w.bodies->touches(body, pose(u + step))) {
                float lo = u, hi = u + step;
                for (int i = 0; i < 12; ++i) { const float m = (lo + hi) * 0.5f; (w.bodies->touches(body, pose(m)) ? hi : lo) = m; }
                to = lo; break;
            }
            at = was.at; axis = was.axis; arm = was.arm; turn = was.turn;
        }
        const double due = left - w.bodies->ahead(w);
        const float long_ = std::max(1.f, length(next.arm)), turns = std::max(10.f, speed) / long_, is = angle(w);
        if (due * turns < to - is || due <= 0) {
            at = next.at; axis = next.axis; arm = next.arm; turn = next.turn;
            const float from = std::min(to - turns * float(due), to - 0.002f / long_);
            const Pose p = pose(from);
            w.bodies->loose(body);
            w.bodies->weighs(body, w.bodies->of(body).grams, length(arm)); // (each stroke has an arm of its own length)
            w.bodies->flies(w, body, p, cross(axis * turns, about_(arm, axis, from)), axis * turns);
            w.bodies->hinge(body, at, axis); zero = from;
            state = FLIES; stroke = n; over = -float(std::max(0., due));
        }
    }
    bool flies() const { return state == FLIES; }
    void step(World& w) {
        if (state != FLIES) return;
        over += float(w.dt);
        if (over > 0.06f || angle(w) > to + 0.25f) settles(w);
    }
    void met(World& w, const Strike& s) { if (s.body == body && !s.rub && state == FLIES) settles(w); }

    uint32_t planned = ~0u; Way next;
};

struct Drop {
    int body = -1, tile = -1;
    bool falls = false, lies = false;
    uint32_t stroke = ~0u;
    Vec top;                            // where the rope comes from
    float land = 0, rope = 0, over = 0; // how high its middle is when it lies there; how much rope is out

    void hangs(World& w, const Form& f, float grams, float big, Vec top_, float z) {
        *this = {};
        top = top_;
        body = w.bodies->put(w, f, { { top.x, top.y, z }, about({ 0, 0, 1 }, w.me().turn) }, Held::FREE, {}, {}, 0, big);
        if (body < 0) return;
        w.bodies->weighs(body, grams); w.bodies->hits(body, {}); w.bodies->upright(body);
        rope = top.z - z; w.bodies->rope(body, top, rope); w.bodies->sleeps(body);
    }
    // where it would come to lie, from as high as `from`
    float looks(World& w, float from) {
        if (tile >= 0) { w.bodies->take(tile); tile = -1; }
        const Moving& m = w.bodies->of(body);
        const Vec p = m.is.at;
        Blow b; b.at = { p.x, p.y, 0 }; b.high = from;
        const Met q = w.meet(b);
        if (const int own = knows(w, q, { p.x, p.y, from }, { 0, 0, -1 }, from); own >= 0) tile = w.bodies->tile(w, body, own, q.at, q.normal);
        if (tile < 0) w.bodies->past(body, -1);
        float z = from;
        const auto in = [&](float h) { return w.bodies->touches(body, { { p.x, p.y, h }, m.is.turn }); };
        while (z > 0 && !in(z - 2)) z -= 2;
        float lo = z - 2, hi = z;
        for (int i = 0; i < 12; ++i) { const float h = (lo + hi) * 0.5f; (in(h) ? lo : hi) = h; }
        return land = hi;
    }
    // it is wound up to that height
    void winds(World& w, float z) {
        const float out = top.z - z;
        if (body < 0 || falls || std::fabs(out - rope) < 0.02f) return;
        w.bodies->rope(body, top, rope = out);
    }
    // so high over where it lies it is let go, to be there in so many seconds
    void comes(World& w, uint32_t n, double left, float high) {
        if (body < 0 || !w.bodies->there(body) || n == stroke) return;
        const double due = left - w.bodies->ahead(w);
        const float t = std::sqrt(2 * high / Bodies::G);
        if (due > double(t)) return;
        stroke = n; falls = true; over = -float(due);
        const float gone = t - float(std::max(0., due));
        const Moving& m = w.bodies->of(body);
        w.bodies->rope(body, top, rope = top.z - land + 2);
        w.bodies->flies(w, body, { { m.is.at.x, m.is.at.y, land + std::max(0.01f, high - 0.5f * Bodies::G * gone * gone) }, m.is.turn }, { 0, 0, -Bodies::G * gone }, {});
    }
    void step(World& w) { if (falls && (over += float(w.dt)) > 0.2f) falls = false; }
};

} // namespace tabletop
} // namespace s88
