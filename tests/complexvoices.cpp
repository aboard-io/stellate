// THE FOUR COMPLEX VOICES (docs/COMPLEX-VOICES.md): in tune, clean, without a click, bounded, and what each costs.
//   build/complexvoices [name | tune | alias | click | fuzz | cost | truth]    only the checks whose name holds it
//   build/complexvoices tune 96000       the tuning at another rate
//   build/complexvoices play bellwether out.wav note=48 secs=4 cross=0.5 ...   one note of one, to hear
#include "../src/stellate88/Unit.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstring>
#include <map>
#include <string>
#include <vector>

using namespace s88;
namespace {
using Set = std::map<std::string, double>; using Wave = std::vector<double>;
constexpr double PI = 3.14159265358979323846; const char* const ALL[4] = { "bellwether", "roundelay", "brigade", "spindrift" };
int failures = 0; std::string only;
void check(bool ok, const std::string& what, double got, const std::string& want) { std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want.c_str()); if (!ok) ++failures; }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-15); }
double hzOf(double key) { return 440 * std::pow(2, (key - 69) / 12); }

struct Player {
    const unit::Decl* d; std::unique_ptr<unit::Unit> u; std::vector<float> in; float out[unit::maxOut] = {}; double sr, hz = 440, beat = 0; bool held = false; float vel = .8f;
    Player(const char* name, const Set& set, double rate = 48000) : d(unit::find(name)), sr(rate) {
        std::string why; u = d->make(*d, Json(), rate, &why); for (const auto& i : d->in) in.push_back(set.count(i.name) ? float(set.at(i.name)) : i.def);
        for (const auto& q : set) if (d->findIn(q.first) < 0 && q.first != "note" && q.first != "secs" && q.first != "vel" && q.first != "off") { std::printf("FAIL %s has no %s\n", name, q.first.c_str()); ++failures; }
    }
    void on(double f, float v = .8f, uint32_t seed = 1, bool slur = false) { hz = f; vel = v; held = true; unit::NoteOn n; n.hz = f; n.vel = v; n.seed = seed; n.slur = slur; n.key = int(std::lround(69 + 12 * std::log2(f / 440))); u->start(n); }
    void run(int samples, Wave& x, int which = 0, Wave* y = nullptr) {
        for (int i = 0; i < samples; i += 16) {
            unit::Block b; b.in = in.data(); b.hz = hz; b.vel = vel; b.held = held; b.n = 16; b.song.beat = beat; b.song.step = 2 / sr; b.song.time = beat / 2; beat += 16 * b.song.step; u->control(b);
            for (int k = 0; k < 16; ++k) { u->end(in.data(), out); x.push_back(out[which]); if (y) y->push_back(out[which + 1]); }
        }
    }
};
Wave note(const char* name, const Set& s, double hz, double secs, double sr = 48000, int which = 0, float vel = .8f) { Player p(name, s, sr); Wave x; p.on(hz, vel); p.run(int(secs * sr), x, which); return x; }

// the spectrum of N samples from A, in amplitude, through a window whose skirts are 110 dB down
std::vector<double> spectrum(const Wave& x, size_t a, size_t N) {
    std::vector<std::complex<double>> z(N); double w = 0;
    for (size_t i = 0; i < N; ++i) { const double p = 2 * PI * double(i) / double(N), h = .35875 - .48829 * std::cos(p) + .14128 * std::cos(2 * p) - .01168 * std::cos(3 * p); z[i] = a + i < x.size() ? x[a + i] * h : 0; w += h; }
    for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(z[i], z[j]); }
    for (size_t len = 2; len <= N; len <<= 1) { const std::complex<double> s = std::polar(1., -2 * PI / double(len)); std::vector<std::complex<double>> t(len / 2); for (size_t k = 0; k < len / 2; ++k) t[k] = std::polar(1., -2 * PI * double(k) / double(len)); (void)s; for (size_t i = 0; i < N; i += len) for (size_t k = 0; k < len / 2; ++k) { const auto u = z[i + k], v = z[i + k + len / 2] * t[k]; z[i + k] = u + v; z[i + k + len / 2] = u - v; } }
    std::vector<double> m(N / 2); for (size_t i = 0; i < N / 2; ++i) m[i] = 2 * std::abs(z[i]) / w; return m;
}
// where the partial near HZ is, to a hundredth of a cent or so
double near_(const std::vector<double>& m, double hz, double sr, double cents = 60) {
    const double N = double(m.size()) * 2, lo = hz * std::pow(2, -cents / 1200) * N / sr, hi = hz * std::pow(2, cents / 1200) * N / sr; size_t at = size_t(std::max(1., std::floor(lo)));
    for (size_t i = at; double(i) <= hi + 1 && i + 1 < m.size(); ++i) if (m[i] > m[at]) at = i;
    const double a = std::log(m[at - 1] + 1e-15), b = std::log(m[at] + 1e-15), c = std::log(m[at + 1] + 1e-15); return (double(at) + .5 * (a - c) / (a - 2 * b + c)) * sr / N;
}
// everything that is not on a partial of HZ, under TOP, against everything that is
double strays(const std::vector<double>& m, double hz, double sr, double top) {
    const double bin = sr / (double(m.size()) * 2); double on = 0, off = 0;
    for (size_t i = size_t(20 / bin); double(i) * bin < top; ++i) { const double f = double(i) * bin, r = std::round(f / hz); (std::fabs(f - r * hz) < 5 * bin && r > 0 ? on : off) += m[i] * m[i]; } return 10 * std::log10((off + 1e-30) / (on + 1e-30));
}
double rms(const Wave& x, size_t a, size_t b) { double e = 0; for (size_t i = a; i < b && i < x.size(); ++i) e += x[i] * x[i]; return std::sqrt(e / double(std::max<size_t>(1, b - a))); }
double peak(const Wave& x) { double m = 0; for (double v : x) m = std::max(m, std::fabs(v)); return m; }
bool wants(const std::string& what) { return only.empty() || what.find(only) != std::string::npos; }

struct Case { const char* unit; const char* what; Set set; };
const Set STILL = { { "loose", 0 }, { "beat", 0 } };
std::vector<Case> tuned() { return {
    { "bellwether", "west", { { "cross", 0 }, { "loose", 0 }, { "beat", 0 }, { "sustain", 1 }, { "timbre", .5 }, { "west", .5 } } }, { "bellwether", "both", { { "cross", .5 }, { "loose", 0 }, { "beat", 0 }, { "sustain", 1 }, { "west", .5 }, { "index", .5 } } }, { "bellwether", "bell", { { "cross", 1 }, { "sustain", 1 }, { "index", .6 }, { "ratio", 3 }, { "feedback", .5 } } },
    { "roundelay", "chord, moved all round", { { "step2", 0 }, { "step3", 12 }, { "spread", 0 }, { "sustain", 1 }, { "mod12", .5 }, { "mod23", .5 }, { "mod31", .4 }, { "fold31", .5 } } }, { "roundelay", "rung", { { "step2", 12 }, { "step3", 0 }, { "spread", 0 }, { "sustain", 1 }, { "ring12", 1 }, { "gate23", 1 } } },
    { "brigade", "struck", { { "ring", 30 }, { "sway", 0 }, { "breath", 0 } } }, { "brigade", "bowed, with the compander", { { "bow", .6 }, { "sway", 0 }, { "breath", 1 } } }, { "brigade", "turned over", { { "over", 1 }, { "ring", 30 }, { "sway", 0 } } }, { "brigade", "few pails, leaking", { { "pails", .1 }, { "leak", .6 }, { "ring", 30 }, { "sway", 0 } } },
    { "spindrift", "struck", { { "breath", 0 }, { "strike", 1 }, { "ring", 30 }, { "mix", 0 } } }, { "spindrift", "pulsed", { { "breath", 0 }, { "pulse", .7 }, { "ring", 2 }, { "mix", 0 }, { "sustain", 1 } } }, { "spindrift", "stiff", { { "breath", 0 }, { "strike", 1 }, { "ring", 30 }, { "stiff", .7 }, { "mix", 0 } } }, { "spindrift", "gripped, each moving the other", { { "breath", .3 }, { "grip", .7 }, { "ring", 4 }, { "meet", .5 }, { "answer", .5 }, { "sustain", 1 }, { "mix", 0 } } }, { "spindrift", "odd", { { "breath", 0 }, { "strike", 1 }, { "odd", 1 }, { "ring", 30 }, { "mix", 0 } } },
}; }
void tuning(double sr) {
    for (const Case& c : tuned()) {
        const std::string what = std::string(c.unit) + " tune " + c.what; if (!wants(what)) continue; double worst = 0, at = 0; std::string row;
        for (int key = 24; key <= 96; key += 6) { const double f = hzOf(key); const Wave x = note(c.unit, c.set, f, 2.2, sr, std::string(c.unit) == "brigade" || std::string(c.unit) == "spindrift" ? 2 : 0); const double got = near_(spectrum(x, size_t(.4 * sr), sr > 50000 ? 131072 : 65536), f, sr), off = 1200 * std::log2(got / f); char b[32]; std::snprintf(b, sizeof b, " %.1f", off); row += b; if (std::fabs(off) > std::fabs(worst)) { worst = off; at = key; } }
        const double most = std::string(c.what).find("moving the other") != std::string::npos ? 9 : 5; // (a comb whose length swings with its own sound is pulled a little)
        check(std::fabs(worst) < most, what + ", six octaves at " + std::to_string(int(sr)) + ", worst in cents (key " + std::to_string(int(at)) + ")", worst, "within " + std::to_string(int(most)) + ":" + row);
    }
}
void aliases() {
    const std::vector<Case> l = {
        { "bellwether", "folded deep, bent", { { "cross", 0 }, { "loose", 0 }, { "beat", 0 }, { "sustain", 1 }, { "timbre", 1 }, { "west", .6 }, { "symmetry", .5 }, { "touch", 0 } } },
        { "bellwether", "both kinds", { { "cross", .5 }, { "loose", 0 }, { "beat", 0 }, { "sustain", 1 }, { "timbre", .8 }, { "west", .7 }, { "index", .8 }, { "rest", 1 }, { "west_ratio", 2 }, { "ratio", 3 }, { "touch", 0 } } },
        { "bellwether", "bell, full index", { { "cross", 1 }, { "sustain", 1 }, { "index", 1 }, { "rest", 1 }, { "ratio", 7 }, { "touch", 0 } } },
        { "roundelay", "folded and sent round", { { "step2", 0 }, { "step3", 12 }, { "spread", 0 }, { "sustain", 1 }, { "mod12", .7 }, { "mod23", .7 }, { "fold23", .5 }, { "fold1", .7 }, { "fold2", .7 }, { "fold3", .7 }, { "touch", 0 }, { "ring12", .5 }, { "gate23", .5 } } },
        { "brigade", "many pails", { { "bow", .5 }, { "pails", .8 }, { "sway", 0 }, { "hiss", 0 }, { "second", 0 } } },
        { "brigade", "few pails", { { "bow", .5 }, { "pails", .1 }, { "sway", 0 }, { "hiss", 0 }, { "second", 0 } } },
        { "spindrift", "pulses", { { "breath", 0 }, { "pulse", 1 }, { "strike", 0 }, { "ring", .3 }, { "ring2", .3 }, { "top", 1 }, { "sustain", 1 }, { "touch", 0 } } },
    };
    for (const Case& c : l) {
        const std::string what = std::string(c.unit) + " alias " + c.what; if (!wants(what)) continue; std::string row; double worst = -300, at = 0;
        for (int key = 24; key <= 108; key += 7) { const double f = hzOf(key); Player p(c.unit, c.set); Wave x; p.on(f, 1); p.run(48000, x); x.clear(); p.run(65536, x); const auto m = spectrum(x, 0, 65536); const double s = strays(m, near_(m, f, 48000), 48000, 18000); char b[32]; std::snprintf(b, sizeof b, " %.0f", s); row += b; if (s > worst) { worst = s; at = key; } }
        check(worst < -45, what + ", all that is off the partials, dB, worst (key " + std::to_string(int(at)) + ")", worst, "under -45. C1 to C8 by fifths:" + row);
    }
}
// the loudest thing over 9 kHz in a millisecond, while a setting is put from one end to the other in one step, against the same with it at rest at either end
Wave edges(const Wave& x) { Wave y(x.size()); double s[6] = {}; const double g = std::tan(PI * 9000 / 48000), G = g / (1 + g); for (size_t i = 0; i < x.size(); ++i) { double v = x[i]; for (double& q : s) { const double d = (v - q) * G, lp = d + q; q = lp + d; v -= lp; } y[i] = v; } return y; }
double sharpest(const Wave& e, size_t a, size_t b) { double m = 0; for (size_t i = a; i + 48 < b && i + 48 < e.size(); i += 24) m = std::max(m, rms(e, i, i + 48)); return m; }
void clicks() {
    const Set plain[4] = { { { "sustain", 1 }, { "cross", .5 } }, { { "sustain", 1 }, { "mod12", .3 } }, { { "bow", .5 }, { "hiss", 0 } }, { { "breath", 0 }, { "pulse", .3 }, { "grip", .4 }, { "sustain", 1 }, { "colour", .3 } } };
    for (int u = 0; u < 4; ++u) {
        const unit::Decl* d = unit::find(ALL[u]); if (!wants(std::string(ALL[u]) + " click")) continue; double worst = 0; std::string who;
        for (size_t i = 0; i < d->in.size(); ++i) for (int way = 0; way < 2; ++way) {
            const std::string n = d->in[i].name; if (n == "in" || n == "fm_in") continue; const float lo = d->in[i].lo, hi = d->in[i].hi; Set s = plain[u]; s[n] = way ? hi : lo; Player p(ALL[u], s); Wave x; p.on(196); p.run(48000, x); p.in[i] = way ? lo : hi; p.run(48000, x);
            const Wave e = edges(x); const double rest = std::max(sharpest(e, 38000, 47900), sharpest(e, 72000, 95900)), now = sharpest(e, 47950, 60000), loud = std::max(.02, rms(x, 24000, 95000)), over = now > rest * 1.5 ? now / loud : 0; if (over > worst) { worst = over; who = n; }
        }
        { Player p(ALL[u], plain[u]); Wave x; p.on(196); p.run(48000, x); p.on(784, .8f, 2, true); p.run(24000, x); p.on(98, 1, 3, true); p.run(48000, x); const Wave e = edges(x); const double rest = std::max({ sharpest(e, 38000, 47900), sharpest(e, 60000, 71900), sharpest(e, 100000, 119900) }), loud = rms(x, 24000, 95000); for (size_t at : { size_t(47950), size_t(71950) }) { const double now = sharpest(e, at, at + 9000), over = now > rest * 1.5 ? now / loud : 0; if (over > worst) { worst = over; who = "from one key to another"; } } }
        check(db(worst) < -36, std::string(ALL[u]) + " click, the sharpest edge as any one setting jumps from end to end, dB under the sound (" + who + ")", db(worst), "under -36");
    }
}
void fuzz() {
    uint32_t r = 99; auto part = [&] { r = r * 1664525u + 1013904223u; return double(r >> 8) / 16777216.; };
    for (const char* name : ALL) {
        if (!wants(std::string(name) + " fuzz")) continue; const unit::Decl* d = unit::find(name); double most = 0; bool sound = true, ends = true;
        for (int go = 0; go < 60; ++go) {
            Player p(name, {}, go % 3 == 0 ? 44100 : go % 3 == 1 ? 48000 : 96000); Wave x; auto throwAll = [&] { for (size_t i = 0; i < d->in.size(); ++i) if (part() < .7) p.in[i] = unit::fromNorm(d->in[i], float(part() < .2 ? std::round(part()) : part())); }; throwAll();
            for (int n = 0; n < 8; ++n) { p.on(hzOf(12 + 108 * part()), float(part()), uint32_t(go * 9 + n), part() < .3); p.run(2400, x); throwAll(); p.held = part() < .5; p.run(2400, x); }
            for (double v : x) { if (!std::isfinite(v)) sound = false; most = std::max(most, std::fabs(v)); }
            p.held = false; for (size_t i = 0; i < d->in.size(); ++i) { const std::string q = d->in[i].name; if (q == "release") p.in[i] = .05f; if (q == "after") p.in[i] = .125f; if (q == "in" || q == "fm_in") p.in[i] = 0; } p.run(int(4 * p.sr), x); if (!p.u->done()) { ends = false; std::printf("     %s run %d does not end:", name, go); for (size_t i = 0; i < d->in.size(); ++i) std::printf(" %s=%.3g", d->in[i].name, p.in[i]); std::printf(" rate=%g hz=%g\n", p.sr, p.hz); }
        }
        check(sound && ends && most < 4, std::string(name) + " fuzz, sixty runs of chance settings: finite, over four seconds after the key, and never louder than", most, "4");
    }
}
void cost() {
    for (const char* name : ALL) { if (!wants(std::string(name) + " cost")) continue; double most = 0; for (int key : { 36, 60, 84 }) { const Set held = unit::find(name)->findIn("sustain") >= 0 ? Set{ { "sustain", 1 } } : Set{}; Player p(name, held); Wave x; x.reserve(480000); p.on(hzOf(key)); const auto t = std::chrono::steady_clock::now(); p.run(240000, x); most = std::max(most, std::chrono::duration<double>(std::chrono::steady_clock::now() - t).count() / 5); }
        std::printf("     %s cost: %.2f%% of a core, one voice, the dearest of three keys\n", name, 100 * most); }
}
// what the documents say one hears
void truth() {
    if (wants("bellwether truth")) { // two hands of one length: a quarter turn apart they are 1.414 as long as one, together twice, against each other nothing
        const double hands[5] = { 0, .25, .5, .75, 1 }; double first[5];
        for (int i = 0; i < 5; ++i) { const Wave x = note("bellwether", { { "cross", .5 }, { "timbre", 0 }, { "symmetry", 0 }, { "loose", 0 }, { "beat", 0 }, { "hand", hands[i] }, { "touch", 0 }, { "sustain", 1 }, { "rest", 1 }, { "attack", .001 }, { "west", std::sqrt(1.0 / 9) }, { "index", std::sqrt(1.0 / 14) }, { "west_ratio", 5 }, { "ratio", 5 } }, 200, 2); const auto m = spectrum(x, 24000, 65536); const double one = m[size_t(std::lround(1200 * 65536 / 48000.))], none = m[size_t(std::lround(200 * 65536 / 48000.))]; first[i] = one / (none + 1e-12); }
        const double I = std::sqrt(.5); auto want = [](double z) {
#ifdef __cpp_lib_math_special_functions
            return std::cyl_bessel_j(1, z) / std::cyl_bessel_j(0, z);
#else
            return ::j1(z) / ::j0(z);
#endif
        };
        check(std::fabs(first[0] / want(2 * I) - 1) < .12, "bellwether truth, hands together: first partial of the pair over the note", first[0], std::to_string(want(2 * I)) + ", J1/J0 of the two added"); check(first[2] < .03, "bellwether truth, hands against each other", first[2], "0: they cancel"); check(std::fabs(first[1] / want(std::sqrt(2.) * I) - 1) < .12, "bellwether truth, a quarter turn apart", first[1], std::to_string(want(std::sqrt(2.) * I)) + ", as the corner of a square"); }
    if (wants("brigade truth")) { Player p("brigade", { { "pails", .2 } }); Wave x; p.on(220); p.run(4800, x); check(std::fabs(std::exp2(p.out[6] - p.out[5]) * 1000 / 220 - 1) < .35, "brigade truth, ticks of the clock in a period, over the pails", std::exp2(p.out[6] - p.out[5]) * 1000 / 220, "a little over 1: the filters have the rest of the period"); }
    if (wants("brigade truth")) { double least = 99; for (double key : { 31., 60., 84. }) for (double bow : { .3, .6, 1. }) for (double over : { 0., 1. }) { const Wave x = note("brigade", { { "bow", bow }, { "over", over }, { "sway", 0 } }, hzOf(key), 5); least = std::min(least, db(rms(x, 216000, 239000) / rms(x, 48000, 71000))); } check(least > -4, "brigade truth, bowed it does not die away: the fifth second over the second, dB, the worst of 18", least, "over -4"); }
    if (wants("roundelay truth")) { Player p("roundelay", { { "play", 2 }, { "after", 1 }, { "step2", 7 }, { "step3", 12 }, { "sustain", 1 }, { "round", 0 } }); Wave x; double on[3] = { -1, -1, -1 }; p.on(220); for (int i = 0; i < 3800; ++i) { p.run(16, x); if (i == 200) p.held = false; for (int k = 0; k < 3; ++k) if (on[k] < 0 && p.out[5 + k] > .05) on[k] = i * 16 / 24000.; } check(std::fabs(on[1] - on[0] - 1) < .02 && std::fabs(on[2] - on[0] - 2) < .02, "roundelay truth, a round a beat apart: when the third comes in, in beats", on[2] - on[0], "2"); }
    if (wants("spindrift truth")) for (int go = 0; go < 3; ++go) { const Set s = go == 0 ? Set{ { "ring", .25 }, { "breath", .8 }, { "sustain", 1 } } : go == 1 ? Set{ { "grip", .8 }, { "ring", 6 }, { "breath", .3 }, { "sustain", 1 } } : Set{ { "breath", 0 }, { "strike", 1 }, { "stiff", .5 }, { "ring", 8 }, { "second", 8.2 }, { "meet", .4 } }; const Wave x = note("spindrift", s, 220, 3); const auto m = spectrum(x, 24000, 65536); const double most = m[size_t(std::lround(near_(m, 220, 48000) * 65536 / 48000))]; double mid = 0; for (int k = 0; k < 40; ++k) mid += m[size_t((165 + .4 * k) * 65536 / 48000)]; check(db(most * 40 / mid) > 15, std::string("spindrift truth, ") + (go == 0 ? "breath" : go == 1 ? "glass" : "metal") + ": the note over what is between its partials, dB", db(most * 40 / mid), "over 15: there is a note in it"); }
}
int play(int n, char** v) {
    Set s; for (int i = 4; i < n; ++i) { const char* e = std::strchr(v[i], '='); if (e) s[std::string(v[i], size_t(e - v[i]))] = std::atof(e + 1); } const double secs = s.count("secs") ? s["secs"] : 4, key = s.count("note") ? s["note"] : 48, off = s.count("off") ? s["off"] : secs * .7;
    Player p(v[2], s); Wave L, R; const bool two = p.d->out[1].name == std::string("right"); p.on(hzOf(key), s.count("vel") ? float(s["vel"]) : .8f); p.run(int(off * 48000), L, 0, two ? &R : nullptr); p.held = false; p.run(int((secs - off) * 48000), L, 0, two ? &R : nullptr); if (!two) R = L;
    FILE* f = std::fopen(v[3], "wb"); if (!f) return 1; const uint32_t bytes = uint32_t(L.size() * 4); auto w32 = [&](uint32_t x) { std::fwrite(&x, 4, 1, f); }; auto w16 = [&](uint16_t x) { std::fwrite(&x, 2, 1, f); };
    std::fwrite("RIFF", 1, 4, f); w32(36 + bytes); std::fwrite("WAVEfmt ", 1, 8, f); w32(16); w16(1); w16(2); w32(48000); w32(192000); w16(4); w16(16); std::fwrite("data", 1, 4, f); w32(bytes); for (size_t i = 0; i < L.size(); ++i) for (double q : { L[i], R[i] }) w16(uint16_t(int16_t(std::clamp(q, -1., 1.) * 32767))); std::fclose(f); std::printf("%s: peak %.3f rms %.3f\n", v[3], peak(L), rms(L, 0, L.size())); return 0;
}
} // namespace
int main(int n, char** v) {
    if (n > 3 && !std::strcmp(v[1], "play")) return play(n, v);
    if (n > 1) only = v[1];
    const double rate = n > 2 ? std::atof(v[2]) : 48000; tuning(rate); if (rate != 48000) return failures != 0; if (only.empty()) { tuning(44100); tuning(96000); } aliases(); clicks(); fuzz(); truth(); cost();
    std::printf(failures ? "%d FAILED\n" : "all ok\n", failures); return failures != 0;
}
