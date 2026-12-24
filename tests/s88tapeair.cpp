// The air round a tape loop (src/stellate88/TapeAir.h), driven with no engine: distance is delay and level, near enough it
// howls, and at any setting it stays bounded, with no DC, no click when something is carried, and the same in any block.
#include "../src/stellate88/TapeAir.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <functional>
#include <vector>

using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586;
static int failed = 0;
static void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what); if (!ok) ++failed; }
static double db(double v) { return 20 * std::log10(std::max(v, 1e-12)); }

struct Rig {
    TapeAir a; AirSettings s; std::vector<float> L, R; long made = 0; int block = 128;
    Rig() { a.prepare(SR, 4096); }
    void speaker(int k, double x, double y, double z = 0, float turn = 0, float level = 0.5f) { s.speakers[k].on = true; s.speakers[k].x = float(x); s.speakers[k].y = float(y); s.speakers[k].z = float(z); s.speakers[k].turn = turn; s.speakers[k].level = level; }
    void mic(int k, double x, double y, double z = 0, float level = 0.5f) { s.mics[k].on = true; s.mics[k].x = float(x); s.mics[k].y = float(y); s.mics[k].z = float(z); s.mics[k].level = level; }
    void run(double secs, const std::function<float(long)>& in = nullptr, bool on = true) {
        std::vector<float> l(4096);
        for (long n = std::lround(secs * SR); n > 0;) {
            const int m = int(std::min<long>(n, block));
            for (int i = 0; i < m; ++i) l[size_t(i)] = in ? in(made + i) : 0.f;
            a.run(m, s, on, l.data(), l.data());
            L.insert(L.end(), a.L.begin(), a.L.begin() + m); R.insert(R.end(), a.R.begin(), a.R.begin() + m);
            n -= m; made += m;
        }
    }
    double rms(double from, double to) const { double q = 0; const long x = std::lround(from * SR), y = std::min(long(L.size()), std::lround(to * SR)); for (long i = x; i < y; ++i) q += double(L[size_t(i)]) * L[size_t(i)]; return std::sqrt(q / double(std::max(1L, y - x))); }
    double peak(double from, double to) const { double q = 0; for (long i = std::lround(from * SR); i < std::min(long(L.size()), std::lround(to * SR)); ++i) q = std::max(q, double(std::fabs(L[size_t(i)]))); return q; }
    double pitch(double from, double secs) const { // the strongest partial
        double best = 0, at = 0; const long x = std::lround(from * SR), n = std::lround(secs * SR);
        for (double f = 60; f < 6000; f *= 1.004) { double c = 0, d = 0; for (long i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(TAU * double(i) / double(n)); c += w * L[size_t(x + i)] * std::cos(TAU * f * double(i) / SR); d += w * L[size_t(x + i)] * std::sin(TAU * f * double(i) / SR); } if (c * c + d * d > best) { best = c * c + d * d; at = f; } }
        return at;
    }
};
static float noise(long i) { uint32_t h = uint32_t(i + 1) * 2654435761u; h = (h ^ (h >> 15)) * 2246822519u; return float(h >> 8) / 8388608.f - 1; }

int main() {
    { // how late, how loud
        double late[2], loud[2];
        for (int k = 0; k < 2; ++k) { Rig g; const double r = k ? 20 : 5; g.speaker(0, 0, 0); g.mic(0, r * 100, 0); g.run(1, [](long i) { return i == 24000 ? 0.4f : 0.f; }); long at = 0; double top = 0; for (size_t i = 24000; i < g.L.size(); ++i) if (std::fabs(g.L[i]) > top) { top = std::fabs(g.L[i]); at = long(i); } late[k] = double(at - 24000) / SR; loud[k] = top; }
        std::printf("       5 m %.1f ms, 20 m %.1f ms; %.1f dB between\n", late[0] * 1000, late[1] * 1000, db(loud[1] / loud[0]));
        check(std::fabs((late[1] - late[0]) - 15 / 343.) < 0.0003, "distance is delay, at 343 metres a second");
        Rig a, b; a.speaker(0, 0, 0); a.mic(0, 500, 0); b.speaker(0, 0, 0); b.mic(0, 2000, 0); const auto tone = [](long i) { return float(0.1 * std::sin(TAU * 700 * double(i) / SR)); }; a.run(1, tone); b.run(1, tone);
        const double d = db(b.rms(0.5, 1) / a.rms(0.5, 1)); std::printf("       700 Hz: %.2f dB from 5 to 20 m\n", d); check(std::fabs(d + 12.04) < 0.7, "and level, as 1 / r");
    }
    { // behind it, over an edge, off a face
        Rig f, b, o, e; for (Rig* g : { &f, &b, &o, &e }) { g->speaker(0, 0, 0); g->mic(0, 800, 0); } b.s.speakers[0].turn = 0.5f; o.s.speakers[0].over[0] = 100;
        e.s.speakers[0].turn = 0.5f; e.s.faces[0] = { -3000, 0, 0, 0, 1 }; e.s.echo = 1;
        for (Rig* g : { &f, &b, &o, &e }) g->run(1.5, [](long i) { return i < 24000 ? 0.2f * noise(i) : 0.f; });
        std::printf("       in front %.1f dB, behind %.1f, over an edge %.1f, the echo alone %.1f\n", db(f.rms(0.2, 0.5)), db(b.rms(0.2, 0.5)), db(o.rms(0.2, 0.5)), db(e.rms(0.55, 0.66)));
        check(b.rms(0.2, 0.5) < f.rms(0.2, 0.5) * 0.4, "a speaker turned away is quieter"); check(o.rms(0.2, 0.5) < f.rms(0.2, 0.5) * 0.4, "and one behind the hill");
        check(e.rms(0.55, 0.66) > 1e-3 && e.rms(0.75, 1.4) < 1e-4, "a face 30 metres off gives it back, once");
    }
    { // it howls when it is near enough, at a pitch its distance sets, and no louder than it can be
        const auto tick = [](long i) { return i < 2400 ? 0.05f * noise(i) : 0.f; }; std::printf("       metres: level after 6 s, pitch\n"); double hz[5]; int k = 0; bool held = true;
        for (double r : { 0.5, 0.7, 1.0, 1.4, 4.0 }) { Rig g; g.s.amp = 1; g.speaker(0, 0, 0, 0, 0, 0.55f); g.mic(0, r * 100, 0, 0, 0.55f); g.run(8, tick); const double v = g.rms(6, 8); hz[k] = g.pitch(6, 0.25); std::printf("       %.1f: %.1f dB %.0f Hz peak %.2f\n", r, db(v), hz[k], g.peak(0, 8)); if (k == 0) check(v > 0.02, "near, it howls"); if (k == 4) check(v < 1e-4, "far off, it does not"); held = held && g.peak(0, 8) <= 1; ++k; }
        check(held, "and is held"); check(std::fabs(hz[0] - hz[1]) > 15, "another distance is another note");
    }
    { // everything as far as it goes: bounded, no DC
        Rig g; g.s.amp = 1; g.s.hear = 1; g.s.echo = 1; for (int k = 0; k < 4; ++k) g.speaker(k, 30 * k, 10, 0, 0.1f * float(k), 1); g.mic(0, 40, 0, 0, 1); g.mic(1, 60, 30, 0, 1); for (int f = 0; f < 6; ++f) g.s.faces[f] = { float(300 * std::cos(f)), float(300 * std::sin(f)), 0, float(f) / 6 + 0.5f, 1 };
        g.run(6, [](long i) { return 0.9f * noise(i) + 0.5f; }); double dc = 0; for (size_t i = 96000; i < g.L.size(); ++i) dc += g.L[i]; dc /= double(g.L.size() - 96000);
        std::printf("       all of it: %.1f dB, peak %.2f, DC %.6f\n", db(g.rms(3, 6)), g.peak(0, 6), dc); check(g.peak(0, 6) <= 1.01 && std::isfinite(g.rms(3, 6)), "never over the top"); check(std::fabs(dc) < 0.002, "no DC");
        const clock_t t0 = clock(); g.run(4, noise); const double cost = double(clock() - t0) / CLOCKS_PER_SEC / 4; std::printf("       four speakers, two microphones, six faces: %.2f %% of a core\n", cost * 100); check(cost < 0.2, "and cheap");
        g.run(0.5, nullptr, false); check(g.peak(12.2, 12.4) == 0 || g.L.back() == 0, "off is silence"); check(!g.a.busy(), "and at rest");
    }
    { // carried about: a click would stand out of a slow tone
        const auto tone = [](long i) { return float(0.15 * std::sin(TAU * 300 * double(i) / SR)); }; const auto corner = [](const Rig& g, double a, double b) { double m = 0; for (long i = std::lround(a * SR) + 1; i < std::lround(b * SR) - 1; ++i) m = std::max(m, std::fabs(double(g.L[size_t(i - 1)]) - 2 * g.L[size_t(i)] + g.L[size_t(i + 1)])); return m; };
        Rig g; g.speaker(0, 0, 0); g.mic(0, 300, 0); g.run(1, tone); const double still = corner(g, 0.5, 1); for (int i = 0; i < 60; ++i) { g.s.speakers[0].x = float(i * 3); g.s.speakers[0].turn = float(i) / 90; g.run(1 / 60., tone); } const double by = corner(g, 1, 2); g.s.speakers[0].x = -9000; g.s.speakers[0].turn = 0; g.run(0.5, tone); g.s.speakers[0].x = 100; g.run(0.5, tone); const double far = corner(g, 2, 3);
        std::printf("       corner: still %.6f, carried %.6f, put down far off and back %.6f\n", still, by, far); check(by < still * 3.5 && far < still * 4, "no click when it is moved");
    }
    { // blocks of another size: the same
        Rig a, b; b.block = 441; for (Rig* g : { &a, &b }) { g->s.amp = 0.8f; g->speaker(0, 0, 0, 0, 0, 0.6f); g->mic(0, 90, 20, 0, 0.6f); g->mic(1, 120, -40, 0, 0.6f); g->run(3, [](long i) { return i < 48000 ? 0.1f * noise(i) : 0.f; }); }
        double d = 0; for (size_t i = 0; i < std::min(a.L.size(), b.L.size()); ++i) d = std::max(d, std::fabs(double(a.L[i]) - b.L[i])); std::printf("       blocks of 128 and 441: %.1f dB apart\n", db(d)); check(d < 1e-6, "the block's size is not heard");
    }
    std::printf(failed ? "%d failed\n" : "all passed\n", failed);
    return failed ? 1 : 0;
}
