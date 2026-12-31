// The ISD-88, measured (rev B's proof, spec section 12): aliasing on swept saw, pulse and FM feedback; THD and
// aliasing through drive, grit and crush; the filters' response and their stability under fast cutoff
// modulation; CPU per voice for each operator type and for the demo songs; voice-to-voice spread; and the
// loudness (LUFS) of every patch preset at C3.
//
// Every number is printed as "M <key> <value>" (one per line, so two runs diff cleanly) under a readable table.
//   s88measure            everything
//   s88measure quick      skips the slow parts (the demo songs' CPU, every preset's loudness)
// Run it before and after a change to the voice; the numbers are the record (no pass or fail here: s88sound
// and s88test are the tests).
#include "../src/stellate88/Studio.h"
#if __has_include("../src/stellate88/Filter.h")
#include "../src/stellate88/Filter.h"
#define S88_HAS_FILTER_H 1
#endif
#include <algorithm>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
constexpr double TAU = 6.283185307179586;

std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
}
void M(const std::string& key, double v) { std::printf("M %s %.4g\n", key.c_str(), v); }

// ------------------------------------------------------------------ analysis
void fft(std::vector<std::complex<double>>& a) {
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = -TAU / double(len);
        const std::complex<double> wl(std::cos(ang), std::sin(ang));
        for (size_t i = 0; i < n; i += len) {
            std::complex<double> w(1);
            for (size_t j = 0; j < len / 2; ++j) { const auto u = a[i + j], v = a[i + j + len / 2] * w; a[i + j] = u + v; a[i + j + len / 2] = u - v; w *= wl; }
        }
    }
}
// power spectrum, Blackman-Harris window (sidelobes under -92 dB)
std::vector<double> power(const std::vector<float>& x, size_t a, size_t n) {
    std::vector<std::complex<double>> b(n);
    for (size_t i = 0; i < n; ++i) {
        const double w = TAU * double(i) / double(n);
        b[i] = (a + i < x.size() ? x[a + i] : 0) * (0.35875 - 0.48829 * std::cos(w) + 0.14128 * std::cos(2 * w) - 0.01168 * std::cos(3 * w));
    }
    fft(b);
    std::vector<double> m(n / 2);
    for (size_t i = 0; i < n / 2; ++i) m[i] = std::norm(b[i]);
    return m;
}
// Welch: the mean power spectrum over hops
std::vector<double> welch(const std::vector<float>& x, size_t a, size_t b, size_t n) {
    std::vector<double> acc(n / 2, 0);
    int k = 0;
    for (size_t s = a; s + n <= b && s + n <= x.size(); s += n / 2, ++k) {
        const auto p = power(x, s, n);
        for (size_t i = 0; i < acc.size(); ++i) acc[i] += p[i];
    }
    for (auto& v : acc) v /= std::max(1, k);
    return acc;
}
// energy of a periodic tone that is not at its harmonics (aliasing, noise), relative to the harmonics, in dB
double inharmonicDb(const std::vector<float>& x, size_t a, double f0, double maxHz = 20000) {
    const size_t n = 32768;
    const auto m = power(x, a, n);
    double h = 0, o = 0;
    const double bin = SR / double(n);
    for (size_t i = 3; i < m.size(); ++i) {
        const double f = double(i) * bin;
        if (f > maxHz) break;
        const double k = std::round(f / f0), d = std::fabs(f - k * f0);
        (k >= 1 && d < 6 * bin ? h : o) += m[i];
    }
    return 10 * std::log10((o + 1e-30) / (h + 1e-30));
}
// THD: harmonics 2..10 against the fundamental, in dB (and the energy off the harmonics, for THD+N)
void thd(const std::vector<float>& x, size_t a, double f0, double& thdDb, double& offDb) {
    const size_t n = 32768;
    const auto m = power(x, a, n);
    const double bin = SR / double(n);
    double fund = 0, harm = 0, off = 0;
    for (size_t i = 3; i < m.size(); ++i) {
        const double f = double(i) * bin;
        if (f > 20000) break;
        const double k = std::round(f / f0), d = std::fabs(f - k * f0);
        if (k == 1 && d < 6 * bin) fund += m[i];
        else if (k >= 2 && k <= 10 && d < 6 * bin) harm += m[i];
        else if (!(k >= 1 && d < 6 * bin)) off += m[i];
    }
    thdDb = 10 * std::log10((harm + 1e-30) / (fund + 1e-30));
    offDb = 10 * std::log10((off + 1e-30) / (fund + 1e-30));
}
double rms(const std::vector<float>& x, size_t a, size_t b) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
// frequency by zero crossings (linear interpolation), over [a, b): precise to a hundredth of a cent on a sine
double zcFreq(const std::vector<float>& x, size_t a, size_t b) {
    double first = -1, last = -1;
    int n = 0;
    for (size_t i = a + 1; i < b && i < x.size(); ++i)
        if (x[i - 1] < 0 && x[i] >= 0) {
            const double t = double(i - 1) + double(-x[i - 1]) / double(x[i] - x[i - 1]);
            if (first < 0) first = t; else ++n;
            last = t;
        }
    return n > 0 ? SR * n / (last - first) : 0;
}
double centroid(const std::vector<float>& x, size_t a, size_t b) {
    const auto m = welch(x, a, b, 4096);
    double s = 0, w = 0;
    for (size_t i = 1; i < m.size(); ++i) { const double mm = std::sqrt(m[i]); s += mm * double(i); w += mm; }
    return w > 0 ? s / w * SR / 4096 : 0;
}

// ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks with 75% overlap, -70 LUFS and -10 LU gates)
double lufs(const std::vector<float>& L, const std::vector<float>& R) {
    struct Biquad {
        double b0, b1, b2, a1, a2, z1 = 0, z2 = 0;
        double run(double x) { const double y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
    };
    auto kw = [](const std::vector<float>& x) {
        // the BS.1770 pre-filter (a high shelf) and RLB high-pass, made for this rate
        const double f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
        const double K = std::tan(3.141592653589793 * f0 / SR), Vh = std::pow(10.0, G / 20), Vb = std::pow(Vh, 0.4996667741545416);
        const double a0 = 1 + K / Q + K * K;
        Biquad s1 { (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0 };
        const double f1 = 38.13547087602444, Q1 = 0.5003270373238773, K1 = std::tan(3.141592653589793 * f1 / SR);
        const double a01 = 1 + K1 / Q1 + K1 * K1;
        Biquad s2 { 1, -2, 1, 2 * (K1 * K1 - 1) / a01, (1 - K1 / Q1 + K1 * K1) / a01 };
        std::vector<double> y(x.size());
        for (size_t i = 0; i < x.size(); ++i) y[i] = s2.run(s1.run(x[i]));
        return y;
    };
    const auto yl = kw(L), yr = kw(R);
    const size_t blk = size_t(0.4 * SR), hop = blk / 4;
    std::vector<double> z;
    for (size_t s = 0; s + blk <= yl.size(); s += hop) {
        double e = 0;
        for (size_t i = s; i < s + blk; ++i) e += yl[i] * yl[i] + yr[i] * yr[i];
        z.push_back(e / double(blk));
    }
    auto gated = [&](double thr) {
        double s = 0;
        int n = 0;
        for (double e : z) if (-0.691 + 10 * std::log10(e + 1e-30) > thr) { s += e; ++n; }
        return n ? -0.691 + 10 * std::log10(s / n) : -100.0;
    };
    const double abs = gated(-70);
    return abs <= -100 ? -100 : gated(abs - 10);
}

// ------------------------------------------------------------------ a one-track song around a patch
struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig(const std::string& lib, const std::string& wav) {
        studio.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        studio.prepare(SR, BLOCK);
    }
    void song(const std::string& patch, int mode = 0, const std::string& kit = "") {
        const std::string s = "{\"v\":5,\"name\":\"T\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"tracks\":[{\"name\":\"A\",\"mode\":" + std::to_string(mode) +
                              ",\"patch\":" + patch + (kit.empty() ? "" : ",\"kit\":" + kit) + ",\"lyric\":\"la la\",\"level\":100}],\"master\":80}";
        if (!studio.setSong(s)) std::printf("bad song json: %s\n", s.c_str());
        studio.engine().allOff();
        studio.engine().process(L.data(), R.data(), nullptr, BLOCK);
    }
    struct Ev { double t; int on, note, vel; };
    // renders; mono (L+R)/2, or both channels into l and r
    std::vector<float> render(double secs, const std::vector<Ev>& evs, double* cpu = nullptr, std::vector<float>* l = nullptr, std::vector<float>* r = nullptr) {
        std::vector<float> out;
        Engine& e = studio.engine();
        size_t k = 0;
        const int blocks = int(secs * SR / BLOCK);
        double used = 0;
        for (int b = 0; b < blocks; ++b) {
            const double t = double(b) * BLOCK / SR;
            for (; k < evs.size() && evs[k].t <= t; ++k) {
                if (evs[k].on) e.noteOn(0, evs[k].note, evs[k].vel);
                else e.noteOff(0, evs[k].note);
            }
            const auto t0 = std::chrono::steady_clock::now();
            e.process(L.data(), R.data(), nullptr, BLOCK);
            used += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
            for (int i = 0; i < BLOCK; ++i) {
                out.push_back((L[size_t(i)] + R[size_t(i)]) * 0.5f);
                if (l != nullptr) l->push_back(L[size_t(i)]);
                if (r != nullptr) r->push_back(R[size_t(i)]);
            }
        }
        if (cpu != nullptr) *cpu = used / secs;
        return out;
    }
};

const std::string ENV = "\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}";
std::string patch(const std::string& ops, const std::string& fields) {
    return "{\"name\":\"P\",\"algo\":11,\"level\":90,\"keytrack\":0,\"slop\":0," + fields + ",\"ops\":[" + ops + "]}";
}
} // namespace

int main(int argc, char** argv) {
    const bool quick = argc > 1 && std::strcmp(argv[1], "quick") == 0;
    const std::string ui = S88_UI_DIR;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    Rig rig(lib, wav);
    rig.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());

    // s88measure play <song> [seconds]: just play a demo song (for a profiler), and print its CPU
    if (argc > 2 && std::strcmp(argv[1], "play") == 0) {
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, 128);
        std::vector<float> L(128), R(128);
        bool h = false;
        Json a = Json::array();
        a.push(Json(readFile(ui + "/songs/" + argv[2] + ".json")));
        st.call("setSong", a, h);
        st.call("play", Json::array(), h);
        const double secs = argc > 3 ? std::atof(argv[3]) : 30;
        const auto t0 = std::chrono::steady_clock::now();
        for (int b = 0; b < int(secs * SR / 128); ++b) st.engine().process(L.data(), R.data(), nullptr, 128);
        std::printf("%s: %.2f%% of a core\n", argv[2], std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / secs * 100);
        return 0;
    }

    // ================================================================ 1. aliasing: saw, pulse and FM feedback, stepped up the keyboard
    std::printf("\n1. ALIASING: energy off the harmonics (below 20 kHz) against the harmonics, dB; filter off\n");
    std::printf("   %-14s", "note:");
    const int notes[] = { 72, 84, 91, 96, 100, 103, 106, 108 };
    for (int n : notes) std::printf("%7.0f", noteHz(n));
    std::printf("    worst   mean\n");
    struct Al { const char* key; std::string op; };
    const std::vector<Al> al = {
        { "saw", "{\"type\":\"OSC\",\"wave\":2," + ENV + "}" },
        { "pulse30", "{\"type\":\"OSC\",\"wave\":3,\"pw\":30," + ENV + "}" },
        { "fm_fb50", "{\"type\":\"FM\",\"fb\":50," + ENV + "}" },
        { "fm_fb100", "{\"type\":\"FM\",\"fb\":100," + ENV + "}" },
        { "fm_fb100_sq", "{\"type\":\"FM\",\"fb\":100,\"pos\":127," + ENV + "}" },
        { "pd_saw90", "{\"type\":\"PD\",\"wave\":0,\"pos\":90," + ENV + "}" },
        { "pd_square127", "{\"type\":\"PD\",\"wave\":1,\"pos\":127," + ENV + "}" },
        { "pd_reso2_100", "{\"type\":\"PD\",\"wave\":6,\"pos\":100," + ENV + "}" },
    };
    for (const auto& c : al) {
        rig.song(patch(c.op, "\"filter\":0"));
        std::printf("   %-14s", c.key);
        double worst = -300, mean = 0;
        for (int n : notes) {
            const auto x = rig.render(1.0, { { 0.0, 1, n, 110 } });
            const double db = inharmonicDb(x, size_t(0.2 * SR), noteHz(n));
            worst = std::max(worst, db);
            mean += db / double(std::size(notes));
            std::printf("%7.1f", db);
            rig.studio.engine().allOff();
        }
        std::printf("   %6.1f %6.1f\n", worst, mean);
        M(std::string("alias.") + c.key + ".worst", worst);
        M(std::string("alias.") + c.key + ".mean", mean);
    }

    // ================================================================ 2. THD and aliasing through drive, grit and crush
    std::printf("\n2. NONLINEARITIES: THD (harmonics 2-10) and the energy off the harmonics (aliasing, noise), dB re the fundamental\n");
    {
        struct Nl { const char* key; std::string fields; std::string op; int note; };
        const std::string sine = "{\"type\":\"OSC\",\"wave\":0," + ENV + "}";
        const std::string saw = "{\"type\":\"OSC\",\"wave\":2," + ENV + "}";
        const std::vector<Nl> nl = {
            { "clean_sine_220", "\"filter\":0", sine, 57 },
            { "drive64_220", "\"filter\":0,\"drive\":64", sine, 57 },
            { "drive127_220", "\"filter\":0,\"drive\":127", sine, 57 },
            { "drive127_2637", "\"filter\":0,\"drive\":127", sine, 100 },
            { "drive127_saw_1319", "\"filter\":0,\"drive\":127", saw, 88 },
            { "lp12_open_drive0_220", "\"filter\":1,\"cut\":127,\"res\":0", sine, 57 },
            { "lp12_open_drive127_2637", "\"filter\":1,\"cut\":127,\"res\":0,\"drive\":127", sine, 100 },
            { "lp24_open_drive127_2637", "\"filter\":2,\"cut\":127,\"res\":0,\"drive\":127", sine, 100 },
            { "grit_220", "\"filter\":1,\"cut\":100,\"res\":0,\"grit\":1", sine, 57 },
            { "grit_2637", "\"filter\":1,\"cut\":127,\"res\":0,\"grit\":1", sine, 100 },
            { "crush32_saw_220", "\"filter\":0,\"crush\":32", saw, 57 },
            { "crush64_sine_1047", "\"filter\":0,\"crush\":64", sine, 84 },
            { "crush64_saw_220", "\"filter\":0,\"crush\":64", saw, 57 },
        };
        std::printf("   %-26s %8s %8s\n", "", "THD", "off-harm");
        for (const auto& c : nl) {
            rig.song(patch(c.op, c.fields));
            const auto x = rig.render(1.0, { { 0.0, 1, c.note, 110 } });
            double t = 0, o = 0;
            thd(x, size_t(0.2 * SR), noteHz(c.note), t, o);
            std::printf("   %-26s %8.1f %8.1f\n", c.key, t, o);
            M(std::string("nl.") + c.key + ".thd", t);
            M(std::string("nl.") + c.key + ".off", o);
            rig.studio.engine().allOff();
        }
    }

    // ================================================================ 3. filters: response and stability
    std::printf("\n3. FILTERS: response to white noise (gain re the unfiltered noise, dB), slop 0, keytrack 0\n");
    {
        const std::string noise = "{\"type\":\"OSC\",\"wave\":6,\"fixed\":1,\"hz\":20000,\"keytrack\":0,\"level\":20," + ENV + "}";
        rig.song(patch(noise, "\"filter\":0"));
        const auto ref = welch(rig.render(4.0, { { 0.0, 1, 60, 127 } }), size_t(0.1 * SR), size_t(4.0 * SR), 4096);
        rig.studio.engine().allOff();
        const char* modes[] = { "", "LOW12", "LOW24", "BAND", "HIGH", "NOTCH", "DIODE" };
        const int nModes = 5 + (std::getenv("S88_DIODE") != nullptr ? 1 : 0);
        std::printf("   %-7s %4s %4s %9s %8s %9s %8s %8s %8s %8s\n", "mode", "cut", "res", "fc (map)", "peak Hz", "peak dB", "-3dB Hz", "g@fc/4", "g@fc", "g@fc*4");
        for (int m = 1; m <= nModes; ++m)
            for (int cut : { 40, 70, 100 })
                for (int res : { 0, 64, 100 }) {
                    rig.song(patch(noise, "\"filter\":" + std::to_string(m) + ",\"cut\":" + std::to_string(cut) + ",\"res\":" + std::to_string(res)));
                    const auto y = welch(rig.render(4.0, { { 0.0, 1, 60, 127 } }), size_t(0.1 * SR), size_t(4.0 * SR), 4096);
                    rig.studio.engine().allOff();
                    const double fc = 20 * std::pow(2.0, cut / 127.0 * 9.8), bin = SR / 4096;
                    std::vector<double> g(y.size());
                    for (size_t i = 0; i < y.size(); ++i) g[i] = 10 * std::log10((y[i] + 1e-30) / (ref[i] + 1e-30));
                    // smooth over a third of an octave's worth of bins at least 3
                    std::vector<double> gs(g.size());
                    for (size_t i = 1; i < g.size(); ++i) {
                        const size_t w = std::max<size_t>(1, i / 12);
                        double s = 0;
                        int k = 0;
                        for (size_t j = i > w ? i - w : 1; j <= std::min(g.size() - 1, i + w); ++j) { s += g[j]; ++k; }
                        gs[i] = s / k;
                    }
                    size_t pk = 2;
                    for (size_t i = 2; i < size_t(20000 / bin); ++i) if (gs[i] > gs[pk]) pk = i;
                    auto at = [&](double f) { return gs[std::clamp(size_t(std::lround(f / bin)), size_t(1), gs.size() - 1)]; };
                    // the -3 dB point relative to the passband (LOW: below; HIGH: above)
                    double f3 = 0;
                    if (m == 1 || m == 2 || m == 6) { const double pb = at(fc / 8); for (size_t i = size_t(fc / 8 / bin); i < gs.size(); ++i) if (gs[i] < pb - 3 && double(i) * bin > fc / 4) { f3 = double(i) * bin; break; } }
                    if (m == 4) { const double pb = at(std::min(16000.0, fc * 8)); for (size_t i = size_t(std::min(16000.0, fc * 8) / bin); i > 1; --i) if (gs[i] < pb - 3) { f3 = double(i) * bin; break; } }
                    const std::string key = std::string("filt.") + modes[m] + ".c" + std::to_string(cut) + ".r" + std::to_string(res);
                    std::printf("   %-7s %4d %4d %9.0f %8.0f %9.1f %8.0f %8.1f %8.1f %8.1f\n", modes[m], cut, res, fc, double(pk) * bin, gs[pk], f3, at(fc / 4), at(fc), at(fc * 4));
                    M(key + ".gFc", at(fc));
                    M(key + ".peakHz", double(pk) * bin);
                    M(key + ".peakDb", gs[pk]);
                    if (f3 > 0) M(key + ".f3", f3);
                    M(key + ".gQuarter", at(fc / 4));
                    M(key + ".gFour", at(fc * 4));
                }
    }
    std::printf("\n   stability: a saw through each mode at full resonance and drive, cutoff swept by a fast LFO (82 Hz S&H, +-127)\n");
    {
        const std::string saw = "{\"type\":\"OSC\",\"wave\":2,\"level\":100," + ENV + "}";
        for (int m = 1; m <= 6; ++m) {
            if (m == 6 && std::getenv("S88_DIODE") == nullptr) break;
            for (int shape : { 6, 0 }) {
                rig.song(patch(saw, "\"filter\":" + std::to_string(m) + ",\"cut\":64,\"res\":127,\"drive\":127,\"lfo\":[{\"shape\":" + std::to_string(shape) +
                                         ",\"rate\":127,\"retrig\":1},{}],\"mod\":[{\"src\":2,\"dst\":2,\"amt\":100}]"));
                const auto x = rig.render(3.0, { { 0.0, 1, 45, 127 } });
                rig.studio.engine().allOff();
                double pk = 0;
                long bad = 0, den = 0;
                for (float v : x) { if (!std::isfinite(v)) ++bad; else if (v != 0 && std::fabs(v) < 1.2e-38f) ++den; pk = std::max(pk, double(std::fabs(v))); }
                const double zip = [&] { // the zipper: the energy of the second difference against the signal's
                    double a = 0, b = 0;
                    for (size_t i = 2; i < x.size(); ++i) { const double d = x[i] - 2.0 * x[i - 1] + x[i - 2]; a += d * d; b += double(x[i]) * x[i]; }
                    return 10 * std::log10((a + 1e-30) / (b + 1e-30));
                }();
                std::printf("   mode %d lfo %s: peak %.3f, NaN %ld, denormal %ld, 2nd-difference energy %.1f dB\n", m, shape == 6 ? "S&H " : "sine", pk, bad, den, zip);
                const std::string key = "stab.m" + std::to_string(m) + (shape == 6 ? ".sh" : ".sine");
                M(key + ".peak", pk);
                M(key + ".bad", double(bad + den));
                M(key + ".d2", zip);
            }
        }
    }
#ifdef S88_HAS_FILTER_H
    std::printf("\n   audio-rate: the rev B filters alone, cutoff modulated per sample by a 1 kHz sine over +-3 octaves, full resonance\n");
    for (int m = 1; m <= 6; ++m) {
        isd::Filter f;
        float pk = 0;
        long bad = 0;
        uint32_t s = 1;
        double ph = 0, mph = 0;
        for (int i = 0; i < int(SR * 2); ++i) {
            ph += 110 / SR; ph -= std::floor(ph);
            mph += 1000 / SR; mph -= std::floor(mph);
            s = s * 1664525u + 1013904223u;
            const float x = float(2 * ph - 1) + float(int32_t(s)) / 2147483648.f * 0.1f;
            const double fc = 1000 * std::pow(2.0, 3 * std::sin(TAU * mph));
            f.set(m, fc, 1.0, SR, false);
            float l = x, r = x;
            f.tick(l, r);
            if (!std::isfinite(l)) ++bad;
            pk = std::max(pk, std::fabs(l));
        }
        std::printf("   mode %d: peak %.3f, NaN %ld\n", m, double(pk), bad);
        M("audiorate.m" + std::to_string(m) + ".peak", pk);
    }
#endif

    // ================================================================ 4. CPU per voice, per operator type (8 voices held, LOW 12 on)
    std::printf("\n4. CPU per voice: eight voices held on one POLY track, filter LOW 12; ns per voice per sample (and %% of a core per voice)\n");
    {
        struct Cp { const char* key; std::string ops; std::string fields; };
        const std::string e = ENV;
        const std::vector<Cp> cp = {
            { "OSC_SAW", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "" },
            { "OSC_PULSE", "{\"type\":\"OSC\",\"wave\":3," + e + "}", "" },
            { "OSC_SINE", "{\"type\":\"OSC\",\"wave\":0," + e + "}", "" },
            { "FM_fb50", "{\"type\":\"FM\",\"fb\":50," + e + "}", "" },
            { "TABLE", "{\"type\":\"TABLE\",\"table\":\"SAW\",\"pos\":60," + e + "}", "" },
            { "PD", "{\"type\":\"PD\",\"wave\":0,\"pos\":90," + e + "}", "" },
            { "PLUCK", "{\"type\":\"PLUCK\",\"wave\":0,\"pos\":90,\"damp\":20," + e + "}", "" },
            { "SAMPLE", "{\"type\":\"SAMPLE\",\"sample\":\"GRAND PIANO\"," + e + "}", "" },
            { "VOICE", "{\"type\":\"VOICE\",\"choir\":1," + e + "}", "" },
            { "DRUM_BOOM", "{\"type\":\"DRUM\",\"wave\":0,\"env\":{\"a\":0,\"d\":4000,\"s\":0,\"r\":100}}", "" },
            { "FM4_STACK", "{\"type\":\"FM\",\"ratio\":4," + e + "},{\"type\":\"FM\",\"ratio\":3," + e + "},{\"type\":\"FM\",\"ratio\":5," + e + "},{\"type\":\"FM\",\"fb\":40," + e + "}", "\"algo\":0" },
            { "SAW_UNI4_LP24", "{\"type\":\"OSC\",\"wave\":2,\"unison\":4," + e + "}", "\"filter\":2" },
            { "SAW_DRIVE_LP24", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":2,\"drive\":80,\"res\":80" },
            { "SAW_NOFILTER", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0" },
            // (the voice's own parts, priced apart for the budget (section 22): each against SAW_NOFILTER)
            { "SAW_LP24", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":2" },
            { "SAW_BAND", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":3" },
            { "SAW_ACID", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":6" },
            { "SAW_DRIVE", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"drive\":80" },
            { "SAW_BITS8", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"bits\":8" },
            { "SAW_RATE11K", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"rate\":3" },
            { "SAW_CRUSH", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"crush\":50" },
            { "SAW_GRIT", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"grit\":1" },
            { "SAW_AGE", "{\"type\":\"OSC\",\"wave\":2," + e + "}", "\"filter\":0,\"age\":50" },
            { "SAW_UNI4_NOFILTER", "{\"type\":\"OSC\",\"wave\":2,\"unison\":4," + e + "}", "\"filter\":0" },
            { "FM4_NOFILTER", "{\"type\":\"FM\",\"ratio\":4," + e + "},{\"type\":\"FM\",\"ratio\":3," + e + "},{\"type\":\"FM\",\"ratio\":5," + e + "},{\"type\":\"FM\",\"fb\":40," + e + "}", "\"algo\":0,\"filter\":0" },
        };
        for (const auto& c : cp) {
            const std::string f = "\"filter\":1,\"cut\":90,\"res\":30" + (c.fields.empty() ? "" : "," + c.fields);
            std::string fields = c.fields.find("filter") != std::string::npos ? c.fields + ",\"cut\":90" + (c.fields.find("res") == std::string::npos ? ",\"res\":30" : "") : f;
            rig.song(patch(c.ops, fields));
            std::vector<Rig::Ev> evs;
            for (int k = 0; k < 8; ++k) evs.push_back({ 0.0, 1, 48 + k * 2, 100 });
            if (std::strncmp(c.key, "DRUM", 4) == 0) // a drum dies away: hit it again
                for (int r = 1; r < 10; ++r) for (int k = 0; k < 8; ++k) evs.push_back({ r * 0.5, 1, 48 + k * 2, 100 });
            double best = 1e9;
            for (int rep = 0; rep < 3; ++rep) {
                double cpu = 0;
                rig.render(4.0, evs, &cpu);
                rig.studio.engine().allOff();
                best = std::min(best, cpu);
            }
            const double ns = best / SR * 1e9 / 8;
            std::printf("   %-16s %7.1f ns  %6.3f%%\n", c.key, ns, best * 100 / 8);
            M(std::string("cpu.voice.") + c.key, ns);
        }
    }

    // ================================================================ 5. voice-to-voice spread (a drum track: pad k is voice slot k)
    std::printf("\n5. VOICE SPREAD: the same sound on each of the 8 voice slots (pads of a drum track); slop as given\n");
    for (int slop : { -1, 15, 100 }) {
        const std::string sl = slop < 0 ? "" : ",\"slop\":" + std::to_string(slop);
        auto kitOf = [&](const std::string& op, const std::string& fields) {
            std::string k = "[";
            for (int p = 0; p < 8; ++p) k += std::string(p ? "," : "") + "{\"name\":\"P\",\"algo\":11,\"level\":90,\"keytrack\":0,\"note\":57" + sl + "," + fields + ",\"ops\":[" + op + "]}";
            return k + "]";
        };
        const std::string base = "{\"name\":\"K\"}";
        std::vector<double> cents, lev, cen, att;
        for (int p = 0; p < 8; ++p) {
            rig.song(base, 3, kitOf("{\"type\":\"OSC\",\"wave\":0,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}}", "\"filter\":0"));
            auto x = rig.render(1.5, { { 0.0, 1, p, 100 } });
            cents.push_back(1200 * std::log2(zcFreq(x, size_t(0.3 * SR), size_t(1.5 * SR)) / noteHz(57)));
            rig.studio.engine().allOff();
            rig.song(base, 3, kitOf("{\"type\":\"OSC\",\"wave\":2,\"env\":{\"a\":300,\"d\":400,\"s\":100,\"r\":50}}", "\"filter\":1,\"cut\":70,\"res\":60"));
            x = rig.render(1.5, { { 0.0, 1, p, 100 } });
            lev.push_back(20 * std::log10(rms(x, size_t(0.6 * SR), size_t(1.4 * SR)) + 1e-12));
            cen.push_back(centroid(x, size_t(0.6 * SR), size_t(1.4 * SR)));
            // the attack: the time to reach half the sustained level, in 1 ms steps
            const double half = rms(x, size_t(0.6 * SR), size_t(1.4 * SR)) * 0.5;
            double ta = 0;
            for (size_t s = 0; s + 480 < x.size(); s += 48) if (rms(x, s, s + 480) >= half) { ta = double(s + 240) / SR * 1000; break; }
            att.push_back(ta);
            rig.studio.engine().allOff();
        }
        auto stats = [](const std::vector<double>& v, double& sd, double& range) {
            double m = 0;
            for (double x : v) m += x / double(v.size());
            double s = 0;
            for (double x : v) s += (x - m) * (x - m);
            sd = std::sqrt(s / double(v.size()));
            range = *std::max_element(v.begin(), v.end()) - *std::min_element(v.begin(), v.end());
        };
        double sd[4], rg[4];
        stats(cents, sd[0], rg[0]);
        stats(lev, sd[1], rg[1]);
        stats(cen, sd[2], rg[2]);
        stats(att, sd[3], rg[3]);
        const std::string tag = slop < 0 ? "default" : std::to_string(slop);
        std::printf("   slop %-7s pitch sd %.2f c (range %.2f) | level sd %.2f dB | centroid sd %.0f Hz (range %.0f) | attack sd %.1f ms (range %.1f)\n",
                    tag.c_str(), sd[0], rg[0], sd[1], sd[2], rg[2], sd[3], rg[3]);
        std::printf("     per slot cents:");
        for (double c : cents) std::printf(" %+.2f", c);
        std::printf("\n     per slot centroid:");
        for (double c : cen) std::printf(" %.0f", c);
        std::printf("\n");
        M("spread." + tag + ".centsSd", sd[0]);
        M("spread." + tag + ".levelSd", sd[1]);
        M("spread." + tag + ".centroidSd", sd[2]);
        M("spread." + tag + ".attackSd", sd[3]);
    }

    // ================================================================ 6. steals: the click when a voice is taken
    std::printf("\n6. STEALS: nine notes on eight voices of a sustained sine pad; the step at the steal (max |x[n]-x[n-1]|, dB re the pad's peak step)\n");
    {
        rig.song(patch("{\"type\":\"OSC\",\"wave\":0,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":2000}}", "\"filter\":0,\"level\":60"));
        std::vector<Rig::Ev> evs;
        for (int k = 0; k < 8; ++k) evs.push_back({ 0.0, 1, 48 + k * 3, 100 });
        evs.push_back({ 0.5, 1, 48, 100 }); // the oldest note again: the voice it takes is at the same pitch
        const auto x = rig.render(1.0, evs);
        double before = 0, at = 0;
        const size_t s0 = size_t(0.5 * SR) - BLOCK * 2;
        for (size_t i = size_t(0.2 * SR); i < s0; ++i) before = std::max(before, double(std::fabs(x[i] - x[i - 1])));
        for (size_t i = s0; i < s0 + BLOCK * 4; ++i) at = std::max(at, double(std::fabs(x[i] - x[i - 1])));
        std::printf("   largest step at the steal %.1f dB against the largest step before it\n", 20 * std::log10(at / (before + 1e-12)));
        M("steal.stepDb", 20 * std::log10(at / (before + 1e-12)));
        rig.studio.engine().allOff();
    }

    if (quick) return 0;

    // ================================================================ 7. CPU of the demo songs
    std::printf("\n7. CPU of the demo songs: 10 s from the start, %% of one core (best of 3), block 128\n");
    {
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, 128);
        std::vector<float> L(128), R(128);
        const char* songs[] = { "river", "acid-jam", "band-acid-house", "band-afrobeat", "band-bossa", "band-jazz", "chant-beat", "choir", "euclid", "trance-gate" };
        double total = 0;
        for (const char* s : songs) {
            const std::string js = readFile(ui + "/songs/" + s + ".json");
            if (js.empty()) continue;
            double best = 1e9;
            for (int rep = 0; rep < 3; ++rep) {
                bool h = false;
                Json a = Json::array();
                a.push(Json(js));
                st.call("setSong", a, h);
                st.engine().allOff();
                st.call("play", Json::array(), h);
                const auto t0 = std::chrono::steady_clock::now();
                for (int b = 0; b < int(10 * SR / 128); ++b) st.engine().process(L.data(), R.data(), nullptr, 128);
                best = std::min(best, std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 10);
                st.call("stop", Json::array(), h);
                for (int b = 0; b < 200; ++b) st.engine().process(L.data(), R.data(), nullptr, 128);
            }
            total += best;
            std::printf("   %-16s %6.2f%%\n", s, best * 100);
            M(std::string("cpu.song.") + s, best * 100);
        }
        std::printf("   %-16s %6.2f%%\n", "all", total * 100);
        M("cpu.song.all", total * 100);
    }

    // ================================================================ 8. loudness of every patch preset at C3
    std::printf("\n8. LOUDNESS: every patch preset, C3 (note 48) held 1.2 s of a 2 s render, integrated LUFS (BS.1770)\n");
    {
        bool ok = false;
        const Json list = Json::parse(readFile(ui + "/presets/patches.json"), &ok);
        std::vector<std::pair<double, std::string>> lv;
        std::map<std::string, std::vector<double>> byCat;
        for (const auto& item : list.items()) {
            const Json& p = item["patch"].isObject() ? item["patch"] : item;
            const std::string name = item["name"].str(p["name"].str("?")), cat = item["cat"].str("");
            rig.song(p.dump());
            std::vector<float> l, r;
            rig.render(2.0, { { 0.0, 1, 48, 100 }, { 1.2, 0, 48, 0 } }, nullptr, &l, &r);
            rig.studio.engine().allOff();
            const double v = lufs(l, r);
            lv.push_back({ v, name + " (" + cat + ")" });
            byCat[cat].push_back(v);
        }
        std::sort(lv.begin(), lv.end());
        double m = 0, s = 0;
        int n = 0;
        for (const auto& x : lv) if (x.first > -100) { m += x.first; ++n; }
        m /= std::max(1, n);
        for (const auto& x : lv) if (x.first > -100) s += (x.first - m) * (x.first - m);
        s = std::sqrt(s / std::max(1, n));
        const double p10 = lv[lv.size() / 10].first, p90 = lv[lv.size() * 9 / 10].first;
        std::printf("   %d presets: mean %.1f LUFS, sd %.1f LU, min %.1f, max %.1f, 10th-90th percentile %.1f..%.1f (%.1f LU)\n",
                    int(lv.size()), m, s, lv.front().first, lv.back().first, p10, p90, p90 - p10);
        std::printf("   quietest:");
        for (size_t i = 0; i < 5 && i < lv.size(); ++i) std::printf(" %s %.1f;", lv[i].second.c_str(), lv[i].first);
        std::printf("\n   loudest: ");
        for (size_t i = lv.size() - 5; i < lv.size(); ++i) std::printf(" %s %.1f;", lv[i].second.c_str(), lv[i].first);
        std::printf("\n   by category (mean):");
        for (const auto& [c, v] : byCat) { double a = 0; for (double x : v) a += x / double(v.size()); std::printf(" %s %.1f;", c.c_str(), a); }
        std::printf("\n");
        M("lufs.mean", m);
        M("lufs.sd", s);
        M("lufs.min", lv.front().first);
        M("lufs.max", lv.back().first);
        M("lufs.p10p90", p90 - p10);
        for (const auto& x : lv) std::printf("L %.2f %s\n", x.first, x.second.c_str());
    }
    return 0;
}
