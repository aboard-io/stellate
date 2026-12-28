// WHAT A BLOW SOUNDS LIKE THAT IS NOT A NOTE: a case, a board, a mechanism. What touches, when and how hard is the bodies' engine's to say
// (Bodies.h); every touch it tells of is one here. For whatever is hit on the Table (PianoBlow.h, Machine.h, Tabletop.cpp).
//
//   a contact    one touch. Which of the modes it wakes goes by what is hard and what is heavy
//   loose parts  a flap, a slat, a few screws of a case: each hops, sooner and lower every time, until it lies. They are too small and too many
//                to be bodies of the engine's, which has 96 for the whole Table, so this is worked out here
//   the body     modes from 158 Hz up, so close and so short that each runs into the next. Every touch wakes them in other shares, so
//                there is no pitch to it, and none is left hanging
// Nothing in it is steady, so nothing in it is a hiss.
#pragma once
#include "Thing.h"
#include "World.h"

namespace s88 {
namespace tabletop {

template <int MODES, int Bass = 158, int Treble = 4200> class Rough {
    static constexpr int TOUCHES = 12, PARTS = 6;
    static constexpr float LOW = Bass, HIGH = Treble;
    struct Mode { float re = 0, im = 0, c = 1, s = 0, high = 0, radiation = 1; } mode[MODES];           // high: octaves over LOW
    struct Touch { int wait = -1; float how = 0, high = 0, wide = 1; uint32_t n = 0; } touch[TOUCHES];
    struct Part { int hops = 0, wait = 0; float gap = 0, less = 0, how = 0, high = 0; uint32_t n = 0; bool ballistic = false; } part[PARTS];
    float rate = 48000, loud = 0;
    bool on = false;
    int phase = 0;
    static float some(uint32_t n) { return World::some(n); }
    void kick(const Touch& t) {
        float w[MODES], norm2 = 0;
        for (int i = 0; i < MODES; ++i) {
            const float d = (mode[i].high - t.high) / t.wide, r = some(t.n + uint32_t(i) * 131u);
            w[i] = s88m::exp(-d * d) * (r < 0.5f ? -0.6f - r : r + 0.1f);
            norm2 += w[i] * w[i];
        }
        // Normalize modal weights so total kinetic energy sum(im^2) depends only on t.how, not MODES or bandwidth
        const float scale = t.how / std::sqrt(std::max(1e-6f, norm2));
        for (int i = 0; i < MODES; ++i) mode[i].im += w[i] * scale * mode[i].radiation;
    }
    void add(int wait, float how, float high, float wide, uint32_t n) { for (Touch& t : touch) if (t.wait < 0) { t = { std::max(0, wait), how, high, wide, n }; on = true; return; } }
public:
    // lasts: how long its lowest rings (seconds, to a thousandth)
    void provision(double sr, float lasts) {
        rate = float(sr);
        const float top = std::min(HIGH, 0.4f * rate), all = s88m::log(top / LOW) / 0.6931472f;
        for (int i = 0; i < MODES; ++i) {
            const float up = all * (float(i) + (i ? 0.5f * (some(uint32_t(i) * 7u + 3u) - 0.5f) : 0.f)) / float(MODES - 1), hz = std::min(LOW * s88m::exp2(up), 0.45f * rate);
            const float a = 6.2831853f * hz / rate, k = s88m::exp(-6.9078f / (lasts * s88m::exp2(-0.42f * up) * rate));
            mode[i] = { 0, 0, s88m::cos(a) * k, s88m::sin(a) * k, up };
        }
        reset();
    }
    // Supported bending panel, SI. The moving mass has the sine mode's
    // mean square (1/4) of the full panel mass. Normalise kinetic
    // energy BEFORE converting each velocity to far-field pressure.
    // The driving signal of this bank is sqrt(joules).
    float panel(double sr, Of material, float span, float width, float thick, float supportKg, bool onFace = false) {
        provision(sr, 1);
        constexpr float pi = 3.14159265f;
        const Stuff m = made(material);
        const float density = m.dense * 1000, mass = density * thick * span * width / 4;
        const float speed = std::sqrt(m.stiff * 1e9f / density);
        const float fundamental = pi * speed * thick / (std::sqrt(48.f) * span * span);
        // Approximate reflection at a joint by the mass mismatch.
        // A bending wave crosses the span 4*f1 times per second.
        const float reflection = std::fabs(supportKg - mass) / (supportKg + mass);
        const float joint = -4 * fundamental * s88m::log(std::max(.001f, reflection));
        // At the loaded joint, the bay and its support initially have
        // the same velocity. A direct strike on the unsupported face
        // starts in the bay alone. Its joint loss still applies.
        const float share = mass / (mass + supportKg);
        // Estimate energy radiated per traversal by normal-incidence
        // power transmission from the solid, reduced for a finite face.
        constexpr float air = 1.2f * 343;
        const float solid = density * speed, ratio = air / solid;
        const float transmission = 4 * ratio / ((1 + ratio) * (1 + ratio));
        for (Mode& v : mode) {
            const float hz = LOW * s88m::exp2(v.high), omega = 2 * pi * hz;
            // Effective piston of the bending face at equal RMS velocity.
            // (integral phi)^2/integral phi^2 = 64 S / pi^4.
            const float piston = span * width * 64 / (pi*pi*pi*pi);
            const float ka2 = omega * omega * piston / (pi * 343 * 343);
            // Power lost per joule = edge encounters per second times
            // the transmitted fraction times finite-piston efficiency.
            // For a simply supported strip vg = 4 L sqrt(f1 f).
            const float group = std::sqrt(hz / fundamental);
            const float leakage = 4 * fundamental * group * transmission * ka2 / (2 + ka2);
            // Baffled panel radiating into one hemisphere at 30 cm. p_rms² = Z_air I.
            // Modal amplitudes are peak, and one signal unit is 25 Pa.
            v.radiation = std::sqrt(2 * air * (onFace ? 1.f : share) * leakage / (2 * pi * .3f * .3f)) / 25;
            const float loss = joint * group + (omega * m.loses + leakage) / 2;
            const float k = s88m::exp(-loss / rate);
            v.c = k * s88m::cos(omega / rate);
            v.s = k * s88m::sin(omega / rate);
        }
        return share;
    }
    void reset() { for (Mode& m : mode) m.re = m.im = 0; for (Touch& t : touch) t.wait = -1; for (Part& p : part) p.hops = 0; loud = 0; on = false; phase = 0; }
    // how: how loud. high: octaves over 158 Hz of the middle of it. hard: 0 a boot, 1 iron on iron. weight: 0 a click, 1 as much as there is. at: samples from now
    // One touch, and no more: whatever touches again the bodies' engine tells of again (Bodies::meets)
    void contact(float how, float high, float hard, float weight, uint32_t n, int at = 0) {
        add(at, how, high + 0.3f * (hard - 0.5f), 1.5f + weight, n + 11); // (what is heavy wakes more of it)
    }
    // what is loose on it, for about so long. many: 1 .. 6
    void rattle(float how, float secs, int many, uint32_t n, int at = 0, bool budgeted = false) {
        static constexpr float KIND[PARTS] = { 1.3f, 3.1f, 0.7f, 3.9f, 2.2f, 1.7f }; // (a slat, a screw, the lid, another, the desk, a board)
        for (int i = 0; i < std::min(many, PARTS); ++i) {
            Part* p = &part[0];
            for (Part& q : part) if (q.hops <= 0) { p = &q; break; } else if (q.how < p->how) p = &q;
            const uint32_t k = n + uint32_t(i) * 3571u;
            const float less = 0.70f + 0.17f * some(k), lasts = secs * (0.45f + 0.55f * some(k + 1)); // (all of its hops together are its first / (1 - less))
            // Geometric train of impacts. Divide the available work
            // among the parts and spend 1 - e² at each successive hop.
            const float e = 0.45f + 0.5f * less;
            const float drive = budgeted ? how * std::sqrt((1 - e * e) / std::min(many, PARTS)) : how;
            *p = { 26, at + int(rate * (0.012f + 0.09f * some(k + 2))), lasts * (1 - less), less, drive * (0.35f + 0.65f * some(k + 3)) * (i ? 0.75f : 1.f), KIND[i] + 0.5f * some(k + 4), k };
            on = true;
        }
    }
    // One group thrown clear of its support. Its first return time
    // is known. The same restitution shortens the flight and reduces
    // the speed. Partition the energy over the successive impacts.
    void bounce(float how, float flight, float back, uint32_t n, int at) {
        // Keep a single flight in progress per group. Booking all its
        // returns in advance would crowd out the next frame contact.
        Part* p = &part[0];
        for (Part& q : part) {
            if (q.hops <= 0) { p = &q; break; }
            if (q.how < p->how) p = &q;
        }
        const float v = how * std::sqrt(1 - back * back);
        if (p->hops > 0 && p->how >= v) return;
        *p = { 26, at + int(rate * flight), flight * back, back, v, 1.f, n, true };
        on = true;
    }
    void play(float* l, float* r, int n, float left, float right) {
        if (!on) return;
        if (n > STEP - phase) {
            const int m = STEP - phase;
            play(l, r, m, left, right);
            play(l + m, r + m, n - m, left, right);
            return;
        }
        for (int from = 0; from < n;) {
            int to = n;
            for (Part& p : part) if (p.hops > 0) {
                if (p.wait <= 0) {
                    if (p.ballistic) {
                        kick({ 0, p.how, p.high, 1.5f, p.n });
                        p.n += 31u;
                        p.wait = std::max(1, int(rate * p.gap));
                        p.how *= p.less;
                    } else {
                        kick({ 0, p.how, p.high + 0.4f * (some(p.n + uint32_t(p.hops) * 3u) - 0.5f), 0.75f, p.n + uint32_t(p.hops) * 613u });
                        p.wait = std::max(1, int(rate * p.gap * (0.7f + 0.6f * some(p.n + uint32_t(p.hops) * 17u))));
                        p.how *= 0.45f + 0.5f * p.less;
                    }
                    p.gap *= p.less;
                    if (p.gap < 0.007f || p.how < 1e-4f) p.hops = 1;
                    if (--p.hops <= 0) continue;
                }
                to = std::min(to, from + p.wait);
            }
            for (Touch& t : touch) if (t.wait >= 0) { if (t.wait == 0) { kick(t); t.wait = -1; } else to = std::min(to, from + t.wait); }
            float y[STEP];
            for (int a = from; a < to; a += STEP) {
                const int m = std::min(STEP, to - a);
                std::fill_n(y, m, 0.f);
                for (Mode& q : mode) {
                    float re = q.re, im = q.im;
                    for (int i = 0; i < m; ++i) { const float v = re * q.c - im * q.s; im = re * q.s + im * q.c; re = v; y[i] += re; }
                    q.re = re; q.im = im;
                }
                for (int i = 0; i < m; ++i) { l[a + i] += y[i] * left; r[a + i] += y[i] * right; loud = std::max(0.998f * loud, std::fabs(y[i])); }
            }
            const int gone = to - from;
            for (Part& p : part) if (p.hops > 0) p.wait -= gone;
            for (Touch& t : touch) if (t.wait >= 0) t.wait -= gone;
            from = to;
        }
        phase += n;
        if (phase < STEP) return;
        phase = 0;
        for (Mode& q : mode) if (std::fabs(q.re) + std::fabs(q.im) < 1e-8f) q.re = q.im = 0; // (each by itself: the short ones are gone long before the others)
        bool waits = loud > 1e-5f;
        for (const Part& p : part) waits = waits || p.hops > 0;
        for (const Touch& t : touch) waits = waits || t.wait >= 0;
        if (!waits) reset();
    }
    bool quiet() const { return !on; }
};

} // namespace tabletop
} // namespace s88
