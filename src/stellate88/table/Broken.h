// What machines and falling things can break on the cello and the guitar: a string snaps, the pegs slip or are turned by a wrench, until the song
// begins again. And the box splits: that is a body of boards (thing.spl's `box`), and what gives of it, and what falls off, is the engine's to say
// (Bonds.h). What it does to the sound is each instrument's own to say (Deeds.h).
#pragma once
#include "Bonds.h"
#include "Rough.h"

namespace s88 {
namespace tabletop {

struct Frame { float bridge, nut, front, wide; const float (*pegs)[3]; }; // cm in the thing's own: heights, how far out its strings are, half as wide as they lie; where its pegs are

// the box: plain, in the instrument's body
struct Box {
    int body = -1; Pose at;
    uint32_t parts = ~0u; uint64_t gave = 0;
    float open = 0;                                 // 0..1: how much of it is open, a crack as long as it is by a metre
    struct Crack { float x = 0, z = 0; } crack[3]; int cracks = 0;
    void builds(World& w, const Form& f) {
        *this = {};
        at = w.bodies->stood(w, w.self);
        if ((body = w.bodies->put(w, f, at, Held::LED)) >= 0) w.bodies->faces(body);
        looks(w, f);
    }
    // a blow on what is glued to it, its neck over `top` or the bridge before its `face`, is carried to where that sits
    void carries(World& w, const Blow& q, float top, float face, float frail) {
        const Vec p = w.me().local(q.at);
        if (body < 0 || (p.z <= top && p.y <= face + 1)) return;
        w.bodies->cracks(w, body, p.z > top ? q.at : w.me().place({ p.x, face, p.z }), q.way, q.pushes(), q.secs, q.joules() * 1e7f, frail);
    }
    // how much more of it is open than before
    float looks(World& w, const Form& f) {
        if (body < 0) return 0;
        if (const Pose to = w.bodies->stood(w, w.self); length(to.at - at.at) > 1e-3f || std::fabs(to.turn.z - at.turn.z) > 1e-5f) { at = to; w.bodies->lead(body, to); }
        const uint64_t now = w.bodies->gave(w.self, w.bodies->of(body).form);
        if (now == gave) return 0;
        const float was = open;
        gave = now; parts = w.bodies->parts(w.self, w.bodies->of(body).form); cracks = 0;
        bonds::Bond k[bonds::MOST]; const int many = bonds::all(f, k);
        float cm = 0;
        for (int round = 0; round < 2; ++round) for (int i = 0; i < many; ++i) if ((gave >> i & 1) && k[i].b >= 0) {
            const bool front = f.part[k[i].a].solid.centre.y > 0 && f.part[k[i].b].solid.centre.y > 0 && std::fabs(k[i].n.x) > 0.5f; // (along its grain: the one that is seen)
            if (!round) { const Vec a = f.part[k[i].a].solid.half; cm += k[i].area / (2 * std::min({ a.x, a.y, a.z })); }
            if (front == !round && cracks < 3) crack[cracks++] = { k[i].at.x + (k[i].at.x == 0 ? k[i].n.x : 0), k[i].at.z };
        }
        open = std::min(1.f, cm * 0.01f);
        return std::max(0.f, open - was);
    }
    // for its picture: a crack's height in whole cm, and 128 more on the right of it. 0: there is none. And which of its boards are gone
    int crackAt(int i) const { return i < cracks ? std::clamp(int(crack[i].z), 1, 127) + (crack[i].x > 0 ? 128 : 0) : 0; }
    // how much of its wood is off, 0..1, of the boards that `where` is true for (their middle, in the thing's own)
    template <class Where> float off(const Form& f, Where where) const {
        float all = 0, less = 0;
        const uint32_t out = bonds::whole(f) & ~parts;
        for (int i = 0; i < f.parts; ++i) if (const Solid& s = f.part[i].solid; where(s.centre)) {
            const float much = s.half.x * s.half.y * s.half.z;
            all += much; if (out >> i & 1) less += much;
        }
        return all > 0 ? less / all : 0;
    }
    float lost(const Form& f) const { return float(bonds::whole(f) & ~parts); }
};

template <int STRINGS> struct Broken { // (plain: it is part of a body that is copied as bytes)
    static constexpr float HOLDS = 4, LOWEST = -14; // semitones over its note that a string will bear; and as far as a peg can let it down
    float off[STRINGS] = {};                        // semitones its peg was turned or slipped
    uint8_t gone[STRINGS] = {};

    // a peg turned so many quarters. true: that was more than its string could bear. dial: where the song has the peg
    bool turned(int s, float quarters, float dial) {
        if (gone[s]) return false;
        off[s] = std::max(LOWEST, off[s] + 0.5f * quarters);
        if (dial + off[s] <= HOLDS) return false;
        gone[s] = 1;
        return true;
    }
    // hit at p, in the thing's own. Which strings snapped, a bit each
    unsigned hit(const Frame& f, Vec p, float joules, float sharp, uint32_t n) {
        unsigned snapped = 0;
        const float much = joules * (0.25f + 0.75f * sharp);
        if (much < 1) return 0;
        const auto snap = [&](int s) { if (!gone[s]) { gone[s] = 1; snapped |= 1u << s; } };
        const float share = (p.z - f.bridge) / (f.nut - f.bridge), side = p.x / f.wide;
        if (p.z > f.nut - 1) { // the head: the pegs slip, and a hard one takes a string with it
            for (int s = 0; s < STRINGS; ++s) off[s] = std::max(LOWEST, off[s] - std::min(5.f, 0.25f * much) * World::some(n + uint32_t(s) * 41u));
            if (much > 6) snap(int(World::some(n + 7u) * float(STRINGS)) % STRINGS);
        } else if (p.y > f.front && std::fabs(side) < 1.3f && share > -0.02f) snap(std::clamp(int((side + 1) * 0.5f * float(STRINGS)), 0, STRINGS - 1));
        return snapped;
    }
    int pins(const Put& me, const Frame& f, const int* open_, Vec near, float far, Pin* to, int most) const {
        int n = 0;
        const float c = s88m::cos(me.turn), t = s88m::sin(me.turn);
        for (int s = 0; s < STRINGS && n < most; ++s) {
            const float x = f.pegs[s][0], y = f.pegs[s][1];
            const Vec at { me.x + x * c - y * t, me.y + x * t + y * c, f.pegs[s][2] };
            if (std::hypot(at.x - near.x, at.y - near.y) <= far) to[n++] = { at, open_[s], 0 };
        }
        return n;
    }
};

} // namespace tabletop
} // namespace s88
