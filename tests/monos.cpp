// THE MONOSYNTHS (docs/CLONES.md): their circuits against the published behaviour, and each machine by its figures.
//   build/monos [name]   only the parts whose name holds NAME. Each line has the figure measured and the one wanted
#include "../src/stellate88/Unit.h"
#include "../src/stellate88/Monos.h"
#include <chrono>
#include <cstdio>
#include <cstring>
#include <functional>
#include <map>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
constexpr double SR = 48000, PI = 3.14159265358979323846, R2 = 2 * SR;
void check(bool ok, const std::string& what, double got, const char* want) { std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want); if (!ok) ++failures; }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-12); }
double gOf(double hz) { return std::tan(PI * hz / R2); }
double bent(double f, double fc) { return gOf(f) / gOf(fc); } // (what F is to FC in a filter whose capacitors were made digital)
using Run = std::function<double(double x)>;
// the gain at F of what RUN does at twice the rate
double gainAt(const Run& run, double f, double amp = 1e-3) {
    double c = 0, s = 0; const int n = int(R2 * std::ceil(std::max(.25, 30 / f) * f) / f);
    for (int i = 0; i < 2 * n; ++i) { const double t = 2 * PI * f * i / R2, y = run(amp * std::sin(t)); if (i >= n) { c += y * std::cos(t); s += y * std::sin(t); } }
    return 2 * std::hypot(c, s) / n / amp;
}
struct Ring { double amp, hz; };
// struck and left: how loud it still is after a second, and at what pitch
Ring rings(const Run& run, double hz) {
    const int n = int(R2 * std::max(1., 60 / hz)); double was = 0, first = -1, last = 0, top = 0; int turns = 0;
    for (int i = 0; i < n; ++i) { const double y = run(i == 0 ? .1 : 0); if (i > n / 2) { top = std::max(top, std::fabs(y)); if (was < 0 && y >= 0) { const double at = i - y / (y - was); if (first < 0) first = at; else { last = at; ++turns; } } } was = y; }
    return { top, turns ? turns * R2 / (last - first) : 0 };
}
using Wave = std::vector<double>;
struct Hit { double on, off, hz; float vel = .8f; bool slur = false; double over = 0; };
using Set = std::map<std::string, float>;
Wave play(const char* name, Set set, const std::vector<Hit>& hits, double secs, const std::function<void(double, std::vector<float>&)>& turn = {}, int which = 0, int block = 16, double sr = SR) {
    const unit::Decl* d = unit::find(name); Wave x; if (!d) { check(false, std::string("no unit ") + name, 0, "one"); return x; }
    std::string why; auto u = d->make(*d, Json(), sr, &why); std::vector<float> in; for (const auto& i : d->in) in.push_back(set.count(i.name) ? set[i.name] : i.def);
    for (const auto& s : set) if (d->findIn(s.first) < 0) check(false, std::string(name) + " has no " + s.first, 0, "it");
    float out[unit::maxOut] = {}; size_t next = 0; int now = -1; const int n = int(secs * sr);
    for (int i = 0; i < n; i += block) {
        if (turn) turn(i / sr, in);
        unit::Block b; b.in = in.data(); b.n = block; b.song.time = i / sr; b.song.beat = 2 * i / sr; b.song.step = 2 / sr;
        if (next < hits.size() && hits[next].on * sr <= i) { const Hit& h = hits[size_t(now = int(next++))]; unit::NoteOn o; o.hz = h.hz; o.key = int(std::lround(69 + 12 * std::log2(h.hz / 440))); o.vel = h.vel; o.slur = h.slur; u->start(o); }
        const Hit* h = now >= 0 ? &hits[size_t(now)] : nullptr; b.hz = h ? h->hz : 440; b.held = h && i < h->off * sr; b.vel = h ? h->vel : 0; b.over = h ? h->over : 0;
        u->control(b);
        for (int k = 0; k < block; ++k) { u->end(in.data(), out); x.push_back(out[which]); }
    }
    return x;
}
double peak(const Wave& x, double a, double b) { double m = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i) m = std::max(m, std::fabs(x[i])); return m; }
double rms(const Wave& x, double a, double b) { double m = 0; size_t n = 0; for (size_t i = size_t(a * SR); i < size_t(b * SR) && i < x.size(); ++i, ++n) m += x[i] * x[i]; return std::sqrt(m / double(std::max<size_t>(1, n))); }
double tone(const Wave& x, double a, double b, double hz) {
    double c = 0, s = 0, w = 0; const size_t i0 = size_t(a * SR), i1 = std::min(x.size(), size_t(b * SR)); const double n = double(i1 - i0);
    for (size_t i = i0; i < i1; ++i) { const double p = double(i - i0) / n, h = .42 - .5 * std::cos(2 * PI * p) + .08 * std::cos(4 * PI * p), t = 2 * PI * hz * double(i) / SR; c += x[i] * h * std::cos(t); s += x[i] * h * std::sin(t); w += h; }
    return 2 * std::hypot(c, s) / w;
}
double loudest(const Wave& x, double a, double b, double lo, double hi) {
    double best = 0, at = lo; for (double f = lo; f < hi; f *= 1.01) { const double t = tone(x, a, b, f); if (t > best) { best = t; at = f; } }
    double st = at * .005; for (int k = 0; k < 20; ++k, st *= .7) { if (tone(x, a, b, at + st) > tone(x, a, b, at)) at += st; else if (tone(x, a, b, at - st) > tone(x, a, b, at)) at -= st; }
    return at;
}
// what is not a harmonic of HZ under 16 kHz, against the most of what is (dB)
double folded(const Wave& x, double a, double b, double hz) {
    double worst = 0, most = 0; for (double f = 30; f < 16000; f += 8) { const double t = tone(x, a, b, f); most = std::max(most, t); const double r = f / hz; if (std::fabs(r - std::round(r)) * hz > 60) worst = std::max(worst, t); }
    return db(worst) - db(most);
}
double cents(double a, double b) { return 1200 * std::log2(a / b); }

// ---- the circuits
void pair() {
    double off = 0, offH = 0; for (double k : { 0., 1., 1.7 }) for (double f : { 125., 500., 900., 1000., 1100., 2000., 8000. }) {
        const double w = bent(f, 1000), den = std::hypot(1 - w * w, (2 - k) * w); mono::PairLow L; mono::PairHigh H; L.d.lean = H.d.lean = 0;
        off = std::max(off, std::fabs(db(gainAt([&](double x) { return L.run(x, gOf(1000), k); }, f)) - db(1 / den)));
        offH = std::max(offH, std::fabs(db(gainAt([&](double x) { return H.run(x, gOf(1000), k); }, f)) - db(w * std::hypot(1, w) / den)));
    }
    check(off < .05, "pair low-pass, worst error against 1 / (s2 + (2 - K) s + 1), dB", off, "0");
    check(offH < .05, "pair high-pass, worst error against s (s + 1) / (s2 + (2 - K) s + 1), dB", offH, "0");
    mono::PairLow L; mono::PairHigh H; auto low = [&](double x) { return L.run(x, gOf(2000), 0); }; auto high = [&](double x) { return H.run(x, gOf(2000), 0); };
    check(std::fabs(db(gainAt(low, 16000) / gainAt(low, 8000)) + 14) < 3, "pair low-pass, an octave higher at three octaves up, dB", db(gainAt(low, 16000) / gainAt(low, 8000)), "-12, and the digital corner's bit more");
    check(std::fabs(db(gainAt(high, 125) / gainAt(high, 62.5)) - 6) < .3, "pair high-pass, an octave of its slope, dB", db(gainAt(high, 125) / gainAt(high, 62.5)), "6: published");
    for (int which = 0; which < 2; ++which) {
        const char* n = which ? "pair high-pass" : "pair low-pass"; auto at = [&](double hz, double k) { mono::PairLow l; mono::PairHigh h; return rings([&](double x) { return which ? h.run(x, gOf(hz), k) : l.run(x, gOf(hz), k); }, hz); };
        double lo = 1.5, hi = 2.6; for (int i = 0; i < 12; ++i) { const double k = (lo + hi) / 2; (at(1000, k).amp > .02 ? hi : lo) = k; }
        check(std::fabs(hi - 2) < .04, std::string(n) + ", the K it sings at", hi, "2: published");
        double worst = 0; for (double hz = 110; hz < 3600; hz *= 2) worst = std::max(worst, std::fabs(cents(at(hz, 2.15).hz, hz))); check(worst < 25, std::string(n) + " singing, worst of 110 Hz to 3520, cents", worst, "0");
        // a loud sound drowns the peak
        auto rise = [&](double amp) { mono::PairLow l; mono::PairHigh h; auto go = [&](double k) { l.reset(); h.reset(); return gainAt([&](double x) { return which ? h.run(x, gOf(1000), k) : l.run(x, gOf(1000), k); }, 1000, amp); }; return db(go(1.9) / go(0)); };
        std::printf("     %s, what the peak adds at .001, .3, 1, 3: %.1f %.1f %.1f %.1f dB\n", n, rise(.001), rise(.3), rise(1), rise(3));
        check(rise(3) < rise(.001) - 12, std::string(n) + ", the peak of a loud sound under a quiet one's, dB", rise(3) - rise(.001), "under -12: the diodes shut");
        // moved as fast as can be, it stays where it is
        mono::PairLow l; mono::PairHigh h; double top = 0; mono::Dice d; for (int i = 0; i < 400000; ++i) { const double g = gOf(40 * std::pow(2, 4.3 + 4.3 * std::sin(i * .2))), y = which ? h.run(3 * d.draw(), g, 2.3) : l.run(3 * d.draw(), g, 2.3); top = std::max(top, std::fabs(y)); } check(top < 12, std::string(n) + " swept 8 octaves at 3 kHz, the most it gives", top, "it stays in hand");
    }
}
void ring() {
    double off = 0; for (double f : { 125., 500., 1000., 2000., 8000. }) { mono::RingFilter r; r.gain = 1e9; r.lean = 0; const double w = bent(f, 1000); off = std::max(off, std::fabs(db(gainAt([&](double x) { r.run(x, gOf(1000), .8); return r.low; }, f)) - db(1 / std::hypot(1 - w * w, .8 * w)))); }
    check(off < .05, "ring low-pass with perfect amplifiers, worst error, dB", off, "0: 12 dB an octave");
    { mono::RingFilter r; const Ring a = rings([&](double x) { r.run(x, gOf(1000), 0); return r.band; }, 1000); check(a.amp < 1e-4, "ring of inverters, still ringing after half a second", a.amp, "0: it never sings"); }
    { double best = 0, at = 0; for (double f = 700; f < 1200; f *= 1.01) { mono::RingFilter r; const double q = gainAt([&](double x) { r.run(x, gOf(1000), 0); return r.band; }, f); if (q > best) { best = q; at = f; } } check(best > 5 && best < 15, "ring of inverters, the most it can ring (Q)", best, "5 to 15: a gain of thirty"); std::printf("     it peaks at %.0f Hz for 1000\n", at); }
    { mono::RingFilter r; r.gain = 400; r.lean = .02; r.sing = .06; r.grip = 1; double worst = 0; for (double hz = 110; hz < 3600; hz *= 2) { r.reset(); const Ring a = rings([&](double x) { r.run(x, gOf(hz), 0); return r.band; }, hz); worst = std::max(worst, a.amp < .02 ? 999 : std::fabs(cents(a.hz, hz))); } check(worst < 30, "ring of proper amplifiers singing, worst of 110 Hz to 3520, cents", worst, "0"); }
    { mono::RingFilter r; double top = 0; mono::Dice d; for (int i = 0; i < 400000; ++i) { r.run(3 * d.draw(), gOf(40 * std::pow(2, 4.3 + 4.3 * std::sin(i * .2))), 0); top = std::max(top, std::max(std::fabs(r.low), std::fabs(r.band))); } check(top < 6, "ring of inverters swept 8 octaves at 3 kHz, the most it gives", top, "it stays in hand"); }
}

// ---- the machines, all alike: in tune, nothing folded back, never too loud wherever its knobs stand, the same whatever the
// block, silent when it is let go, and what it costs
struct Machine { const char* name; Set bare; }; // (bare: one oscillator, its filter open, held)
const Machine ALL[] = {
    { "snapper", { { "vol2", 0 }, { "hp_cutoff", 20 }, { "hp_peak", 0 }, { "lp_cutoff", 16000 }, { "lp_peak", 0 }, { "lp_env", 0 }, { "keys", 0 }, { "sustain", 1 }, { "drive", .1f } } },
    { "basement", { { "sub", 0 }, { "cutoff", 20000 }, { "resonance", 0 }, { "env", 0 }, { "sustain", 1 } } },
    { "cricket", { { "vol2", 0 }, { "wave1", 1 }, { "cutoff", 16000 }, { "peak", 0 }, { "env", 0 }, { "keys", 0 }, { "sustain2", 1 }, { "vol1", .5f } } },
    { "tandem", { { "vol2", 0 }, { "cutoff", 16000 }, { "resonance", 0 }, { "env", 0 }, { "sustain", 1 }, { "version", 0 } } },
    { "taproot", { { "vol2", 0 }, { "root1_vol", 0 }, { "root2_vol", 0 }, { "root3_vol", 0 }, { "root4_vol", 0 }, { "cutoff", 20000 }, { "env", 0 }, { "resonance", 0 }, { "run", 0 }, { "loud_decay", 10 } } },
    { "triphammer", { { "vol2", 0 }, { "noise", 0 }, { "wave1", 1 }, { "freq1", 24 }, { "env1", 0 }, { "cutoff", 20000 }, { "filter_env", 0 }, { "resonance", 0 }, { "run", 0 }, { "decay", 10 } } },
    { "telltale", { { "wave", 0 }, { "sub", 0 }, { "drive", 0 }, { "cutoff", 20000 }, { "env", 0 }, { "resonance", 0 }, { "keys", 0 }, { "sustain", 1 }, { "run", 0 } } },
};
void machine(const Machine& m) {
    const std::string n = m.name; const Wave x = play(m.name, m.bare, { { 0, 1.2, 220 } }, 1.2);
    const double hz = loudest(x, .2, 1.1, 200, 242); check(std::fabs(cents(hz, 220)) < 4, n + " tuning, cents", cents(hz, 220), "0, its drift 4 or less");
    const Wave y = play(m.name, m.bare, { { 0, 1, 1864.66 } }, 1); check(folded(y, .3, .9, loudest(y, .3, .9, 1800, 1930)) < -60, n + " folded back at 1865 Hz, dB", folded(y, .3, .9, loudest(y, .3, .9, 1800, 1930)), "under -60");
    // two hundred settings thrown at it, each with its own notes
    const unit::Decl* d = unit::find(m.name); mono::Dice dice; dice.r = 12345; double top = 0, low = 9; int bad = 0;
    for (int k = 0; k < 200; ++k) { Set s; for (const auto& i : d->in) if (i.rate == unit::Rate::Control) s[i.name] = unit::fromNorm(i, float(.5 + .5 * dice.draw())); s["volume"] = 1; const double f = 55 * std::pow(2, 2.5 + 2.5 * dice.draw()); const Wave z = play(m.name, s, { { 0, .15, f }, { .15, .3, f * 1.5, 1, true } }, .36); const double p = peak(z, 0, .36); if (!(p < 4)) ++bad; top = std::max(top, p); low = std::min(low, p); }
    check(bad == 0 && top < 1.9, n + ", two hundred settings: the loudest peak", top, "under 1.9, with the volume right up");
    const Wave a = play(m.name, {}, { { 0, .5, 110 }, { .5, .8, 165 } }, 2, {}, 0, 16), b = play(m.name, {}, { { 0, .5, 110 }, { .5, .8, 165 } }, 2, {}, 0, 8); double off = 0; for (size_t i = 0; i < a.size() && i < b.size(); ++i) off = std::max(off, std::fabs(a[i] - b[i]));
    std::printf("     %s as it comes: peak %.2f, rms %.3f; blocks of 8 against 16 differ by %.3f at most\n", m.name, peak(a, 0, .8), rms(a, 0, .8), off);
    check(peak(a, .0, .8) > .15 && peak(a, 1.9, 2) < 1e-3, n + " let go, left after a second", peak(a, 1.9, 2), "nothing");
    const auto t0 = std::chrono::steady_clock::now(); play(m.name, {}, { { 0, 9, 110 } }, 5); const double us = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 5 * 1e9 / SR; std::printf("     %s: %.0f ns a sample here\n", m.name, us);
}
void snapper() {
    const Set quiet = { { "vol1", 0 }, { "vol2", 0 }, { "keys", 1 }, { "lp_env", 0 }, { "hp_cutoff", 20 }, { "hp_peak", 0 }, { "lp_cutoff", 440 }, { "lp_peak", 1 }, { "sustain", 1 }, { "release", .005f } }; double worst = 0;
    for (double f : { 65.41, 261.63, 1046.5, 2093. }) { const Wave x = play("snapper", quiet, { { 0, 3, f } }, 3); const double want = 440 * f / 261.63; worst = std::max(worst, std::fabs(cents(loudest(x, 2, 3, want * .8, want * 1.25), want))); }
    check(worst < 30, "snapper, its low-pass singing up five octaves of keys, worst, cents", worst, "0");
    const auto bite = [](float drive) { Set s = { { "vol2", 0 }, { "keys", 0 }, { "lp_env", 0 }, { "hp_peak", 0 }, { "lp_cutoff", 1320 }, { "lp_peak", .87f }, { "sustain", 1 }, { "drive", drive } }; const Wave x = play("snapper", s, { { 0, 1, 110 } }, 1); return db(tone(x, .4, 1, 1320) / tone(x, .4, 1, 110)); };
    check(bite(1) < bite(0) - 6, "snapper, the peak against the note: loud less quiet, dB", bite(1) - bite(0), "under -6: a loud mixer drowns it");
}
void basement() {
    Set s = ALL[1].bare; s["saw"] = 0; s["sub"] = 1; Wave x = play("basement", s, { { 0, 1, 440 } }, 1); check(tone(x, .3, 1, 220) > 20 * tone(x, .3, 1, 440), "basement, the sub an octave down, over the octave", tone(x, .3, 1, 220) / tone(x, .3, 1, 440), "a square, so no second harmonic");
    s["sub_shape"] = 2; x = play("basement", s, { { 0, 1, 440 } }, 1); check(std::fabs(tone(x, .3, 1, 220) / tone(x, .3, 1, 110) - .707) < .05, "basement, a quarter pulse two down: second harmonic over first", tone(x, .3, 1, 220) / tone(x, .3, 1, 110), ".707");
    Set q = { { "saw", 0 }, { "sub", 0 }, { "keys", 1 }, { "env", 0 }, { "sustain", 1 }, { "cutoff", 440 }, { "resonance", 1 } }; double worst = 0; for (double f : { 65.41, 261.63, 1046.5, 2093. }) { x = play("basement", q, { { 0, 3, f } }, 3); const double want = 440 * f / 261.63; const double is = cents(loudest(x, 2, 3, want * .8, want * 1.25), want); std::printf("     sings %.0f cents off\n", is); worst = std::max(worst, std::fabs(is)); }
    check(worst < 40, "basement, its filter singing up five octaves of keys, worst, cents", worst, "0");
}
void cricket() {
    Set s = ALL[2].bare; s["wave1"] = 0; const Wave x = play("cricket", s, { { 0, 1, 220 } }, 1); check(db(tone(x, .3, 1, 16 * 220) / tone(x, .3, 1, 15 * 220)) < -30, "cricket, a saw of sixteen steps: the sixteenth harmonic against the fifteenth, dB", db(tone(x, .3, 1, 16 * 220) / tone(x, .3, 1, 15 * 220)), "none: it is where the steps cancel");
    const auto bends = [](float b) { const Wave x_ = play("cricket", { { "vol2", 0 }, { "wave1", 1 }, { "cutoff", 300 }, { "peak", .9f }, { "env", 0 }, { "keys", 0 }, { "sustain2", 1 }, { "battery", b } }, { { 0, 1, 110 } }, 1); return db(tone(x_, .3, 1, 220) / tone(x_, .3, 1, 330)); };
    check(bends(0) > bends(1) + 1, "cricket, even harmonics on a flat battery over a fresh one, dB", bends(0) - bends(1), "more: the rails come in, one before the other");
}
void tandem() {
    Set s = ALL[3].bare; s["vol2"] = .75f; const Wave x = play("tandem", s, { { 0, 1, 220, .8f, false, 7 } }, 1);
    check(std::fabs(cents(loudest(x, .3, 1, 200, 240), 220)) < 5 && std::fabs(cents(loudest(x, .3, 1, 310, 350), 329.63)) < 12, "tandem, two keys a fifth apart: the upper, Hz", loudest(x, .3, 1, 310, 350), "329.6");
    for (int v = 0; v < 3; ++v) {
        double worst = 0; for (double f : { 65.41, 261.63, 1046.5, 2093. }) { const Wave y = play("tandem", { { "vol1", 0 }, { "vol2", 0 }, { "keys", 1 }, { "env", 0 }, { "sustain", 1 }, { "cutoff", 440 }, { "resonance", 1 }, { "version", float(v) } }, { { 0, 3, f } }, 3); const double want = 440 * f / 261.63; const double is = cents(loudest(y, 2, 3, want * .8, want * 1.25), want); std::printf("     sings %.0f cents off\n", is); worst = std::max(worst, std::fabs(is)); }
        check(worst < 45, "tandem version " + std::to_string(v + 1) + ", singing up five octaves, worst, cents", worst, "0");
        Set o = { { "vol1", 0 }, { "vol2", 0 }, { "third", 1 }, { "third_is", 1 }, { "sustain", 1 }, { "env", 0 }, { "keys", 0 }, { "resonance", 0 }, { "cutoff", 700 }, { "version", float(v) } }; const Wave n = play("tandem", o, { { 0, 3, 220 } }, 3); double lo = 0, hi = 0; for (double f = 2800; f < 3000; f += 5) lo += std::pow(tone(n, .5, 3, f), 2); for (double f = 5600; f < 6000; f += 10) hi += std::pow(tone(n, .5, 3, f), 2);
        const double slope = 10 * std::log10(hi / lo); check(std::fabs(slope + (v ? 24 : 12)) < 5, "tandem version " + std::to_string(v + 1) + ", an octave of its slope, dB", slope, v ? "-24" : "-12");
    }
}
void taproot() {
    Set s = ALL[4].bare; s["vol1"] = 0; for (int d : { 2, 3, 5, 16 }) { s["root1"] = float(d - 1); s["root1_vol"] = 1; const Wave x = play("taproot", s, { { 0, 2, 880 } }, 2); const double f = loudest(x, .3, 1.9, 880. / d * .94, 880. / d * 1.06); check(std::fabs(cents(f * d, 880)) < 5, "taproot, a root at 1/" + std::to_string(d) + ", Hz", f, "880 over it"); }
    const Wave a = play("taproot", { { "clock", 3 }, { "ring1", 2 }, { "ring2", 4 } }, { { 0, 4, 110 } }, 4, {}, 1), b = play("taproot", { { "clock", 3 }, { "ring1", 2 }, { "ring2", 4 } }, { { 0, 4, 110 } }, 4, {}, 2); int na = 0, nb = 0; for (size_t i = 1; i < a.size(); ++i) { na += a[i] != a[i - 1]; nb += b[i] != b[i - 1]; }
    check(na == 10 && nb == 6, "taproot, three against five over 32 sixteenths: steps of the first row", na, "10, and 6 of the second");
}
void triphammer() {
    const Wave c = play("triphammer", { { "clock", 3 } }, { { 0, 2, 220 } }, 2, {}, 1); int n = 0; for (size_t i = 1; i < c.size(); ++i) n += c[i] != c[i - 1]; check(n == 15, "triphammer, cams tripped after the first in 16 sixteenths", n, "15");
    const Wave x = play("triphammer", { { "clock", 3 }, { "decay", .08f } }, { { 0, 2, 220 } }, 2); check(rms(x, .375, .47) < .05 * rms(x, 0, .1), "triphammer, a cam of no force: loudness against the first", rms(x, .375, .47) / rms(x, 0, .1), "0: it misses");
}
struct Part { const char* name; void (*run)(); };
const Part PARTS[] = { { "pair", pair }, { "ring", ring }, { "snapper", snapper }, { "basement", basement }, { "cricket", cricket }, { "tandem", tandem }, { "taproot", taproot }, { "triphammer", triphammer } };
} // namespace
int main(int argc, char** argv) {
    for (const Part& p : PARTS) if (argc < 2 || std::strstr(p.name, argv[1])) p.run();
    for (const Machine& m : ALL) if (argc < 2 || std::strstr(m.name, argv[1])) machine(m);
    std::printf(failures ? "%d not as published\n" : "all as published\n", failures); return failures ? 1 : 0;
}
