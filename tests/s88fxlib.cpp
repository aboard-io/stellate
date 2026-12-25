// The DSP-88's library inserts (docs/STELLATE88.md section 71; src/stellate88/FxLib.h), each held to what its method
// promises:
//   HALL 16     the decay time of each band (low, mid, high) within 15% of what DECAY, LOW and HIGH ask for
//   TANK        a tail that DECAY lengthens, its two sides decorrelated
//   CLOUD       at DIFFUSE 0 an echo on the beat; at DIFFUSE 100 the same echo smeared; bounded at FEEDBACK 100
//   MULTIBAND   the three bands sum flat to 0.1 dB at RATIO 1:1 (any SPLIT); a loud low band squeezed, a quiet high
//               band left alone
//   LIMITER     the ceiling never passed, whatever comes in; a quiet part through unchanged (only late); a loud sine
//               turned down, not clipped; the dry as late as the wet
//   FREQ SHIFT  a sine moved by the shift, up or down, its image 40 dB down; SPREAD the right side the other way;
//               NOTE in tune with the track's note
//   DIODE CLIP  linear when small (its gain, LEVEL); clipped when driven; ASYM even harmonics; the omega function
// and for all: dry until made (a song's insert is made off the audio thread when first asked for), finite and bounded
// at every corner, a NATIVE block of each in the microcode. `s88fxlib bench` prints each one's time for pricing.
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/MicroProg.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000, PI_ = 3.14159265358979323846;
#define PI PI_
constexpr int BLOCK = 256;
std::string f2(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }
uint32_t rs = 0x2468ACE1u;
float noise() { rs = rs * 1664525u + 1013904223u; return float(int32_t(rs)) / 2147483648.f; }

struct Stereo { std::vector<float> L, R; };
Stereo silence(double secs) { return { std::vector<float>(size_t(secs * SR)), std::vector<float>(size_t(secs * SR)) }; }
Stereo tone(double secs, double hz, double amp) {
    Stereo s = silence(secs);
    for (size_t i = 0; i < s.L.size(); ++i) s.L[i] = s.R[i] = float(amp * std::sin(2 * PI * hz * double(i) / SR));
    return s;
}
double db(double x) { return 20 * std::log10(std::max(1e-15, x)); }
double rms(const std::vector<float>& v, size_t a, size_t b) { double s = 0; b = std::min(b, v.size()); for (size_t i = a; i < b; ++i) s += double(v[i]) * v[i]; return std::sqrt(s / double(std::max<size_t>(1, b - a))); }
double peak(const std::vector<float>& v, size_t a = 0, size_t b = ~size_t(0)) { double m = 0; b = std::min(b, v.size()); for (size_t i = a; i < b; ++i) m = std::max(m, double(std::fabs(v[i]))); return m; }
// the amplitude of the component at hz (a Goertzel over [a, b), Hann-windowed)
double amp(const std::vector<float>& v, double hz, size_t a, size_t b) {
    double re = 0, im = 0, w = 0;
    const size_t n = b - a;
    for (size_t i = 0; i < n; ++i) {
        const double h = 0.5 - 0.5 * std::cos(2 * PI * double(i) / double(n)), ph = 2 * PI * hz * double(i) / SR;
        re += v[a + i] * h * std::cos(ph); im += v[a + i] * h * std::sin(ph); w += h;
    }
    return 2 * std::sqrt(re * re + im * im) / w;
}
// a bilinear band-pass (0 dB at its centre), run over a signal
std::vector<float> band(const std::vector<float>& x, double hz, double q) {
    const double w = 2 * PI * hz / SR, al = std::sin(w) / (2 * q), a0 = 1 + al;
    const double b0 = al / a0, b2 = -al / a0, a1 = -2 * std::cos(w) / a0, a2 = (1 - al) / a0;
    std::vector<float> y(x.size());
    double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (size_t i = 0; i < x.size(); ++i) { const double v = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = float(v); }
    return y;
}
// the decay time (s) from the energy left after each moment (integrated backwards): the slope from -5 to -25 dB
double rt60(const std::vector<float>& y, size_t from) {
    std::vector<double> e(y.size() + 1, 0);
    for (size_t i = y.size(); i-- > from;) e[i] = e[i + 1] + double(y[i]) * y[i];
    double t5 = -1, t25 = -1;
    for (size_t i = from; i < y.size(); ++i) {
        const double d = 10 * std::log10(e[i] / e[from] + 1e-300);
        if (t5 < 0 && d <= -5) t5 = double(i) / SR;
        if (t25 < 0 && d <= -25) { t25 = double(i) / SR; break; }
    }
    return t5 < 0 || t25 < 0 ? -1 : 60 * (t25 - t5) / 20;
}

struct Run {
    InsertProc ip;
    Clock clk;
    explicit Run(bool lazy = false) { ip.prepare(SR, true, false, lazy); clk.sr = SR; clk.bpm = 120; clk.inc16 = 120.0 / 60 * 4 / SR; clk.running = true; }
    Stereo go(const InsertSlot& s, const Stereo& in, int note = -1, bool make = true) {
        if (make) ip.provisionLib(s.type);
        Stereo o = in;
        for (size_t i = 0; i < in.L.size(); i += BLOCK) {
            const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
            FxCtx c;
            c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = true; c.note = note;
            ip.process(s, &o.L[i], &o.R[i], n, clk, 7, &c);
            clk.pos16 += clk.inc16 * n;
        }
        return o;
    }
};
InsertSlot slot(int type, std::initializer_list<float> p, float mix = 100) { InsertSlot s; s.type = type; s.mix = mix; for (int k = 4; k < 16; ++k) s.p[k] = insertUnset(type, k); int q = 0; for (float v : p) s.p[q++] = v; return s; }
Stereo through(int type, std::initializer_list<float> p, const Stereo& in, float mix = 100, int note = -1) { Run r; return r.go(slot(type, p, mix), in, note); }
// the setting (0..100) whose value f(p) is v, f rising
float settingFor(const std::function<double(float)>& f, double v) { float a = 0, b = 100; for (int i = 0; i < 60; ++i) { const float m = 0.5f * (a + b); (f(m) < v ? a : b) = m; } return 0.5f * (a + b); }
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::strcmp(argv[1], "bench") == 0) {
        Stereo nz = silence(2);
        for (size_t i = 0; i < nz.L.size(); ++i) { nz.L[i] = 0.3f * noise(); nz.R[i] = 0.3f * noise(); }
        std::printf("cost, ns a stereo sample, and the price, cycles a sample (HALL, ROOM, FUZZ, COMPRESSOR, DOUBLER to compare):\n");
        for (int t : { INS_HALL, INS_ROOM, INS_FUZZ, INS_COMPRESSOR, INS_DOUBLER, INS_HALL16, INS_TANK, INS_CLOUD, INS_MULTIBAND, INS_LIMITER, INS_FREQSHIFT, INS_DIODE, INS_GRANULAR, INS_AMP, INS_POST }) {
            Run r;
            r.ip.provision(t);
            const InsertSlot s = slot(t, { 60, 50, 50, 70 }, 100);
            r.go(s, nz);
            double best = 1e9;
            for (int k = 0; k < 5; ++k) {
                const auto t0 = std::chrono::steady_clock::now();
                r.go(s, nz);
                best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(nz.L.size()));
            }
            std::printf("  %-11s %6.1f ns  %4d cycles\n", INSERT_NAMES[t], best, INS_COST[t]);
        }
        return 0;
    }

    // ================================================================ HALL 16: three bands, three decay times
    {
        const float dec = settingFor([](float p) { return fxl::hall16Time(p); }, 2.0);
        const float lo = settingFor([](float p) { return fxl::hall16Mult(p, 0); }, 2.0), hi = settingFor([](float p) { return fxl::hall16Mult(p, 2); }, 0.25);
        Stereo in = silence(9);
        in.L[size_t(0.1 * SR)] = in.R[size_t(0.1 * SR)] = 1;
        const Stereo o = through(INS_HALL16, { 50, dec, lo, hi }, in);
        std::vector<float> m(o.L.size());
        for (size_t i = 0; i < m.size(); ++i) m[i] = o.L[i] + o.R[i];
        struct B { double hz, q, want; const char* name; };
        const B bands[3] = { { 50, 2, 4.0, "low (50 Hz)" }, { 700, 2, 2.0, "mid (700 Hz)" }, { 16000, 2, 0.5, "high (16 kHz)" } };
        for (const B& b : bands) {
            const double t = rt60(band(m, b.hz, b.q), size_t(0.15 * SR));
            check(t > 0 && std::fabs(t / b.want - 1) < 0.15, std::string("HALL 16's ") + b.name + " decays in " + f2(t) + " s (" + f2(b.want) + " asked)");
        }
        check(peak(o.L) < 2 && rms(o.L, size_t(0.2 * SR), size_t(1 * SR)) > 1e-3, "HALL 16 rings, bounded (peak " + f2(peak(o.L)) + ")");
        double c = 0, el = 0, er = 0;
        for (size_t i = size_t(0.5 * SR); i < size_t(2 * SR); ++i) { c += double(o.L[i]) * o.R[i]; el += double(o.L[i]) * o.L[i]; er += double(o.R[i]) * o.R[i]; }
        check(std::fabs(c / std::sqrt(el * er)) < 0.3, "HALL 16's sides decorrelated (" + f2(c / std::sqrt(el * er)) + ")");
    }

    // ================================================================ TANK
    {
        Stereo in = silence(5);
        for (size_t i = size_t(0.1 * SR); i < size_t(0.15 * SR); ++i) in.L[i] = in.R[i] = 0.5f * noise();
        const Stereo a = through(INS_TANK, { 30, 40, 50, 0 }, in), b = through(INS_TANK, { 90, 40, 50, 0 }, in);
        const double ea = rms(a.L, size_t(2 * SR), size_t(3 * SR)), eb = rms(b.L, size_t(2 * SR), size_t(3 * SR));
        check(eb > ea * 10 && rms(b.L, size_t(0.2 * SR), size_t(0.5 * SR)) > 1e-3, "TANK: DECAY 90's tail 2 s on " + f2(db(eb / ea)) + " dB over DECAY 30's");
        double c = 0, el = 0, er = 0;
        for (size_t i = size_t(0.4 * SR); i < size_t(2 * SR); ++i) { c += double(b.L[i]) * b.R[i]; el += double(b.L[i]) * b.L[i]; er += double(b.R[i]) * b.R[i]; }
        check(std::fabs(c / std::sqrt(el * er)) < 0.3, "TANK's sides decorrelated (" + f2(c / std::sqrt(el * er)) + ")");
        // the pre-delay: nothing for its length
        Stereo late = silence(1);
        for (size_t i = size_t(0.3 * SR); i < size_t(0.35 * SR); ++i) late.L[i] = late.R[i] = 0.5f * noise();
        const Stereo p = through(INS_TANK, { 60, 40, 50, 100 }, late);
        check(peak(p.L, size_t(0.3 * SR), size_t(0.44 * SR)) < 1e-9 && peak(p.L, size_t(0.46 * SR), size_t(0.6 * SR)) > 1e-3, "TANK's PRE 100: silent for 150 ms (" + f2(db(peak(p.L, size_t(0.3 * SR), size_t(0.44 * SR)))) + " dB, then " + f2(db(peak(p.L, size_t(0.46 * SR), size_t(0.6 * SR)))) + ")");
    }

    // ================================================================ CLOUD
    {
        Stereo in = silence(2);
        const size_t at = size_t(0.1 * SR);
        in.L[at] = in.R[at] = 1;
        // TIME 1/8 at 120: 0.25 s
        const Stereo a = through(INS_CLOUD, { 2, 50, 0, 0 }, in), b = through(INS_CLOUD, { 2, 50, 100, 0 }, in);
        size_t pk = 0;
        for (size_t i = at; i < at + size_t(0.4 * SR); ++i) if (std::fabs(a.L[i]) > std::fabs(a.L[pk])) pk = i;
        const long late = long(pk) - long(at) - long(0.25 * SR);
        check(std::labs(late) <= 1, "CLOUD at DIFFUSE 0: the first echo on the eighth (" + std::to_string(late) + " samples off)");
        const size_t w0 = at + size_t(0.2 * SR), w1 = at + size_t(0.45 * SR);
        const double ca = peak(a.L, w0, w1) / rms(a.L, w0, w1), cb = peak(b.L, w0, w1) / rms(b.L, w0, w1);
        check(cb < ca / 4, "CLOUD at DIFFUSE 100 smears the echo: its crest " + f2(cb) + " against " + f2(ca));
        Stereo nz = silence(10);
        for (size_t i = 0; i < nz.L.size(); ++i) { nz.L[i] = 0.5f * noise(); nz.R[i] = 0.5f * noise(); }
        const Stereo c = through(INS_CLOUD, { 0, 100, 100, 100 }, nz);
        bool fin = true;
        for (float v : c.L) fin &= std::isfinite(v);
        check(fin && peak(c.L) < 6, "CLOUD at FEEDBACK 100 bounded (peak " + f2(peak(c.L)) + ")");
    }

    // ================================================================ MULTIBAND
    {
        double worst = 0;
        for (float split : { 0.f, 50.f, 100.f })
            for (double hz : { 25.0, 60.0, 120.0, 250.0, 480.0, 1000.0, 2400.0, 5000.0, 9000.0, 16000.0 }) {
                const Stereo in = tone(1, hz, 0.25), o = through(INS_MULTIBAND, { 60, 0, 50, split }, in);
                worst = std::max(worst, std::fabs(db(rms(o.L, size_t(0.5 * SR), size_t(SR)) / rms(in.L, size_t(0.5 * SR), size_t(SR)))));
            }
        check(worst < 0.1, "MULTIBAND at 1:1: the three bands sum flat, " + f2(worst) + " dB at worst from 25 Hz to 16 kHz");
        Stereo in = tone(2, 60, 0.5);
        for (size_t i = 0; i < in.L.size(); ++i) { const float h = float(0.03 * std::sin(2 * PI * 8000 * double(i) / SR)); in.L[i] += h; in.R[i] += h; }
        const InsertSlot s = slot(INS_MULTIBAND, { 40, 100, 50, 50 });
        const Stereo o = through(INS_MULTIBAND, { 40, 100, 50, 50 }, in);
        const double mk = -dyn::compGainDb(-18.f, -50 + 0.5f * s.p[0], dyn::ratio(s.p[1])); // (its makeup is reckoned from -18 dB; the COMPRESSOR's own is not)
        const double gl = db(amp(o.L, 60, size_t(SR), size_t(2 * SR)) / 0.5), gh = db(amp(o.L, 8000, size_t(SR), size_t(2 * SR)) / 0.03);
        check(std::fabs(gh - mk) < 0.5 && gl < mk - 10, "MULTIBAND: the loud 60 Hz down to " + f2(gl) + " dB, the quiet 8 kHz at the makeup's " + f2(gh) + " (" + f2(mk) + ")");
    }

    // ================================================================ LIMITER
    {
        const float ceilP = settingFor([](float p) { return fxl::limiterCeilingDb(p); }, -1.0);
        const double ceil = double(std::pow(10.f, fxl::limiterCeilingDb(ceilP) / 20)); // (as the engine works it out)
        Stereo in = silence(6);
        for (size_t i = 0; i < in.L.size(); ++i) { // drums: clicks and bursts, a bass, at random levels
            const double t = double(i) / SR, beat = std::fmod(t, 0.25);
            const double hit = beat < 0.002 ? 1.5 : std::exp(-beat * 30) * noise();
            in.L[i] = float(hit + 0.4 * std::sin(2 * PI * 55 * t) * (1 + std::sin(t)));
            in.R[i] = float(hit * 0.7 + 0.4 * std::sin(2 * PI * 82 * t));
        }
        double worst = 0;
        for (float inP : { 0.f, 50.f, 100.f }) for (float rel : { 0.f, 100.f }) for (float look : { 0.f, 50.f, 100.f }) {
            const Stereo o = through(INS_LIMITER, { inP, ceilP, rel, look }, in);
            worst = std::max(worst, std::max(peak(o.L, size_t(0.1 * SR)), peak(o.R, size_t(0.1 * SR))) / ceil); // (after the insert's 10 ms fade in from dry)
        }
                check(worst <= 1 + 1e-6, "LIMITER: the ceiling never passed (the loudest " + f2(db(worst)) + " dB from it), every INPUT, RELEASE and LOOK");
        const int L = fxl::limiterLook(50, SR);
        const Stereo q = tone(1, 440, 0.1), oq = through(INS_LIMITER, { 0, ceilP, 50, 50 }, q);
        double d = 0;
        for (size_t i = size_t(L); i < q.L.size(); ++i) d = std::max(d, double(std::fabs(oq.L[i] - q.L[i - size_t(L)])));
        check(d < 1e-6, "LIMITER: a quiet part through unchanged, " + std::to_string(L) + " samples late");
        const Stereo om = through(INS_LIMITER, { 0, ceilP, 50, 50 }, q, 50);
        d = 0;
        for (size_t i = size_t(L); i < q.L.size(); ++i) d = std::max(d, double(std::fabs(om.L[i] - q.L[i - size_t(L)])));
        check(d < 1e-6, "LIMITER at MIX 50: the dry as late as the wet");
        // a loud sine turned down, as a sine: its third harmonic far under a clip's
        const Stereo ls = tone(2, 200, 0.9), ol = through(INS_LIMITER, { 50, ceilP, 30, 50 }, ls);
        std::vector<float> clip(ls.L.size());
        const double gin = std::pow(10.0, 0.24 * 50 / 20);
        for (size_t i = 0; i < clip.size(); ++i) clip[i] = float(std::clamp(ls.L[i] * gin, -ceil, ceil));
        const double h3 = db(amp(ol.L, 600, size_t(SR), size_t(2 * SR)) / amp(ol.L, 200, size_t(SR), size_t(2 * SR))), c3 = db(amp(clip, 600, size_t(SR), size_t(2 * SR)) / amp(clip, 200, size_t(SR), size_t(2 * SR)));
        check(h3 < c3 - 20 && amp(ol.L, 200, size_t(SR), size_t(2 * SR)) > 0.8, "LIMITER: a loud sine's third harmonic " + f2(h3) + " dB, a clip's " + f2(c3));
    }

    // ================================================================ FREQ SHIFT
    {
        const float up = settingFor([](float p) { return fxl::shiftHz(p); }, 100), down = settingFor([](float p) { return fxl::shiftHz(p); }, -100);
        const Stereo in = tone(1.5, 1000, 0.5);
        const size_t a = size_t(0.5 * SR), b = size_t(1.5 * SR);
        const Stereo u = through(INS_FREQSHIFT, { up, 0, 0, 0 }, in), d = through(INS_FREQSHIFT, { down, 0, 0, 0 }, in);
        const double u1 = amp(u.L, 1100, a, b), u0 = amp(u.L, 900, a, b), d1 = amp(d.L, 900, a, b), d0 = amp(d.L, 1100, a, b);
        check(std::fabs(db(u1 / 0.5)) < 0.5 && db(u0 / u1) < -40, "FREQ SHIFT +100 Hz: 1 kHz to 1100 Hz (" + f2(db(u1 / 0.5)) + " dB), its image " + f2(db(u0 / u1)) + " dB");
        check(std::fabs(db(d1 / 0.5)) < 0.5 && db(d0 / d1) < -40, "FREQ SHIFT -100 Hz: 1 kHz to 900 Hz, its image " + f2(db(d0 / d1)) + " dB");
        // the image across the band: 60 Hz, 5 kHz and 15 kHz moved up 100
        double worst = -999;
        for (double hz : { 60.0, 5000.0, 15000.0 }) { const Stereo t = tone(1.5, hz, 0.5), o = through(INS_FREQSHIFT, { up, 0, 0, 0 }, t); worst = std::max(worst, db(amp(o.L, hz - 100, a, b) / amp(o.L, hz + 100, a, b))); }
        check(worst < -35, "FREQ SHIFT: the image 35 dB down from 60 Hz to 15 kHz (" + f2(worst) + " at worst)");
        const Stereo s = through(INS_FREQSHIFT, { up, 0, 100, 0 }, in);
        check(amp(s.R, 900, a, b) > 10 * amp(s.R, 1100, a, b) && amp(s.L, 1100, a, b) > 10 * amp(s.L, 900, a, b), "FREQ SHIFT SPREAD 100: the right side down as the left goes up");
        const Stereo n = through(INS_FREQSHIFT, { 75, 0, 0, 1 }, in, 100, 57); // (A3, 220 Hz; SHIFT 75: once the note)
        check(amp(n.L, 1220, a, b) > 10 * amp(n.L, 780, a, b) && std::fabs(db(amp(n.L, 1220, a, b) / 0.5)) < 0.5, "FREQ SHIFT on the NOTE: 1 kHz up by the note's 220 Hz");
    }

    // ================================================================ DIODE CLIP
    {
        double worst = 0;
        for (double x = -12; x < 300; x += 0.37) {
            double y = x > 1 ? x - std::log(x) : std::exp(x);
            for (int i = 0; i < 60; ++i) y -= (y + std::log(y) - x) * y / (1 + y);
            worst = std::max(worst, std::fabs(fxl::omega(float(x)) - y) / y);
        }
        check(worst < 4e-6, "the omega function within " + f2(worst * 1e6) + "e-6 of itself, -12 to 300");
        const float lv = 66.6667f;
        const double level = std::pow(10.0, (-12 + 18 * lv / 100) / 20) / 0.7;
        const Stereo s = tone(1, 100, 0.001), o = through(INS_DIODE, { 0, 50, 0, lv }, s);
        const double g = db(amp(o.L, 100, size_t(0.5 * SR), size_t(SR)) / 0.001);
        check(std::fabs(g - db(level)) < 0.3, "DIODE CLIP small: linear at its LEVEL's gain (" + f2(g) + " dB, " + f2(db(level)) + ")");
        const Stereo big = tone(1, 200, 0.5);
        const Stereo o7 = through(INS_DIODE, { 70, 100, 0, lv }, big), o10 = through(INS_DIODE, { 100, 100, 0, lv }, big);
        const double p7 = peak(o7.L, size_t(0.5 * SR)), p10 = peak(o10.L, size_t(0.5 * SR));
        check(p10 < 1.2 * level && p10 / p7 < 1.25, "DIODE CLIP driven: clipped near the diodes' knee (peaks " + f2(p7) + ", " + f2(p10) + " for 9 dB more DRIVE)");
        const Stereo s0 = through(INS_DIODE, { 60, 100, 0, lv }, big), s1 = through(INS_DIODE, { 60, 100, 100, lv }, big);
        const double h0 = db(amp(s0.L, 400, size_t(0.5 * SR), size_t(SR)) / amp(s0.L, 200, size_t(0.5 * SR), size_t(SR)));
        const double h1 = db(amp(s1.L, 400, size_t(0.5 * SR), size_t(SR)) / amp(s1.L, 200, size_t(0.5 * SR), size_t(SR)));
        check(h0 < -60 && h1 > -30, "DIODE CLIP ASYM: the second harmonic " + f2(h0) + " dB at 0, " + f2(h1) + " at 100");
    }

    // ================================================================ all of them
    {
        Stereo nz = silence(3);
        for (size_t i = 0; i < nz.L.size(); ++i) { const float v = i % 9000 == 100 ? 4.f : 0.8f * noise(); nz.L[i] = v; nz.R[i] = 0.8f * noise(); }
        bool good = true;
        for (int t = INS_HALL16; t <= INS_AMP; ++t)
            for (float p : { 0.f, 100.f }) for (float q : { 0.f, 100.f }) {
                const Stereo o = through(t, { p, q, 100 - p, q }, nz);
                bool fin = true;
                for (size_t i = 0; i < o.L.size(); ++i) fin &= std::isfinite(o.L[i]) && std::isfinite(o.R[i]);
                const double pk = std::max(peak(o.L), peak(o.R));
                if (!fin || pk > 16) { good = false; std::printf("     %s at %.0f %.0f: %s, peak %.1f\n", INSERT_NAMES[t], double(p), double(q), fin ? "finite" : "NOT FINITE", pk); }
            }
        check(good, "every library insert finite and bounded at its corners, under noise and clicks");
        const Stereo in = tone(0.3, 300, 0.3);
        bool dry = true, wet = true;
        for (int t = INS_HALL16; t <= INS_AMP; ++t) {
            Run lazy(true);
            const Stereo o = lazy.go(slot(t, { 60, 60, 60, 60 }), in, -1, false);
            for (size_t i = 0; i < o.L.size(); ++i) dry &= o.L[i] == in.L[i];
            lazy.ip.provisionPack(t); // (what the engine calls when a song asks for one)
            const Stereo w = lazy.go(slot(t, { 60, 60, 60, 60 }), in, -1, false);
            double d = 0;
            for (size_t i = 0; i < w.L.size(); ++i) d = std::max(d, double(std::fabs(w.L[i] - in.L[i])));
            wet &= d > 1e-3;
        }
        check(dry && wet, "each passes the track dry until it is made, and works once the song has asked for it");
        bool nat = true;
        for (int t = INS_HALL16; t <= INS_AMP; ++t) {
            nat &= mc::nativeCost(INSERT_NAMES[t]) == INS_COST[t];
            std::unique_ptr<mc::Native> n = mc::makeNative(INSERT_NAMES[t], SR);
            if (!n) { nat = false; continue; }
            std::vector<float> l(4096), r(4096);
            for (size_t i = 0; i < l.size(); ++i) l[i] = r[i] = float(0.3 * std::sin(2 * PI * 300 * double(i) / SR));
            const float p[4] = { 60, 60, 60, 60 };
            double d = 0;
            for (size_t i = 0; i < l.size(); i += 64) {
                std::vector<float> l0(l.begin() + long(i), l.begin() + long(i + 64));
                n->run(&l[i], &r[i], 64, p, 120, 0, 0);
                for (size_t j = 0; j < 64; ++j) d = std::max(d, double(std::fabs(l[i + j] - l0[j])));
            }
            nat &= d > 1e-3;
        }
        check(nat, "each is a NATIVE block of the microcode, at its insert's price");
    }

    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
