// The rabbits' walks (src/stellate88/TapeWalk.h) with the air round them (TapeAir.h), and no engine: a loudspeaker rolled to a
// microphone and away is heard to come and go smoothly, no faster than it is pushed, the same in any block and each time.
#include "../src/stellate88/TapeWalk.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586;
static int failed = 0;
static void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what); if (!ok) ++failed; }

struct Rig {
    TapeAir a; TapeWalk w; AirSettings s; WalkSet set; std::vector<float> L; std::vector<WalkSpot> at; std::vector<float> loud;
    Rig() {
        a.prepare(SR, 4096); w.prepare(SR);
        for (int k = 0; k < 2; ++k) { (k ? s.mics[0].on : s.speakers[0].on) = true; }
        s.mics[0].x = 500; s.mics[0].level = 0.55f; s.speakers[0].level = 0.55f; set.serial = 1;
        set.there[0] = set.there[walkMics] = true; set.home[walkMics] = { 500, 0, 0 };
        WalkLeg l; l.slot = 0; l.at = 16; l.beat = 0.125; l.n = 1; // 4 m at 60 cm/s, a rest, and back
        l.rows = { 0, 0, 0, 0, 0.3f, 6, 0, 0, 6.8f, 396, 0, 0, 7.1f, 402, 0, 0, 9, 402, 0, 0, 9.3f, 396, 0, 0, 15.8f, 6, 0, 0, 16.1f, 0, 0, 0 };
        set.legs.push_back(l);
    }
    template <class F> void run(double secs, int block, F in) {
        std::vector<float> x(4096); const double sps = 0.125 * SR; long made = 0;
        for (long n = std::lround(secs * SR); n > 0;) {
            const int m = int(std::min<long>(n, block)); for (int i = 0; i < m; ++i) x[size_t(i)] = in(made + i);
            w.begin(&set, true, double(made) / sps, sps, m, true); a.run(m, s, true, x.data(), x.data(), &w); w.end();
            L.insert(L.end(), a.L.begin(), a.L.begin() + m); at.push_back(w.now(0)); n -= m; made += m;
        }
    }
};
int main() {
    const auto tone = [](long i) { return float(0.05 * std::sin(TAU * 500 * double(i) / SR)); };
    { // how it is heard: its level and its phase all the way there and back
        Rig g; g.run(20, 128, tone);
        double fastest = 0; for (size_t i = 1; i < g.at.size(); ++i) fastest = std::max(fastest, std::fabs(double(g.at[i].x - g.at[i - 1].x)) / 128 * SR);
        std::printf("       fastest %.1f cm/s, nearest %.1f cm\n", fastest, 500 - 402.); check(fastest < 62, "no faster than it is pushed"); check(std::fabs(g.at.back().x) < 0.01, "and back where it was");
        double was = 0, most = 0, bend = 0, phase = 0, lo = 1e9, hi = 0; bool first = true; const int W = 960; // (20 ms at a time)
        for (size_t i = 48000; i + W < g.L.size(); i += W) { double c = 0, d = 0; for (int k = 0; k < W; ++k) { c += g.L[i + size_t(k)] * std::cos(TAU * 500 * double(i + size_t(k)) / SR); d += g.L[i + size_t(k)] * std::sin(TAU * 500 * double(i + size_t(k)) / SR); } const double v = std::sqrt(c * c + d * d) * 2 / W, p = std::atan2(d, c); if (!first) { most = std::max(most, std::fabs(20 * std::log10(v / was))); double e = p - phase; e -= TAU * std::round(e / TAU); bend = std::max(bend, std::fabs(e) / TAU / 0.02); } first = false; was = v; phase = p; lo = std::min(lo, v); hi = std::max(hi, v); }
        std::printf("       %.1f dB louder near by; at most %.2f dB and %.2f Hz of bend in 20 ms (500 Hz at 60 cm/s: %.2f)\n", 20 * std::log10(hi / lo), most, bend, 500 * 0.6 / 343); check(hi / lo > 3.5, "nearer is louder"); check(most < 0.5, "it comes and goes smoothly"); check(bend < 1.2, "the pitch bends and does not jump");
        double corner = 0, still = 0; for (size_t i = 48000; i + 2 < g.L.size(); ++i) { const double v = std::fabs(g.L[i] - 2 * std::cos(TAU * 500 / SR) * g.L[i + 1] + g.L[i + 2]); (i < 90000 ? still : corner) = std::max(i < 90000 ? still : corner, v); }
        std::printf("       off a pure tone: %.6f standing, %.6f rolling\n", still, corner); check(corner < 0.002, "no clicks");
    }
    { // the same in any block, and each time
        Rig a, b, c; const auto in = [](long i) { uint32_t h = uint32_t(i + 1) * 2654435761u; h = (h ^ (h >> 15)) * 2246822519u; return 0.002f * (float(h >> 8) / 8388608.f - 1); }; for (Rig* r : { &a, &b, &c }) r->s.amp = 1; a.run(18, 128, in); b.run(18, 128, in); c.run(18, 517, in);
        double d = 0, e = 0, top = 0; for (size_t i = 0; i < a.L.size(); ++i) { d = std::max(d, std::fabs(double(a.L[i] - b.L[i]))); e = std::max(e, std::fabs(double(a.L[i] - c.L[i]))); top = std::max(top, std::fabs(double(a.L[i]))); }
        double near = 0, far = 0; for (size_t i = 0; i < a.L.size(); ++i) { const double t = double(i) / SR; double& q = t > 9.5 && t < 11 ? near : t > 1 && t < 2 ? far : top; if (t < 18) q = std::max(q, std::fabs(double(a.L[i]))); }
        std::printf("       twice: %.9f apart; blocks of 128 and 517: %.6f; howling %.2f, far off %.4f, at most %.2f\n", d, e, near, far, top); check(d == 0, "the same each time"); check(e < 1e-3, "and in any block"); check(near > 0.05 && top <= 1, "rolled near it howls, and is held");
    }
    { // given by hand: from where it stands, once; and what it was told in another song is not walked again
        TapeWalk w; w.prepare(SR); WalkSet q; q.serial = 7; q.there[walkFree] = true; q.home[walkFree] = { 0, 0, 0 }; const auto go = [&](double secs) { for (long n = std::lround(secs * SR / 128); n > 0; --n) { w.begin(&q, false, 0, 6000, 128, true); w.end(); } };
        go(0.1); WalkLeg l; l.slot = walkFree; l.n = 1; l.rows = { 0, 0, 0, 0, 2, 200, 0, 0 }; q.legs.push_back(l); q.home[walkFree] = { 200, 0, 0 }; q.serial = 8; go(1); const float half = w.now(walkFree).x; go(1.2); check(std::fabs(half - 100) < 3 && w.now(walkFree).x == 200, "a walk by hand takes its time");
        TapeWalk u; u.prepare(SR); u.begin(&q, false, 0, 6000, 128, true); u.end(); check(u.now(walkFree).x == 200, "and is done when the song is opened again");
    }
    std::printf(failed ? "\n%d failed\n" : "\nall of it holds\n", failed); return failed ? 1 : 0;
}
