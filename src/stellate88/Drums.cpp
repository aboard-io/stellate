#include "Drums.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

namespace {
constexpr int EVERY = 16; // samples between two looks at the knobs
constexpr double TWO_PI = 6.283185307179586;
inline float noise(uint32_t& s) { s = s * 1664525u + 1013904223u; return float(int32_t(s)) / 2147483648.f; }
inline float blep(double t, double dt) {
    if (t < dt) { const double x = t / dt; return float(x + x - x * x - 1); }
    if (t > 1 - dt) { const double x = (t - 1) / dt; return float(x * x + x + x + 1); }
    return 0;
}
inline double frac(double x) { return x - std::floor(x); }
inline void turn(double& ph, double inc) { ph += inc; if (ph >= 1) ph -= 1; }
// a pulse 48% wide, from a phase that has just been moved by inc
inline float pulse(double ph, double inc) { return (ph < .48 ? 1.f : -1.f) + blep(ph, inc) - blep(frac(ph + .52), inc); }
// a triangle rounded by two diodes back to back, starting at 0 on its way up: nearly a sine, with a little of its corners left
inline float rounded(double ph) {
    const double x = frac(ph + .25), tri = x < .5 ? 4 * x - 1 : 3 - 4 * x;
    return float(tri * (1.5 - .5 * tri * tri)) * .93f + .07f * float(tri);
}
// what an amplifier of one transistor does to a wide swing: one side bends before the other
inline float swing(float x) { return x > 0 ? x / (1 + .55f * x) : x / (1 - 1.1f * x); }
inline float soft(float x) { const float a = std::fabs(x); return a < 1.2f ? x : std::copysign(1.2f + .5f * float(s88m::tanh((a - 1.2f) / .5f)), x); }
/** what brings each voice to about half of full scale without an accent, as the machine's own outputs are all about alike */
const float LEVEL[DR_COUNT] = { .83f, .60f, .52f, .60f, .62f, .62f, .60f, .66f, 1.7f, .95f, 1.0f, .85f, .62f, .60f, .52f, .64f, .82f, 1.0f, .90f, .88f, 1.9f };

// ---- filters: a state-variable filter by number; its peak is 1 whatever its Q in BAND
enum Mode { BAND, LOW, HIGH };
void tuneTo(DrumState& s, int n, double hz, double q, double sr) {
    const float g = float(s88m::tan(PI * std::clamp(hz, 5., sr * .45) / sr)), k = float(1 / std::max(.05, q));
    float* c = s.c + 3 * n;
    c[0] = g; c[1] = k; c[2] = 1 / (1 + g * (g + k));
}
inline float pass(DrumState& s, int n, float x, Mode m) {
    const float* c = s.c + 3 * n; float* z = s.z + 2 * n;
    const float a2 = c[0] * c[2], v3 = x - z[1], v1 = c[2] * z[0] + a2 * v3, v2 = z[1] + a2 * z[0] + c[0] * a2 * v3;
    z[0] = 2 * v1 - z[0]; z[1] = 2 * v2 - z[1];
    return m == BAND ? c[1] * v1 : m == LOW ? v2 : x - c[1] * v1 - v2;
}
// a one-pole low-pass, its coefficient in c[3n]
inline void pole(DrumState& s, int n, double hz, double sr) { s.c[3 * n] = float(1 - s88m::exp(-TWO_PI * std::min(hz, sr * .45) / sr)); }
inline float low1(DrumState& s, int n, float x) { float& z = s.z[2 * n]; z += (x - z) * s.c[3 * n]; return z; }

inline float fall(double tau, double sr) { return float(s88m::exp(-1 / (std::max(1e-5, tau) * sr))); }
constexpr double T20 = 2.302585; // a fall to a tenth, in time constants
inline double qOf(double t20, double hz) { return t20 * PI * hz / T20; } // the Q that rings that long
/** the gain a resonator (HZ, Q) needs in front, for a trigger falling in TAU seconds to ring it to about 1 */
inline float strike(double hz, double q, double tau) { const double w = TWO_PI * hz; return float(q * std::sqrt(1 + w * w * tau * tau) / (w * tau)); }

const double METAL[6] = { 205.3, 369.6, 304.4, 522.7, 800.0, 540.0 }; // (the last two are the cowbell's)
// modes of struck metal: a spacing that closes up as it climbs, no two in step
inline double modeHz(int i, int n, double lo, double hi) { const double u = (i + .42 * s88m::sin(i * 2.399963 + 1.1)) / (n - 1); return lo * s88m::pow(hi / lo, s88m::pow(std::clamp(u, 0., 1.), .72)); }
} // namespace

void DrumState::start(uint32_t seed, double clock) {
    *this = DrumState();
    rng = seed | 1;
    done = false;
    for (int i = 0; i < 6; ++i) ph[i] = frac(METAL[i] * clock);
}

namespace {
/** the knobs read: every EVERY samples, and at the hit itself (FIRST) */
void look(DrumState& s, const DrumParams& p, bool first) {
    const double sr = p.sr, T = p.tune, D = std::max(.05f, p.decay), tone = p.tone, snap = p.snap;
    const double hit = 1 + 2.5 * p.accent; // (the trigger: 4 volts, or up to 14)
    auto env = [&](int i, double tau, double top = 1) { s.m[i] = fall(tau, sr); if (first) s.e[i] = float(top); };
    switch (p.model) {
    case DR_KICK808:
        env(0, .0011, hit); env(1, .30 / T20 * D); env(2, .004, hit);
        s.g[0] = float(qOf(.30 * D, 50 * T)); // (its Q)
        pole(s, 2, 305 * s88m::pow(7200. / 305, tone), sr);
        break;
    case DR_SNARE808: {
        const double f1 = 176 * T, f2 = 336 * T, q1 = 14.4 * D, q2 = 11 * D;
        env(0, .0008, hit); env(1, .026 * D, hit); env(2, .0014, hit);
        tuneTo(s, 0, f1, q1, sr); tuneTo(s, 1, f2, q2, sr); tuneTo(s, 2, 2750 * T, .73, sr);
        s.g[0] = strike(f1, q1, .0008) * float(1 - .75 * tone); s.g[1] = strike(f2, q2, .0008) * float(.25 + .75 * tone); s.g[2] = float(snap * 1.5);
        break;
    }
    case DR_TOM: case DR_CONGA: {
        const bool tom = p.model == DR_TOM; const double f = (tom ? 120 : 280) * T, q = (tom ? 24.5 : 44) * D;
        env(0, .0007, hit); env(1, q / (PI * f)); env(2, tom ? .078 * std::sqrt(120 / f) * D : .004, hit);
        s.g[0] = float(f); s.g[1] = float(q); s.g[2] = strike(f, q, .0007); s.g[3] = float(tone * (tom ? .34 : .22)); s.g[4] = float(snap * (tom ? .55 : .2));
        tuneTo(s, 1, tom ? 4 * f : 2600, .7, sr);
        break;
    }
    case DR_RIM: {
        const double f1 = 455 * T, f2 = 1667 * T, q1 = 7, q2 = 14;
        env(0, .00025, hit); env(1, .0043 * D * (.6 + .8 * tone));
        tuneTo(s, 0, f1, q1, sr); tuneTo(s, 1, f2, q2, sr); tuneTo(s, 2, 589, 2.0, sr);
        s.g[0] = strike(f1, q1, .00025); s.g[1] = strike(f2, q2, .00025) * float(.5 + snap);
        break;
    }
    case DR_CLAVES: {
        const double f = 2500 * T, q = qOf(.025 * D, f);
        env(0, .00012, hit); env(1, .025 / T20 * D); tuneTo(s, 0, f, q, sr); s.g[0] = strike(f, q, .00012);
        break;
    }
    case DR_MARACAS:
        env(0, .032 / T20 * D, hit); tuneTo(s, 0, 10600 * T * (.6 + .8 * tone), 2.3, sr); s.g[0] = float(.0015 + .007 * (1 - snap));
        break;
    case DR_CLAP: case DR_CLAP909: {
        const bool club = p.model == DR_CLAP909;
        s.g[0] = club ? .009f : .012f; s.g[1] = float(.6 + .8 * snap);
        env(0, club ? .0032 : .0040, hit); env(1, (club ? .030 : .045) * D, hit * .42);
        tuneTo(s, 0, (club ? 960 : 1100) * T * s88m::pow(2., tone - .5), club ? 2.1 : 1.9, sr); tuneTo(s, 1, 480, .7, sr);
        break;
    }
    case DR_CLOSEDHAT: case DR_OPENHAT: {
        const bool shut = p.model == DR_CLOSEDHAT;
        for (int i = 0; i < 6; ++i) s.inc[i] = METAL[i] * T / sr;
        env(0, (shut ? .050 : .45) / T20 * D, hit);
        tuneTo(s, 0, 7100, 6.1, sr); tuneTo(s, 1, (shut ? 11700 : 7800) * s88m::pow(2., (tone - .5) * 1.2), shut ? 1.6 : 2.5, sr); pole(s, 2, shut ? 10300 : 8700, sr);
        s.g[0] = float(snap);
        break;
    }
    case DR_CYMBAL:
        for (int i = 0; i < 6; ++i) s.inc[i] = METAL[i] * T / sr;
        env(0, 1.0 / T20 * D, hit); env(1, .36 / T20 * std::sqrt(D), hit); env(2, .11 / T20, hit);
        tuneTo(s, 0, 3440, 6.1, sr); tuneTo(s, 1, 7100, 6.1, sr); tuneTo(s, 2, 2500, 1., sr); tuneTo(s, 3, 7000, 1.6, sr); tuneTo(s, 4, 10500, 3., sr); pole(s, 5, 6000, sr);
        s.g[0] = float(tone * 2.); s.g[1] = float(snap);
        break;
    case DR_COWBELL:
        s.inc[0] = 800 * T / sr; s.inc[1] = 540 * T / sr;
        env(0, .010, hit * .84); env(1, .070 * D, hit * .16); tuneTo(s, 0, 860 * T * s88m::pow(2., (tone - .5) * 2), 3., sr); s.g[0] = float(.4 + 1.2 * snap);
        break;
    case DR_KICK909:
        env(0, .006 + .012 * tone * tone * 4 * .5 + .003, 3.0 + .5 * p.accent); // (TUNE on the machine is how long the pitch falls)
        env(1, .105 * D); env(2, .0045, hit); env(3, .0007, hit);
        pole(s, 0, 3200, sr); s.g[0] = float(snap); s.g[1] = float(.045 + .015 * D); s.g[2] = float(hit);
        break;
    case DR_SNARE909:
        env(0, .0075, .46); env(1, .040 * D, hit); env(2, .028 * D, hit); env(3, .030 + .060 * tone * 2 * D, hit); env(4, .009, 1);
        tuneTo(s, 0, 7200, .7, sr); tuneTo(s, 1, 480, .7, sr); tuneTo(s, 2, 4200, .8, sr); s.g[0] = float(snap);
        break;
    case DR_TOM909: {
        const double f = 120 * T; env(0, .022, .42 + .4 * tone); env(1, .22, .10); env(2, .085 * D * std::sqrt(120 / f), hit); env(3, .034, hit); env(4, .010, hit);
        s.g[0] = float(f); s.g[1] = float(snap); tuneTo(s, 0, 3400, .7, sr);
        break;
    }
    case DR_RIM909: {
        const double f[3] = { 219 * T, 495 * T, 1053 * T }, q[3] = { 6.1, 7.3, 7.3 }, a[3] = { .7, 1., .9 };
        env(0, .00025, hit); env(1, .0065 * D * (.6 + .8 * tone));
        for (int i = 0; i < 3; ++i) { tuneTo(s, i, f[i], q[i], sr); s.g[i] = strike(f[i], q[i], .00025) * float(a[i]); }
        s.g[3] = float(1 + 3 * snap); tuneTo(s, 3, 190, .8, sr);
        break;
    }
    case DR_HAT909: case DR_OPEN909: case DR_CRASH: case DR_RIDE: {
        const bool hat = p.model == DR_HAT909 || p.model == DR_OPEN909, ride = p.model == DR_RIDE;
        const int n = 20; const double lo = hat ? 2350 : ride ? 420 : 560, hi = hat ? 14200 : 13500, b = .75 + .5 * tone;
        const double body = p.model == DR_HAT909 ? .024 : p.model == DR_OPEN909 ? .175 : ride ? .30 : .27;
        env(0, body * D, hit); env(1, .0022, hit); env(2, (hat ? .012 : .16) , hit); env(3, body * D * .55, hit);
        if (first || s.g[7] != p.tune) for (int i = 0; i < n; ++i) { const double f = modeHz(i, n, lo, hi) * T, q = std::min(600., PI * f * (hat ? .05 : ride ? .30 : .10) * s88m::pow(2500 / std::max(f, 300.), .5)); tuneTo(s, i, f, q, sr); }
        tuneTo(s, 20, (hat ? 6200 : ride ? 3600 : 3000) * b, .8, sr); tuneTo(s, 21, (hat ? 9800 : 8200) * b, .9, sr); pole(s, 22, 12500, sr); tuneTo(s, 23, hat ? 2200 : 330, .7, sr);
        s.g[0] = float(ride ? .8 : hat ? .55 : .5); s.g[1] = float((ride ? .25 : hat ? .9 : 1.) * (.4 + 1.2 * snap)); s.step = 30000 * std::clamp(T, .5, 2.) / sr; s.g[7] = p.tune;
        break;
    }
    default: break;
    }
}
} // namespace

float drumSample(DrumState& s, const DrumParams& p, float pm) {
    if (s.done) return 0;
    const double sr = p.sr, dt = 1 / sr, t = s.t;
    if (s.tick == 0) look(s, p, s.t == 0);
    s.tick = (s.tick + 1) % EVERY;
    const float bend = 1 + std::clamp(pm, -.9f, 8.f);
    float y = 0, amp = 0;
    switch (p.model) {
    case DR_KICK808: {
        // 5 ms at 130 Hz: less than a cycle, so it is heard as weight. Then the pitch leans on how wide it still swings
        const double f = (t < .005 ? 130 : 49.5 + 7 * std::min(1.f, s.g[1])) * p.tune * bend;
        if (s.tick % 4 == 1) tuneTo(s, 0, f, s.g[0] * f / (50 * p.tune), sr);
        const float back = t >= .005 && t < .0062 ? .35f * s.e[2] : 0.f; // (the second push, when the pitch drops)
        const float ring = pass(s, 0, (s.e[0] + back) * 1.05f * s.g[0], BAND);
        s.g[1] += (std::fabs(ring) - s.g[1]) * (std::fabs(ring) > s.g[1] ? .05f : float(8 * dt));
        y = low1(s, 2, ring + s.e[0] * (.15f + .7f * p.snap)) ;
        amp = s.e[1];
        break;
    }
    case DR_SNARE808: {
        const float tr = s.e[0] * bend, drum = pass(s, 0, tr * s.g[0], BAND) + pass(s, 1, tr * s.g[1], BAND);
        const float n = pass(s, 2, noise(s.rng) * s.e[1], HIGH) * s.g[2];
        y = drum * .62f + n * .5f;
        amp = std::max(s.e[1], s.e[0]);
        break;
    }
    case DR_TOM: case DR_CONGA: {
        if (s.tick % 4 == 1) tuneTo(s, 0, s.g[0] * (1 + s.g[3] * std::min(1.6f, s.g[5])) * bend, s.g[1], sr);
        const float ring = pass(s, 0, s.e[0] * s.g[2], BAND);
        s.g[5] += (std::fabs(ring) - s.g[5]) * (std::fabs(ring) > s.g[5] ? .05f : float(18 * dt));
        y = ring * .8f + pass(s, 1, noise(s.rng) * s.e[2], LOW) * s.g[4];
        amp = std::max(s.e[1], p.model == DR_TOM ? s.e[2] * s.g[4] : 0.f);
        break;
    }
    case DR_RIM: {
        const float x = pass(s, 0, s.e[0] * s.g[0] * bend, BAND) + pass(s, 1, s.e[0] * s.g[1], BAND);
        y = pass(s, 2, swing(x * 2.2f) * s.e[1], HIGH) * .85f;
        amp = s.e[1];
        break;
    }
    case DR_CLAVES: y = pass(s, 0, s.e[0] * s.g[0] * bend, BAND) * .75f; amp = s.e[1]; break;
    case DR_MARACAS: {
        const float up = std::min(1.f, float(t) / s.g[0]);
        y = pass(s, 0, noise(s.rng), HIGH) * s.e[0] * up * up * .62f; amp = s.e[0];
        break;
    }
    case DR_CLAP: case DR_CLAP909: {
        // three bursts cut off by the next, a fourth left to fall; under them the room, let in by the last
        const int k = int(t / s.g[0]); const int last = 3; if (k <= last && k != int(s.g[2])) { s.g[2] = float(k); s.e[0] = 1 + 2.5f * p.accent; }
        const float n = pass(s, 1, pass(s, 0, noise(s.rng), BAND), HIGH), room = s.e[1] * std::min(1.f, float(t / .004));
        y = swing((s.e[0] * s.g[1] + room) * n * 5.2f) * .85f; amp = std::max(s.e[0], s.e[1]); if (k < last) amp = 1;
        break;
    }
    case DR_CLOSEDHAT: case DR_OPENHAT: case DR_CYMBAL: {
        float metal = 0; for (int i = 0; i < 6; ++i) { turn(s.ph[i], s.inc[i] * (1 + pm * .1)); metal += pulse(s.ph[i], s.inc[i]); }
        metal = metal / 6 + noise(s.rng) * (p.model == DR_CYMBAL ? s.g[1] : s.g[0]) * .16f;
        const float up = std::min(1.f, float(t / .0003));
        if (p.model != DR_CYMBAL) {
            float x = swing(pass(s, 0, metal, BAND) * 7.f) * s.e[0] * up; x = pass(s, 1, x, HIGH); x -= low1(s, 2, x) * .5f;
            y = x * (p.model == DR_CLOSEDHAT ? 1.5f : 1.f); amp = s.e[0];
        } else {
            const float a = pass(s, 0, metal, BAND) * 6.f, b = pass(s, 1, metal, BAND) * 7.f;
            float h = pass(s, 4, swing(b * s.e[2]), HIGH); h -= low1(s, 5, h);
            y = (pass(s, 2, swing(a) * s.e[0], HIGH) * .55f + pass(s, 3, swing(b) * s.e[1], HIGH) * .6f + h * s.g[0] * .8f) * up * .8f; amp = std::max(s.e[0], s.e[1]);
        }
        break;
    }
    case DR_COWBELL: {
        turn(s.ph[4], s.inc[0] * bend); turn(s.ph[5], s.inc[1] * bend);
        const float e = s.e[0] * s.g[0] + s.e[1];
        y = pass(s, 0, swing((pulse(s.ph[4], s.inc[0]) + pulse(s.ph[5], s.inc[1])) * .6f) * e, BAND) * 1.45f; amp = std::max(s.e[0], s.e[1]);
        break;
    }
    case DR_KICK909: {
        turn(s.ph[0], 0); s.ph[1] += 52 * p.tune * bend * (1 + s.e[0]) * dt; if (s.ph[1] >= 1) s.ph[1] -= std::floor(s.ph[1]);
        const bool on = t < s.g[1]; if (on) s.e[1] = 1; // (held, then let fall)
        const float click = low1(s, 0, noise(s.rng)) * s.e[2] * .55f + s.e[3] * .5f;
        y = rounded(s.ph[1]) * s.e[1] * std::min(1.f, float(t / .0005)) * std::min(1.45f, .5f + .32f * s.g[2]) * .92f + click * s.g[0]; amp = s.e[1];
        break;
    }
    case DR_SNARE909: {
        const double f = 212 * p.tune * bend * (1 + s.e[0]) * dt; s.ph[1] = frac(s.ph[1] + f); s.ph[2] = frac(s.ph[2] + f * 1.47);
        if (t < .024) s.e[3] = 1 + 2.5f * p.accent;
        const float n = noise(s.rng), a = pass(s, 1, pass(s, 0, n, LOW), HIGH) * s.e[3], b = pass(s, 2, n, HIGH) * s.e[4];
        y = rounded(s.ph[1]) * s.e[1] * .48f + rounded(s.ph[2]) * s.e[2] * .34f + (a * .95f + b * .5f) * s.g[0]; amp = std::max(s.e[1], s.e[3]);
        break;
    }
    case DR_TOM909: {
        const double f = s.g[0] * bend * (1 + s.e[0] + s.e[1]) * dt; s.ph[1] = frac(s.ph[1] + f); s.ph[2] = frac(s.ph[2] + f * 1.49); s.ph[3] = frac(s.ph[3] + f * 2.71);
        y = rounded(s.ph[1]) * s.e[2] * .58f + rounded(s.ph[2]) * s.e[2] * .28f + rounded(s.ph[3]) * s.e[3] * .20f + pass(s, 0, noise(s.rng), LOW) * s.e[4] * s.g[1] * .7f; amp = s.e[2];
        break;
    }
    case DR_RIM909: {
        float x = 0; for (int i = 0; i < 3; ++i) x += pass(s, i, s.e[0] * s.g[i] * bend, BAND);
        x = float(s88m::tanh(x * s.g[3])); y = pass(s, 3, x * s.e[1], HIGH) * .8f; amp = s.e[1];
        break;
    }
    case DR_HAT909: case DR_OPEN909: case DR_CRASH: case DR_RIDE: {
        const float n = noise(s.rng), push = n * (s.e[1] * 16.f + s.e[2] * .5f);
        float modes = 0; for (int i = 0; i < 20; ++i) modes += pass(s, i, push + n * .25f * s.e[3], BAND) * ((i & 1) ? -1.f : 1.f);
        const float wash = pass(s, 20, n, BAND) * .8f + pass(s, 21, n, HIGH) * .45f;
        // the recording: its level kept out of it, 6 bits, 30 thousand a second; its envelope put back after
        s.ph[0] += s.step; if (s.ph[0] >= 1) { s.ph[0] -= std::floor(s.ph[0]); const float x = float(s88m::tanh(modes / std::max(1e-4f, s.e[3]) * s.g[0] * .5f + wash * s.g[1] * 1.3f)); s.held = std::round(x * 31) / 31; }
        y = pass(s, 23, low1(s, 22, s.held), HIGH) * s.e[0] * std::min(1.f, float(t / .0004)) * .8f; amp = s.e[0];
        break;
    }
    default: break;
    }
    for (int i = 0; i < 6; ++i) s.e[i] *= s.m[i];
    y = 2 * soft(y * LEVEL[p.model]); // (as loud as a kit has always been against the other instruments)
    s.amp = amp;
    s.t += dt;
    if (amp < 2e-4f && t > 0.02) s.done = true;
    if (!std::isfinite(y)) { s.done = true; y = 0; }
    return y;
}

} // namespace s88
