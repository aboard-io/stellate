// THE CLASSICS (docs/CLASSICS.md): each machine against the published figures for the one it is studied from.
//   build/classics [name]   only the checks whose name holds `name`. Each line has the figure measured and the one wanted.
#include "../src/stellate88/Unit.h"
#include "../src/stellate88/Analog.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <map>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
constexpr double SR = 48000, PI = 3.14159265358979323846;
void check(bool ok, const char* what, double got, const char* want) { std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what, got, want); if (!ok) ++failures; }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-12); }
using Wave = std::vector<double>;
struct Hit { double on, off; double hz; float vel = .8f; bool accent = false, slur = false; };
// a unit played by itself: its first output
Wave play(const char* name, std::map<std::string, float> set, const std::vector<Hit>& hits, double secs, const std::function<void(double, std::vector<float>&)>& turn = {}, int which = 0) {
    const unit::Decl* d = unit::find(name); Wave x;
    if (d == nullptr) { std::printf("FAIL no unit %s\n", name); ++failures; return x; }
    std::string why; auto u = d->make(*d, Json(), SR, &why);
    std::vector<float> in; for (const auto& i : d->in) in.push_back(set.count(i.name) ? set[i.name] : i.def);
    for (const auto& s : set) if (d->findIn(s.first) < 0) { std::printf("FAIL %s has no %s\n", name, s.first.c_str()); ++failures; }
    float out[unit::maxOut] = {}; size_t next = 0; int now = -1; const int n = int(secs * SR);
    for (int i = 0; i < n; i += 16) {
        if (turn) turn(i / SR, in);
        unit::Block b; b.in = in.data();
        if (next < hits.size() && hits[next].on * SR <= i) {
            const Hit& h = hits[size_t(now = int(next++))]; unit::NoteOn o; o.hz = h.hz; o.key = int(std::lround(69 + 12 * std::log2(h.hz / 440))); o.vel = h.vel; o.accent = h.accent; o.slur = h.slur; u->start(o);
        }
        b.hz = now >= 0 ? hits[size_t(now)].hz : 440; b.held = now >= 0 && i < hits[size_t(now)].off * SR; b.vel = now >= 0 ? hits[size_t(now)].vel : 0;
        u->control(b);
        for (int k = 0; k < 16; ++k) { u->end(in.data(), out); x.push_back(out[which]); }
    }
    return x;
}
double peak(const Wave& x, double a, double b) { double m = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i) m = std::max(m, std::fabs(x[i])); return m; }
double rms(const Wave& x, double a, double b) { double m = 0; size_t n = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i, ++n) m += x[i] * x[i]; return std::sqrt(m / double(std::max<size_t>(1, n))); }
double tone(const Wave& x, double a, double b, double hz) { // the amplitude of one frequency (Blackman)
    double c = 0, s = 0, w = 0; const size_t i0 = size_t(a * SR), i1 = std::min(x.size(), size_t(b * SR)); const double n = double(i1 - i0);
    for (size_t i = i0; i < i1; ++i) { const double p = double(i - i0) / n, h = .42 - .5 * std::cos(2 * PI * p) + .08 * std::cos(4 * PI * p), t = 2 * PI * hz * double(i) / SR; c += x[i] * h * std::cos(t); s += x[i] * h * std::sin(t); w += h; }
    return 2 * std::hypot(c, s) / w;
}
double loudest(const Wave& x, double a, double b, double lo, double hi) { // where the spectrum is tallest between lo and hi
    double best = 0, at = lo; for (double f = lo; f < hi; f *= 1.01) { const double t = tone(x, a, b, f); if (t > best) { best = t; at = f; } }
    double st = at * .005; for (int k = 0; k < 24; ++k, st *= .7) { if (tone(x, a, b, at + st) > tone(x, a, b, at)) at += st; else if (tone(x, a, b, at - st) > tone(x, a, b, at)) at -= st; }
    return at;
}
// what is not a harmonic of HZ under TOP, against all of it (dB)
double folded(const Wave& x, double a, double b, double hz, double top) {
    double worst = 0, most = 0;
    for (double f = 30; f < top; f += 6) { const double t = tone(x, a, b, f); most = std::max(most, t); const double r = f / hz, off = std::fabs(r - std::round(r)) * hz; if (off > 45) worst = std::max(worst, t); }
    return db(worst) - db(most);
}

// ---- SILVERFISH
double ladderAt(double w, double f, double k, bool nets, double amp = 1e-3) { // the diode ladder's gain at f, each stage at w (Hz)
    const double r = 2 * SR; analog::DiodeLadder L; const double z[5] = { 0, 0, 0, 0, 46.5 }, p[5] = { 97.5, 38.5, 20, 578.1, 7.41 };
    for (int i = 0; i < 5; ++i) if (nets) L.fb[i].set(z[i], p[i], r); else L.fb[i].set(1, 1, r);
    const double g = std::tan(PI * w / r); double c = 0, s = 0, fd; const int n = int(r * std::max(.5, 40 / f));
    for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / r, y = L.run(amp * std::sin(t), g, k, fd); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } }
    return 2 * std::hypot(c, s) / n / amp;
}
bool sings(double w, double k, bool nets) {
    const double r = 2 * SR; analog::DiodeLadder L; const double z[5] = { 0, 0, 0, 0, 46.5 }, p[5] = { 97.5, 38.5, 20, 578.1, 7.41 };
    for (int i = 0; i < 5; ++i) if (nets) L.fb[i].set(z[i], p[i], r); else L.fb[i].set(1, 1, r);
    const double g = std::tan(PI * w / r); double fd, a = 0, b = 0; const int n = int(r / 2);
    for (int i = 0; i < 4 * n; ++i) { const double y = std::fabs(L.run(i == 0 ? .01 : 0, g, k, fd)); if (i >= n && i < 2 * n) a = std::max(a, y); if (i >= 3 * n) b = std::max(b, y); }
    return b > a * .98 && b > 1e-7;
}
void silverfish() {
    const double wc = 1000 * std::pow(2, .25); // (the normalised corner of Stinchcombe's polynomial, stages at 1 kHz)
    const double want[] = { -2.1, -5.6, -13.3, -21.9, -34.4, -51.9, -73.3 }, at[] = { .1, .2, .5, 1, 2, 4, 8 };
    double off = 0; for (int i = 0; i < 7; ++i) { const double f = at[i] * wc, warp = 2 * SR / PI * std::tan(PI * f / (2 * SR)) / f; (void)warp; off = std::max(off, std::fabs(db(ladderAt(1000, f, 0, false)) - want[i])); }
    check(off < 1.5, "silverfish filter, worst error of the slope at seven points, dB", off, "0: the published polynomial");
    double lo = 10, hi = 24; for (int i = 0; i < 14; ++i) { const double m = (lo + hi) / 2; (sings(1000, m, false) ? hi : lo) = m; }
    check(std::fabs(hi - 17) < .5, "silverfish loop gain to sing, no coupling", hi, "17.0");
    lo = 10, hi = 40; for (int i = 0; i < 14; ++i) { const double m = (lo + hi) / 2; (sings(300, m, true) ? hi : lo) = m; }
    check(hi > 17, "silverfish loop gain to sing at 420 Hz with its capacitors", hi, "over 17: the machine never sings");
    double best = 0, bf = 0; for (double f = 300; f < 3000; f *= 1.01) { const double a = ladderAt(1000, f, 15, true); if (a > best) { best = a; bf = f; } }
    check(std::fabs(bf - 1414) < 60, "silverfish filter rings at, Hz, stages at 1 kHz", bf, "1414");

    Wave x = play("silverfish", { { "cutoff", 2000 }, { "resonance", 0 }, { "env", 0 } }, { { 0, 3.9, 110 } }, 4);
    check(std::fabs(loudest(x, .5, 3, 100, 122) - 110) < .1, "silverfish tuning, Hz", loudest(x, .5, 3, 100, 122), "110");
    const double t20 = 2.303 * 2 / std::log(rms(x, 1, 1.2) / rms(x, 3, 3.2));
    check(std::fabs(t20 - 3.45) < .35, "silverfish loudness falls to a tenth in, s", t20, "3.45 from its parts");
    x = play("silverfish", { { "cutoff", 2000 }, { "resonance", 0 }, { "env", 0 } }, { { 0, .5, 110 } }, 1);
    check(peak(x, .518, .53) < .02 * peak(x, .4, .5) && peak(x, .5, .506) > .6 * peak(x, .4, .5), "silverfish note off, left after 18 ms", peak(x, .518, .53) / peak(x, .4, .5), "0: 8 ms held, 8 falling");
    // the accent's capacitor: a run at 125 BPM, the sweep's height read from the brightness
    for (int hi2 = 0; hi2 < 2; ++hi2) {
        std::vector<Hit> run; for (int i = 0; i < 5; ++i) run.push_back({ .12 * i, .12 * i + .07, 55, .8f, true });
        const Wave y = play("silverfish", { { "cutoff", 400 }, { "resonance", hi2 ? 1.f : 0.f }, { "env", .4f }, { "accent", 1 } }, run, .7);
        double r[5]; for (int i = 0; i < 5; ++i) { double d = 0, e = 0; for (size_t k = size_t((.12 * i + .02) * SR); k < size_t((.12 * i + .07) * SR); ++k) { d += (y[k] - y[k - 1]) * (y[k] - y[k - 1]); e += y[k] * y[k]; } r[i] = std::sqrt(d / e) * SR / (2 * PI); }
        std::printf("     resonance %d: brightness of five accents %.0f %.0f %.0f %.0f %.0f Hz\n", hi2, r[0], r[1], r[2], r[3], r[4]);
        if (hi2) check(r[1] > r[0] * 1.03 && r[3] > r[1], "silverfish accents climb, fourth over first", r[3] / r[0], "over 1");
    }
    x = play("silverfish", { { "cutoff", 2600 }, { "resonance", .3f }, { "env", 1 }, { "decay", 2.5f } }, { { 0, 1, 1108.73 } }, 1);
    check(folded(x, .1, .9, 1108.73, 16000) < -70, "silverfish folded back at 1109 Hz, dB", folded(x, .1, .9, 1108.73, 16000), "under -70");
    for (float env : { 0.f, .5f, 1.f }) for (float res : { 0.f, .5f, 1.f }) {
        const Wave y = play("silverfish", { { "cutoff", 600 }, { "resonance", res }, { "env", env }, { "volume", 1 } }, { { 0, .5, 65.4 } }, .5);
        std::printf("     env %.1f res %.1f: peak %.3f rms %.3f\n", env, res, peak(y, 0, .5), rms(y, 0, .3));
    }
}
} // namespace

int main(int argc, char** argv) {
    const char* only = argc > 1 ? argv[1] : "";
    const std::pair<const char*, void (*)()> all[] = { { "silverfish", silverfish } };
    for (const auto& t : all) if (std::strstr(t.first, only)) t.second();
    std::printf(failures ? "%d FAILED\n" : "all as published\n", failures);
    return failures ? 1 : 0;
}
