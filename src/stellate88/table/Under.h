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
template <class F> void underside(const Moving& m, const Pose& me, F&& each, bool all = false) {
    if (!m.like) return;
    const Turn back { -me.turn.x, -me.turn.y, -me.turn.z, me.turn.w };
    const auto to = [&](Vec v) { return along(back, m.is.at + along(m.is.turn, v * m.big) - me.at); };
    for (int i = 0; i < m.like->parts; ++i) if (i > 31 || (m.parts >> i & 1)) {
        const Solid& s = m.like->part[i].solid;
        if (s.shape == Solid::BOX && s.s == 0) for (int a = 0; a < 3; ++a) {
            const Vec n = to({ a == 0 ? 1.f : 0.f, a == 1 ? 1.f : 0.f, a == 2 ? 1.f : 0.f }) - to({});
            if (!all && std::fabs(n.z) < 0.02f * m.big) continue;
            const float h[3] = { s.half.x, s.half.y, s.half.z }; const int b = (a + 1) % 3, c = (a + 2) % 3;
            const int nb = std::clamp(int(h[b]), 1, 14), nc = std::clamp(int(h[c]), 1, 14);
            for (int j = 0; j <= nb; ++j) for (int k = 0; k <= nc; ++k) {
                float p[3]; p[a] = n.z > 0 ? -h[a] : h[a]; p[b] = h[b] * (2 * float(j) / float(nb) - 1); p[c] = h[c] * (2 * float(k) / float(nc) - 1);
                each(to(s.centre + Vec { p[0], p[1], p[2] })); // (of each two that are across from each other, the lower)
                if (all) { p[a] = -p[a]; each(to(s.centre + Vec { p[0], p[1], p[2] })); }
            }
        } else if (s.shape == Solid::SPHERE) { Vec v = to(s.centre); v.z -= s.radius * m.big; each(v); }
        else { const bonds::Bounds q = bonds::bounds(s); for (int k = 0; k < 8; ++k) each(to({ k & 1 ? q.hi.x : q.lo.x, k & 2 ? q.hi.y : q.lo.y, k & 4 ? q.hi.z : q.lo.z })); }
    }
}
// what of it is no more than `deep` over its lowest place in there. in: is that place over what is asked about
template <class F> Sole footprint(const Moving& m, const Pose& me, float deep, F&& in) {
    Sole f;
    underside(m, me, [&](Vec p) { if (in(p)) f.z = std::min(f.z, p.z); });
    underside(m, me, [&](Vec p) { if (in(p) && p.z < f.z + deep) { f.x0 = std::min(f.x0, p.x); f.x1 = std::max(f.x1, p.x); f.y0 = std::min(f.y0, p.y); f.y1 = std::max(f.y1, p.y); } });
    return f;
}
// is any of it in there, in the thing's own
inline bool covers(const Moving& m, const Pose& me, Vec lo, Vec hi) {
    bool is = false;
    underside(m, me, [&](Vec p) { is = is || (p.x > lo.x && p.y > lo.y && p.z > lo.z && p.x < hi.x && p.y < hi.y && p.z < hi.z); }, true);
    return is;
}
// all that somebody threw, and what broke off something, and that lies by now, within so far of the thing
template <class F> void lying(const World& w, float far, F&& each) {
    const Pose me = w.bodies->stood(w, w.self);
    for (int i = 0; i < MOST_BODIES; ++i) if (const Moving& m = w.bodies->of(i); m.on && m.held == Held::FREE && !m.whole && !m.faces && (m.flung || m.piece) && std::fabs(m.is.at.x - me.at.x) < far && std::fabs(m.is.at.y - me.at.y) < far && dot(m.v, m.v) < 900) each(m, me);
}

} // namespace tabletop
} // namespace s88
