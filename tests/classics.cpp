// THE CLASSICS (docs/CLASSICS.md): each machine against the published figures for the one it is studied from.
//   build/classics [name]   only the checks whose name holds `name`. Each line has the figure measured and the one wanted.
#include "../src/stellate88/Unit.h"
#include "../src/stellate88/Analog.h"
#include "../src/stellate88/Drums.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/Model.h"
#include <algorithm>
#include <cmath>
#include <complex>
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
Wave play(const char* name, std::map<std::string, float> set, const std::vector<Hit>& hits, double secs, const std::function<void(double, std::vector<float>&)>& turn = {}, int which = 0, int voice = 0) {
    const unit::Decl* d = unit::find(name); Wave x;
    if (d == nullptr) { std::printf("FAIL no unit %s\n", name); ++failures; return x; }
    std::string why; auto u = d->make(*d, Json(), SR, &why);
    std::vector<float> in; for (const auto& i : d->in) in.push_back(set.count(i.name) ? set[i.name] : i.def);
    for (const auto& s : set) if (d->findIn(s.first) < 0) { std::printf("FAIL %s has no %s\n", name, s.first.c_str()); ++failures; }
    float out[unit::maxOut] = {}; size_t next = 0; int now = -1; const int n = int(secs * SR);
    for (int i = 0; i < n; i += 16) {
        if (turn) turn(i / SR, in);
        unit::Block b; b.in = in.data(); b.song.time = i / SR;
        if (next < hits.size() && hits[next].on * SR <= i) {
            const Hit& h = hits[size_t(now = int(next++))]; unit::NoteOn o; o.hz = h.hz; o.key = int(std::lround(69 + 12 * std::log2(h.hz / 440))); o.vel = h.vel; o.accent = h.accent; o.slur = h.slur; o.voice = voice; u->start(o);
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
    double worst = 0, most = tone(x, a, b, hz);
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

// ---- WALNUT
double transistorAt(double f, double w, double k) { // the transistor ladder's gain at f, each stage at w (Hz), small
    const double r = 2 * SR; analog::TransistorLadder L; L.fb.set(1, 1, r); const double g = std::tan(PI * w / r); double c = 0, s = 0; const int n = int(r * std::max(.5, 40 / f));
    for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / r, y = L.run(1e-3 * std::sin(t), g, k); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } }
    return 2 * std::hypot(c, s) / n / 1e-3;
}
void walnut() {
    using M = std::map<std::string, float>;
    double off = 0; for (double f : { 100., 500., 1000., 2000., 4000., 8000. }) { const double wa = std::tan(PI * f / (2 * SR)) / std::tan(PI * 1000 / (2 * SR)); off = std::max(off, std::fabs(db(transistorAt(f, 1000, 0)) + 40 * std::log10(1 + wa * wa))); }
    check(off < .3, "walnut ladder, worst error against four equal poles, dB", off, "0; 24 dB an octave, 12 down at the corner");
    double lo = 2, hi = 8; for (int i = 0; i < 14; ++i) { const double k = (lo + hi) / 2; analog::TransistorLadder L; L.fb.set(1, 1, 2 * SR); const double g = std::tan(PI * 1000 / (2 * SR)); double a = 0, b = 0; const int n = int(SR); for (int j = 0; j < 4 * n; ++j) { const double y = std::fabs(L.run(j == 0 ? .01 : 0, g, k)); if (j >= n && j < 2 * n) a = std::max(a, y); if (j >= 3 * n) b = std::max(b, y); } (b > a * .98 && b > 1e-7 ? hi : lo) = k; }
    check(std::fabs(lo - 4) < .1, "walnut ladder, the loop gain it sings at", lo, "4: published");
    // against its circuit, solved part by part (tools/circuit/ladder.cpp): the figures it gives
    { const auto fit = [](analog::TransistorLadder& L, double lean) { L.fb.set(0, 2 * PI * 15, 2 * SR); L.into(47e3, .068e-6, 2 * SR); L.lean = lean; };
      for (auto [hz, want] : { std::pair{ 60., 7.31 }, { 150., 5.20 }, { 440., 4.38 }, { 1000., 4.16 }, { 4000., 4.05 } }) { double a = 3, b = 10; for (int i = 0; i < 12; ++i) { const double q = (a + b) / 2; analog::TransistorLadder L; fit(L, 0); const double g = std::tan(PI * hz / (2 * SR)); double was = 0, is = 0; const int n = int(2 * SR * std::max(.1, 20 / hz)); for (int j = 0; j < 3 * n; ++j) { const double y = std::fabs(L.run(j < 24 ? .002 : 0, g, q)); if (j >= 2 * n) is = std::max(is, y); else if (j >= n) was = std::max(was, y); } (is < was && is < .05 ? a : b) = q; }
        check(std::fabs(a / want - 1) < .05, ("walnut ladder, the loop gain it sings at, cutoff " + std::to_string(int(hz))).c_str(), a, ("the circuit's: " + std::to_string(want).substr(0, 4)).c_str()); }
      for (auto [amp, two, three] : { std::tuple{ .2, -45., -46. }, { .47, -38., -31. }, { 1.4, -34., -17. } }) { analog::TransistorLadder L; fit(L, .039); Wave x; const double g = std::tan(PI * 1000 / (2 * SR)); for (int i = 0; i < int(SR); ++i) { L.run(amp * std::sin(2 * PI * 220 * i / SR), g, 0); x.push_back(L.run(amp * std::sin(2 * PI * 220 * (i + .5) / SR), g, 0)); }
        const double one = tone(x, .3, .9, 220), h2 = db(tone(x, .3, .9, 440) / one), h3 = db(tone(x, .3, .9, 660) / one); check(std::fabs(h2 - two) < 1.5 && std::fabs(h3 - three) < 1.5, ("walnut ladder, its second harmonic at " + std::to_string(amp).substr(0, 4) + " in, dB").c_str(), h2, ("the circuit's: " + std::to_string(int(two))).c_str()); } }
    const M still = { { "vol1", 0 }, { "vol2", 0 }, { "contour", 0 }, { "keys", 0 }, { "emphasis", 1 }, { "cutoff", 440 }, { "loud_sustain", 1 }, { "loud_attack", .001f }, { "volume", 1 } };
    { const Wave x = play("walnut", still, { { 0, 3, 110 } }, 3); const double f = loudest(x, 1.5, 3, 380, 500); check(std::fabs(1200 * std::log2(f / 440)) < 60, "walnut, the makers' test: cutoff at -1, emphasis at 10, Hz", f, "440"); }
    { M s = still; s["keys"] = 3; const double a = loudest(play("walnut", s, { { 0, 3, 87.307 } }, 3), 1.5, 3, 380, 500), b = loudest(play("walnut", s, { { 0, 3, 87.307 * 8 } }, 3), 1.5, 3, 3000, 4000); check(std::fabs(std::log2(b / a) - 3) < .04, "walnut, both keyboard switches: three octaves of keys move it, octaves", std::log2(b / a), "3"); }
    auto starts = [&](double hz) { for (double e = .6; e <= 1.001; e += .025) { M s = still; s["emphasis"] = float(e); s["cutoff"] = float(hz); const Wave x = play("walnut", s, { { 0, 6, 110 } }, 6); if (rms(x, 5, 6) > .02) return e * 10; } return 99.; };
    { const double e = starts(440); check(e >= 7 && e <= 8.3, "walnut, the emphasis it starts to sing at", e, "7 to 8: the factory's trim"); }
    const M open = { { "cutoff", 28160 }, { "emphasis", 0 }, { "contour", 0 }, { "keys", 0 }, { "loud_sustain", 1 }, { "vol1", .1f }, { "vol2", 0 }, { "range1", 3 } };
    { const Wave x = play("walnut", open, { { 0, 2, 440 } }, 2); const double f = loudest(x, .5, 2, 400, 480); check(std::fabs(1200 * std::log2(f / 440)) < 6, "walnut, an A at 8', cents off", 1200 * std::log2(f / 440), "within 6: it wanders 4 or so"); check(std::fabs(db(tone(x, .5, 2, 2 * f) / tone(x, .5, 2, f)) + 6.02) < .5, "walnut saw, second harmonic, dB", db(tone(x, .5, 2, 2 * f) / tone(x, .5, 2, f)), "-6.02"); }
    { M s = open; const double want[3] = { .5, .29, .15 }; for (int w = 0; w < 3; ++w) { s["wave1"] = float(3 + w); const Wave x = play("walnut", s, { { 0, 2, 220 } }, 2); const double f = loudest(x, .5, 2, 200, 240), got = tone(x, .5, 2, 3 * f) / tone(x, .5, 2, f), is = std::fabs(std::sin(3 * PI * want[w]) / 3 / std::sin(PI * want[w])); check(std::fabs(got - is) < .03, w == 0 ? "walnut square, third harmonic" : w == 1 ? "walnut wide pulse, third harmonic" : "walnut narrow pulse, third harmonic", got, w == 0 ? ".333: 50%" : w == 1 ? ".164: 29%" : ".726: 15%"); } }
    { M s = open; s["wave1"] = 2; const Wave x = play("walnut", s, { { 0, 1.2, 2489 } }, 1.2); const double f = loudest(x, .2, 1.2, 2400, 2600); check(folded(x, .2, 1.2, f, 18000) < -60, "walnut, what folds back of a saw at 2489 Hz, dB", folded(x, .2, 1.2, f, 18000), "under -60"); }
    { M s = open; s["loud_attack"] = 1; const Wave x = play("walnut", s, { { 0, 2, 220 } }, 2); double t = 0; while (t < 1.9 && rms(x, t, t + .02) < .985 * rms(x, 1.7, 1.9)) t += .005; check(std::fabs(t - 1) < .08, "walnut, an attack of 1 s, s", t, "1"); }
    { M s = open; s["loud_decay"] = 3; s["loud_sustain"] = 0; const Wave x = play("walnut", s, { { 0, 3, 220 } }, 3); const double tau = 1 / std::log(rms(x, .5, .6) / rms(x, 1.5, 1.6)); check(std::fabs(tau - 1) < .06, "walnut, a decay of 3 s, its time constant, s", tau, "1: a third of it"); }
    { M s = open; const Wave x = play("walnut", s, { { 0, .5, 220 }, }, 1); check(rms(x, .58, .6) < .03 * rms(x, .3, .5), "walnut, let go with DECAY off, 80 ms on", rms(x, .58, .6) / rms(x, .3, .5), "under .03"); }
    { M s = open; const double one = [&] { s["vol1"] = 1; const Wave x = play("walnut", s, { { 0, 1, 110 } }, 1); return tone(x, .2, 1, 110.); }(); s["vol1"] = .1f; const Wave y = play("walnut", s, { { 0, 1, 110 } }, 1); check(db(one / tone(y, .2, 1, 110)) < 20.8, "walnut, one oscillator from 1 to 10, louder by dB", db(one / tone(y, .2, 1, 110)), "short of the 21.1 the knob gives: the ladder bends"); }
}

// ---- the drum machines: a voice struck once, its knobs in the middle
Wave drum(int model, double accent = 0, double decay = 1, double tone = .5, double tune = 1) {
    DrumParams p; p.model = model; p.accent = float(accent); p.decay = float(decay); p.tone = float(tone); p.tune = float(tune); DrumState s; s.start(77, 1.5); Wave x;
    while (!s.done && x.size() < size_t(8 * SR)) x.push_back(drumSample(s, p, 0));
    return x;
}
/** from its loudest to a tenth of that, on the loudness of 10 ms (2 for a click), in ms */
double t20(const Wave& x, double w = .010) {
    std::vector<double> e; for (double a = 0; a + w < double(x.size()) / SR; a += .001) e.push_back(rms(x, a, a + w)); const size_t top = size_t(std::max_element(e.begin(), e.end()) - e.begin());
    size_t j = top; while (j < e.size() && e[j] > .1 * e[top]) ++j; return double(j);
}
/** the pitch of cycle N, by where it crosses zero going up */
double cycle(const Wave& x, int n) { double last = -1; for (size_t i = 1; i < x.size(); ++i) if (x[i - 1] < 0 && x[i] >= 0) { const double at = double(i) - x[i] / (x[i] - x[i - 1]); if (last >= 0 && n-- == 0) return SR / (at - last); last = at; } return 0; }
double share(const Wave& x, double lo, double hi) { double in = 0, all = 0; for (double f = 60; f < 20000; f *= 1.012) { const double t = tone(x, 0, std::min(1., double(x.size()) / SR), f), e = t * t * f; all += e; if (f >= lo && f < hi) in += e; } return in / all; }
void near(const char* what, double got, double want, double part, const char* from) { char w[96]; std::snprintf(w, sizeof w, "%g within %g%%: %s", want, part * 100, from); check(std::fabs(got - want) <= part * want, what, got, w); }
constexpr analog::Chip PLAIN = { 1.9, 0, 1e9, 1e9, .9, 0, 0 };
double chipAt(double f, double w, double k, const analog::Chip& chip, const analog::Shape& mix, double amp = 1e-3) { // its gain at f, a small sound
    analog::FilterChip L; const double r = 2 * SR, g = std::tan(PI * w / r); double c = 0, s = 0; const int n = int(r * std::max(.25, 40 / f));
    for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / r, y = L.run(amp * std::sin(t), g, k, chip, mix); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } }
    return 2 * std::hypot(c, s) / n / amp;
}
double chipSings(const analog::Chip& chip, double w, int mode = 0) {
    double lo = 2, hi = 12;
    for (int i = 0; i < 14; ++i) { const double k = (lo + hi) / 2; analog::FilterChip L; const double g = std::tan(PI * w / (2 * SR)); double a = 0, b = 0; const int n = int(SR); for (int j = 0; j < 4 * n; ++j) { const double y = std::fabs(L.run(j == 0 ? .01 : 0, g, k, chip, analog::POLES[mode])); if (j >= n && j < 2 * n) a = std::max(a, y); if (j >= 3 * n) b = std::max(b, y); } (b > a * .98 && b > 1e-7 ? hi : lo) = k; }
    return lo;
}
// how much of harmonic N there is in what a chip makes of a sine of AMP two octaves under its corner, dB
double chipBends(const analog::Chip& chip, double amp, int n) {
    analog::FilterChip L; const double r = 2 * SR, f = 1000, g = std::tan(PI * 4000 / r); const int m = int(r / 2); double c[2] = {}, s[2] = {};
    for (int i = 0; i < 2 * m; ++i) { const double t = 2 * PI * f * i / r, y = L.run(amp * std::sin(t), g, 0, chip, analog::POLES[0]); if (i >= m) for (int q = 0; q < 2; ++q) { const double u = t * (q ? n : 1); c[q] += y * std::cos(u); s[q] += y * std::sin(u); } }
    return db(std::hypot(c[1], s[1]) / std::hypot(c[0], s[0]));
}
void chips() {
    using cx = std::complex<double>; const char* NAME[15] = { "low 24", "low 18", "low 12", "low 6", "high 18", "high 12", "high 6", "band 12", "band 6", "notch", "phase", "high 12 low 6", "high 18 low 6", "notch low 6", "phase low 6" };
    const auto want = [](int m, cx p) -> cx { const cx h = 1. - p, a = 2. * p - 1.; switch (m) { case 0: return p * p * p * p; case 1: return p * p * p; case 2: return p * p; case 3: return p; case 4: return h * h * h; case 5: return h * h; case 6: return h; case 7: return 4. * p * p * h * h; case 8: return 2. * p * h; case 9: return p * p + h * h; case 10: return (1. - a * a * a) / 2.; case 11: return h * h * p; case 12: return h * h * h * p; case 13: return (p * p + h * h) * p; default: return (1. - a * a * a) / 2. * p; } };
    double worst = 0; int which = 0;
    for (int m = 0; m < 15; ++m) for (double f : { 125., 500., 1000., 1732., 4000., 9000. }) { const double wa = std::tan(PI * f / (2 * SR)) / std::tan(PI * 1000 / (2 * SR)), got = chipAt(f, 1000, 0, PLAIN, analog::POLES[m]), is = std::abs(want(m, 1. / cx(1, wa))), e = std::fabs(got - is); if (e > worst) { worst = e; which = m; } }
    check(worst < .012, (std::string("chip, fifteen shapes against their own equations, the worst: ") + NAME[which]).c_str(), worst, "0, but for the first stage, out of the way and not gone");
    check(std::fabs(chipSings(PLAIN, 1000, 4) - 8) < .3, "chip, the gain three poles sing at", chipSings(PLAIN, 1000, 4), "8");
    { const double a = chipAt(20, 1000, 0, analog::CHIP_POLES, analog::POLES[0]), b = chipAt(20, 1000, 3.8, analog::CHIP_POLES, analog::POLES[0]); check(std::fabs(db(b / a)) < .2, "chip, twelve, what the resonance takes from its bottom, dB", db(b / a), "none: the datasheet's"); }
    for (const auto& q : { std::pair<const char*, const analog::Chip*>{ "clean", &analog::CHIP_CLEAN }, { "round", &analog::CHIP_ROUND }, { "twelve", &analog::CHIP_POLES } }) {
        const double k = chipSings(*q.second, 1000); check(k > 3.95 && k < 4.35, (std::string("chip, ") + q.first + ", the loop gain it sings at").c_str(), k, "4, and a little more as it leans");
        std::printf("     %s: at half full level its 2nd harmonic is %.1f dB, its 3rd %.1f\n", q.first, chipBends(*q.second, 1, 2), chipBends(*q.second, 1, 3));
    }
    check(chipBends(analog::CHIP_ROUND, 1, 3) > chipBends(analog::CHIP_CLEAN, 1, 3) + 6, "chip, the older bends more than the later, dB", chipBends(analog::CHIP_ROUND, 1, 3) - chipBends(analog::CHIP_CLEAN, 1, 3), "over 6");
    // the two-pole: low, notch and high from one set of integrators, and never singing
    const auto two = [](double f, double damp, double what, double amp = 1e-3) { analog::StateFilter L; const double r = 2 * SR, g = std::tan(PI * 1000 / r); double c = 0, s = 0; const int n = int(r * .25); for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / r; L.run(amp * std::sin(t), g, damp); const double y = what > 1 ? L.band : L.at(what); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } } return 2 * std::hypot(c, s) / n / amp; };
    check(std::fabs(db(two(8000, 1.4142, 0) / two(4000, 1.4142, 0)) + 12.3) < .8, "two-pole, low, from two to three octaves up, dB", db(two(8000, 1.4142, 0) / two(4000, 1.4142, 0)), "-12, and the rate's own warp");
    check(std::fabs(db(two(125, 1.4142, 1) / two(250, 1.4142, 1)) + 12) < .3, "two-pole, high, two to three octaves down, dB", db(two(125, 1.4142, 1) / two(250, 1.4142, 1)), "-12");
    check(db(two(1000, 1.4142, .5)) < -50, "two-pole, the notch at its middle, dB", db(two(1000, 1.4142, .5)), "none left");
    { const double top = analog::StateFilter::damping(1), small = db(two(1000, top, 2, 1e-4)), loud = db(two(1000, top, 2, 1)); check(small > 35 && loud < small - 12, "two-pole, its sharpest peak falls when it is played loud, by dB", small - loud, "over 12: the diodes, and then the rails"); }
    for (double w : { 1., .75, .5, .25, .1 }) { const double want = 1 / (w / (.33 + .5 * w * (1 - w))), got = 1 / (analog::StateFilter::damping(1 - w) - .012); check(std::fabs(got / want - 1) < .01, "two-pole, Q down its knob", got, w == 1 ? ".33" : w == .75 ? ".57" : w == .5 ? ".91" : w == .25 ? "1.7" : "3.75"); }
    { analog::StateFilter L; double b = 0; const double g = std::tan(PI * 1000 / (2 * SR)); for (int i = 0; i < int(2 * SR); ++i) { L.run(i == 0 ? 1 : 0, g, analog::StateFilter::damping(1)); if (i > int(1.9 * SR)) b = std::max(b, std::fabs(L.band)); } check(b < 1e-4, "two-pole, two seconds after a knock at its sharpest", b, "silent: it does not sing"); }
}
void quintet() {
    using M = std::map<std::string, float>;
    double off = 0; for (double f : { 100., 500., 1000., 2000., 4000., 8000. }) { const double wa = std::tan(PI * f / (2 * SR)) / std::tan(PI * 1000 / (2 * SR)); off = std::max(off, std::fabs(db(chipAt(f, 1000, 0, PLAIN, analog::POLES[0])) + 40 * std::log10(1 + wa * wa))); }
    check(off < .3, "quintet filter, worst error against four equal poles, dB", off, "0; 24 dB an octave");
    check(std::fabs(chipSings(PLAIN, 1000) - 4) < .1, "quintet filter, the loop gain it sings at", chipSings(PLAIN, 1000), "4: four stages, 45 degrees each");
    check(std::fabs(db(chipAt(20, 1000, 4 * .98, PLAIN, analog::POLES[0])) + 13.9) < .5, "quintet filter alone, the bottom it loses at the edge of singing, dB", db(chipAt(20, 1000, 4 * .98, PLAIN, analog::POLES[0])), "-14: the chip's");
    const M sing = { { "mix_a", 0 }, { "mix_b", 0 }, { "env_amount", 0 }, { "cutoff", 440 }, { "follow", 2 }, { "resonance", 1 }, { "loud_sustain", 1 }, { "spread", 0 }, { "wide", 0 }, { "volume", 1 } };
    for (int old = 0; old < 2; ++old) { M s = sing; s["chip"] = float(old); const double a = loudest(play("quintet", s, { { 0, 2, 261.63 } }, 2), 1, 2, 350, 560), b = loudest(play("quintet", s, { { 0, 2, 261.63 * 4 } }, 2), 1, 2, 1400, 2200); check(std::fabs(1200 * std::log2(a / 440)) < 90, old ? "quintet older filter sings at, Hz" : "quintet later filter sings at, Hz", a, "440"); check(std::fabs(std::log2(b / a) - 2) < .07, "quintet, two octaves of keys move it, octaves", std::log2(b / a), "2"); }
    { double least = 99, most = 0; for (int v = 0; v < 5; ++v) { double at = 99; for (double e = .6; e <= 1.001; e += .02) { M s = sing; s["resonance"] = float(e); s["spread"] = 1; const Wave x = play("quintet", s, { { 0, 5, 261.63 } }, 5, {}, 0, v); if (rms(x, 4, 5) > .02) { at = e * 10; break; } } least = std::min(least, at); most = std::max(most, at); }
      check(least >= 6.9 && most <= 9.5, "quintet, five voices at their most unlike: the last sings at", most, "all from 7 to 9.5: the service manual's limits"); check(most - least <= 1.5, "quintet, and the first and last apart by, marks", most - least, "1.5 at most"); }
    const M open = { { "cutoff", 24000 }, { "resonance", 0 }, { "env_amount", 0 }, { "follow", 0 }, { "loud_sustain", 1 }, { "loud_attack", .001f }, { "mix_a", .5f }, { "mix_b", 0 }, { "spread", 0 }, { "volume", .7f } };
    { double lo = 1e9, hi = 0; for (int v = 0; v < 5; ++v) { M s = open; s["spread"] = .3f; const double f = loudest(play("quintet", s, { { 0, 2, 440 } }, 2, {}, 0, v), .5, 2, 420, 460); lo = std::min(lo, f); hi = std::max(hi, f); } check(1200 * std::log2(hi / lo) < 12 && 1200 * std::log2(hi / lo) > .5, "quintet, five voices on one A, apart by cents", 1200 * std::log2(hi / lo), "a few: chosen, none published"); }
    { const Wave x = play("quintet", open, { { 0, 1.2, 2489 } }, 1.2); const double f = loudest(x, .2, 1.2, 2400, 2600); check(folded(x, .2, 1.2, f, 18000) < -60, "quintet, what folds back of a saw at 2489 Hz, dB", folded(x, .2, 1.2, f, 18000), "under -60"); }
    { M s = open; s["sync_a"] = 1; s["freq_a"] = 24 + 16.7f; const Wave x = play("quintet", s, { { 0, 1.2, 880 } }, 1.2); const double f = loudest(x, .2, 1.2, 850, 910); check(folded(x, .2, 1.2, f, 18000) < -55, "quintet, what folds back of a synced saw at 880 Hz, dB", folded(x, .2, 1.2, f, 18000), "under -55"); }
    { M s = open; s["sync_a"] = 1; s["freq_a"] = 24 + 16.7f; const Wave x = play("quintet", s, { { 0, 2, 220 } }, 2); const double f = 220 * std::exp2(.05 / 12); double top = 0, other = 0; for (int h = 1; h < 20; ++h) { top = std::max(top, tone(x, .5, 2, h * f)); other = std::max(other, tone(x, .5, 2, (h + .5) * f)); } check(db(other / top) < -45, "quintet, sync: A keeps only B's harmonics, others at dB", db(other / top), "under -45"); }
    for (double w : { .5, .3, .1 }) { M s = open; s["saw_a"] = 0; s["pulse_a"] = 1; s["width_a"] = float(w); const Wave x = play("quintet", s, { { 0, 2, 220 } }, 2); const double f = loudest(x, .5, 2, 200, 240), got = tone(x, .5, 2, 2 * f) / tone(x, .5, 2, f), is = std::fabs(std::sin(2 * PI * w) / 2 / std::sin(PI * w)); check(std::fabs(got - is) < .02, "quintet pulse, second harmonic over the first", got, "as its width says"); }
    { M s = open; s["loud_attack"] = 1; const Wave x = play("quintet", s, { { 0, 2, 220 } }, 2); double t = 0; while (t < 1.9 && rms(x, t, t + .02) < .985 * rms(x, 1.7, 1.9)) t += .005; check(std::fabs(t - .95) < .05, "quintet, an attack of 1 s, within 1.5% of its peak after, s", t, ".95"); const double half = rms(x, .49, .51) / rms(x, 1.7, 1.9); check(std::fabs(half - .67) < .05, "quintet, and halfway through it is at", half, ".67: aimed at 1.3 times its peak"); }
    { M s = open; s["release"] = 0; const Wave x = play("quintet", s, { { 0, .5, 220 } }, 1); check(rms(x, .56, .58) < .03 * rms(x, .3, .5) && peak(x, .5, .51) < 1.1 * peak(x, .4, .5), "quintet, RELEASE off, 60 ms on", rms(x, .56, .58) / rms(x, .3, .5), "under .03, and no click"); }
    // B at audio rate on A's pitch: with both on the key, everything stays on its harmonics, and a great deal more of them
    { M s = open; s["saw_a"] = 0; s["pulse_a"] = 1; s["saw_b"] = 0; s["tri_b"] = 1; s["fine"] = 0; s["cutoff"] = 24000; const Wave a = play("quintet", s, { { 0, 1.2, 220 } }, 1.2); s["poly_b"] = 1; s["poly_freq_a"] = 1; const Wave b = play("quintet", s, { { 0, 1.2, 220 } }, 1.2);
      auto bright = [](const Wave& x) { double d = 0, e = 0; for (size_t i = size_t(.3 * SR); i < x.size(); ++i) { d += (x[i] - x[i - 1]) * (x[i] - x[i - 1]); e += x[i] * x[i]; } return std::sqrt(d / e) * SR / 2 / PI; };
      check(bright(b) > 1.3 * bright(a), "quintet, POLY-MOD from B at 220 Hz: brighter by", bright(b) / bright(a), "over 1.3"); }
    { M s = open; s["mix_a"] = 0; s["resonance"] = 1; s["cutoff"] = 300; s["poly_env"] = .5f; s["poly_filter"] = 1; s["attack"] = .001f; s["decay"] = 30; s["sustain"] = 1; const double f = loudest(play("quintet", s, { { 0, 2, 220 } }, 2), 1, 2, 1200, 2400); check(std::fabs(std::log2(f / 300) - 2.5) < .1, "quintet, half of POLY-MOD's envelope moves the filter by octaves", std::log2(f / 300), "2.5: chosen, five at the top"); }
    { M s = open; s["lfo"] = 6; s["wheel"] = 1; double t[2]; for (int v = 0; v < 2; ++v) { const Wave x = play("quintet", s, { { .1 + .137 * v, 2, 440 } }, 2, {}, 0, v); double best = 0, at = 0; for (double q = 1; q < 1.166; q += .002) { const double p = tone(x, q, q + .03, 440 * std::exp2(.69)); if (p > best) { best = p; at = q; } } t[v] = at; } const double d = std::fabs(t[0] - t[1]); check(std::min(d, 1 / 6. - d) < .008, "quintet, two voices struck apart, their vibratos apart by s", std::min(d, 1 / 6. - d), "0: one LFO"); }
    for (float res : { 0.f, .5f, .9f }) for (int old = 0; old < 2; ++old) { M s = { { "resonance", res }, { "chip", float(old) }, { "volume", 1 }, { "mix_a", 1 }, { "mix_b", 1 } }; const Wave y = play("quintet", s, { { 0, .5, 65.4 } }, .5); std::printf("     res %.1f old %d: peak %.3f rms %.3f\n", res, old, peak(y, 0, .5), rms(y, 0, .3)); }
}
// the machine in two cases, with cords (from an output to a jack, a sample late), and one output listened to, in volts
Wave wired(std::map<std::string, float> set, const std::vector<std::pair<const char*, const char*>>& cords, const std::vector<Hit>& hits, double secs, const char* hear = "left", double* ms = nullptr) {
    const unit::Decl* d = unit::find("fieldcase"); std::string why; auto u = d->make(*d, Json(), SR, &why); Wave x; std::vector<float> in; std::vector<std::pair<int, int>> c;
    for (const auto& i : d->in) in.push_back(set.count(i.name) ? set[i.name] : i.def);
    for (const auto& q : set) if (d->findIn(q.first) < 0) { std::printf("FAIL fieldcase has no %s\n", q.first.c_str()); ++failures; }
    for (const auto& q : cords) { const int a = d->findOut(q.first), b = d->findIn(q.second); if (a < 0 || b < 0) { std::printf("FAIL no cord %s %s\n", q.first, q.second); ++failures; continue; } c.push_back({ a, b }); u->plugged[b >> 6] |= uint64_t(1) << (b & 63); u->heard |= uint64_t(1) << a; }
    float out[unit::maxOut] = {}; size_t next = 0; int now = -1; const int which = d->findOut(hear); u->heard |= uint64_t(1) << which; (void)ms;
    for (int i = 0; i < int(secs * SR); i += 16) {
        if (next < hits.size() && hits[next].on * SR <= i) { unit::NoteOn o; o.hz = hits[size_t(now = int(next++))].hz; u->start(o); }
        unit::Block b; b.in = in.data(); b.hz = now >= 0 ? hits[size_t(now)].hz : 261.63; b.held = now >= 0 && i < hits[size_t(now)].off * SR; u->control(b);
        for (int k = 0; k < 16; ++k) { for (const auto& q : c) in[size_t(q.second)] = 0; for (const auto& q : c) in[size_t(q.second)] += 10 * out[q.first]; u->end(in.data(), out); x.push_back(10 * out[which]); }
    }
    return x;
}
void fieldcase() {
    using M = std::map<std::string, float>; const std::vector<Hit> key = { { 0, 9, 261.63 } };
    { const Wave x = wired({}, {}, key, 2, "saw1"); near("fieldcase saw at middle C, Hz", loudest(x, .5, 2, 240, 280), 261.63, .003, "its slider"); near("fieldcase saw, volts from end to end", *std::max_element(x.begin() + 24000, x.end()) - *std::min_element(x.begin() + 24000, x.end()), 10, .18, "published; the rest is what a band has at a corner"); }
    { const double a = loudest(wired({}, {}, { { 0, 9, 261.63 * 4 } }, 2, "sine2"), .5, 2, 900, 1200); near("fieldcase, two octaves of keys, octaves", std::log2(a / 261.63), 2, .01, "a volt an octave"); }
    { const Wave x = wired({ { "low1", 1 }, { "freq1", 1000 } }, {}, { { 0, 9, 1046.5 } }, 4, "square1"); int n = 0; for (size_t i = 24001; i < x.size(); ++i) n += x[i - 1] < 5 && x[i] >= 5; near("fieldcase, slow range at 1000 on the slider, Hz, whatever the key", n / 3.5, 3, .1, "3: .03 to 30 for 10 to 10,000"); }
    { const M s = { { "attack", 2.2f }, { "sustain", 1 } }; const Wave x = wired(s, {}, key, 4, "adsr"); double t = 0; while (t < 3.9 && x[size_t(t * SR)] < 9.99) t += .001; near("fieldcase ADSR, its longest attack, s", t, 2.2, .03, "2.2, from its parts"); near("fieldcase ADSR, halfway up it is at, V", x[size_t(1.1 * SR)], 6.34, .03, "aimed at 15 V and let go at 10"); }
    { const M s = { { "decay", 10 }, { "sustain", 0 }, { "attack", .001f } }; const Wave x = wired(s, {}, key, 9, "adsr"); near("fieldcase ADSR, a decay of 10 s, its time constant, s", 2 / std::log(x[size_t(1 * SR)] / x[size_t(3 * SR)]), 2, .02, "2, from its parts"); }
    { const Wave x = wired({ { "attack", .5f }, { "rise", .5f } }, {}, { { 0, 2, 261.63 }, { 1.2, 3, 300 } }, 1.4, "adsr"), y = wired({ { "attack", .5f }, { "rise", .5f } }, {}, { { 0, 2, 261.63 }, { 1.2, 3, 300 } }, 1.4, "ar"); check(x[size_t(1.38 * SR)] > x[size_t(1.19 * SR)] + 1 && std::fabs(y[size_t(1.38 * SR)] - 10) < .01, "fieldcase, a second key starts the ADSR again and not the AR", x[size_t(1.38 * SR)] - x[size_t(1.19 * SR)], "over 1 V"); }
    const M sing = { { "vcf_saw", 0 }, { "vcf_env", 0 }, { "resonance", 1 }, { "cutoff", 1000 } };
    for (int e = 0; e < 2; ++e) { M s = sing; s["early"] = float(e); near(e ? "fieldcase early filter sings at, Hz" : "fieldcase later filter sings at, Hz", loudest(wired(s, {}, key, 2, "vcf"), 1, 2, 700, 1300), 1000, .1, "its slider");
      double at = 99; for (double r = .3; r <= 1; r += .02) { s["resonance"] = float(r); if (rms(wired(s, {}, key, 5, "vcf"), 4, 5) > .3) { at = r; break; } } check(at > .45 && at < .65, "fieldcase, the slider it starts to sing at", at, "about half");
      s["resonance"] = 1; s["cutoff"] = 16000; s["fine_cutoff"] = 3; const Wave h = wired(s, {}, { { 0, 9, 523.25 } }, 1, "vcf"); int up = 0; for (size_t i = size_t(SR / 2); i < h.size(); ++i) up += h[i - 1] < 0 && h[i] >= 0; const double top = up * 2; check(e ? top > 15000 : std::fabs(top - 12000) < 1800, "fieldcase, the highest it goes, Hz", top, e ? "past hearing" : "12,000: the later filter's fault"); }
    { const Wave x = wired({ { "vcf_saw", 0 }, { "vcf_noise", 0 }, { "vca_vcf", 0 }, { "vca_ring", 1 }, { "freq1", 440 }, { "freq2", 300 }, { "fine2", 0 }, { "spring_l", 0 }, { "spring_r", 0 } }, { { "sine2", "ring_a_in" }, { "sine2", "ring_b_in" } }, key, 2, "ring"); near("fieldcase, a 300 Hz sine ringed with itself, Hz", loudest(x, .5, 2, 100, 900), 600, .01, "twice"); near("fieldcase, and its size, V", tone(x, .5, 2, loudest(x, .5, 2, 580, 620)), 2.5, .1, "X Y / 5: 2.5"); }
    { const Wave x = wired({ { "rate", 8 } }, {}, key, 4, "held"); int n = 0; for (size_t i = 1; i < x.size(); ++i) n += x[i] != x[i - 1]; near("fieldcase, steps of the sampler in 4 s at 8 Hz", n, 32, .1, "32"); }
    { const Wave x = wired({ { "lag", .5f } }, { { "gate", "lag_in" } }, key, 2, "lagged"); double t = 0; while (x[size_t(t * SR)] < 9) t += .001; near("fieldcase, the lag at the right, to nine tenths, s", t, .5, .05, ".5"); }
    { const Wave x = wired({ { "gain", 1 }, { "follow", 1 } }, { { "square1", "follow_in" } }, key, 1, "follower"); double t = 0; const double top = x[size_t(.4 * SR)]; while (x[size_t(t * SR)] < top / 2) t += .0002; near("fieldcase follower, to half, ms", t * 1000, 10, .15, "10"); while (x[size_t(t * SR)] < top * .9) t += .0002; near("fieldcase follower, to nine tenths, ms", t * 1000, 30, .15, "30"); }
    // what is there until a plug is: the filter hears the third oscillator; a cord into its jack puts the first in its place, an empty cord silence; taken out, it is back
    { const M s = { { "vcf_env", 0 }, { "cutoff", 10000 }, { "vcf_saw", 1 }, { "freq3", 440 }, { "freq1", 660 }, { "initial", 1 }, { "fine3", 0 } }; auto has = [&](const Wave& x, double f) { return tone(x, .5, 1.5, f) > .5; };
      const Wave a = wired(s, {}, key, 1.5, "vcf"), b = wired(s, { { "saw1", "vcf_saw_in" } }, key, 1.5, "vcf"), c = wired(s, { { "way_a", "vcf_saw_in" } }, key, 1.5, "vcf");
      check(has(a, loudest(a, .5, 1.5, 430, 450)) && !has(a, 660), "fieldcase, no cord: the third oscillator is in the filter", tone(a, .5, 1.5, 440), "over .5 V"); check(has(b, loudest(b, .5, 1.5, 645, 675)) && tone(b, .5, 1.5, 440) < .05, "fieldcase, a cord from the first takes its place", tone(b, .5, 1.5, 440), "nothing of the third"); check(rms(c, .5, 1.5) < .05, "fieldcase, a cord with nothing on it is silence", rms(c, .5, 1.5), "0"); }
    { const Wave x = wired({ { "vcf_saw", 1 }, { "cutoff", 10000 }, { "vcf_env", 0 }, { "freq3", 261.63f * 4 } }, {}, key, 1.2, "saw3"); const double f = loudest(x, .2, 1.2, 1000, 1100); check(folded(x, .2, 1.2, f, 18000) < -60, "fieldcase, what folds back of a saw at 1046 Hz, dB", folded(x, .2, 1.2, f, 18000), "under -60"); }
    { const Wave x = wired({ { "spring_l", 1 }, { "attack", .001f }, { "rise", .001f }, { "fall", .003f } }, {}, { { 0, .02, 523.25 } }, 5, "springs"); double t = .1; const double top = rms(x, .08, .2); while (t < 4.9 && rms(x, t, t + .05) > top * .1) t += .02; std::printf("     springs: to a tenth in %.2f s, %.2f V\n", t, top); check(t > .4 && t < 3 && rms(x, 4.5, 5) < .01 * top, "fieldcase, the springs die away, to a tenth in s", t, "none published"); }
    { const Wave x = wired({}, {}, { { 0, .5, 130.8 } }, 1.5); std::printf("     as it stands: peak %.2f rms %.2f V\n", peak(x, 0, .5), rms(x, 0, .4)); check(rms(x, 1.4, 1.5) < .05, "fieldcase, wired as it stands it plays a key and stops", rms(x, 0, .4), "and stops"); }
}
void orrery() {
    using M = std::map<std::string, float>; const M open = { { "saw2", 0 }, { "vol2", 0 }, { "vol1", 1 }, { "cutoff", 24000 }, { "resonance", 0 }, { "env_cut", 0 }, { "env2_sustain", 1 }, { "env2_attack", .001f }, { "spread", 0 }, { "wide", 0 }, { "volume", 1 }, { "follow", 0 }, { "touch", 0 } };
    const auto with = [&](M a) { for (const auto& q : open) a.insert(q); return a; };
    { const Wave x = play("orrery", with({ { "vol1", 0 }, { "resonance", 1 }, { "cutoff", 440 }, { "follow", 1 }, { "noise", .02f } }), { { 0, 2, 261.63 } }, 2), y = play("orrery", with({ { "vol1", 0 }, { "resonance", 1 }, { "cutoff", 440 }, { "follow", 1 }, { "noise", .02f } }), { { 0, 2, 1046.5 } }, 2); const double a = loudest(x, 1, 2, 350, 560), b = loudest(y, 1, 2, 1400, 2200); check(std::fabs(1200 * std::log2(a / 440)) < 60, "orrery, the filter sings at, Hz", a, "440"); check(std::fabs(std::log2(b / a) - 2) < .06, "orrery, and two octaves of keys move it, octaves", std::log2(b / a), "2"); }
    { const Wave x = play("orrery", with({}), { { 0, 1.2, 2489 } }, 1.2); const double f = loudest(x, .2, 1.2, 2400, 2600); check(folded(x, .2, 1.2, f, 18000) < -60, "orrery, what folds back of a saw at 2489 Hz, dB", folded(x, .2, 1.2, f, 18000), "under -60"); check(std::fabs(1200 * std::log2(f / 2489)) < 5, "orrery, in tune, cents", 1200 * std::log2(f / 2489), "within 5"); }
    { const Wave x = play("orrery", with({ { "env2_attack", 1 } }), { { 0, 2, 220 } }, 2); double t = 0; while (t < 1.9 && rms(x, t, t + .02) < .985 * rms(x, 1.7, 1.9)) t += .005; check(std::fabs(t - .95) < .06, "orrery, an attack of 1 s, s", t, ".95"); }
    { const Wave x = play("orrery", with({ { "env2_delay", .5f } }), { { 0, 1, 220 } }, 1); check(peak(x, 0, .49) < .002 && peak(x, .52, .6) > .1, "orrery, a delay of half a second", peak(x, 0, .49), "silent until then"); }
    { const Wave x = play("orrery", with({ { "env2_release", 1 }, { "env2_sustain", 1 } }), { { 0, .5, 220 } }, 2); check(std::fabs(db(rms(x, 1.4, 1.5) / rms(x, .3, .5)) + 33) < 4, "orrery, a release of 1 s, 0.95 s after it, dB", db(rms(x, 1.4, 1.5) / rms(x, .3, .5)), "-33: four time constants"); }
    // a route: an LFO to the pitch, its depth from an envelope, its rate from another LFO
    const auto wob = [&](const M& m, double a, double b) { const Wave x = play("orrery", with(m), { { 0, 3, 440 } }, 3); double lo = 1e9, hi = 0; for (double t = a; t < b; t += .01) { const double f = loudest(x, t, t + .03, 330, 590); lo = std::min(lo, f); hi = std::max(hi, f); } return 1200 * std::log2(hi / lo); };
    { const double w = wob({ { "tri1", 1 }, { "saw1", 0 }, { "lfo1_rate", 2 }, { "m1_from", 6 }, { "m1_to", 1 }, { "m1_amount", .25f } }, 1, 2); check(std::fabs(w - 600) < 60, "orrery, a quarter of LFO 1 to the pitch, from end to end, cents", w, "600: the square of it, of four octaves either way"); }
    { const M m = { { "tri1", 1 }, { "saw1", 0 }, { "lfo1_rate", 4 }, { "lfo1_depth", 0 }, { "m1_from", 6 }, { "m1_to", 1 }, { "m1_amount", .25f }, { "ramp1", 2 }, { "m2_from", 12 }, { "m2_to", 23 }, { "m2_amount", 1 } }; const double early = wob(m, .05, .35), late = wob(m, 2.2, 2.7); check(late > 400 && early < .1 * late, "orrery, a ramp to LFO 1's depth: the vibrato comes in late, cents after 2 s", late, "over 400, and a tenth of it at first"); }
    { const M m = { { "wide", 0 }, { "m1_from", 1 }, { "m1_to", 14 }, { "m1_amount", 1 }, { "env1_sustain", 1 } }; const Wave l = play("orrery", with(m), { { 0, 1, 220 } }, 1, {}, 0), r = play("orrery", with(m), { { 0, 1, 220 } }, 1, {}, 1); check(rms(r, .5, 1) > 50 * rms(l, .5, 1), "orrery, envelope 1 to the pan: right over left", rms(r, .5, 1) / rms(l, .5, 1), "all of it on the right"); }
    { const M m = { { "lfo2_rate", 1 }, { "m1_from", 7 }, { "m1_to", 13 }, { "m1_amount", 1 } }; double t[2]; for (int v = 0; v < 2; ++v) { const Wave x = play("orrery", with(m), { { .1 + .21 * v, 3, 220 } }, 3, {}, 0, v); double best = 0, at = 0; for (double q = 1.5; q < 2.5; q += .02) { const double p = rms(x, q, q + .02); if (p > best) { best = p; at = q; } } t[v] = at; } check(std::fabs(t[0] - t[1]) < .06, "orrery, two voices struck apart swell together, apart by s", std::fabs(t[0] - t[1]), "0: a free LFO is the machine's"); }
    { const M m = { { "cutoff", 300 }, { "resonance", 1 }, { "vol1", 0 }, { "noise", .02f }, { "track1_1", 0 }, { "track1_2", 0 }, { "track1_3", 0 }, { "track1_4", 0 }, { "track1_5", 1 }, { "m1_from", 16 }, { "m1_to", 10 }, { "m1_amount", .5f } }; const double lo = loudest(play("orrery", with(m), { { 0, 2, 65.4 } }, 2), 1, 2, 200, 500), hi = loudest(play("orrery", with(m), { { 0, 2, 261.63 * 16 } }, 2), 1, 2, 300, 3000); check(std::fabs(lo - 300) < 20 && hi > 1.8 * lo, "orrery, a track flat to the middle and up from there: the filter four octaves up, over the bottom", hi / lo, "over 1.8"); }
    { double least = 1e9; int which = 0; for (int f = 0; f < 19; ++f) { const Wave x = play("orrery", with({ { "shape", float(f) }, { "cutoff", 800 }, { "resonance", .3f } }), { { 0, .6, 220 } }, .6); const double r = rms(x, .2, .6); if (r < least) { least = r; which = f; } } check(least > .03, ("orrery, nineteen shapes all heard, the quietest: " + std::to_string(which)).c_str(), least, "over .03"); }
    { const Wave a = play("orrery", with({ { "stack", 6 }, { "detune", .5f } }), { { 0, 1, 110 } }, 1); check(peak(a, 0, 1) < 1.6 && rms(a, .3, 1) > .1, "orrery, six circuits on one key, peak", peak(a, 0, 1), "under 1.6"); }
    // driven deep by an oscillator an octave over it, the first keeps its pitch: it runs backwards when it is asked to
    for (float fm : { .3f, .6f, 1.f }) { const Wave x = play("orrery", with({ { "tri1", 1 }, { "saw1", 0 }, { "tri2", 1 }, { "freq2", 36 }, { "fine2", 0 }, { "fm", fm } }), { { 0, 1.4, 220 } }, 1.4); const double out = folded(x, .3, 1.3, 220, 8000); check(out < -30, "orrery, deep FM, what is off its harmonics, dB", out, "under -30: in tune"); }
}
void boom() {
    const char* const R = "the maker's table";
    { const Wave x = drum(DR_BOOM_KICK); near("boom kick, its pitch in the fourth cycle, Hz", cycle(x, 3), 53, .1, "48 to 58 in the paper, 56 in the table"); check(cycle(x, 0) > cycle(x, 12), "boom kick, its pitch falls as it dies, Hz", cycle(x, 0) - cycle(x, 12), "over 0"); near("boom kick, decay in the middle, ms", t20(x), 300, .15, R); }
    near("boom kick, shortest decay, ms", t20(drum(DR_BOOM_KICK, 0, .165)), 50, .3, R); near("boom kick, longest decay, ms", t20(drum(DR_BOOM_KICK, 0, 2.7)), 800, .15, R);
    { const Wave x = drum(DR_BOOM_SNARE); near("boom snare, decay, ms", t20(x), 60, .25, R); near("boom snare, its low resonator, Hz", loudest(x, 0, .1, 120, 260), 176, .05, "173, from the changed parts"); near("boom snare, its high resonator, Hz", loudest(x, 0, .1, 280, 420), 336, .05, "336, from the changed parts"); }
    const struct { const char* name; int model; double hz, ms; } drums[] = { { "low tom", DR_TOM, 90, 200 }, { "middle tom", DR_TOM, 135, 130 }, { "high tom", DR_TOM, 185, 100 }, { "low conga", DR_CONGA, 185, 180 }, { "middle conga", DR_CONGA, 280, 100 }, { "high conga", DR_CONGA, 400, 80 } };
    for (const auto& d : drums) { const Wave x = drum(d.model, 0, 1, .5, d.hz / (d.model == DR_TOM ? 120 : 280)); const std::string n = std::string("boom ") + d.name; near((n + ", pitch as it dies, Hz").c_str(), loudest(x, .06, .16, d.hz * .8, d.hz * 1.25), d.hz, .07, R); near((n + ", decay, ms").c_str(), t20(x), d.ms, .25, R); }
    near("boom claves, Hz", loudest(drum(DR_CLAVES), 0, .06, 2000, 3000), 2500, .02, R); near("boom claves, decay, ms", t20(drum(DR_CLAVES), .002), 25, .25, R);
    near("boom rim, its high resonator, Hz", loudest(drum(DR_RIM), 0, .03, 1300, 2100), 1667, .06, R); near("boom rim, decay, ms", t20(drum(DR_RIM), .002), 10, .3, R);
    near("boom maracas, decay, ms", t20(drum(DR_MARACAS), .004), 32, .3, "25 to 35, the maker's table"); near("boom clap, decay, ms", t20(drum(DR_CLAP), .005), 100, .2, R);
    near("boom cowbell, decay, ms", t20(drum(DR_COWBELL)), 50, .25, R); near("boom closed hat, decay, ms", t20(drum(DR_CLOSEDHAT)), 50, .2, R);
    near("boom open hat, decay, ms", t20(drum(DR_OPENHAT)), 450, .2, R); near("boom open hat, shortest, ms", t20(drum(DR_OPENHAT, 0, .2)), 90, .25, R); near("boom cymbal, decay, ms", t20(drum(DR_CYMBAL)), 800, .3, R);
    check(tone(drum(DR_COWBELL), 0, .2, 800) > 5 * tone(drum(DR_COWBELL), 0, .2, 670) && tone(drum(DR_COWBELL), 0, .2, 540) > 3 * tone(drum(DR_COWBELL), 0, .2, 670), "boom cowbell, 800 and 540 Hz stand out", db(tone(drum(DR_COWBELL), 0, .2, 540) / tone(drum(DR_COWBELL), 0, .2, 800)), "dB, the low one against the high");
    const double lift = db(rms(drum(DR_CONGA, 1), 0, .1) / rms(drum(DR_CONGA), 0, .1)); check(lift > 8 && lift < 12, "boom, a full accent, dB", lift, "9 to 12: 3.5 to 12 volts");
    check(share(drum(DR_CLOSEDHAT), 5000, 20000) > .9, "boom closed hat, its share over 5 kHz", share(drum(DR_CLOSEDHAT), 5000, 20000), "over .9");
}
void club() {
    { const Wave x = drum(DR_CLUB_KICK); const double want[] = { 155, 117, 88, 61, 50 }; double off = 0; for (int i = 0; i < 5; ++i) off = std::max(off, std::fabs(cycle(x, i) / want[i] - 1)); check(off < .16, "club kick, its first five cycles against the maker's trace, worst", off, "within .15, as well as the trace can be read");
      near("club kick, where it settles, Hz", cycle(x, 9), 52, .04, "49 to 55 on real ones"); near("club kick, held before it falls, s", [&] { double a = 0; while (rms(x, a, a + .02) > .7 * rms(x, .03, .05)) a += .001; return a; }(), .08, .4, "50 to 80 ms"); }
    { const Wave x = drum(DR_CLUB_TOM); near("club tom, second oscillator over the first", loudest(x, .08, .25, 155, 210) / loudest(x, .08, .25, 105, 140), 1.49, .04, "1.47 to 1.5"); }
    { const Wave x = drum(DR_CLUB_RIM); near("club rim, middle resonator, Hz", loudest(x, 0, .04, 400, 620), 495, .06, "from its parts"); near("club rim, length, ms", t20(x, .002), 15, .4, "15 to 18 on the trace"); }
    near("club closed hat, ms", t20(drum(DR_CLUB_HAT)), 80, .25, "80 on the trace"); check(t20(drum(DR_CLUB_OPEN)) > 300 && t20(drum(DR_CLUB_OPEN)) < 620, "club open hat, ms", t20(drum(DR_CLUB_OPEN)), "600 seen on the trace, so less to a tenth");
    { bool same = true; const Wave a = drum(DR_CRASH), b = drum(DR_CRASH); for (size_t i = 0; i < a.size(); ++i) same &= a[i] == b[i]; check(same, "club crash, the same twice", same, "1"); }
}
// CHANDELIER: six voices of three oscillators into a ladder. What is wanted is its own law or the published behaviour of the 1982 machine
void chandelier() {
    using M = std::map<std::string, float>;
    const M open = { { "unwell", 0 }, { "mix2", 0 }, { "mix3", 0 }, { "cutoff", 20000 }, { "emphasis", 0 }, { "contour", 0 }, { "loud_sustain", 1 }, { "touch", 0 }, { "loud_attack", .001f } };
    const auto with = [&](const M& m) { M s = open; for (const auto& q : m) s[q.first] = q.second; return s; };
    near("chandelier, A over middle C, Hz", loudest(play("chandelier", open, { { 0, 2, 440 } }, 2), .5, 1.9, 420, 460), 440, .0005, "in tune with UNWELL shut");
    for (const char* w : { "saw1", "pulse1" }) { M m = { { "saw1", 0 }, { "pulse1", 0 } }; m[w] = 1; const Wave x = play("chandelier", with(m), { { 0, 1.2, 2489 } }, 1.2); const double f = folded(x, .2, 1.2, 2489, 18000); check(f < -65, "chandelier, what folds back at 2489 Hz, dB", f, "under -65"); }
    { const Wave x = play("chandelier", with({ { "mix1", 0 }, { "mix2", .8f }, { "sync2", 1 }, { "freq2", 5.3f } }), { { 0, 1.2, 880 } }, 1.2); const double f = folded(x, .2, 1.2, 880, 18000); check(f < -60, "chandelier, 2 locked to 1 at 880 Hz: what is not 880's own, dB", f, "under -60"); }
    { double at = 99; for (double e = .5; e <= 1.001; e += .02) if (rms(play("chandelier", with({ { "mix1", 0 }, { "emphasis", float(e) }, { "cutoff", 440 } }), { { 0, 2, 261.63 } }, 2), 1.5, 2) > .02) { at = 10 * e; break; } near("chandelier, the ladder sings from, marks", at, 7.5, .05, "ours"); }
    near("chandelier, singing at 440, Hz", loudest(play("chandelier", with({ { "mix1", 0 }, { "emphasis", 1 }, { "cutoff", 440 } }), { { 0, 2, 261.63 } }, 2), 1, 2, 380, 500), 440, .01, "its cutoff");
    // the drive: one oscillator, then three, a little apart. Three that did not meet in the ladder would be as loud as the root of three
    { const auto loud = [&](float level, int n) { double a = 0; for (int v = 0; v < 6; ++v) a += rms(play("chandelier", with({ { "unwell", .5f }, { "cutoff", 900 }, { "emphasis", .3f }, { "mix1", level }, { "mix2", n > 1 ? level : 0 }, { "mix3", n > 1 ? level : 0 }, { "octave2", 1 }, { "octave3", 1 }, { "freq2", .06f }, { "freq3", -.07f }, { "pulse3", 0 }, { "saw3", 1 } }), { { 0, 3, 110 } }, 3, {}, 0, v), .3, 3); return a; };
      const double soft = loud(.3f, 3) / loud(.3f, 1), hard = loud(1, 3) / loud(1, 1); check(soft > 1.55 && hard < soft - .08, "chandelier, three oscillators over one, low and then full: they press on each other", hard, "less than when low"); std::printf("     low %.2f, full %.2f\n", soft, hard); }
    { double lo = 1e9, hi = 0; for (int v = 0; v < 6; ++v) { M s = open; s["unwell"] = .35f; const double f = loudest(play("chandelier", s, { { 0, 2, 440 } }, 2, {}, 0, v), .5, 2, 420, 460); lo = std::min(lo, f); hi = std::max(hi, f); } const double c = 1200 * std::log2(hi / lo); check(c > 1 && c < 15, "chandelier, its six arms on one key, apart by cents", c, "1 to 15"); }
    { const Wave x = play("chandelier", with({ { "lean31", 25 } }), { { 0, 2, 440 } }, 2, {}, 0, 2); near("chandelier, a candle leant 25 cents, Hz", loudest(x, .5, 1.9, 420, 470), 440 * std::exp2(25 / 1200.), .0005, "25 cents"); }
    // WHOLE: a key let go at once still has the whole attack; without it, hardly any. FOLLOW: two octaves up, half as long
    { const auto top = [&](float whole) { return peak(play("chandelier", with({ { "whole", whole }, { "loud_attack", .5f }, { "loud_let_go", .5f } }), { { 0, .05, 220 } }, 2), 0, 2); }; check(top(1) > 3 * top(0), "chandelier WHOLE, a touch of a key against the same without it", top(1) / top(0), "over 3"); }
    { const auto half = [&](double hz) { const Wave x = play("chandelier", with({ { "follow", 1 }, { "loud_sustain", 0 }, { "loud_decay", 2 } }), { { 0, 4, hz } }, 4); const double a = rms(x, .02, .05); double t = .05; while (t < 3.9 && rms(x, t, t + .03) > .3 * a) t += .01; return t; }; near("chandelier FOLLOW, a decay at A3 over the same at A5", half(220) / half(880), 2, .12, "ours: half for two octaves"); }
    for (float one : { 0.f, 1.f }) { const Wave x = play("chandelier", { { "unison", one }, { "volume", 1 }, { "level", 1 } }, { { 0, 1, 65.4 } }, 1); check(peak(x, 0, 1) < 2, one > 0 ? "chandelier, all eighteen, everything up, peak" : "chandelier, one arm, everything up, peak", peak(x, 0, 1), "under 2"); }
}
void promenade() {
    using M = std::map<std::string, float>;
    const M open = { { "unwell", 0 }, { "sub", 0 }, { "cutoff", 20000 }, { "resonance", 0 }, { "env_amount", 0 }, { "touch", 0 }, { "sustain", 1 }, { "attack", .001f }, { "walkers", 0 } };
    const auto with = [&](const M& m) { M s = open; for (const auto& q : m) s[q.first] = q.second; return s; };
    { const Wave x = play("promenade", open, { { 0, 1.2, 2489 } }, 1.2); const double f = folded(x, .2, 1.2, 2489, 18000); check(f < -65, "promenade, what folds back of a saw at 2489 Hz, dB", f, "under -65"); }
    { const Wave w = play("promenade", { { "late", 6 }, { "stride", 2 }, { "pace", 1 }, { "fidget", 0 } }, { { 0, 3, 220 } }, 3, {}, 2); double lo = 9, hi = 0; for (size_t i = size_t(.5 * SR); i < w.size(); ++i) { lo = std::min(lo, w[i]); hi = std::max(hi, w[i]); } near("promenade, a walker at its nearest, ms", lo * 38, 4, .02, "LATE less STRIDE"); near("promenade, and its farthest, ms", hi * 38, 8, .02, "LATE and STRIDE"); }
    // a walker is only late: with nobody else moving, the two of them cancel where half a turn is how late the one is
    { const M one = with({ { "walkers", 1 }, { "late", 5 }, { "stride", 0 }, { "company", 1 }, { "apart", 0 }, { "saw", 1 } }); const Wave a = play("promenade", one, { { 0, 2, 100 } }, 2), b = play("promenade", open, { { 0, 2, 100 } }, 2); const double d = db(tone(a, .5, 1.9, 100) / tone(b, .5, 1.9, 100)), e = db(tone(a, .5, 1.9, 200) / tone(b, .5, 1.9, 200)); check(e - d > 12, "promenade, 5 ms late: 200 Hz over 100 Hz, dB", e - d, "over 12: a comb"); }
    // six voices, each with its own promenade in step, are one: two voices together through one walk equal the two apart
    { const Wave a = play("promenade", { { "unwell", 0 } }, { { 0, 1, 220 } }, 1, {}, 2, 0), b = play("promenade", { { "unwell", 0 } }, { { 0, 1, 330 } }, 1, {}, 2, 3); double off = 0; for (size_t i = 0; i < a.size(); ++i) off = std::max(off, std::fabs(a[i] - b[i])); check(off < 1e-6, "promenade, two voices' walkers, apart at most", off, "0: they are in step"); }
}
// a unit that hears its keys from its track: NOTES are { on, off, key }
struct Key { double on, off; int note; };
Wave chord(const char* name, std::map<std::string, float> set, const std::vector<Key>& keys, double secs, std::vector<float>* told = nullptr, const std::function<float(double)>& mic = {}) {
    const unit::Decl* d = unit::find(name); std::string why; auto u = d->make(*d, Json(), SR, &why); std::vector<float> in; for (const auto& i : d->in) in.push_back(set.count(i.name) ? set[i.name] : i.def);
    for (const auto& s : set) if (d->findIn(s.first) < 0) { std::printf("FAIL %s has no %s\n", name, s.first.c_str()); ++failures; }
    const int at = d->findIn("mic"); if (mic) u->plugged[at >> 6] |= uint64_t(1) << (at & 63); StruckNotes st; float out[unit::maxOut] = {}; Wave x; int last = 60;
    for (int i = 0; i < int(secs * SR); i += 16) {
        st.settle(); bool held = false, any = false; for (const Key& k : keys) { const int a = int(k.on * SR), b = int(k.off * SR); if (a >= i && a < i + 16) { st.add(0, k.note); st.open(k.note, 1, 0); last = k.note; any = true; } if (b >= i && b < i + 16) st.close(k.note, 1, true, b - i, 64, 0); held = held || (a < i + 16 && b >= i + 16); }
        unit::Block b; b.in = in.data(); b.song.time = i / SR; b.song.struck = &st; b.hz = 440 * std::exp2((last - 69) / 12.); b.held = held; b.vel = .8f; if (any) { unit::NoteOn o; o.hz = b.hz; o.vel = .8f; u->start(o); } u->control(b);
        for (int k = 0; k < 16; ++k) { if (mic) in[size_t(at)] = mic((i + k) / SR); u->end(in.data(), out); x.push_back(out[0]); }
    }
    if (told) { told->resize(32); told->resize(size_t(u->says(told->data(), 32))); } return x;
}
void turnstile() {
    std::vector<float> s; const std::vector<Key> four = { { 0, 3, 48 }, { .2, 3, 52 }, { .4, 3, 55 }, { .6, 3, 60 } }; const auto on = [&](int n) { int k = 0; for (int i = 2; i < 6; ++i) k += int(s[size_t(i)]) == n; return k; };
    chord("turnstile", {}, { four[0] }, 1, &s); check(on(48) == 4, "turnstile, one key: how many oscillators are on it", on(48), "4");
    chord("turnstile", {}, { four[0], four[1] }, 1, &s); check(on(48) == 2 && on(52) == 2, "turnstile, two keys: how many on the first", on(48), "2 and 2");
    chord("turnstile", {}, four, 1, &s); check(on(48) == 1 && on(52) == 1 && on(55) == 1 && on(60) == 1, "turnstile, four keys: one each", on(60), "1");
    chord("turnstile", { { "share", 2 } }, { four[0], four[1] }, 1, &s); check(s[6] > .1 && s[7] > .1 && s[8] < .01 && s[9] < .01, "turnstile IN TURN, two keys: the third oscillator's level", s[8], "0: it has no key");
    { const auto gain = [&](float again) { const Wave x = chord("turnstile", { { "again", again }, { "contour", .5f }, { "cutoff", 100 }, { "decay", .15f }, { "sustain", 0 }, { "follow", 0 }, { "unwell", 0 } }, { { 0, 3, 48 }, { 1.5, 3, 55 } }, 2); return rms(x, 1.52, 1.6) / rms(x, 1.4, 1.48); }; check(gain(1) > 2 * gain(0), "turnstile, a second key opens the one filter for the first as well, over without AGAIN", gain(1) / gain(0), "over 2"); }
    { const std::map<std::string, float> m = { { "unwell", 0 }, { "mix2", 0 }, { "mix3", 0 }, { "mix4", 0 }, { "cutoff", 20000 }, { "emphasis", 0 }, { "contour", 0 }, { "loud_sustain", 1 } }; const Wave x = chord("turnstile", m, { { 0, 2, 69 } }, 2); near("turnstile, A over middle C, Hz", loudest(x, .5, 1.9, 420, 460), 440, .0005, "in tune"); }
}
void vespers() {
    const std::map<std::string, float> dry = { { "ensemble", 0 }, { "tone", 16000 }, { "strings16", 0 }, { "strings4", 0 }, { "strings8", 1 }, { "attack", .002f } };
    { double off = 0; std::vector<double> a; for (int n : { 45, 57, 69, 81 }) a.push_back(loudest(chord("vespers", dry, { { 0, 2, n } }, 2), .5, 1.9, 440 * std::exp2((n - 69) / 12.) * .97, 440 * std::exp2((n - 69) / 12.) * 1.03)); for (int i = 1; i < 4; ++i) off = std::max(off, std::fabs(a[size_t(i)] / a[size_t(i - 1)] - 2)); check(off < 2e-4, "vespers, its octaves off two to one by at most", off, "0: one clock, halved"); }
    { const Wave x = chord("vespers", dry, { { 0, 2, 100 } }, 2); const double f = 440 * std::exp2(31 / 12.), d = folded(x, .3, 1.9, f, 15000); check(d < -50, "vespers, what folds back at E7, dB", d, "under -50"); }
    { std::vector<Key> all; for (int n = 36; n < 85; ++n) all.push_back({ 0, 2, n }); std::vector<float> s; const Wave x = chord("vespers", {}, all, 2, &s); check(s[1] == 0 || s[1] == 49, "vespers, forty-nine keys at once", s[1], "49"); check(peak(x, 0, 2) <= 1.41, "vespers, and its peak", peak(x, 0, 2), "1.4 at most"); }
    { std::vector<float> s; const double hz[] = { 200, 290, 425, 620, 905, 1300, 1900, 2800, 4100, 6000 }; int right = 0; for (int i = 0; i < 10; ++i) { chord("vespers", { { "through", .8f } }, { { 0, 9, 48 } }, 1, &s, [&](double t) { return .3f * float(std::sin(2 * PI * hz[i] * t)); }); int best = 0; for (int k = 0; k < 10; ++k) if (s[size_t(4 + k)] > s[size_t(4 + best)]) best = k; right += best == i; } check(right == 10, "vespers, a whistle in MIC at each band opens its own shutter most: right", right, "10"); }
    { const std::map<std::string, float> m = { { "strings16", 0 }, { "strings8", 0 }, { "strings4", 0 }, { "through", .8f } }; const double r = rms(chord("vespers", m, { { 0, 9, 48 } }, 1, nullptr, [](double) { return 0.f; }), .5, 1); check(r < 1e-3, "vespers, MIC silent: what is let through", r, "nothing"); }
}
} // namespace

int main(int argc, char** argv) {
    const char* only = argc > 1 ? argv[1] : "";
    const std::pair<const char*, void (*)()> all[] = { { "chips", chips }, { "silverfish", silverfish }, { "walnut", walnut }, { "quintet", quintet }, { "fieldcase", fieldcase }, { "orrery", orrery }, { "chandelier", chandelier }, { "promenade", promenade }, { "turnstile", turnstile }, { "vespers", vespers }, { "boom", boom }, { "club", club } };
    for (const auto& t : all) if (std::strstr(t.first, only)) t.second();
    std::printf(failures ? "%d FAILED\n" : "all as published\n", failures);
    return failures ? 1 : 0;
}
