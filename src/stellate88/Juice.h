// JUICE (docs/RACKS.md): what a real modular's parts do to a sound that a perfect one's do not. A voice of a rack goes out
// through a transformer (its bass fuller), a supply that gives a little (a hard note's front passes, its body is held), a
// stage that rounds more on one side than the other (even harmonics and odd), and an open top. In the rack itself
// (Micro.cpp) the oscillators run free, each a few cents its own way, and the ladder is driven harder. 0 is the rack as it
// was, to the bit. It answers the hand: a key struck softly comes through nearly clean, one struck hard is driven past the
// middle, and a note cleans up as it dies, as a circuit does that bends only when it is pushed. It is as loud with it as without (tests/juice.test.mjs measures the racks).
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

struct Juice {
    void reset() { mid = mid2 = thin = q1 = tm = 0; s1 = 1; lo = hi = env = u1 = 0; r1 = 1; top = START; li = lq = ein = eout = 0; make = 1; now = -1; }
    // how hard a key struck at VEL (0..1) pushes: 1 at a velocity of 100
    static float touch(float vel) { return std::min(1.45f, std::max(.08f, s88m::pow(std::max(0.f, vel) * 1.27f, 1.5f))); }
    // once a block: AMT 0..1, at the rate SR, HIT what touch() says
    void set(float amt, float sr, float hit = 1) {
        amt = std::min(1.f, std::max(0.f, amt));
        const bool first = now < 0;
        if (first) now = amt; else now += std::min(.05f, std::max(-.05f, amt - now)); // (the knob glides)
        on = now > 0; if (!on) return;
        const float w = 6.2831853f / sr;
        kLo = std::min(.5f, 110 * w); kHi = std::min(.9f, 3200 * w); kEar = std::min(.5f, 120 * w);
        up = 1 / (.012f * sr); down = 1 / (.160f * sr); fall = 1 / (6 * sr); slow = 1 / (.25f * sr);
        body = 1.0f * now; give = .9f * now * hit; drive = (1.3f + 4.5f * now) * hit; part = std::sqrt(now) * .8f; bias = .45f * now * std::min(1.f, hit); air = 1.2f * now; shine = 1.1f * now * std::min(1.2f, hit); kMid = std::min(.5f, 1700 * w); kThin = std::min(.8f, 3000 * w);
        rest = bias / std::sqrt(1 + bias * bias);
        level = top1(drive);
        usual = 1 / (1 + .34f * now);
        if (first) { make = usual; u1 = bias; r1 = std::sqrt(1 + bias * bias); q1 = LEAN; s1 = std::sqrt(1 + LEAN * LEAN); thin = 0; } // (at rest)
    }
    float tick(float x) {
        if (!on) return x;
        const float in = x;
        lo += kLo * (x - lo);
        x += body * lo;
        // how loud this rack plays: a quiet one is worked as hard as a loud one
        const float a = std::fabs(x);
        top = a > top ? a : top - fall * (top - FLOOR);
        const float v = x / top, e = std::fabs(v);
        env += (e > env ? up : down) * (e - env);
        // x / sqrt(1 + x x), averaged over the sample's travel (its integral is the root itself, so the mean has this
        // plain form): what a hard stage adds over the top of the band is folded back far less
        const float u = drive * v / (1 + give * env) + bias, r = std::sqrt(1 + u * u);
        // (beside it the sound as it came in: the front of a note keeps its height, and what follows is thick)
        float y = x + part * (((u + u1) / (r + r1) - rest) * level * top - x);
        u1 = u; r1 = r;
        hi += kHi * (y - hi);
        y += air * (y - hi);
        // the open top: what is over the middle, worked hard, and of that only what is new. A dark patch has little up
        // there to turn up, so it is made
        mid += kMid * (y - mid);
        mid2 += kMid * (y - mid - mid2);
        const float h = y - mid - mid2, b = std::fabs(h);
        tm = b > tm ? b : tm - fall * 24 * tm;
        const float g = 5 * h / (tm + .01f * top) + LEAN, s = std::sqrt(1 + g * g), c = ((g + q1) / (s + s1) - LEAN / std::sqrt(1 + LEAN * LEAN)) * tm;
        q1 = g; s1 = s;
        thin += kThin * (c - thin);
        y += shine * (c - thin);
        // as loud as what came in, to an ear that hears little of the bass; slowly, so that a note keeps its shape
        li += kEar * (in - li); lq += kEar * (y - lq);
        const float p = in - li, q = y - lq;
        ein += slow * (p * p - ein); eout += slow * (q * q - eout);
        // (nothing to go by yet: a guess that is right for most)
        const float want = eout > 1e-7f ? std::min(1.5f, std::max(.5f, std::sqrt((ein + 1e-6f) / (eout + 1e-6f)))) : usual;
        make += slow * (want - make);
        if (std::fabs(lo) < 1e-20f) lo = 0;
        if (std::fabs(hi) < 1e-20f) hi = 0;
        if (std::fabs(li) < 1e-20f) li = 0;
        if (std::fabs(lq) < 1e-20f) lq = 0;
        if (std::fabs(mid) < 1e-20f) mid = 0;
        if (std::fabs(mid2) < 1e-20f) mid2 = 0;
        if (std::fabs(thin) < 1e-20f) thin = 0;
        if (tm < 1e-20f) tm = 0;
        if (env < 1e-20f) env = 0;
        if (ein < 1e-20f) ein = 0;
        if (eout < 1e-20f) eout = 0;
        return y * make;
    }
    float amount() const { return std::max(0.f, now); }
    bool on = false;
private:
    static constexpr float FLOOR = .02f, START = .08f, LEAN = .8f;
    static float top1(float d) { return std::sqrt(1 + d * d) / d; } // (a peak stays a peak)
    float now = -1, lo = 0, hi = 0, env = 0, u1 = 0, r1 = 1, top = FLOOR, li = 0, lq = 0, ein = 0, eout = 0, make = 1;
    float mid = 0, mid2 = 0, part = 0, level = 1, usual = 1, thin = 0, q1 = 0, s1 = 1, tm = 0, kMid = 0, kThin = 0, shine = 0;
    float kLo = 0, kHi = 0, kEar = 0, up = 0, down = 0, fall = 0, slow = 0, body = 0, give = 0, drive = 1, bias = 0, air = 0, rest = 0;
};

} // namespace s88
