// WHAT IS UNDER A BODY that comes down on an instrument, or lies on it. The engine says where the body is and how it is turned (Bodies.h);
// an instrument asks here which of its keys, strings or bars that covers. Nothing is guessed from how wide the thing is: a brick on its edge
// is on two keys, and flat on fifteen.
#pragma once
#include "Bonds.h"
#include "World.h"

namespace s88 {
namespace tabletop {

struct Sole { float x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f, z = 1e9f; bool any() const { return x1 >= x0; } }; // in the thing's own

// each place on its lower sides, in the thing's own: every two centimetres or so
// all: on every side
template <class F> void underside(const Bodies& bodies, const Moving& m, const Pose& me, F&& each, bool all = false, Vec lo = {}, Vec hi = {}, const float* maxZ = nullptr) {
    if (!m.like && !m.frame) return;
    const Turn back { -me.turn.x, -me.turn.y, -me.turn.z, me.turn.w };
    Pose pose = m.is;
    Vec origin, axis[3];
    const auto orient = [&]() {
        origin = along(back, pose.at - me.at);
        const Turn r = after(back, pose.turn);
        axis[0] = along(r, { m.big, 0, 0 });
        axis[1] = along(r, { 0, m.big, 0 });
        axis[2] = along(r, { 0, 0, m.big });
    };
    orient();
    const auto to = [&](Vec v) { return origin + axis[0] * v.x + axis[1] * v.y + axis[2] * v.z; };
    const auto sample = [&](const Solid& s) {
        if (s.shape == Solid::BOX && s.s == 0 && (all || maxZ)) {
            const Vec c = to(s.centre), x = axis[0] * s.half.x,
                y = axis[1] * s.half.y, z = axis[2] * s.half.z;
            const float rz = std::fabs(x.z) + std::fabs(y.z) + std::fabs(z.z);
            if (maxZ && c.z - rz >= *maxZ) return;
            if (all) {
                const float rx = std::fabs(x.x) + std::fabs(y.x) + std::fabs(z.x);
                const float ry = std::fabs(x.y) + std::fabs(y.y) + std::fabs(z.y);
                if (c.x + rx < lo.x || c.y + ry < lo.y || c.z + rz < lo.z ||
                    c.x - rx > hi.x || c.y - ry > hi.y || c.z - rz > hi.z) return;
            }
        }
        if (s.shape == Solid::BOX && s.s == 0) for (int a = 0; a < 3; ++a) {
            const Vec n = axis[a];
            if (!all && std::fabs(n.z) < 0.02f * m.big) continue;
            const float h[3] = { s.half.x, s.half.y, s.half.z };
            const int b = (a + 1) % 3, c = (a + 2) % 3;
            // Large frames have many boards. Keep edges and corners
            // on each and spend fewer points inside each face.
            const int limit = m.frame ? 6 : 14;
            const int nb = std::clamp(int(h[b]), 1, limit), nc = std::clamp(int(h[c]), 1, limit);
            const Vec mid = to(s.centre), edge = n * (n.z > 0 ? -h[a] : h[a]);
            for (int j = 0; j <= nb; ++j) {
                const Vec row = mid + axis[b] * (h[b] * (2.f * float(j) / float(nb) - 1));
                for (int k = 0; k <= nc; ++k) {
                    const Vec p = row + axis[c] * (h[c] * (2.f * float(k) / float(nc) - 1));
                    each(p + edge);
                    if (all) each(p - edge);
                }
            }
        } else if (s.shape == Solid::SPHERE) { Vec v = to(s.centre); v.z -= s.radius * m.big; each(v); }
        else { const bonds::Bounds q = bonds::bounds(s); for (int k = 0; k < 8; ++k) each(to({ k & 1 ? q.hi.x : q.lo.x, k & 2 ? q.hi.y : q.lo.y, k & 4 ? q.hi.z : q.lo.z })); }
    };
    if (m.frame) {
        for (uint64_t bits = m.intact; bits; bits &= bits - 1)
            sample(m.frame[__builtin_ctzll(bits)]);
        // The same hull as hang(), including only boards still attached.
        for (int i = 0; i < MOST_BODIES; ++i) {
            const Moving& part = bodies.of(i);
            if (!part.joined || part.slot != m.slot || !part.on) continue;
            pose = carried(m.is, bodies.mount(i));
            orient();
            for (uint32_t bits = part.parts & bonds::whole(*part.like); bits; bits &= bits - 1)
                sample(part.like->part[__builtin_ctz(bits)].solid);
        }
    } else for (int i = 0; i < m.like->parts; ++i)
        if (i > 31 || (m.parts >> i & 1)) sample(m.like->part[i].solid);
}
// what of it is no more than `deep` over its lowest place in there. in: is that place over what is asked about
template <class F> Sole footprint(const Bodies& bodies, const Moving& m, const Pose& me, float deep, F&& in) {
    Sole f;
    underside(bodies, m, me, [&](Vec p) { if (in(p)) f.z = std::min(f.z, p.z); }, false, {}, {}, &f.z);
    if (f.z < 1e8f) {
        const float cap = f.z + deep;
        underside(bodies, m, me, [&](Vec p) { if (in(p) && p.z < cap) { f.x0 = std::min(f.x0, p.x); f.x1 = std::max(f.x1, p.x); f.y0 = std::min(f.y0, p.y); f.y1 = std::max(f.y1, p.y); } }, false, {}, {}, &cap);
    }
    return f;
}
// is any of it in there, in the thing's own
inline bool covers(const Bodies& bodies, const Moving& m, const Pose& me, Vec lo, Vec hi) {
    bool is = false;
    underside(bodies, m, me, [&](Vec p) { is = is || (p.x > lo.x && p.y > lo.y && p.z > lo.z && p.x < hi.x && p.y < hi.y && p.z < hi.z); }, true, lo, hi);
    return is;
}
// all that somebody threw, and what broke off something, and that lies by now, within so far of the thing
template <class F> void lying(const World& w, float far, F&& each) {
    const Pose me = w.bodies->stood(w, w.self);
    for (int i = 0; i < MOST_BODIES; ++i) {
        const Moving& m = w.bodies->of(i);
        if (!m.on || m.held != Held::FREE) continue;
        if (m.launched) {
            if (m.awake || w.bodies->foot(m.slot).on != w.self) continue;
        } else {
            if (m.whole || m.faces || !(m.flung || m.piece)) continue;
            if (m.piece && m.awake && w.bodies->movingSlots()) continue;
            if (std::fabs(m.is.at.x - me.at.x) >= far || std::fabs(m.is.at.y - me.at.y) >= far) continue;
        }
        if (dot(m.v, m.v) < 900) each(m, me);
    }
}

// A pad on the playing surface, in the instrument's own coordinates.
// Keep the floor check near the centre, away from the rim or supports.
inline bool padded(const World& w, Vec at, Vec half, float floor = 2) {
    if (point(w.pose(),at).z < floor) return true;
    bool held = false;
    lying(w,w.me().kind->w + w.me().kind->d,[&](const Moving& m, const Pose& me) {
        if (!held && m.slot != w.self)
            held = covers(*w.bodies,m,me,at-half,at+half);
    });
    return held;
}

} // namespace tabletop
} // namespace s88
