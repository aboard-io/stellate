// What machines and falling things can break on the cello and the guitar: the box splits, a string snaps, the pegs slip or are turned by a
// wrench. It lasts until the song begins again. What it does to the sound is each instrument's own to say (Deeds.h).
#pragma once
#include "Rough.h"

namespace s88 {
namespace tabletop {

struct Frame { float bridge, nut, front, wide; const float (*pegs)[3]; }; // cm in the thing's own: heights, how far out its strings are, half as wide as they lie; where its pegs are

template <int STRINGS> struct Broken { // (plain: it is part of a body that is copied as bytes)
    static constexpr int MOST = 3;
    static constexpr float HOLDS = 4, LOWEST = -14; // semitones over its note that a string will bear; and as far as a peg can let it down
    float off[STRINGS] = {};                        // semitones its peg was turned or slipped
    uint8_t gone[STRINGS] = {};
    struct Crack { float x, z, deep; } crack[MOST] = {};
    int cracks = 0;

    float open() const { float sum = 0; for (int i = 0; i < cracks; ++i) sum += crack[i].deep; return std::min(1.f, sum); }
    // a peg turned so many quarters. true: that was more than its string could bear. dial: where the song has the peg
    bool turned(int s, float quarters, float dial) {
        if (gone[s]) return false;
        off[s] = std::max(LOWEST, off[s] + 0.5f * quarters);
        if (dial + off[s] <= HOLDS) return false;
        gone[s] = 1;
        return true;
    }
    // hit at p, in the thing's own. Which strings snapped, a bit each; split: how much the box gave
    unsigned hit(const Frame& f, Vec p, float joules, float sharp, uint32_t n, float& split) {
        unsigned snapped = 0;
        split = 0;
        const float much = joules * (0.25f + 0.75f * sharp);
        if (much < 1) return 0;
        const auto snap = [&](int s) { if (!gone[s]) { gone[s] = 1; snapped |= 1u << s; } };
        const float share = (p.z - f.bridge) / (f.nut - f.bridge), side = p.x / f.wide;
        if (p.z > f.nut - 1) { // the head: the pegs slip, and a hard one takes a string with it
            for (int s = 0; s < STRINGS; ++s) off[s] = std::max(LOWEST, off[s] - std::min(5.f, 0.25f * much) * World::some(n + uint32_t(s) * 41u));
            if (much > 6) snap(int(World::some(n + 7u) * float(STRINGS)) % STRINGS);
        } else if (p.y > f.front && std::fabs(side) < 1.3f && share > -0.02f) snap(std::clamp(int((side + 1) * 0.5f * float(STRINGS)), 0, STRINGS - 1));
        else { // the box
            split = std::min(0.5f, much * 0.012f);
            Crack* q = cracks < MOST ? &crack[cracks++] : &crack[n % uint32_t(MOST)];
            *q = { p.x, p.z, std::min(1.f, (q->deep > 0 ? q->deep : 0.f) + split) };
        }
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
    // for its picture: a crack's height in whole cm, and 128 more on the right of it. 0: there is none
    int crackAt(int i) const { return i < cracks ? std::clamp(int(crack[i].z), 1, 127) + (crack[i].x > 0 ? 128 : 0) : 0; }
};

} // namespace tabletop
} // namespace s88
