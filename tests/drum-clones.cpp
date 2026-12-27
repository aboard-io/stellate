// THE DRUM MACHINES OF docs/CLONES.md, each voice measured (src/stellate88/DrumsMore.cpp). A line says what was measured and what
// was wanted: "published" where a figure is, "ours" where none was found and the figure is only held so it does not drift.
//   build/drum_clones [name]   only the checks whose name holds `name`
#include "../src/stellate88/Drums.h"
#include "../src/stellate88/Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
using namespace s88;
namespace {
int failures = 0; const char* only = "";
constexpr double SR = 48000;
using Wave = std::vector<double>;
bool wanted(const std::string& n) { return n.find(only) != std::string::npos; }
void check(bool ok, const std::string& what, double got, const std::string& want) { if (!wanted(what)) return; std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want.c_str()); if (!ok) ++failures; }
void near(const std::string& what, double got, double want, double within, const char* from) { char b[96]; std::snprintf(b, sizeof b, "%.4g, %s", want, from); check(std::fabs(got / want - 1) <= within, what, got, b); }
struct Set { double accent = 0, decay = 1, tone = .5, snap = .5, tune = 1, bend = 0, grit = 0; uint32_t seed = 77; double clock = 1.5, before = -1e6, load = 0, sr = SR; };
Wave hit(int model, Set q = {}) {
    DrumParams p; p.model = model; p.sr = q.sr; p.accent = float(q.accent); p.decay = float(q.decay); p.tone = float(q.tone); p.snap = float(q.snap); p.tune = float(q.tune); p.bend = float(q.bend); p.grit = float(q.grit);
    DrumState s; if (q.before > -1e5) s.start(q.seed, q.before); s.start(q.seed, q.clock); s.load = float(q.load); Wave x; while (!s.done && x.size() < size_t(8 * q.sr)) x.push_back(drumSample(s, p, 0)); return x;
}
double rms(const Wave& x, double a, double b) { double m = 0; size_t n = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i, ++n) m += x[i] * x[i]; return std::sqrt(m / double(std::max<size_t>(1, n))); }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-12); }
double tone(const Wave& x, double a, double b, double hz) { double c = 0, s = 0, w = 0; const size_t i0 = size_t(a * SR), i1 = std::min(x.size(), size_t(b * SR)); if (i1 <= i0) return 0; const double n = double(i1 - i0); for (size_t i = i0; i < i1; ++i) { const double p = double(i - i0) / n, h = .42 - .5 * std::cos(2 * PI * p) + .08 * std::cos(4 * PI * p), t = 2 * PI * hz * double(i) / SR; c += x[i] * h * std::cos(t); s += x[i] * h * std::sin(t); w += h; } return 2 * std::hypot(c, s) / w; }
double loudest(const Wave& x, double a, double b, double lo, double hi) { double best = 0, at = lo; for (double f = lo; f < hi; f *= 1.004) { const double t = tone(x, a, b, f); if (t > best) { best = t; at = f; } } return at; }
/** ms from its loudest until it is a tenth of it for good, over windows of W seconds */
double t20(const Wave& x, double w = .010) { std::vector<double> e; for (double a = 0; a < double(x.size()) / SR; a += w / 4) e.push_back(rms(x, a, a + w)); const size_t top = size_t(std::max_element(e.begin(), e.end()) - e.begin()); size_t last = top; for (size_t i = top; i < e.size(); ++i) if (e[i] > e[top] / 10) last = i; return double(last - top) * w / 4 * 1000; }
double share(const Wave& x, double lo, double hi) { double in = 0, all = 0; const double b = std::min(.12, double(x.size()) / SR); for (double f = 40; f < 23500; f += 45) { const double t = tone(x, 0, b, f); all += t * t; if (f >= lo && f < hi) in += t * t; } return in / all; }
double middle(const Wave& x, double a = 0, double b = .12) { double m = 0, all = 0; for (double f = 40; f < 23500; f += 45) { const double t = tone(x, a, std::min(b, double(x.size()) / SR), f); m += f * t * t; all += t * t; } return m / all; }
double apart(const Wave& a, const Wave& b) { double d = 0, e = 0; for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) { d += (a[i] - b[i]) * (a[i] - b[i]); e += a[i] * a[i]; } return std::sqrt(d / e); }
const char* const P = "published", * const O = "ours";

void mayfly() {
    { const Wave x = hit(DR_FLY_KICK); near("mayfly kick, its low resonator, Hz", loudest(x, .02, .2, 45, 90), 60, .06, P); near("mayfly kick, its decay, ms (Q 7 at 60 Hz)", t20(x), 86, .25, P); near("mayfly kick, its high resonator, Hz", loudest([] { Wave a = hit(DR_FLY_KICK, { .tone = 1 }), b = hit(DR_FLY_KICK, { .tone = 0 }); for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) a[i] -= b[i]; return a; }(), 0, .05, 90, 200), 130, .1, P); }
    { const Wave a = hit(DR_FLY_KICK), b = hit(DR_FLY_KICK, { .decay = 2.6 }); near("mayfly kick, longest, ms", t20(b), 224, .3, O); (void)a; }
    near("mayfly snare, its body, Hz", loudest(hit(DR_FLY_SNARE, { .snap = 0 }), 0, .08, 140, 280), 205, .06, O); near("mayfly snare, ms", t20(hit(DR_FLY_SNARE)), 58, .3, O);
    near("mayfly tom, Hz", loudest(hit(DR_FLY_TOM, { .snap = 0 }), .04, .15, 110, 210), 165, .06, O); near("mayfly tom, ms", t20(hit(DR_FLY_TOM)), 125, .3, O);
    { const double f[6] = { 245, 306, 365, 415, 437, 619 }; double worst = 1e9; const Wave x = hit(DR_FLY_CYMBAL, { .decay = 4 }); // each of the six at a harmonic of its own that no other has near
      for (double q : f) { double best = 0; for (int k = 5; k < 37; ++k) { const double h = q * k; if (h < 2600 || h > 9000) continue; double off = 1e9; for (double r : f) if (r != q) off = std::min(off, std::fabs(h / r - std::round(h / r)) * r); if (off < 16) continue; best = std::max(best, db(tone(x, 0, .8, h) / (.5 * (tone(x, 0, .8, h - 11) + tone(x, 0, .8, h + 11))))); } worst = std::min(worst, best); }
      check(worst > 10, "mayfly cymbal, the six squares at 245 306 365 415 437 619 Hz, the least one over what is beside it, dB", worst, "over 10, published"); }
    { const double m = middle(hit(DR_FLY_CYMBAL), .05, .4); check(m < 7600, "mayfly cymbal, the middle of its spectrum as it rings, Hz", m, "under 7600: it was harsh"); }
    near("mayfly closed hat, ms", t20(hit(DR_FLY_CLOSED)), 45, .25, O); near("mayfly open hat, ms", t20(hit(DR_FLY_OPEN)), 300, .25, O); near("mayfly cymbal, ms", t20(hit(DR_FLY_CYMBAL)), 600, .3, O);
    check(share(hit(DR_FLY_CLOSED), 5000, 23000) > .85, "mayfly closed hat, its share over 5 kHz", share(hit(DR_FLY_CLOSED), 5000, 23000), "over .85");
}
void sideboard() {
    near("sideboard kick, Hz", loudest(hit(DR_SB_KICK), .02, .2, 45, 100), 64, .06, O); near("sideboard kick, ms", t20(hit(DR_SB_KICK)), 125, .3, O);
    near("sideboard snare, its body, Hz", loudest(hit(DR_SB_SNARE, { .snap = 0 }), 0, .08, 160, 300), 225, .06, O); near("sideboard rim, Hz", loudest(hit(DR_SB_RIM), 0, .03, 1200, 2300), 1720, .06, O);
    near("sideboard claves, Hz", loudest(hit(DR_SB_CLAVES), 0, .06, 1800, 3000), 2350, .03, O); near("sideboard claves, ms", t20(hit(DR_SB_CLAVES), .004), 30, .3, O);
    near("sideboard high bongo, Hz", loudest(hit(DR_SB_BONGO, { .snap = 0, .tune = 1.5 }), .01, .08, 450, 750), 600, .06, O); near("sideboard low conga, Hz", loudest(hit(DR_SB_BONGO, { .snap = 0, .tune = .5 }), .02, .15, 150, 260), 200, .06, O);
    near("sideboard cymbal, ms", t20(hit(DR_SB_CYMBAL)), 280, .3, O); near("sideboard maracas, ms", t20(hit(DR_SB_MARACAS), .004), 36, .4, O);
    { const Wave x = hit(DR_SB_GUIRO); int n = 0; double hold = 0; for (size_t i = 0; i < x.size(); ++i) { const double v = std::fabs(x[i]); if (v > .22 && double(i) / SR - hold > .006) { ++n; hold = double(i) / SR; } } check(n >= 12 && n <= 22, "sideboard guiro, notches heard in one scrape", n, "12 to 22, ours"); }
}
void jacquard() {
    near("jacquard kick, Hz", loudest(hit(DR_JQ_KICK), .03, .2, 40, 110), 56, .06, O); near("jacquard tom, Hz", loudest(hit(DR_JQ_TOM), .03, .16, 120, 240), 172, .06, O); near("jacquard bell, Hz", loudest(hit(DR_JQ_BELL), 0, .3, 600, 1000), 815, .03, O);
    { const Wave a = hit(DR_JQ_KICK, { .accent = 1, .snap = 0, .bend = 1 }); const double up = loudest(a, 0, .05, 50, 200), late = loudest(a, .12, .3, 50, 200); check(up > late * 1.25, "jacquard kick, a coil driven full: how much sharper it starts than it ends", up / late, "over 1.25"); }
    near("jacquard cymbal, ms", t20(hit(DR_JQ_CYMBAL)), 420, .3, O);
}
void glass() {
    // its images: a tone in the memory at f is heard again at the clock less f. Heard in the bell, an octave down, whose partials are known
    { const Wave x = hit(DR_LG_BELL, { .tune = .5 }); const double r = db(tone(x, 0, .3, 14000 - 281.5) / tone(x, 0, .3, 281.5)), want = db(281.5 / (14000 - 281.5)); check(std::fabs(r - want) < 2.5, "glass bell an octave down, the image of its low partial, dB under it", r, (std::to_string(want) + ", what holding each step makes").c_str()); }
    near("glass bell, low partial, Hz", loudest(hit(DR_LG_BELL), 0, .3, 480, 700), 563, .01, O); near("glass bell, its pitch by the clock: an octave down", loudest(hit(DR_LG_BELL, { .tune = .5 }), 0, .3, 240, 350), 281.5, .01, "half the clock");
    near("glass kick, Hz", loudest(hit(DR_LG_KICK), .08, .28, 40, 90), 54, .08, O); near("glass kick, ms", t20(hit(DR_LG_KICK)), 180, .3, O); near("glass snare, ms", t20(hit(DR_LG_SNARE)), 85, .35, O);
    near("glass closed hat, ms: its amplifier alone", t20(hit(DR_LG_CLOSED)), 50, .3, O); near("glass open hat, ms", t20(hit(DR_LG_OPEN)), 340, .25, O);
    check(apart(hit(DR_LG_SNARE), hit(DR_LG_SNARE, { .seed = 991, .clock = 7.125 })) == 0, "glass snare, struck twice: how far apart", apart(hit(DR_LG_SNARE), hit(DR_LG_SNARE, { .seed = 991, .clock = 7.125 })), "0: a memory repeats itself");
    check(apart(hit(DR_LG_CLOSED), hit(DR_LG_CLOSED, { .clock = 1.6237 })) > .3, "glass closed hat, struck twice: how far apart", apart(hit(DR_LG_CLOSED), hit(DR_LG_CLOSED, { .clock = 1.6237 })), "published: its loop never stops, so no two are alike");
    { const Wave a = hit(DR_LG_CONGA, { .tone = 1 }), b = hit(DR_LG_CONGA, { .tone = 1, .grit = 1 }); check(apart(a, b) > .02, "glass conga, fewer bits, how far from all of them", apart(a, b), "over .02"); }
}
void cascade() {
    near("cascade kick, unbent, Hz", loudest(hit(DR_CS_KICK, { .snap = 0 }), .03, .3, 35, 90), 50, .03, O); near("cascade tom, unbent, Hz", loudest(hit(DR_CS_TOM, { .snap = 0 }), .03, .3, 70, 160), 104, .03, O);
    { const Wave x = hit(DR_CS_TOM, { .snap = 0, .bend = .6 }); const double a = loudest(x, 0, .03, 80, 420), b = loudest(x, .25, .6, 80, 420); check(a > 1.7 * b, "cascade tom, bent: how far it falls", a / b, "over 1.7"); }
    { const Wave x = hit(DR_CS_TOM, { .snap = 0 }); const double r = tone(x, .02, .3, 312) / tone(x, .02, .3, 104); near("cascade tom, a triangle: its third harmonic over its first", r, 1 / 9., .06, "a triangle's"); }
    { const Wave x = hit(DR_CS_SNARE, { .tone = .79, .snap = .68 }); const double r = db(share(x, 3000, 10000) / share(x, 100, 10000)); check(r > -15, "cascade snare, how much of it is above 3 kHz, dB", r, "over -15, ours: a snare of wires, not of felt"); }
    { const Wave x = hit(DR_CS_TOM, { .tone = .35, .snap = 1 }); const double r = db(share(x, 1400, 2000) / share(x, 350, 700)); check(r < -18, "cascade tom, its noise through the 24 dB filter: two octaves up, dB", r, "under -18, published: a four-pole low-pass"); }
    near("cascade kick, ms", t20(hit(DR_CS_KICK)), 250, .3, O); near("cascade cymbal, ms", t20(hit(DR_CS_CYMBAL)), 800, .3, O);
}
void all() {
    const char* const N[] = { "mayfly", "sideboard", "jacquard", "glass", "cascade" }; const int from[] = { DR_FLY_KICK, DR_SB_KICK, DR_JQ_KICK, DR_LG_KICK, DR_CS_KICK, DR_COUNT };
    for (int g = 0; g < 5; ++g) {
        double low = 1e9, high = 0, same = 1e9, first = 0, sharp = 1e9, soon = 1e9, sag = 1e9, rate = 0;
        for (int m = from[g]; m < from[g + 1]; ++m) {
            const Wave x = hit(m); double pk = 0; for (double v : x) pk = std::max(pk, std::fabs(v)); low = std::min(low, pk); high = std::max(high, pk); first = std::max(first, std::fabs(x[0]));
            for (double a : { 0., 1. }) for (double t : { 0., 1. }) for (double d : { .17, 2.6 }) for (double u : { .5, 2. }) { const Wave y = hit(m, { .accent = a, .decay = d, .tone = t, .snap = t, .tune = u, .bend = a, .grit = t }); for (double v : y) if (!(std::fabs(v) < 3.5)) { check(false, std::string(N[g]) + " at its knobs' ends, model " + std::to_string(m), v, "under 3.5"); break; } check(y.size() < size_t(8 * SR), std::string(N[g]) + " comes to an end, model " + std::to_string(m), double(y.size()) / SR, "under 8 s"); }
            if (g != 3) { same = std::min(same, apart(x, hit(m, { .seed = 4242, .clock = 2.25 }))); soon = std::min(soon, db(rms(x, 0, .05) / rms(hit(m, { .before = 1.48 }), 0, .05))); sag = std::min(sag, db(rms(x, 0, .05) / rms(hit(m, { .load = 1 }), 0, .05))); }
            const Wave h = hit(m, { .sr = 96000 }); double e = 0, k = 0; for (double v : h) e += v * v; for (double v : x) k += v * v; rate = std::max(rate, std::fabs(db(std::sqrt(e / 2 / k)))); // (as loud at 96 kHz)
        }
        const std::string n = N[g]; check(low > .75 && high < 1.35, n + ", its voices' peaks: the least", low, "0.75 to 1.35, ours"); check(first < .25, n + ", its first sample, the most", first, "under .25: no edge but the trigger's"); check(rate < 3.4, n + ", at 96 kHz, the most any voice differs, dB", rate, "under 3.4: a hiss there goes on above hearing");
        if (g != 3) { check(same > .01, n + ", two hits of a voice, how far apart, the least", same, "over .01"); check(soon > .8, n + ", struck again after 20 ms: softer by, dB", soon, "over .8"); check(sag > .4, n + ", struck with others: softer by, dB", sag, "over .4"); }
        (void)sharp;
    }
    // an accent is brighter as well as louder, where the machine was analogue; only louder where it was not
    for (int m : { int(DR_FLY_KICK), int(DR_FLY_TOM), int(DR_CS_TOM), int(DR_CS_KICK), int(DR_JQ_KICK) }) { const Wave a = hit(m, { .bend = .3 }), b = hit(m, { .accent = 1, .bend = .3 }); double d = 0, e = 0; const double k = rms(b, 0, .1) / rms(a, 0, .1); for (size_t i = 0; i < size_t(.1 * SR) && i < std::min(a.size(), b.size()); ++i) { d += std::pow(b[i] / k - a[i], 2); e += a[i] * a[i]; } check(std::sqrt(d / e) > .08 && db(k) > 3, "accent, model " + std::to_string(m) + ": what is changed besides its level", std::sqrt(d / e), "over .08"); }
    { const Wave a = hit(DR_LG_STICK), b = hit(DR_LG_STICK, { .accent = .2 }); check(std::fabs(middle(a) / middle(b) - 1) < .05, "accent, glass stick: its middle frequency against without", middle(b) / middle(a), "1: only louder"); }
}
} // namespace
int main(int argc, char** argv) { only = argc > 1 ? argv[1] : ""; mayfly(); sideboard(); jacquard(); glass(); cascade(); all(); std::printf(failures ? "%d FAILED\n" : "all as wanted\n", failures); return failures ? 1 : 0; }
