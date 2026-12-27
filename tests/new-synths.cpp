// THE TWENTY THAT CAME TOGETHER (docs/CLONES.md, docs/COMPLEX-VOICES.md, docs/SEXTANT.md), held to what every instrument owes a player:
//   reset    played and then reset, it gives the same samples as one just made
//   clicks   a voice taken, or a setting that jumps under a held note, is no edge above 6 kHz that the sound does not have beside it
//   rates    at 44.1, 48 and 96 kHz it is as loud and as long
//   build/new_synths [name]   only the checks whose name holds `name`;   build/new_synths all   every setting's own figure too
#include "../src/stellate88/Unit.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/Drums.h"
#include "../src/stellate88/Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <map>
#include <memory>
#include <string>
#include <vector>
using namespace s88;
namespace {
int failures = 0; std::string only; bool all = false; using Wave = std::vector<float>; using Set = std::map<std::string, float>;
bool wanted(const std::string& n) { return only.empty() || n.find(only) != std::string::npos; }
void check(bool ok, const std::string& what, double got, const char* want) { std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want); if (!ok) ++failures; }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-12); }

/** a unit and whoever plays it: the clock, the keys that are down, the note it has */
struct Desk {
    const unit::Decl* d; double sr; std::unique_ptr<unit::Unit> u; std::vector<float> in; StruckNotes keys; double hz = 440, vel = 0; bool held = false; long long n = 0; Wave x; std::function<float(long long)> mic; // (what goes into its jack MIC)
    Desk(const char* name, double rate, const Set& set = {}) : d(unit::find(name)), sr(rate) { std::string why; u = d->make(*d, Json(), sr, &why); for (const auto& i : d->in) in.push_back(set.count(i.name) ? set.at(i.name) : i.def); }
    void turn(const std::string& name, float v) { const int i = d->findIn(name); if (i >= 0) in[size_t(i)] = v; }
    void down(int key, float v = .8f, bool slur = false) {
        unit::NoteOn o; o.key = key; o.hz = hz = 440 * std::pow(2., (key - 69) / 12.); o.vel = v; vel = v; o.slur = slur; held = true; o.seed = 9; keys.down[key >> 5] |= 1u << (key & 31); u->start(o);
    }
    void up(int key) { keys.down[key >> 5] &= ~(1u << (key & 31)); held = (keys.down[0] | keys.down[1] | keys.down[2] | keys.down[3]) != 0; }
    void run(double secs) {
        float out[unit::maxOut] = {}; for (const long long to = n + llround(secs * sr / 16) * 16; n < to; n += 16) {
            unit::Block b; b.in = in.data(); b.hz = hz; b.held = held; b.vel = float(vel); b.n = 16; b.song.time = n / sr; b.song.beat = 2 * b.song.time; b.song.step = 2 / sr; b.song.running = true; b.song.struck = &keys; u->control(b);
            for (int i = 0; i < 16; ++i) { if (mic) in[size_t(d->findIn("mic"))] = mic(n + i); u->end(in.data(), out); x.push_back(out[0]); }
        }
    }
    void again() { u->reset(); keys = StruckNotes(); held = false; n = 0; vel = 0; hz = 440; x.clear(); }
};
/** the height above 6 kHz in each millisecond */
std::vector<double> edges(const Wave& w, double sr) {
    std::vector<double> y(w.begin(), w.end()); for (double q : { .5412, 1.3066 }) {
        const double v = 2 * 3.14159265358979 * 6000 / sr, c = std::cos(v), a = std::sin(v) / 2 / q; double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (double& s : y) { const double o = ((1 + c) / 2 * (s - 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = s; y2 = y1; y1 = o; s = o; }
    }
    const size_t ms = size_t(sr / 1000); std::vector<double> p(y.size() / ms); for (size_t i = 0; i < p.size(); ++i) for (size_t k = 0; k < ms; ++k) p[i] = std::max(p[i], std::fabs(y[i * ms + k])); return p;
}
/** what of it is under 15 kHz: at 96 kHz a hiss goes on where no ear follows */
Wave ears(const Wave& w, double sr) {
    Wave o = w; for (double q : { .5412, 1.3066 }) {
        const double v = 2 * 3.14159265358979 * 15000 / sr, c = std::cos(v), a = std::sin(v) / 2 / q; double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (float& s : o) { const double y = ((1 - c) / 2 * (s + 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = s; y2 = y1; y1 = y; s = float(y); }
    } return o;
}
double rms(const Wave& x, double sr, double a, double b) { double m = 0; size_t n = 0; for (size_t i = size_t(a * sr); i < size_t(b * sr) && i < x.size(); ++i, ++n) m += double(x[i]) * x[i]; return std::sqrt(m / double(std::max<size_t>(1, n))); }
/** how many times as high an edge is at AT (s) as what is there before it and after it; 0 when it is 50 dB under the sound */
double click(const Wave& x, double sr, double at) {
    const auto p = edges(x, sr); const int t = int(at * 1000); double here = 0, near = 0; for (int i = t - 1; i < t + 8; ++i) here = std::max(here, p[size_t(i)]);
    for (int i = t - 60; i < t - 1; ++i) near = std::max(near, p[size_t(i)]); for (int i = t + 30; i < t + 130 && i < int(p.size()); ++i) near = std::max(near, p[size_t(i)]);
    const double loud = std::max(rms(x, sr, at - .06, at), rms(x, sr, at + .03, at + .13)); return here < loud * .00316 ? 0 : here / std::max(near, loud * .00316);
}
const char* const UNITS[] = { "snapper", "basement", "cricket", "tandem", "taproot", "triphammer", "chandelier", "promenade", "turnstile", "vespers", "bellwether", "roundelay", "brigade", "spindrift", "sextant" };
struct Machine { const char* name; int first, last; }; const Machine MACHINES[] = { { "mayfly", DR_FLY_KICK, DR_FLY_CYMBAL }, { "sideboard", DR_SB_KICK, DR_SB_METAL }, { "jacquard", DR_JQ_KICK, DR_JQ_BELL }, { "glass", DR_LG_KICK, DR_LG_RIDE }, { "cascade", DR_CS_KICK, DR_CS_CYMBAL } };
Wave hit(DrumState& s, int model, double sr, float tune = 1, float bend = 0) { DrumParams p; p.model = model; p.sr = sr; p.tune = tune; p.bend = bend; Wave x; while (!s.done && x.size() < size_t(6 * sr)) x.push_back(drumSample(s, p, 0)); return x; }

// everything on it that moves by itself or leaves something behind, turned up
Set wild(const unit::Decl& d, bool top) { Set s; for (const auto& i : d.in) if (i.rate == unit::Rate::Control && i.name != std::string("volume") && i.name != std::string("tune")) s[i.name] = top ? i.hi : i.def; return s; }
void phrase(Desk& k) { k.run(.02); k.down(48); k.run(.03); k.up(48); k.run(.4); k.down(50); k.run(.12); k.down(57, .5f); k.run(.12); k.up(50); k.run(.1); k.up(57); k.run(.15); k.down(45, 1); k.run(.1); }
void reset() {
    for (const char* name : UNITS) if (wanted(std::string("reset ") + name)) {
        const unit::Decl* d = unit::find(name); if (!d) { check(false, std::string("reset ") + name, 0, "a unit"); continue; }
        size_t off = 0; for (int how = 0; how < 4; ++how) { // as it comes; everything up; let go and reset in the hold after it; with a stroke that has not sounded yet
            const Set s = wild(*d, how == 1); Desk fresh(name, 48000, s), used(name, 48000, s); used.down(62, 1); used.run(.31); if (how == 2) { used.up(62); used.run(.003); } used.down(41, .6f); if (how != 3) used.run(.0137); used.again();
            phrase(fresh); phrase(used); for (size_t i = 0; i < fresh.x.size(); ++i) off += std::memcmp(&fresh.x[i], &used.x[i], 4) != 0;
        }
        check(off == 0, std::string("reset ") + name, double(off), "no sample unlike a new one's");
    }
    for (const Machine& m : MACHINES) if (wanted(std::string("reset ") + m.name)) {
        size_t off = 0; for (int v = m.first; v <= m.last; ++v) { DrumState a, b; b.start(5, .5); hit(b, v, 48000); b = DrumState(); a.start(77, 1.5); b.start(77, 1.5); const Wave x = hit(a, v, 48000), y = hit(b, v, 48000); off += x.size() != y.size() || std::memcmp(x.data(), y.data(), 4 * x.size()) != 0; }
        check(off == 0, std::string("reset ") + m.name, double(off), "no voice unlike a new one's");
    }
}
// a held, steady sound: what it says it is sustained by, up
Set steady(const unit::Decl& d) {
    Set s; for (const auto& i : d.in) { const std::string n = i.name; if (n.find("sustain") != n.npos || n == "stay" || n == "keep") s[n] = i.hi; if (n == "unwell" || n == "lfo_depth") s[n] = 0; if (n.find("decay") != n.npos && n.find("release") == n.npos) s[n] = i.hi; if (n == "run") s[n] = 0;
        // (and dull, or a saw's own edges hide it)
        if (n.find("cut") != n.npos && n.find("hp") == n.npos) s[n] = std::max(i.lo, 350.f); if (n == "emphasis" || n == "peak" || n == "noise" || n == "timbre" || n == "west" || n == "index" || n == "breath" || n == "hiss" || n == "env" || n == "contour" || n == "env_amount") s[n] = std::max(0.f, i.lo); } return s;
}
// (a filter thrown open is bright, an attack cut to a millisecond is an edge, and a leap of a string or of its stiffness is a leap)
bool meant(const std::string& n) { return n.find("attack") != n.npos || n == "cutoff" || n == "filter_env" || n == "second" || n == "tune" || n == "stiff"; }
void clicks() {
    for (const char* name : UNITS) if (wanted(std::string("clicks ") + name)) {
        const unit::Decl* d = unit::find(name); double worst = 0; std::string which;
        for (const auto& i : d->in) if (i.rate == unit::Rate::Control) for (int way = 0; way < 2; ++way) {
            Set s = steady(*d); s[i.name] = way ? i.hi : i.lo; Desk k(name, 48000, s); k.down(45); k.run(.6); const double at = k.n / k.sr; k.turn(i.name, way ? i.lo : i.hi); k.run(.2);
            const double c = click(k.x, k.sr, at); if (all && c > 1.8) std::printf("      %s %s %s: %.2f\n", name, i.name, way ? "down" : "up", c); if (c > worst && !meant(i.name)) { worst = c; which = std::string(i.name) + (way ? " down" : " up"); }
        }
        // a voice taken: another key struck on the one that sounds, with a slow attack
        for (const char* zero : { "", "zero" }) if (!*zero || d->findIn(zero) >= 0) {
            Set s = steady(*d); for (const auto& i : d->in) if (std::string(i.name).find("attack") != std::string::npos) s[i.name] = std::min(.3f, i.hi); if (*zero) s[zero] = 1; if (d->findIn("swell") >= 0) s["swell"] = .3f;
            Desk k(name, 48000, s); k.down(45); k.run(1); const double at = k.n / k.sr; k.up(45); k.down(45, .8f); k.run(.2); double c = click(k.x, k.sr, at);
            Desk own(name, 48000, s); own.run(1); own.down(45, .8f); own.run(.2); const auto a = edges(k.x, 48000), b = edges(own.x, 48000); double here = 0, its = 0; for (size_t i = size_t(at * 1000) - 1; i < size_t(at * 1000) + 8; ++i) { here = std::max(here, a[i]); its = std::max(its, b[i]); } if (all) std::printf("      %s taken: %.1f dB under the sound, from nothing %.1f\n", name, db(here / rms(k.x, 48000, at - .06, at)), db(its / rms(k.x, 48000, at - .06, at))); if (here < 1.6 * its) c = std::min(c, 1.); // (a hammer's or a finger's own edge is meant)
            check(c < 3, std::string("clicks ") + name + ", taken" + (*zero ? " from nothing" : ""), c, "under 3 times its neighbours");
        }
        check(worst < 3, std::string("clicks ") + name + ", a setting jumps (" + which + ")", worst, "under 3 times its neighbours");
    }
}
void rates() {
    for (const char* name : UNITS) if (wanted(std::string("rates ") + name)) {
        double loud = 0, tail = 0; Wave x[3]; const double R[3] = { 48000, 44100, 96000 }; double L[3], T[3]; const unit::Decl* d = unit::find(name); (void)d;
        for (int r = 0; r < 3; ++r) { Desk k(name, R[r]); k.down(52); k.run(1.03); k.up(52); k.run(1.5); k.x = ears(k.x, R[r]); L[r] = rms(k.x, R[r], .02, 1); T[r] = rms(k.x, R[r], 1.05, 1.63); }
        for (int r = 1; r < 3; ++r) { if (std::fabs(db(L[r] / L[0])) > std::fabs(loud)) loud = db(L[r] / L[0]); if (T[0] > .003 * L[0] && std::fabs(db(T[r] / T[0])) > std::fabs(tail)) tail = db(T[r] / T[0]); }
        check(std::fabs(loud) < 1, std::string("rates ") + name + ", held", loud, "within 1 dB of 48 kHz"); check(std::fabs(tail) < 1.5, std::string("rates ") + name + ", let go", tail, "within 1.5 dB of 48 kHz");
    }
    for (const Machine& m : MACHINES) if (wanted(std::string("rates ") + m.name)) {
        double worst = 0; for (int v = m.first; v <= m.last; ++v) { double e[3]; const double R[3] = { 48000, 44100, 96000 }; for (int r = 0; r < 3; ++r) { e[r] = 0; for (uint32_t seed = 1; seed < 7; ++seed) { DrumState s; s.start(seed, 1.5); for (float q : ears(hit(s, v, R[r]), R[r])) e[r] += double(q) * q / R[r]; } } for (int r = 1; r < 3; ++r) { const double q = .5 * db(e[r] / e[0]); if (all && std::fabs(q) > .7) std::printf("      %s %d at %g: %.2f dB\n", m.name, v - m.first, R[r], q); if (std::fabs(q) > std::fabs(worst)) worst = q; } }
        check(std::fabs(worst) < 1.5, std::string("rates ") + m.name, worst, "every voice within 1.5 dB of 48 kHz");
    }
}
// a chord let go of by a hand: its keys are not up in the same block, and it is a chord until it is gone
double tone(const Wave& x, double sr, double a, double b, double hz) { double c = 0, s = 0, w = 0; for (size_t i = size_t(a * sr); i < size_t(b * sr); ++i) { const double h = .5 - .5 * std::cos(2 * 3.14159265358979 * (i - a * sr) / ((b - a) * sr)), t = 2 * 3.14159265358979 * hz * i / sr; c += h * x[i] * std::cos(t); s += h * x[i] * std::sin(t); w += h; } return 2 * std::hypot(c, s) / w; }
void chord() {
    if (!wanted("chord turnstile")) return; const int K[4] = { 48, 55, 60, 64 }; const Set s = { { "let_go", 2 }, { "loud_let_go", 2 }, { "unwell", 0 }, { "glide", 0 } };
    for (const double apart : { .005, .1 }) {
        Desk k("turnstile", 48000, s); for (int q : K) k.down(q); k.run(.5); for (int q : K) { k.up(q); k.run(apart); } const double at = k.n / 48000.; k.run(.6); double least = 1e9, most = 0;
        for (int q : K) { const double t = tone(k.x, 48000, at + .05, at + .55, 440 * std::pow(2., (q - 69) / 12.) * (q == 60 || q == 64 ? .5 : 1)) + tone(k.x, 48000, at + .05, at + .55, 440 * std::pow(2., (q - 69) / 12.)); least = std::min(least, t); most = std::max(most, t); }
        const double d = db(least / most); if (apart < .02) check(d > -30, "chord turnstile, four keys up within 15 ms: the weakest of the four in the tail, dB", d, "over -30: they all ring on"); else check(d < -30, "chord turnstile, four keys up one by one, 100 ms apart, dB", d, "under -30: the last key has them all");
    }
}
// the counter under the lowest keys of the string machine: a third harmonic is there only when the octave is the key's own
void low() {
    if (!wanted("low vespers")) return; for (const auto& [key, foot] : { std::pair<int, const char*> { 9, "strings8" }, { 21, "strings16" }, { 9, "strings16" } }) {
        Desk k("vespers", 48000, { { "strings16", 0 }, { "strings8", 0 }, { "strings4", 0 }, { "ensemble", 0 } }); k.turn(foot, 1); k.down(key); k.run(1.6); const double hz = 440 * std::pow(2., (key - 69) / 12.) * (foot == std::string("strings16") ? .5 : 1);
        const double d = db(tone(k.x, 48000, .4, 1.6, 3 * hz) / tone(k.x, 48000, .4, 1.6, 4 * hz)); check(std::fabs(d) < 6, "low vespers, key " + std::to_string(key) + ", " + foot + ": its third harmonic over its fourth, dB", d, "within 6: it sounds in its own octave");
    }
}
// a voice that has been still is struck again, far from its last key: it does not slide from there
void still() {
    for (const char* name : { "brigade", "spindrift", "bellwether", "roundelay" }) if (wanted(std::string("still ") + name)) {
        const Set set = { { "release", .05f }, { "ring", .3f }, { "ring2", .3f }, { "wobble", 0 }, { "spread", 0 }, { "sway", 0 } }; Desk a(name, 48000, set), b(name, 48000, set); a.down(45); a.run(.1); a.up(45); a.run(1.5); b.run(1.6); const size_t from = a.x.size(); a.down(81); a.run(.05); b.down(81); b.run(.05);
        double e = 0, f = 0; for (size_t i = from; i < a.x.size(); ++i) { e += (a.x[i] - b.x[i]) * double(a.x[i] - b.x[i]); f += double(b.x[i]) * b.x[i]; } check(e < .06 * f, std::string("still ") + name + ", A5 long after A2, and A5 at once: they differ by, dB", 10 * std::log10((e + 1e-20) / (f + 1e-20)), "under -12");
    }
}
// a noise is as loud whatever the rate, in what can be heard of it
void noises() {
    struct N { const char* unit; Set set; }; const N all_[] = { { "snapper", { { "wave1", 3 }, { "vol1", 1 }, { "vol2", 0 } } }, { "basement", { { "noise", 1 }, { "saw", 0 }, { "pulse", 0 }, { "sub", 0 } } }, { "cricket", { { "noise", 1 }, { "vol1", 0 }, { "vol2", 0 } } }, { "triphammer", { { "noise", 1 }, { "vol1", 0 }, { "vol2", 0 } } } };
    for (const N& q : all_) if (wanted(std::string("noise ") + q.unit)) { double l[3]; const double R[3] = { 48000, 44100, 96000 }; for (int r = 0; r < 3; ++r) { Desk k(q.unit, R[r], q.set); k.down(60); k.run(2); k.x = ears(k.x, R[r]); l[r] = rms(k.x, R[r], .02, 2); }
        const double a = db(l[1] / l[0]), b = db(l[2] / l[0]), w = std::fabs(a) > std::fabs(b) ? a : b; check(l[0] > 1e-3 && std::fabs(w) < 1, std::string("noise ") + q.unit + ", by the rate", w, "within 1 dB of 48 kHz"); }
}
// an S at the string machine's MIC: it is heard while a key is down, and only then
void speech() {
    if (!wanted("speech vespers")) return; double l[2]; for (int held : { 0, 1 }) {
        Desk k("vespers", 48000, { { "strings16", 0 }, { "strings8", 0 }, { "strings4", 0 }, { "through", 1 }, { "ensemble", 0 }, { "breath", 0 } }); for (uint64_t& w : k.u->plugged) w = ~0ull; k.mic = [](long long n) { return .4f * float(std::sin(2 * 3.14159265358979 * 8500 * n / 48000.)); };
        if (held) k.down(48); k.run(1); l[held] = tone(k.x, 48000, .4, 1, 8500);
    }
    check(db(l[1]) > -40, "speech vespers, 8.5 kHz at MIC, a key down, dB", db(l[1]), "over -40"); check(db(l[0]) < -90, "speech vespers, no key down, dB", db(l[0]), "under -90");
}
// how loud a key is, by KEYS
void lean() {
    if (!wanted("keys sextant")) return; double l[2][2]; for (int on : { 0, 1 }) for (int hi : { 0, 1 }) { Desk k("sextant", 48000, { { "keys", on ? -.5f : 0.f } }); k.down(hi ? 84 : 60); k.run(.5); l[on][hi] = rms(k.x, 48000, .05, .5); }
    check(std::fabs(db(l[1][0] / l[0][0])) < .1, "keys sextant, at -.5 middle C moves by, dB", db(l[1][0] / l[0][0]), "under .1"); check(std::fabs(db(l[1][1] / l[0][1]) + 6) < .3, "keys sextant, at -.5 two octaves up moves by, dB", db(l[1][1] / l[0][1]), "-6");
}
void sane() {
    if (!wanted("sane spindrift")) return; Desk k("spindrift", 48000), was("spindrift", 48000); const int i = k.d->findIn("in"); for (Desk* q : { &k, &was }) { q->down(57); q->run(.3); } k.in[size_t(i)] = NAN; k.run(.002); k.in[size_t(i)] = 0; k.run(.6); was.run(.6); const double d = db(rms(k.x, 48000, .6, .88) / rms(was.x, 48000, .6, .88));
    check(std::fabs(d) < 3, "sane spindrift, 0.3 s after a value that is no number, dB from one that had none", d, "within 3");
}
} // namespace
int main(int argc, char** argv) { if (argc > 1 && !std::strcmp(argv[1], "all")) { all = true; if (argc > 2) only = argv[2]; } else if (argc > 1) only = argv[1]; reset(); clicks(); rates(); chord(); low(); still(); noises(); speech(); lean(); sane(); std::printf("%d failed\n", failures); return failures != 0; }
