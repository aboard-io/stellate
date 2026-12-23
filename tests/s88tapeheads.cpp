// Broken tape heads, and bias (src/stellate88/TapeHeads.h), on a bare loop of tape with no table round it.
//   s88tapeheads          the checks, with what they measured
//   s88tapeheads speed    what four broken heads take
#include "../src/stellate88/TapeHeads.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <vector>

using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586, UM = 190500 / SR; // (19.05 cm/s)
static int failed = 0;
static void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what); if (!ok) ++failed; }
static double db(double v) { return 20 * std::log10(std::max(v, 1e-9)); }

struct Reel : TapeBed {
    std::vector<int16_t> s; std::vector<float> tilt;
    explicit Reel(long frames) : s(size_t(frames) * 2), tilt(size_t(frames / 64 + 1)) { n = frames; }
    long at(long k) const { k %= n; return k < 0 ? k + n : k; }
    void read(long from, int count, int ch, float* to) override { for (int i = 0; i < count; ++i) to[i] = s[size_t(2 * at(from + i) + ch)] * (1.f / 32767); }
    float slant(long p) override { return tilt[size_t(at(p) / 64)]; }
    void slant(long p, float d) override { tilt[size_t(at(p) / 64)] = d; }
    int16_t* write(long p) override { return &s[size_t(2 * at(p))]; }
    void tone(double hz, double amp) { const double f = std::round(hz * double(n) / SR) / double(n); for (long i = 0; i < n; ++i) s[size_t(2 * i)] = s[size_t(2 * i + 1)] = int16_t(std::lround(32767 * amp * std::sin(TAU * f * double(i)))); }
};
struct Out { std::vector<float> l, r; };
using Speed = std::function<double(long)>;
using Turn = std::function<void(long, TapeHeadSet&)>;

// a head hears a reel. (spacing is the host's: here one pole of the same loss at 1/k, enough for a test)
static Out hear(Reel& reel, TapeHeadSet set, long frames, const Speed& speed = nullptr, const Turn& turn = nullptr, int block = 128, TapeHeadWorks* own = nullptr, bool tilted = false) {
    TapeHeadWorks fresh; TapeHeadWorks& h = own ? *own : fresh;
    if (!own) h.prepare(SR, 88);
    TapeHeadView v; Out o;
    double pos = 1000, run = 0; float lp[2] = {};
    for (long i = 0; i < frames; ++i) {
        if (turn) turn(i, set);
        if (i % block == 0) h.begin(set, TW_PLAY, UM, tilted);
        const double go = speed ? speed(i) : 1; pos += go; run += go;
        h.step(go, run);
        double u = pos + (h.good() ? 0 : h.stir()); u = std::fmod(std::fmod(u, double(reel.n)) + double(reel.n), double(reel.n));
        const long k = long(u); const double t = u - double(k);
        float x[2];
        for (int ch = 0; ch < 2; ++ch) {
            if (h.good()) { float q[2]; reel.read(k, 2, ch, q); x[ch] = float(q[0] + (q[1] - q[0]) * t); continue; }
            const float* z = h.look(v, reel, k, ch); float air[2]; h.air(k, 0, air);
            x[ch] = float(z[0] + (z[1] - z[0]) * t) + air[ch];
            const float a = 1 - std::exp(-float(UM) / std::max(.01f, h.lift(ch))); lp[ch] += (x[ch] - lp[ch]) * a; x[ch] = lp[ch];
        }
        if (!h.good()) h.hear(x[0], x[1]);
        o.l.push_back(x[0]); o.r.push_back(x[1]);
    }
    return o;
}
// a sound written on a reel, from place 0, by a record (or an erase) head
static void write(Reel& reel, const TapeHeadSet& set, int kind, long frames, const std::function<void(long, float*)>& in, float level = 1, float keep = 0, double speed = 1) {
    TapeHeadWorks h; h.prepare(SR, 88);
    float x0[2] = {}, x1[2] = {}; double pos = -4000 * speed; // (a run up: the settings and the filters come to rest)
    for (long i = -4000; i < frames; ++i) {
        if ((i & 127) == 0 || i == -4000) h.begin(set, kind, UM);
        h.step(speed, pos + 1e6);
        if (in) in(i, x1);
        const double from = std::fmod(pos + 10. * double(reel.n), double(reel.n));
        if (h.good()) { for (long k = long(std::floor(from)) + 1; double(k) <= from + speed; ++k) { int16_t* m = reel.write(k); for (int ch = 0; ch < 2; ++ch) m[ch] = int16_t(kind == TW_ERASE ? m[ch] * (1 - level) : std::lround(32767 * std::clamp(m[ch] / 32767.f * keep + x1[ch], -1.f, 1.f))); } }
        else h.put(reel, from, speed, x0, x1, level, keep, 77);
        x0[0] = x1[0]; x0[1] = x1[1]; pos += speed;
    }
}
static std::function<void(long, float*)> tone(double hz, double amp) { return [=](long i, float* x) { x[0] = x[1] = float(amp * std::sin(TAU * hz * double(i) / SR)); }; }
// how much of one frequency, and its phase
static double part(const std::vector<float>& x, double hz, long a, long b, double* phase = nullptr) {
    double re = 0, im = 0, w = 0;
    for (long i = a; i < b; ++i) { const double h = .5 - .5 * std::cos(TAU * double(i - a) / double(b - a)), p = TAU * hz * double(i) / SR; re += h * x[size_t(i)] * std::cos(p); im += h * x[size_t(i)] * std::sin(p); w += h; }
    if (phase) *phase = std::atan2(re, im);
    return 2 * std::sqrt(re * re + im * im) / w;
}
static std::vector<float> side(const Reel& r, int ch = 0) { std::vector<float> x; for (long i = 0; i < r.n; ++i) x.push_back(r.s[size_t(2 * i + ch)] / 32767.f); return x; }
static double rms(const std::vector<float>& x, long a, long b) { double m = 0; for (long i = a; i < b; ++i) m += double(x[size_t(i)]) * x[size_t(i)]; return std::sqrt(m / double(b - a)); }
static double corner(const std::vector<float>& x, long a, long b) { double m = 0; for (long i = a + 1; i < b - 1; ++i) m = std::max(m, std::fabs(double(x[size_t(i - 1)]) - 2 * x[size_t(i)] + x[size_t(i + 1)])); return m; }
static TapeHeadSet with(const std::function<void(TapeHeadSet&)>& f) { TapeHeadSet s; f(s); return s; }

static void playing() {
    const long N = 48000;
    const auto level = [&](const TapeHeadSet& s, double hz, bool right = false, double amp = .2) { Reel r(N); r.tone(hz, amp); const Out o = hear(r, s, 40000); return part(right ? o.r : o.l, hz, 12000, 40000) / amp; };
    { TapeHeadWorks h; h.prepare(SR, 1); h.begin({}, TW_PLAY, UM); check(h.good(), "a good head is left alone");
      Reel r(N); r.tone(3000, .3); const TapeHeadSet s = with([](TapeHeadSet& q) { q.hum = 1e-9f; }); const Out a = hear(r, {}, 9000), b = hear(r, s, 9000); double d = 0; for (size_t i = 0; i < a.l.size(); ++i) d = std::max(d, std::fabs(double(a.l[i]) - b.l[i])); std::printf("       awake with nothing wrong: %.1f dB off\n", db(d)); check(d < 3e-5, "one that wakes begins from the same samples"); }
    std::printf("  worn, dB at 30 60 100 200 1k 3k 5k 8k:\n");
    for (float w : { .3f, .7f, 1.f }) { std::printf("       %.1f:", double(w)); for (double hz : { 30., 60., 100., 200., 1000., 3000., 5000., 8000. }) std::printf(" %6.1f", db(level(with([&](TapeHeadSet& s) { s.worn = w; }), hz))); std::printf("\n"); }
    { const TapeHeadSet s = with([](TapeHeadSet& q) { q.worn = 1; }); const double null = 190500 / (1.14 * 24); std::printf("       the gap's null, by the law, is at %.0f Hz: %.1f dB there\n", null, db(level(s, null))); check(db(level(s, null)) < -38, "a worn gap hears nothing of a wave as long as itself"); check(db(level(s, 50)) > 2, "and has a low bump"); }
    { std::printf("  tilt: degrees, delay between the sides (us) by the law and measured, dB lost at 5k by the law and measured\n");
      bool ok = true;
      for (double deg : { .1, .25, .5, 1., -1., 2. }) {
          Reel r(N); r.tone(500, .3); const Out o = hear(r, with([&](TapeHeadSet& s) { s.tilt = float(deg); }), 40000); double a = 0, b = 0; part(o.l, 500, 16000, 40000, &a); part(o.r, 500, 16000, 40000, &b);
          const double law = 3950 * std::tan(deg * TAU / 360) / 190500 * 1e6, got = std::remainder(a - b, TAU) / TAU / 500 * 1e6, x = TAU / 2 * 5000 * 2080 * std::tan(deg * TAU / 360) / 190500, lost = db(std::fabs(std::sin(x) / x)), is = db(level(with([&](TapeHeadSet& s) { s.tilt = float(deg); }), 5000));
          std::printf("       %5.2f  %7.1f %7.1f   %6.1f %6.1f\n", deg, law, got, lost, is); ok &= std::fabs(law - got) < 2 && (lost < -30 || std::fabs(lost - is) < .4);
      }
      check(ok, "tilt sets the sides apart and dulls them as the geometry says"); }
    { std::printf("  dirt, microns: "); TapeHeadWorks h; h.prepare(SR, 5); const TapeHeadSet s = with([](TapeHeadSet& q) { q.cakes = 1; }); h.begin(s, TW_PLAY, UM); double run = 0, most = 0; int falls = 0; float was = 0;
      for (int sec = 0; sec < 240; ++sec) { for (int i = 0; i < 48000; ++i) { run += 1; h.step(1, run); if (i % 64 == 0) h.pass(.5f); if (h.caked(0) < was - 1) ++falls; was = h.caked(0); most = std::max(most, double(was)); } if (sec % 30 == 29) std::printf(" %.1f", double(h.caked(0))); h.begin(s, TW_PLAY, UM); }
      std::printf("  (%d lumps fell)\n", falls); check(most > 10 && falls > 0 && falls < 200, "oxide cakes on, and comes away in lumps"); h.clean(); for (int i = 0; i < 20000; ++i) h.step(1, run += 1); check(h.lift(0) == 0, "and can be cleaned off"); }
    { Reel r(N); r.tone(1000, .3); const TapeHeadSet s = with([](TapeHeadSet& q) { q.magnet = 1; }); const Out o = hear(r, s, 40000), c = hear(r, {}, 40000);
      const double h2 = part(o.l, 2000, 12000, 40000) / part(o.l, 1000, 12000, 40000), h3 = part(o.l, 3000, 12000, 40000) / part(o.l, 1000, 12000, 40000); std::vector<float> d; for (size_t i = 0; i < o.l.size(); ++i) d.push_back(o.l[i] - c.l[i]); Reel q(N); const double nz = rms(hear(q, s, 40000).l, 12000, 40000);
      std::printf("  magnetised: 2nd harmonic %.1f dB, 3rd %.1f, noise %.1f dB\n", db(h2), db(h3), db(nz)); check(h2 > 4 * h3 && h2 > .01, "a magnetised head bends one way"); check(db(nz) > -60 && db(nz) < -40, "and hisses");
      Reel a(N), b(N); a.tone(10000, .3); b.tone(500, .3); const double a0 = rms(side(a), 0, N), b0 = rms(side(b), 0, N); TapeHeadWorks h; h.prepare(SR, 1); h.begin(s, TW_PLAY, UM); const float x[2] = {}; double run = 0;
      for (int i = 0; i < 10 * N; ++i) { h.step(1, run); h.put(a, std::fmod(run, double(N)), 1, x, x, 1, 1, uint32_t(i / N)); run += 1; }
      TapeHeadWorks g; g.prepare(SR, 1); g.begin(s, TW_PLAY, UM); run = 0; for (int i = 0; i < 10 * N; ++i) { g.step(1, run); g.put(b, std::fmod(run, double(N)), 1, x, x, 1, 1, uint32_t(i / N)); run += 1; }
      const double ha = db(rms(side(a), 0, N) / a0), lb = db(rms(side(b), 0, N) / b0); std::printf("       ten passes take %.2f dB at 10k, %.3f dB at 500\n", ha, lb); check(ha < -1 && ha > -12 && lb > -.05, "and rubs out a little of the top each pass"); }
    { Reel r(N); r.tone(3000, .3); for (int k = 0; k < 2; ++k) { const Out o = hear(r, with([&](TapeHeadSet& q) { (k ? q.crack : q.loose) = 1; }), 480000); double lo = 9, hi = 0; for (long i = 4800; i < 480000; i += 480) { const double v = rms(o.l, i, i + 480); lo = std::min(lo, v); hi = std::max(hi, v); } std::printf("  %s: 10 ms by 10 ms, from %.1f to %.1f dB\n", k ? "cracked" : "loose", db(lo), db(hi)); check(db(lo) < db(hi) - 10, k ? "a cracked head opens" : "a loose head comes off the tape"); }
      const Out still = hear(r, with([](TapeHeadSet& q) { q.loose = 1; }), 48000, [](long) { return 0.; }); double m = 0; for (long i = 24000; i < 48000; ++i) m = std::max(m, std::fabs(double(still.l[size_t(i)] - still.l[24000]))); check(m < 1e-6, "with the tape standing still, nothing rattles"); }
    { check(std::fabs(level(with([](TapeHeadSet& s) { s.right = 0; }), 1000, true)) < 1e-6, "a dead side is silent"); Reel r(N); const Out o = hear(r, with([](TapeHeadSet& s) { s.hum = 1; s.mains = 50; }), 48000, [](long) { return 0.; }); std::printf("  hum: %.1f dB at 50, %.1f at 150\n", db(part(o.l, 50, 0, 48000)), db(part(o.l, 150, 0, 48000))); check(part(o.l, 50, 0, 48000) > .03, "a bad earth hums with the tape standing"); }
    { Reel r(N); const double hz = 1000; for (long i = 0; i < N; ++i) r.s[size_t(2 * i)] = int16_t(9000 * std::sin(TAU * hz * double(i) / SR)); const Out o = hear(r, with([](TapeHeadSet& s) { s.cross = 1; }), 40000); const double c = part(o.r, hz, 12000, 40000) / part(o.l, hz, 12000, 40000); std::printf("  leaking: %.1f dB of the left in the right\n", db(c)); check(c > .2 && c < .7, "the sides leak"); }
    { // everything turned, the tape through nought and back, blocks of other sizes
      const Speed sp = [](long i) { return 1.2 * std::cos(double(i) * TAU / 60000); };
      const Turn t = [](long i, TapeHeadSet& s) { const float x = float(i) / 96000; s.tilt = 2 * std::sin(x * 9); s.worn = std::fabs(std::sin(x * 5)); s.magnet = .5f * x; s.cross = x; s.left = 1 - x; };
      const Turn step = [](long i, TapeHeadSet& s) { const bool on = i / 6000 & 1; s = {}; if (on) { s.tilt = 1.5f; s.worn = 1; s.cross = 1; s.left = .2f; s.dirt = .5f; s.crack = 0; } };
      Reel r(N); r.tone(300, .3); const Out a = hear(r, {}, 96000, sp, t, 64), b = hear(r, {}, 96000, sp, t, 64), c = hear(r, {}, 96000, nullptr, step), d = hear(r, {}, 96000);
      check(std::memcmp(a.l.data(), b.l.data(), a.l.size() * 4) == 0, "the same twice"); bool fine = true; for (float v : a.l) fine &= std::isfinite(v) && std::fabs(v) < 2; check(fine, "bounded, through nought and backwards");
      std::printf("       corners: %.5f turned at a stroke, %.5f of the tone\n", corner(c.l, 1000, 90000), corner(d.l, 1000, 90000)); check(corner(c.l, 1000, 90000) < 2.5 * corner(d.l, 1000, 90000), "no click when settings jump");
      const Out e = hear(r, with([](TapeHeadSet& s) { s.loose = .8f; s.crack = .5f; s.tilt = .4f; s.hum = .3f; }), 48000, sp, nullptr, 128), f = hear(r, with([](TapeHeadSet& s) { s.loose = .8f; s.crack = .5f; s.tilt = .4f; s.hum = .3f; }), 48000, sp, nullptr, 480); check(std::memcmp(e.l.data(), f.l.data(), e.l.size() * 4) == 0, "blocks of any size are the same"); }
}

static void writing() {
    const long N = 48000;
    const auto of = [&](const TapeHeadSet& s, double hz, double amp, double* third = nullptr, double* second = nullptr, double* noise = nullptr) {
        Reel r(N); write(r, s, TW_REC, N, tone(hz, amp)); std::vector<float> x = side(r); const double a = part(x, hz, 4000, 44000);
        if (third) *third = part(x, 3 * hz, 4000, 44000) / a; if (second) *second = part(x, 2 * hz, 4000, 44000) / a;
        if (noise) { double m = 0; int n = 0; for (double f = 4137; f < 9000; f += 211) { const double v = part(x, f, 4000, 44000); m += v * v; ++n; } *noise = std::sqrt(m / n); }
        return a / amp;
    };
    std::printf("  bias   1k    10k   (dB)  3rd at .5   2nd     3rd at .1  noise beside .5\n");
    struct Row { double b, lo, hi, d3, d2, n; }; std::vector<Row> rows;
    for (double b : { 0., .2, .4, .6, .8, .9, 1.01, 1.2, 1.5, 2. }) {
        const TapeHeadSet s = with([&](TapeHeadSet& q) { q.bias = float(b); }); Row w; double t = 0;
        w.b = b; w.lo = db(of(s, 1000, .1)); w.hi = db(of(s, 10000, .1)); of(s, 1000, .5, &w.d3, &w.d2, &w.n); of(s, 1000, .1, &t); rows.push_back(w);
        std::printf("  %.2f %6.1f %6.1f       %6.1f   %6.1f   %6.1f   %6.1f\n", b, w.lo, w.hi, db(w.d3), db(w.d2), db(t), db(w.n));
    }
    const Row &none = rows[0], &under = rows[2], &right = rows[6], &over = rows[9];
    check(std::fabs(right.lo) < .3 && std::fabs(right.hi) < .5, "at the right bias what goes in is what is there");
    check(none.lo < -20 && none.d3 > .15, "with none, quiet sound is lost and loud sound is bent out of shape");
    check(under.hi - under.lo > 1.5, "under-biased, it is bright"); check(under.d3 > 1.4 * right.d3 && rows[1].d3 > 4 * right.d3 && under.n / std::pow(10, under.lo / 20) > 1.5 * right.n, "and bent, and rougher");
    check(over.hi - over.lo < -2.5 && over.d3 < right.d3, "over-biased, it is dull and clean");
    { double t = 0, u = 0, n = 0; const double g = of(with([](TapeHeadSet& q) { q.dc = 1; }), 1000, .5, &t, &u, &n); std::printf("  constant bias: %.1f dB, 2nd %.1f, 3rd %.1f, noise %.1f\n", db(g), db(u), db(t), db(n)); check(u > .02 && n > 1.5 * right.n && g > .3, "a constant bias works, with even harmonics and noise"); }
    { double t = 0; const double g = of(with([](TapeHeadSet& q) { q.drive = 18; }), 1000, .5, &t); std::printf("  18 dB too loud: %.1f dB over, 3rd %.1f\n", db(g), db(t)); check(g < 2.5 && t > .1, "too loud, it is as full as it can be and bent"); }
    { Reel r(10 * N); write(r, with([](TapeHeadSet& q) { q.unsteady = 1; }), TW_REC, 10 * N, tone(1000, .3)); const std::vector<float> x = side(r); double lo = 9, hi = 0; for (long i = 0; i < 10 * N; i += 960) { const double v = rms(x, i, i + 960); lo = std::min(lo, v); hi = std::max(hi, v); } std::printf("  unsteady: %.1f to %.1f dB\n", db(lo), db(hi)); check(db(hi / lo) > 4, "an unsteady oscillator comes and goes"); }
    { // tilted alike, tilted unlike, and one tilt on a straight head
      const auto pair = [&](float a, float b, double* us) { Reel r(N); const double hz = 6000; write(r, with([&](TapeHeadSet& q) { q.tilt = a; }), TW_REC, N, tone(hz, .3)); double p = 0, q = 0; const Out o = hear(r, with([&](TapeHeadSet& s) { s.tilt = b; }), 40000, nullptr, nullptr, 128, nullptr, true); const double g = part(o.l, hz, 16000, 40000, &p); part(o.r, hz, 16000, 40000, &q); *us = std::remainder(p - q, TAU) / TAU / hz * 1e6; return db(g / .3); };
      double a = 0, b = 0, c = 0; const double same = pair(.7f, .7f, &a), off = pair(.7f, 0, &b), other = pair(.7f, -.7f, &c); std::printf("  written at .7 degrees, 6k: heard at .7: %.1f dB, %.1f us apart; at 0: %.1f; at -.7: %.1f\n", same, a, off, other);
      check(same > -1 && std::fabs(a) < 1 && off < -3 && other < off, "a tilt belongs to the tape: the same tilt hears it right"); }
    { std::printf("  erasing, dB left at 60 1k 10k:\n"); double lo = 0, hi = 0;
      for (float b : { .2f, .35f, .6f, 1.f, 1.5f }) { std::printf("       %.2f:", double(b)); for (double hz : { 60., 1000., 10000. }) { Reel r(N); r.tone(hz, .3); write(r, with([&](TapeHeadSet& q) { q.bias = b; q.dc = 1e-6f; }), TW_ERASE, N, nullptr); const double v = db(part(side(r), hz, 4000, 44000) / .3); std::printf(" %6.1f", v); if (b == .35f) (hz == 60 ? lo : hi) = v; } std::printf("\n"); }
      check(lo > -40 && lo < -3 && hi < lo - 2, "a weak one leaves a ghost, duller than what was there"); Reel r(N); r.tone(1000, .3); write(r, with([](TapeHeadSet& q) { q.dc = 1; }), TW_ERASE, N, nullptr); const double v = part(side(r), 1000, 4000, 44000), n = rms(side(r), 0, N); std::printf("       a magnet: %.1f dB of it left, noise %.1f dB\n", db(v / .3), db(n)); check(v / .3 < .01 && n > .003, "a magnet wipes it, and leaves noise"); }
    { double w = 0; for (double hz : { 1000., 10000. }) { const double a = db(of(with([](TapeHeadSet& q) { q.dirt = .3f; }), hz, .1)); std::printf("  a dirty record head at %.0f: %.1f dB\n", hz, a); w = a; } (void)w; }
}

static void speed() {
    TapeHeadSet s; s.worn = .7f; s.dirt = .3f; s.cakes = .5f; s.tilt = .6f; s.magnet = .5f; s.loose = .6f; s.crack = .5f; s.hum = .5f; s.cross = .5f; s.bias = .6f; s.unsteady = .5f; s.drive = 6;
    const long N = 480000; Reel r(N); r.tone(440, .3);
    const auto clock = [] { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); };
    const auto time = [&](const char* what, const std::function<void()>& f) { double best = 1e9; for (int k = 0; k < 5; ++k) { const double a = clock(); f(); best = std::min(best, clock() - a); } std::printf("  %-28s %.2f%% of one core\n", what, best / (double(N) / SR) * 100); };
    time("four playing, all of it wrong", [&] { for (int h = 0; h < 4; ++h) hear(r, s, N); });
    TapeHeadSet t; t.tilt = .6f; time("four playing, crooked", [&] { for (int h = 0; h < 4; ++h) hear(r, t, N); });
    time("four playing, good", [&] { for (int h = 0; h < 4; ++h) hear(r, {}, N); });
    time("one recording, all wrong", [&] { write(r, s, TW_REC, N, tone(440, .3)); });
    const double a = clock(); TapeHeadWorks h; h.prepare(SR, 1); std::printf("  the curve's table: %.1f ms, once\n", (clock() - a) * 1e3);
}

// a tape so slow, or a rate so high, that a frame is a fraction of a micron
static void slowly() {
    bool fine = true;
    for (double um : { .2, 1., 16. }) for (int kind : { TW_PLAY, TW_REC, TW_ERASE }) {
        Reel r(5000); r.tone(300, .4); TapeHeadWorks h; h.prepare(192000, 3); TapeHeadView v; TapeHeadSet s; s.worn = s.dirt = s.magnet = s.loose = s.crack = s.hum = s.cross = s.unsteady = 1; s.tilt = -2; s.dc = .5f; s.bias = 2; s.drive = 24; s.cakes = 1;
        double pos = 0; for (long i = 0; i < 60000; ++i) { if (i % 100 == 0) { h.begin(s, kind, um, true); if (i % 20000 == 10000) s.tilt = -s.tilt; } h.step(1.3, pos); const double u = std::fmod(pos, 5000.); const float x[2] = { 1, -1 }; if (kind == TW_PLAY) { float a = h.look(v, r, long(u), 0)[0], b = h.look(v, r, long(u), 1)[0]; h.hear(a, b); fine &= std::isfinite(a) && std::isfinite(b) && std::fabs(a) < 4; } if (kind != TW_PLAY || h.writes()) h.put(r, u, 1.3, x, x, 1, 1, uint32_t(i)); h.pass(1); pos += 1.3; }
    }
    check(fine, "very slow and very fast tape, with everything wrong, keeps its bounds");
}

int main(int argc, char** argv) {
    if (argc > 1 && !std::strcmp(argv[1], "speed")) { speed(); return 0; }
    playing(); writing(); slowly();
    std::printf(failed ? "%d FAILED\n" : "all well\n", failed);
    return failed ? 1 : 0;
}
