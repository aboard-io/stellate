// WHAT HOLDS A BODY TOGETHER, AND WHEN IT GIVES (docs/PHYSICS.md, "What breaks"). A form of parts is cut where its parts touch (thing.spl's `cut`),
// and hangs from its holds: screws, a plate, a hinge. A blow on one part has to be carried through the bonds to the holds; how much each
// bears is reckoned so that all the parts would move as one. A bond gives when that is over what its stuff stands, and only as long as there
// is any of the blow left to tear it: so a slow heavy push and a quick light one both do what they do.
//
// That is the method of the stress solver in NVIDIA's Blast (BSD, github.com/NVIDIA-Omniverse/PhysX, blast/source/shared/stress_solver):
// conjugate gradients over the bonds. The code is our own, because that one chooses its instructions by the machine and takes memory as it goes
#pragma once
#include "Bodies.h"

namespace s88 {
namespace tabletop {
namespace bonds {

constexpr int MOST_PARTS = 24, MOST = 64;
struct Bond {
    int a = 0, b = -1;                                        // which parts, and -1 for what the form hangs from
    Vec at, n;                                                // where, and from a to b
    Vec u;                                                    // one way along the cut, of length 1; the other is across it and n
    float area = 0, about = 0, over = 0;                      // square cm; and the section modulus, cubic cm: turned about u, and about the other. A board on edge stands a lot more than one that lies flat
    float pull = 0, shear = 0;                                // what a square centimetre of it stands, dyn. Of a hold: 0
    float force = 0, moment = 0;                              // what a hold stands: dyn, and dyn cm. No moment: it is a hinge
    float cost = 0;                                           // what it takes to tear it, erg. 0: it does not give at all
    bool runs = false;                                        // brittle: a crack is through before the load is off its neighbours, and all that bears too much goes at once
};
struct Bounds { Vec lo, hi, middle; float r2 = 0; };          // r2: how far from its middle its weight is, squared
inline Bounds bounds(const Solid& s) {
    if (s.shape == Solid::SHARD) {
        Bounds b { s.centre, s.centre, s.centre, 0 };
        for (const auto& p : s.corner) {
            b.lo = { std::min(b.lo.x, s.centre.x + p[0]), s.centre.y - s.half.y, std::min(b.lo.z, s.centre.z + p[1]) };
            b.hi = { std::max(b.hi.x, s.centre.x + p[0]), s.centre.y + s.half.y, std::max(b.hi.z, s.centre.z + p[1]) };
            b.r2 += (p[0] * p[0] + p[1] * p[1]) / 12;
        }
        return b;
    }
    const float round = s.shape == Solid::BOX ? 0 : s.radius;
    const Vec h = s.shape == Solid::BOX ? s.half : s.shape == Solid::CYLINDER ? Vec { round, round, s.half.z } : Vec { s.half.x + round, round, round };
    return { s.centre - h, s.centre + h, s.centre, dot(h, h) * (2.f / 9) };
}
// how far off that is from it, squared. 0: it is in it
inline float far(const Solid& s, Vec at) {
    if (s.shape != Solid::SHARD) {
        const Bounds p = bounds(s);
        const Vec off { std::max({ p.lo.x - at.x, at.x - p.hi.x, 0.f }), std::max({ p.lo.y - at.y, at.y - p.hi.y, 0.f }), std::max({ p.lo.z - at.z, at.z - p.hi.z, 0.f }) };
        return dot(off, off);
    }
    const Vec d = at - s.centre;
    const float aside = std::max(0.f, std::fabs(d.y) - s.half.y);
    float near = 1e18f; int left = 0, right = 0;
    for (int i = 0; i < 3; ++i) {
        const auto &a = s.corner[i], &b = s.corner[(i + 1) % 3];
        const float x = b[0] - a[0], z = b[1] - a[1], u = d.x - a[0], v = d.z - a[1], k = std::clamp((u * x + v * z) / std::max(1e-6f, x * x + z * z), 0.f, 1.f), p = u - k * x, q = v - k * z;
        near = std::min(near, p * p + q * q);
        (x * v - z * u >= 0 ? left : right)++;
    }
    return aside * aside + (left == 3 || right == 3 ? 0 : near);
}
// two shards of one pane hold together along the edge that they share
inline bool shares(const Solid& a, const Solid& b, Vec* ends) {
    int many = 0;
    for (const auto& p : a.corner) for (const auto& q : b.corner) {
        const float x = a.centre.x + p[0], z = a.centre.z + p[1];
        if (many < 2 && std::fabs(x - b.centre.x - q[0]) < 0.01f && std::fabs(z - b.centre.z - q[1]) < 0.01f) ends[many++] = { x, a.centre.y, z };
    }
    return many == 2;
}
// every bond there can be in it: always the same ones in the same order, whatever of it has gone
inline int all(const Form& f, Bond* to) {
    const auto get = [](Vec v, int i) { return i == 0 ? v.x : i == 1 ? v.y : v.z; };
    int many = 0;
    const int parts = std::min(f.parts, MOST_PARTS);
    for (int a = 0; a < parts; ++a) for (int b = a + 1; b < parts && many < MOST; ++b) {
        if (f.part[a].solid.shape == Solid::SHARD && f.part[b].solid.shape == Solid::SHARD) {
            Vec end[2];
            if (!shares(f.part[a].solid, f.part[b].solid, end)) continue;
            const Stuff m = made(f.part[a].of);
            const Vec along_ = end[1] - end[0]; const float l = length(along_), t = 2 * f.part[a].solid.half.y;
            Bond k; k.a = a; k.b = b; k.at = (end[0] + end[1]) * 0.5f; k.n = Vec { along_.z, 0, -along_.x } * (1 / l);
            if (dot(k.n, f.part[b].solid.centre - f.part[a].solid.centre) < 0) k.n = k.n * -1;
            k.u = along_ * (1 / l); k.area = l * t; k.about = l * t * t / 6; k.over = t * l * l / 6; k.pull = m.strong * 1e7f; k.shear = 0.6f * k.pull; k.cost = m.tough * 1e6f * k.area; k.runs = m.tough < 0.1f;
            to[many++] = k;
            continue;
        }
        const Bounds p = bounds(f.part[a].solid), q = bounds(f.part[b].solid);
        float over[3]; int thin = 0;
        for (int i = 0; i < 3; ++i) { over[i] = std::min(get(p.hi, i), get(q.hi, i)) - std::max(get(p.lo, i), get(q.lo, i)); if (over[i] < over[thin]) thin = i; }
        const float x = over[(thin + 1) % 3], y = over[(thin + 2) % 3];
        if (over[thin] < -0.3f || x < 0.4f || y < 0.4f) continue;
        const Stuff m = made(f.part[a].of), o = made(f.part[b].of), &weak = m.strong * (thin == f.grain ? 1 : m.split) < o.strong * (thin == f.grain ? 1 : o.split) ? m : o;
        Bond k;
        k.a = a; k.b = b; k.area = x * y; k.about = x * y * y / 6; k.over = y * x * x / 6;
        k.u = { (thin + 1) % 3 == 0 ? 1.f : 0, (thin + 1) % 3 == 1 ? 1.f : 0, (thin + 1) % 3 == 2 ? 1.f : 0 }; // (along x)
        const float sign = get(q.middle, thin) > get(p.middle, thin) ? 1.f : -1.f;
        k.n = { thin == 0 ? sign : 0, thin == 1 ? sign : 0, thin == 2 ? sign : 0 };
        k.at = { 0.5f * (std::max(p.lo.x, q.lo.x) + std::min(p.hi.x, q.hi.x)), 0.5f * (std::max(p.lo.y, q.lo.y) + std::min(p.hi.y, q.hi.y)), 0.5f * (std::max(p.lo.z, q.lo.z) + std::min(p.hi.z, q.hi.z)) };
        const bool grain = thin == f.grain;                   // (its fibres run through it, and would have to be torn)
        k.pull = weak.strong * 1e7f * (grain ? 1 : weak.split);
        k.shear = weak.strong * 1e7f * (grain ? 0.5f : std::clamp(weak.split, 0.12f, 0.6f));
        k.cost = over[thin] > 0.3f ? 0 : weak.tough * 1e6f * (grain || weak.split >= 1 ? 1 : 0.3f * weak.split) * k.area; // (one goes through the other: they are one)
        to[many++] = k;
    }
    for (int h = 0; h < f.holds && many < MOST; ++h) {
        const Bolt& q = f.hold[h];
        Bond k; float near = 1e9f;
        for (int a = 0; a < parts; ++a) {
            if (const float d = far(f.part[a].solid, q.at); d < near - 1e-4f) { near = d; k.a = a; }
        }
        k.at = q.at; k.force = q.force; k.moment = q.moment;
        k.cost = std::max(0.2f * q.force, 0.06f * q.moment);  // (screws are drawn out two millimetres, or a plate is bent by three degrees)
        to[many++] = k;
    }
    return many;
}
inline uint32_t whole(const Form& f) { return f.parts >= 32 ? ~0u : (1u << f.parts) - 1; }
inline bool goes(const Bond& k, int i, uint32_t parts, uint64_t gone) { return !(gone >> i & 1) && (parts >> k.a & 1) && (k.b < 0 || (parts >> k.b & 1)); }
// all that still hangs together with that part. held: is any of it on a hold. One hinge alone, or what props it up, holds nothing: it swings off
inline uint32_t with(const Bond* k, int many, uint32_t parts, uint64_t gone, int part, bool& held) {
    uint32_t in = 1u << part & parts;
    held = false;
    int hinges = 0;
    for (bool more = in != 0; more;) {
        more = false;
        for (int i = 0; i < many; ++i) if (goes(k[i], i, parts, gone)) {
            const bool a = in >> k[i].a & 1;
            if (k[i].b < 0) continue;
            const bool b = in >> k[i].b & 1;
            if (a != b) { in |= 1u << k[i].a | 1u << k[i].b; more = true; }
        }
    }
    for (int i = 0; i < many; ++i) if (k[i].b < 0 && goes(k[i], i, parts, gone) && (in >> k[i].a & 1)) { held = held || k[i].moment > 0; ++hinges; }
    held = held || hinges > 1;
    return in;
}

struct Load { int part = 0; Vec at, force; };                 // on which part, where, how hard (dyn), in the form's own frame

// what each bond bears under that: the push it gives to its part a, and how it turns it. grams: of each part
struct Bears { Vec push, turn; };
inline void bears(const Form& f, const Bond* k, int many, uint32_t parts, uint64_t gone, const float* grams, const Load& l, Bears* to) {
    // (moments are counted in tens of cm, so that they weigh as much as forces)
    static constexpr float LONG = 10;
    // Use one SIMD register per vector. Keep each dot product and
    // the sum over bonds in the same order as the scalar solve.
    typedef float Four __attribute__((vector_size(16)));
    struct Six { Four f, m; };
    const auto vec = [](Vec v) { return Four { v.x, v.y, v.z, 0 }; };
    const auto xyz = [](Four v) { return Vec { v[0], v[1], v[2] }; };
    const auto cycle = [](Four v) { return Four { v[1], v[2], v[0], 0 }; };
    const auto product = [&](Four a, Four b) {
        return cycle(a * cycle(b) - cycle(a) * b);
    };
    const auto inner = [](Six a, Six b) {
        const Four f = a.f * b.f, m = a.m * b.m;
        return double(f[0] + f[1] + f[2]) + double(m[0] + m[1] + m[2]);
    };

    struct Link {
        Four from, to;
        int a, b, bond;
        bool hinge;
    } link[MOST];
    float light[MOST_PARTS], turns[MOST_PARTS];
    const int count = std::min(f.parts, MOST_PARTS);
    for (int i = 0; i < count; ++i) {
        if (!(parts >> i & 1)) continue;
        const Bounds p = bounds(f.part[i].solid);
        light[i] = 1 / std::max(1.f, grams[i]);
        turns[i] = light[i] / std::max(1.f, p.r2 * 1.5f);
    }
    int n = 0;
    for (int i = 0; i < many; ++i) {
        if (!goes(k[i], i, parts, gone)) { to[i] = {}; continue; }
        Link& e = link[n++];
        e.a = k[i].a;
        e.b = k[i].b;
        e.bond = i;
        e.hinge = e.b < 0 && !(k[i].moment > 0);
        e.from = vec(k[i].at - f.part[e.a].solid.centre);
        if (e.b >= 0) e.to = vec(k[i].at - f.part[e.b].solid.centre);
    }
    Six go[MOST_PARTS] = {};
    const auto apart = [&](Six* y) {
        for (int q = 0; q < n; ++q) {
            const Link& e = link[q];
            const Six a = go[e.a];
            Four force = a.f + product(a.m, e.from), turn = a.m;
            if (e.b >= 0) {
                const Six b = go[e.b];
                force = force - b.f - product(b.m, e.to);
                turn -= b.m;
            }
            y[q] = { force, e.hinge ? Four {} : turn * LONG };
        }
    };
    const auto moves = [&](const Six* x) {
        std::fill_n(go, count, Six {});
        for (int q = 0; q < n; ++q) {
            const Link& e = link[q];
            const Four m = x[q].m * LONG;
            Six& a = go[e.a];
            a.f += x[q].f;
            a.m = a.m + product(e.from, x[q].f) + m;
            if (e.b >= 0) {
                Six& b = go[e.b];
                b.f -= x[q].f;
                b.m = b.m - product(e.to, x[q].f) - m;
            }
        }
        for (int i = 0; i < count; ++i) if (parts >> i & 1) {
            go[i].f *= light[i];
            go[i].m *= turns[i];
        }
    };
    Six x[MOST] = {}, r[MOST], p[MOST], y[MOST];
    go[l.part].f = vec(l.force) * light[l.part];
    go[l.part].m = vec(cross(l.at - f.part[l.part].solid.centre, l.force)) * turns[l.part];
    apart(r);
    double was = 0;
    for (int q = 0; q < n; ++q) {
        r[q] = p[q] = { -r[q].f, -r[q].m };
        was += inner(r[q], r[q]);
    }
    const double enough = was * 1e-6;
    for (int step = 0; step < 48 && was > enough && was > 1e-12; ++step) {
        moves(p);
        apart(y);
        double down = 0;
        for (int q = 0; q < n; ++q) down += inner(p[q], y[q]);
        if (!(down > 0)) break;
        const float a = float(was / down);
        double now = 0;
        for (int q = 0; q < n; ++q) {
            x[q].f += p[q].f * a;
            x[q].m += p[q].m * a;
            r[q].f -= y[q].f * a;
            r[q].m -= y[q].m * a;
            now += inner(r[q], r[q]);
        }
        const float b = float(now / was);
        for (int q = 0; q < n; ++q) {
            p[q].f = r[q].f + p[q].f * b;
            p[q].m = r[q].m + p[q].m * b;
        }
        was = now;
    }
    for (int q = 0; q < n; ++q)
        to[link[q].bond] = { xyz(x[q].f), xyz(x[q].m * LONG) };
}
// how near that bond is to giving: 1, and it gives
inline float near(const Bond& k, const Bears& q) {
    if (k.b < 0) return length(q.push) / std::max(1.f, k.force) + (k.moment > 0 ? length(q.turn) / k.moment : 0);
    const float pulled = std::max(0.f, dot(q.push, k.n)), twist = std::fabs(dot(q.turn, k.n)), across = std::sqrt(std::max(0.f, dot(q.push, q.push) - dot(q.push, k.n) * dot(q.push, k.n)));
    const float one = std::fabs(dot(q.turn, k.u)), two = std::fabs(dot(q.turn, cross(k.n, k.u))); // (at the corner where both pull)
    return (pulled / k.area + one / k.about + two / k.over) / k.pull + (across / k.area + 0.5f * twist / std::min(k.about, k.over)) / k.shear;
}
// a blow with so much in it, erg. tired: what each bond has lost already, 255 all. Whether any gave
inline bool blow(const Form& f, const Bond* k, int many, uint32_t parts, uint64_t& gone, uint8_t* tired, const float* grams, const Load& l, float& energy, float how) {
    bool any = false, held = false;
    with(k, many, parts, gone, l.part, held);
    const bool hung = held;
    for (int round = 0; round < 16 && energy > 0; ++round) {          // (a box of twenty boards is through in eleven at the most, half a millisecond)
        Bears b[MOST];
        bears(f, k, many, parts, gone, grams, l, b);
        float worst = 0, much[MOST];
        for (int i = 0; i < many; ++i) { much[i] = k[i].cost > 0 && goes(k[i], i, parts, gone) ? near(k[i], b[i]) * how : 0; worst = std::max(worst, much[i]); }
        if (worst < 1) break;
        bool gave = false;
        for (int i = 0; i < many && energy > 0; ++i) if (much[i] >= (k[i].runs ? 1 : 0.9f * worst) && much[i] >= 1) {
            const float left = k[i].cost / how * (1 - float(tired[i]) / 255);
            if (energy >= left) { energy -= left; gone |= 1ull << i; gave = true; }
            else { tired[i] = uint8_t(std::min(254.f, float(tired[i]) + 255 * energy * how / k[i].cost)); energy = 0; }
        }
        any = any || gave;
        if (!gave) break;
        with(k, many, parts, gone, l.part, held);
        if (hung && !held && !k[0].runs) break;                             // (it is off, and nothing holds against the blow any more)
    }
    return any;
}

} // namespace bonds
} // namespace tabletop
} // namespace s88
