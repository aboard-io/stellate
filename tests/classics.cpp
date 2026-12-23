// THE CLASSICS (docs/CLASSICS.md): each machine against the published figures for the one it is studied from.
//   build/classics [name]   only the checks whose name holds `name`. Each line has the figure measured and the one wanted.
#include "../src/stellate88/Unit.h"
#include "../src/stellate88/Analog.h"
#include "../src/stellate88/Drums.h"
#include "../src/stellate88/Model.h"
#include <algorithm>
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
double otaAt(double f, double w, double k, double room, double knee) { // its gain at f, a small sound
    analog::OtaFilter L; const double r = 2 * SR, g = std::tan(PI * w / r); double c = 0, s = 0; const int n = int(r * std::max(.25, 40 / f));
    for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / r, y = L.run(1e-3 * std::sin(t), g, k, room, knee, 0); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } }
    return 2 * std::hypot(c, s) / n / 1e-3;
}
void quintet() {
    using M = std::map<std::string, float>;
    double off = 0; for (double f : { 100., 500., 1000., 2000., 4000., 8000. }) { const double wa = std::tan(PI * f / (2 * SR)) / std::tan(PI * 1000 / (2 * SR)); off = std::max(off, std::fabs(db(otaAt(f, 1000, 0, 1.9, .9)) + 40 * std::log10(1 + wa * wa))); }
    check(off < .3, "quintet filter, worst error against four equal poles, dB", off, "0; 24 dB an octave");
    { double lo = 2, hi = 8; for (int i = 0; i < 14; ++i) { const double k = (lo + hi) / 2; analog::OtaFilter L; const double g = std::tan(PI * 1000 / (2 * SR)); double a = 0, b = 0; const int n = int(SR); for (int j = 0; j < 4 * n; ++j) { const double y = std::fabs(L.run(j == 0 ? .01 : 0, g, k, 1.9, .9, 0)); if (j >= n && j < 2 * n) a = std::max(a, y); if (j >= 3 * n) b = std::max(b, y); } (b > a * .98 && b > 1e-7 ? hi : lo) = k; }
      check(std::fabs(lo - 4) < .1, "quintet filter, the loop gain it sings at", lo, "4: four stages, 45 degrees each"); }
    check(std::fabs(db(otaAt(20, 1000, 4 * .98, 1.9, .9)) + 13.9) < .5, "quintet filter alone, the bottom it loses at the edge of singing, dB", db(otaAt(20, 1000, 4 * .98, 1.9, .9)), "-14: the chip's");
    const M sing = { { "mix_a", 0 }, { "mix_b", 0 }, { "env_amount", 0 }, { "cutoff", 440 }, { "follow", 2 }, { "resonance", 1 }, { "loud_sustain", 1 }, { "spread", 0 }, { "volume", 1 } };
    for (int old = 0; old < 2; ++old) { M s = sing; s["old"] = float(old); const double a = loudest(play("quintet", s, { { 0, 2, 261.63 } }, 2), 1, 2, 350, 560), b = loudest(play("quintet", s, { { 0, 2, 261.63 * 4 } }, 2), 1, 2, 1400, 2200); check(std::fabs(1200 * std::log2(a / 440)) < 90, old ? "quintet older filter sings at, Hz" : "quintet later filter sings at, Hz", a, "440"); check(std::fabs(std::log2(b / a) - 2) < .07, "quintet, two octaves of keys move it, octaves", std::log2(b / a), "2"); }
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
    for (float res : { 0.f, .5f, .9f }) for (int old = 0; old < 2; ++old) { M s = { { "resonance", res }, { "old", float(old) }, { "volume", 1 }, { "mix_a", 1 }, { "mix_b", 1 } }; const Wave y = play("quintet", s, { { 0, .5, 65.4 } }, .5); std::printf("     res %.1f old %d: peak %.3f rms %.3f\n", res, old, peak(y, 0, .5), rms(y, 0, .3)); }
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
void boom() {
    const char* const R = "the maker's table";
    { const Wave x = drum(DR_KICK808); near("boom kick, its pitch in the fourth cycle, Hz", cycle(x, 3), 53, .1, "48 to 58 in the paper, 56 in the table"); check(cycle(x, 0) > cycle(x, 12), "boom kick, its pitch falls as it dies, Hz", cycle(x, 0) - cycle(x, 12), "over 0"); near("boom kick, decay in the middle, ms", t20(x), 300, .15, R); }
    near("boom kick, shortest decay, ms", t20(drum(DR_KICK808, 0, .165)), 50, .3, R); near("boom kick, longest decay, ms", t20(drum(DR_KICK808, 0, 2.7)), 800, .15, R);
    { const Wave x = drum(DR_SNARE808); near("boom snare, decay, ms", t20(x), 60, .25, R); near("boom snare, its low resonator, Hz", loudest(x, 0, .1, 120, 260), 176, .05, "173, from the changed parts"); near("boom snare, its high resonator, Hz", loudest(x, 0, .1, 280, 420), 336, .05, "336, from the changed parts"); }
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
    { const Wave x = drum(DR_KICK909); const double want[] = { 155, 117, 88, 61, 50 }; double off = 0; for (int i = 0; i < 5; ++i) off = std::max(off, std::fabs(cycle(x, i) / want[i] - 1)); check(off < .16, "club kick, its first five cycles against the maker's trace, worst", off, "within .15, as well as the trace can be read");
      near("club kick, where it settles, Hz", cycle(x, 9), 52, .04, "49 to 55 on real ones"); near("club kick, held before it falls, s", [&] { double a = 0; while (rms(x, a, a + .02) > .7 * rms(x, .03, .05)) a += .001; return a; }(), .08, .4, "50 to 80 ms"); }
    { const Wave x = drum(DR_TOM909); near("club tom, second oscillator over the first", loudest(x, .08, .25, 155, 210) / loudest(x, .08, .25, 105, 140), 1.49, .04, "1.47 to 1.5"); }
    { const Wave x = drum(DR_RIM909); near("club rim, middle resonator, Hz", loudest(x, 0, .04, 400, 620), 495, .06, "from its parts"); near("club rim, length, ms", t20(x, .002), 15, .4, "15 to 18 on the trace"); }
    near("club closed hat, ms", t20(drum(DR_HAT909)), 80, .25, "80 on the trace"); check(t20(drum(DR_OPEN909)) > 300 && t20(drum(DR_OPEN909)) < 620, "club open hat, ms", t20(drum(DR_OPEN909)), "600 seen on the trace, so less to a tenth");
    { bool same = true; const Wave a = drum(DR_CRASH), b = drum(DR_CRASH); for (size_t i = 0; i < a.size(); ++i) same &= a[i] == b[i]; check(same, "club crash, the same twice", same, "1"); }
}
} // namespace

int main(int argc, char** argv) {
    const char* only = argc > 1 ? argv[1] : "";
    const std::pair<const char*, void (*)()> all[] = { { "silverfish", silverfish }, { "walnut", walnut }, { "quintet", quintet }, { "fieldcase", fieldcase }, { "boom", boom }, { "club", club } };
    for (const auto& t : all) if (std::strstr(t.first, only)) t.second();
    std::printf(failures ? "%d FAILED\n" : "all as published\n", failures);
    return failures ? 1 : 0;
}
