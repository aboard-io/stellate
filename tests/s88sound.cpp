// The ISD-88's sound, measured: every operator type, every drum model, glide, an acid line with slides
// and accents, a morphing wavetable and the formant choir, rendered to WAV files (s88_*.wav in the
// working directory) and checked by the numbers: no NaN or denormals, sane levels, pitch by
// autocorrelation, formants by LPC, drums that decay, and the CPU it all costs.
// With S88_WHISPER set to a command (e.g. "python transcribe.py"), the choir's renders are transcribed.
#include "Formants.h"
#include "../src/stellate88/Studio.h"
#include <iterator>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <algorithm>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;
#ifndef S88_CPU_SCALE
#define S88_CPU_SCALE 1 // (the sanitized build, tests/fuzz/fuzz.cmake, runs some ten times slower: its limits are scaled)
#endif

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
}
constexpr double SR = 48000;
constexpr int BLOCK = 256;

void writeWav(const std::string& path, const std::vector<float>& mono, double sr = SR) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(mono.size() * 2);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(1); u32(uint32_t(sr)); u32(uint32_t(sr) * 2); u16(2); u16(16);
    f.write("data", 4); u32(bytes);
    for (float x : mono) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
}

// ------------------------------------------------------------------ analysis
double rms(const std::vector<float>& x, size_t a, size_t b) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
double peakOf(const std::vector<float>& x) { double p = 0; for (float v : x) p = std::max(p, double(std::fabs(v))); return p; }
struct Health { long bad = 0, denormal = 0; };
Health health(const std::vector<float>& x) {
    Health h;
    for (float v : x) {
        if (!std::isfinite(v)) ++h.bad;
        else if (v != 0 && std::fabs(v) < 1e-30f) ++h.denormal;
    }
    return h;
}
// the fundamental by normalised autocorrelation (the first strong peak), refined by a parabola
double pitchOf(const std::vector<float>& x, size_t a, size_t n, double fmin, double fmax) {
    if (a + n + size_t(SR / fmin) + 2 > x.size()) n = x.size() - a - size_t(SR / fmin) - 2;
    const int lo = int(SR / fmax), hi = int(SR / fmin);
    std::vector<double> r(size_t(hi + 2), 0);
    double e0 = 0;
    for (size_t i = 0; i < n; ++i) e0 += double(x[a + i]) * x[a + i];
    for (int l = lo - 1; l <= hi + 1; ++l) {
        double s = 0, e1 = 0;
        for (size_t i = 0; i < n; ++i) { s += double(x[a + i]) * x[a + i + size_t(l)]; e1 += double(x[a + i + size_t(l)]) * x[a + i + size_t(l)]; }
        r[size_t(l)] = s / std::sqrt(e0 * e1 + 1e-20);
    }
    double best = -1;
    int bl = lo;
    for (int l = lo; l <= hi; ++l) best = std::max(best, r[size_t(l)]);
    for (int l = lo; l <= hi; ++l) // the first lag that comes close to the best: the period, not a multiple of it
        if (r[size_t(l)] > 0.9 * best && r[size_t(l)] >= r[size_t(l - 1)] && r[size_t(l)] >= r[size_t(l + 1)]) { bl = l; break; }
    const double y0 = r[size_t(bl - 1)], y1 = r[size_t(bl)], y2 = r[size_t(bl + 1)];
    const double d = (y0 - 2 * y1 + y2) != 0 ? 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) : 0;
    return SR / (bl + d);
}
double cents(double f, double ref) { return 1200 * std::log2(f / ref); }

void fft(std::vector<std::complex<double>>& a) {
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = -2 * 3.14159265358979 / double(len);
        const std::complex<double> wl(std::cos(ang), std::sin(ang));
        for (size_t i = 0; i < n; i += len) {
            std::complex<double> w(1);
            for (size_t j = 0; j < len / 2; ++j) { const auto u = a[i + j], v = a[i + j + len / 2] * w; a[i + j] = u + v; a[i + j + len / 2] = u - v; w *= wl; }
        }
    }
}
std::vector<double> spectrum(const std::vector<float>& x, size_t a, size_t n) { // magnitudes, Blackman-Harris window
    std::vector<std::complex<double>> b(n);
    for (size_t i = 0; i < n; ++i) { const double w = 2 * 3.14159265358979 * double(i) / double(n); b[i] = (a + i < x.size() ? x[a + i] : 0) * (0.35875 - 0.48829 * std::cos(w) + 0.14128 * std::cos(2 * w) - 0.01168 * std::cos(3 * w)); }
    fft(b);
    std::vector<double> m(n / 2);
    for (size_t i = 0; i < n / 2; ++i) m[i] = std::abs(b[i]);
    return m;
}
double centroid(const std::vector<float>& x, size_t a, size_t n) {
    const auto m = spectrum(x, a, n);
    double s = 0, w = 0;
    for (size_t i = 1; i < m.size(); ++i) { s += m[i] * double(i); w += m[i]; }
    return w > 0 ? s / w * SR / double(n) : 0;
}
// how much of a periodic tone's energy is not at its harmonics (aliasing, noise), in dB
double inharmonicDb(const std::vector<float>& x, size_t a, double f0, double maxHz = 24000) {
    const size_t n = 32768;
    const auto m = spectrum(x, a, n);
    double h = 0, o = 0;
    const double bin = SR / double(n);
    for (size_t i = 2; i < m.size(); ++i) {
        const double f = double(i) * bin, k = f / f0, d = std::fabs(k - std::round(k)) * f0;
        if (f > maxHz) continue;
        (d < 8 * bin ? h : o) += m[i] * m[i];
    }
    return 10 * std::log10((o + 1e-20) / (h + 1e-20));
}
// formants: an LPC envelope of the signal brought down to 12 kHz, and its peaks
std::vector<double> formants(const std::vector<float>& x, size_t a, size_t n) {
    std::vector<double> y;
    for (size_t i = a; i + 4 <= a + n && i + 4 <= x.size(); i += 4) y.push_back((x[i] + x[i + 1] + x[i + 2] + x[i + 3]) * 0.25);
    for (size_t i = y.size(); i-- > 1;) y[i] -= 0.7 * y[i - 1]; // pre-emphasis
    const int p = 14;
    std::vector<double> R(p + 1, 0);
    for (int k = 0; k <= p; ++k) for (size_t i = size_t(k); i < y.size(); ++i) R[size_t(k)] += y[i] * y[i - size_t(k)] * (0.54 - 0.46 * std::cos(2 * 3.14159265358979 * double(i) / double(y.size())));
    std::vector<double> A(p + 1, 0), tmp;
    A[0] = 1;
    double E = R[0] + 1e-12;
    for (int i = 1; i <= p; ++i) { // Levinson-Durbin
        double acc = R[size_t(i)];
        for (int j = 1; j < i; ++j) acc += A[size_t(j)] * R[size_t(i - j)];
        const double k = -acc / E;
        tmp = A;
        for (int j = 1; j < i; ++j) A[size_t(j)] = tmp[size_t(j)] + k * tmp[size_t(i - j)];
        A[size_t(i)] = k;
        E *= 1 - k * k;
    }
    std::vector<double> env;
    const double fs = SR / 4;
    for (int f = 0; f < 5000; f += 10) {
        std::complex<double> s(0);
        for (int k = 0; k <= p; ++k) s += A[size_t(k)] * std::polar(1.0, -2 * 3.14159265358979 * f / fs * k);
        env.push_back(1 / std::abs(s));
    }
    std::vector<double> pk;
    for (size_t i = 5; i + 1 < env.size(); ++i) if (env[i] > env[i - 1] && env[i] >= env[i + 1]) pk.push_back(double(i) * 10);
    return pk;
}

// ------------------------------------------------------------------ a one-track song around a patch
struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    explicit Rig(const std::string& lib, const std::string& wav) {
        studio.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        studio.prepare(SR, BLOCK);
    }
    void song(const std::string& patch, int mode = 0, const std::string& lyric = "", const std::string& extra = "", const std::string& kit = "") {
        std::string s = "{\"v\":2,\"name\":\"T\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"tracks\":[{\"name\":\"A\",\"mode\":" + std::to_string(mode) +
                        ",\"patch\":" + patch + (kit.empty() ? "" : ",\"kit\":" + kit) + ",\"lyric\":\"" + lyric + "\",\"level\":100" + extra + "}],\"master\":80,\"machine\":{\"dac\":\"CLEAN\"}}"; // (the voice measured, not the converter: s88dac)
        if (!studio.setSong(s)) std::printf("bad song json: %s\n", s.c_str());
        Engine& e = studio.engine();
        e.allOff();
        block(); // picks up the song
    }
    float block() {
        studio.engine().process(L.data(), R.data(), nullptr, BLOCK);
        return 0;
    }
    // events: {seconds, on (1) / off (0), note, vel, flags}
    struct Ev { double t; int on, note, vel, flags; };
    std::vector<float> render(double secs, std::vector<Ev> evs, double* cpu = nullptr) {
        std::vector<float> out;
        Engine& e = studio.engine();
        size_t k = 0;
        const int blocks = int(secs * SR / BLOCK);
        double used = 0;
        for (int b = 0; b < blocks; ++b) {
            const double t = double(b) * BLOCK / SR;
            for (; k < evs.size() && evs[k].t <= t; ++k) {
                if (evs[k].on == 1) e.noteOn(0, evs[k].note, evs[k].vel, evs[k].flags);
                else if (evs[k].on == 0) e.noteOff(0, evs[k].note);
                else e.say(0);
            }
            const auto t0 = std::chrono::steady_clock::now();
            e.process(L.data(), R.data(), nullptr, BLOCK);
            used += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
            for (int i = 0; i < BLOCK; ++i) out.push_back((L[size_t(i)] + R[size_t(i)]) * 0.5f);
        }
        if (cpu != nullptr) *cpu = used / secs;
        return out;
    }
};

std::string op(const std::string& fields) { return "{" + fields + "}"; }
std::string patch(const std::string& ops, const std::string& fields = "") {
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90" + (fields.empty() ? "" : "," + fields) + ",\"ops\":[" + ops + "]}";
}
void basic(const std::string& name, const std::vector<float>& x, double minPeak = 0.02, double maxPeak = 1.0) {
    const Health h = health(x);
    const double p = peakOf(x);
    char buf[200];
    std::snprintf(buf, sizeof buf, "%s: finite, no denormals, peak %.3f in [%.2f, %.2f]", name.c_str(), p, minPeak, maxPeak);
    check(h.bad == 0 && h.denormal == 0 && p >= minPeak && p <= maxPeak, buf);
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    // (no arguments: everything. `rest`: all but every patch preset. `presets K N`: that alone, every Nth preset from
    // the Kth, so ctest runs it in N parts side by side: 33 of the 39 s whole)
    const std::string mode = argc > 1 ? argv[1] : "";
    const bool rest = mode != "presets", presetsOn = mode != "rest";
    const int partN = mode == "presets" && argc > 3 ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    Rig rig(lib, wav);
    const char* whisper = std::getenv("S88_WHISPER");
    std::vector<std::string> speechWavs;

    if (rest) { // (everything before the presets)
    // ---------------------------------------------------------------- pitch of the pitched types
    struct PitchCase { const char* name; std::string op; double hz; };
    const std::vector<PitchCase> pitched = {
        { "osc_saw", op("\"type\":\"OSC\",\"wave\":2,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 110 },
        { "osc_pulse", op("\"type\":\"OSC\",\"wave\":3,\"pw\":30,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 220 },
        { "fm_fb", op("\"type\":\"FM\",\"fb\":60,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 146.83 },
        { "table_saw", op("\"type\":\"TABLE\",\"table\":\"SAW\",\"pos\":90,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 196 },
        { "pd_saw", op("\"type\":\"PD\",\"wave\":0,\"pos\":90,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 130.81 },
        { "pd_reso2", op("\"type\":\"PD\",\"wave\":6,\"pos\":70,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}"), 130.81 },
        { "pluck_noise", op("\"type\":\"PLUCK\",\"wave\":0,\"pos\":90,\"damp\":30,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":200}"), 110 },
        { "pluck_pick_high", op("\"type\":\"PLUCK\",\"wave\":2,\"pos\":100,\"damp\":40,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":200}"), 880 },
        { "pluck_bowed", op("\"type\":\"PLUCK\",\"wave\":3,\"pos\":60,\"damp\":20,\"env\":{\"a\":50,\"d\":3000,\"s\":100,\"r\":200}"), 220 },
    };
    for (const auto& c : pitched) {
        rig.song(patch(c.op));
        const int note = int(std::lround(69 + 12 * std::log2(c.hz / 440)));
        const auto x = rig.render(1.5, { { 0.0, 1, note, 110, 0 }, { 1.2, 0, note, 0, 0 } });
        writeWav(std::string("s88_") + c.name + ".wav", x);
        basic(c.name, x);
        const double f = pitchOf(x, size_t(0.3 * SR), 8192, c.hz / 2.5, c.hz * 2.5);
        char buf[160];
        std::snprintf(buf, sizeof buf, "%s: pitch %.2f Hz for %.2f (%+.1f cents)", c.name, f, c.hz, cents(f, c.hz));
        check(std::fabs(cents(f, c.hz)) < 5, buf);
    }
    // aliasing: a high saw, band-limited, against the old naive one's level of junk
    {
        rig.song(patch(op("\"type\":\"OSC\",\"wave\":2,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}")));
        const auto x = rig.render(1.0, { { 0.0, 1, 100, 110, 0 } }); // E7, 2637 Hz
        const double db = inharmonicDb(x, size_t(0.2 * SR), noteHz(100), 15000);
        writeWav("s88_saw_high.wav", x);
        std::printf("     saw at 2637 Hz: energy off the harmonics below 15 kHz %.1f dB\n", db);
        check(db < -35, "OSC SAW is band-limited (aliases under 15 kHz below -35 dB)");
        rig.song(patch(op("\"type\":\"TABLE\",\"table\":\"SAW\",\"pos\":127,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}")));
        const auto y = rig.render(1.0, { { 0.0, 1, 100, 110, 0 } });
        const double dbt = inharmonicDb(y, size_t(0.2 * SR), noteHz(100), 15000);
        std::printf("     table saw at 2637 Hz: energy off the harmonics below 15 kHz %.1f dB\n", dbt);
        check(dbt < -35, "TABLE is band-limited (mip levels)");
    }
    // the PLUCK rings down; damp shortens it
    {
        double dec[2];
        for (int k = 0; k < 2; ++k) {
            rig.song(patch(op("\"type\":\"PLUCK\",\"wave\":0,\"pos\":90,\"damp\":" + std::string(k ? "80" : "20") + ",\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":200}")));
            const auto x = rig.render(1.5, { { 0.0, 1, 57, 110, 0 } });
            dec[k] = rms(x, size_t(1.0 * SR), size_t(1.1 * SR)) / (rms(x, size_t(0.05 * SR), size_t(0.15 * SR)) + 1e-12);
        }
        std::printf("     pluck level after 1 s: damp 20 %.3f, damp 80 %.5f\n", dec[0], dec[1]);
        check(dec[0] > dec[1] * 5 && dec[0] < 1, "PLUCK decays, faster with more damping");
    }
    // every type as a modulator (STACK: A modulates B ... D heard), and the new algorithms
    {
        const char* types[] = { "OSC", "FM", "TABLE", "PD", "PLUCK", "SAMPLE", "VOICE", "DRUM" };
        bool ok = true;
        for (const char* t : types) {
            const std::string mod = op(std::string("\"type\":\"") + t + "\",\"level\":60,\"env\":{\"a\":0,\"d\":800,\"s\":80,\"r\":100}");
            const std::string car = op("\"type\":\"FM\",\"env\":{\"a\":0,\"d\":800,\"s\":80,\"r\":100}");
            for (int algo : { 0, 7, 8, 9, 10 }) {
                rig.song("{\"name\":\"M\",\"algo\":" + std::to_string(algo) + ",\"filter\":0,\"ops\":[" + mod + "," + car + "," + mod + "," + car + "]}", 0, "ah");
                const auto x = rig.render(0.6, { { 0.0, 1, 60, 100, 0 }, { 0.4, 0, 60, 0, 0 } });
                const Health h = health(x);
                if (h.bad || h.denormal || peakOf(x) < 0.005 || peakOf(x) > 1.2) { ok = false; std::printf("     %s in algo %d: peak %.3f bad %ld\n", t, algo, peakOf(x), h.bad); }
            }
        }
        check(ok, "every type modulates in STACK, RING, FEEDBACK LOOP, THREE TO ONE and CHAIN AND CARRIER");
    }

    // ---------------------------------------------------------------- drums
    {
        const char* names[] = { "boom_kick", "club_kick", "boom_snare", "club_snare", "tom", "conga", "rim", "clap", "closed_hat", "open_hat", "cymbal", "cowbell",
            "claves", "maracas", "club_tom", "club_rim", "club_clap", "club_hat", "club_open", "crash", "ride" };
        static_assert(std::size(names) == DR_COUNT, "a drum with no name");
        std::vector<float> all;
        for (int m = 0; m < DR_COUNT; ++m) {
            rig.song(patch(op("\"type\":\"DRUM\",\"wave\":" + std::to_string(m) + ",\"keytrack\":1,\"env\":{\"a\":0,\"d\":400,\"s\":0,\"r\":100}")));
            double cpu = 0;
            const auto x = rig.render(1.6, { { 0.0, 1, 60, 120, 0 } }, &cpu);
            writeWav(std::string("s88_drum_") + names[m] + ".wav", x);
            all.insert(all.end(), x.begin(), x.begin() + long(SR * 0.6));
            basic(std::string("DRUM ") + names[m], x, 0.03, 1.0);
            const double early = rms(x, 0, size_t(0.03 * SR)), late = rms(x, size_t(1.4 * SR), size_t(1.6 * SR));
            const double c = centroid(x, 0, 4096);
            std::printf("     %-10s peak %.3f, early rms %.3f, late rms %.5f, centroid %5.0f Hz, %.2f%% of a core", names[m], peakOf(x), early, late, c, cpu * 100);
            if (m == DR_KICK808 || m == DR_KICK909 || m == DR_TOM || m == DR_CONGA) std::printf(", body %.1f Hz", pitchOf(x, size_t(0.08 * SR), 4096, 30, 600));
            std::printf("\n");
            check(late < early * 0.05, std::string("DRUM ") + names[m] + " decays");
            if (m == DR_CLOSEDHAT || m == DR_OPENHAT || m == DR_CYMBAL) check(c > 5000, std::string("DRUM ") + names[m] + " is bright (metal through the high-pass)");
            if (m == DR_KICK808 || m == DR_KICK909) {
                const double f = pitchOf(x, size_t(0.12 * SR), 4096, 30, 200);
                check(f > 40 && f < 70, std::string("DRUM ") + names[m] + " settles low (40..70 Hz)");
            }
        }
        writeWav("s88_drums_all.wav", all);
        // the closed hat is short, the open hat long
        rig.song(patch(op("\"type\":\"DRUM\",\"wave\":8,\"env\":{\"a\":0,\"d\":400,\"s\":0,\"r\":100}")));
        const auto c = rig.render(0.6, { { 0.0, 1, 60, 120, 0 } });
        rig.song(patch(op("\"type\":\"DRUM\",\"wave\":9,\"env\":{\"a\":0,\"d\":400,\"s\":0,\"r\":100}")));
        const auto o = rig.render(0.6, { { 0.0, 1, 60, 120, 0 } });
        check(rms(o, size_t(0.15 * SR), size_t(0.25 * SR)) > 10 * rms(c, size_t(0.15 * SR), size_t(0.25 * SR)), "the open hat rings longer than the closed");
    }

    // ---------------------------------------------------------------- glide
    {
        const std::string saw = op("\"type\":\"OSC\",\"wave\":2,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}");
        rig.song(patch(saw, "\"glide\":200,\"glideMode\":0"), 1);
        // A2 then legato to A3: halfway through (in pitch, not in Hz) at about 1/3 of the glide time
        const auto x = rig.render(1.4, { { 0.0, 1, 45, 100, 0 }, { 0.5, 1, 57, 100, 0 }, { 0.6, 0, 45, 0, 0 }, { 1.3, 0, 57, 0, 0 } });
        writeWav("s88_glide.wav", x);
        basic("glide", x);
        const double f0 = pitchOf(x, size_t(0.3 * SR), 4096, 60, 400), fEnd = pitchOf(x, size_t(1.0 * SR), 4096, 60, 400);
        const double fMid = pitchOf(x, size_t((0.5 + 0.045) * SR), 1024, 60, 400);
        std::printf("     glide: %.1f Hz, %.1f Hz 45-66 ms in, %.1f Hz at the end\n", f0, fMid, fEnd);
        check(std::fabs(cents(f0, 110)) < 5 && std::fabs(cents(fEnd, 220)) < 5 && fMid > 125 && fMid < 205, "glide: from A2 to A3 through the pitches between");
        // constant time: an octave and a fifth take as long
        auto timeTo = [&](int interval) {
            rig.song(patch(saw, "\"glide\":150,\"glideMode\":0"), 1);
            const auto y = rig.render(1.0, { { 0.0, 1, 45, 100, 0 }, { 0.4, 1, 45 + interval, 100, 0 } });
            for (double t = 0.4; t < 0.9; t += 0.005)
                if (std::fabs(cents(pitchOf(y, size_t(t * SR), 1024, 60, 400), noteHz(45 + interval))) < 30) return t - 0.4;
            return 1.0;
        };
        const double t12 = timeTo(12), t7 = timeTo(7);
        std::printf("     glide time to within 30 cents: octave %.0f ms, fifth %.0f ms\n", t12 * 1000, t7 * 1000);
        check(std::fabs(t12 - t7) < 0.04, "glide takes the same time for any interval");
    }

    // ---------------------------------------------------------------- an acid line: slides and accents through the sequencer
    {
        const std::string acid = "{\"name\":\"ACID\",\"algo\":11,\"filter\":2,\"cut\":40,\"res\":105,\"fenv\":55,\"keytrack\":20,\"drive\":20,\"accent\":80,"
                                 "\"glideMode\":2,\"glide\":0,\"menv\":{\"a\":0,\"d\":250,\"s\":0,\"r\":80},\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"env\":{\"a\":0,\"d\":600,\"s\":70,\"r\":30}}]}";
        // s n l v ... g a
        const std::string notes =
            "[{\"s\":0,\"n\":36,\"l\":1,\"v\":100},{\"s\":2,\"n\":36,\"l\":2,\"v\":100,\"a\":1},{\"s\":4,\"n\":48,\"l\":1,\"v\":100,\"g\":1},"
            "{\"s\":5,\"n\":39,\"l\":1,\"v\":100},{\"s\":6,\"n\":36,\"l\":2,\"v\":100,\"g\":1},{\"s\":8,\"n\":43,\"l\":1,\"v\":100,\"a\":1},"
            "{\"s\":10,\"n\":46,\"l\":2,\"v\":100},{\"s\":12,\"n\":48,\"l\":2,\"v\":100,\"g\":1,\"a\":1},{\"s\":14,\"n\":36,\"l\":1,\"v\":100},{\"s\":15,\"n\":34,\"l\":1,\"v\":100,\"a\":1}]";
        rig.song(acid, 1, "", ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":" + notes + "}]");
        rig.studio.setTransport(0, -1, -1, -1);
        rig.studio.engine().play();
        double cpu = 0;
        const auto x = rig.render(8.0, {}, &cpu);
        rig.studio.engine().stop();
        writeWav("s88_acid.wav", x);
        basic("acid line", x, 0.05, 1.0);
        // the accented step 8 (G2) against the plain step 5 (D#2): louder
        const double sps = SR * 60 / 120 / 4;
        const double acc = rms(x, size_t((16 + 8) * sps), size_t((16 + 8.8) * sps)), plain = rms(x, size_t((16 + 5) * sps), size_t((16 + 5.8) * sps));
        std::printf("     acid: accented step %.3f rms, plain step %.3f rms; %.2f%% of a core\n", acc, plain, cpu * 100);
        check(acc > plain * 1.2, "an accent is louder");
        // the slide into step 4 (C3) arrives without a new attack: no dip in level at the step
        const double before = rms(x, size_t((16 + 3.6) * sps), size_t((16 + 3.95) * sps)), at = rms(x, size_t((16 + 4.0) * sps), size_t((16 + 4.3) * sps));
        std::printf("     slide: level before %.3f, at the slid step %.3f\n", before, at);
        check(at > before * 0.5, "a slide carries the note on (no gap)");
        // and the self-oscillating filter, alone: a sine at the cutoff
        rig.song("{\"name\":\"OSC\",\"algo\":11,\"filter\":2,\"cut\":80,\"res\":127,\"ops\":[{\"type\":\"OSC\",\"wave\":6,\"level\":2,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":50}}]}");
        const auto y = rig.render(1.0, { { 0.0, 1, 60, 100, 0 } });
        writeWav("s88_ladder_selfosc.wav", y);
        const double f = pitchOf(y, size_t(0.5 * SR), 4096, 100, 4000);
        std::printf("     ladder at full resonance: rings at %.0f Hz, rms %.3f\n", f, rms(y, size_t(0.5 * SR), size_t(0.9 * SR)));
        check(rms(y, size_t(0.5 * SR), size_t(0.9 * SR)) > 0.02 && peakOf(y) < 1.0, "the 24 dB ladder self-oscillates, and stays in bounds");
    }

    // ---------------------------------------------------------------- a morphing wavetable
    {
        const std::string t = op("\"type\":\"TABLE\",\"table\":\"SAW\",\"pos\":0,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50},"
                                 "\"morph\":{\"on\":1,\"from\":0,\"stages\":[{\"to\":2,\"time\":400},{\"to\":7,\"time\":1200}],\"loop\":0}");
        rig.song(patch(t));
        const auto x = rig.render(2.2, { { 0.0, 1, 45, 100, 0 }, { 2.0, 0, 45, 0, 0 } });
        writeWav("s88_morph.wav", x);
        basic("morph", x);
        const double c0 = centroid(x, size_t(0.02 * SR), 4096), c1 = centroid(x, size_t(0.38 * SR), 4096), c2 = centroid(x, size_t(1.7 * SR), 4096);
        std::printf("     morph: centroid %.0f Hz at the start, %.0f at 0.4 s, %.0f at 1.7 s\n", c0, c1, c2);
        check(c0 < c1 && c1 < c2 && c2 > 3 * c0, "the morph brightens through the SAW set's frames");
        // and again: it restarts per note
        const auto y = rig.render(0.3, { { 0.0, 1, 45, 100, 0 } });
        check(centroid(y, size_t(0.02 * SR), 4096) < c1, "the morph restarts at each note");
    }

    // ---------------------------------------------------------------- samples: 16-bit, cubic, multi-zone
    {
        const Bank& b = rig.studio.bank();
        check(b.samples.size() >= 50, "the 16-bit library loads");
        // a synthetic two-zone instrument: a low zone and a high zone, picked by key
        Bank z;
        std::string json = "[{\"name\":\"LO\",\"group\":\"INST\",\"vel\":1,\"rr\":1,\"cat\":\"KEYS\",\"offset\":0,\"len\":1000,\"rate\":44100,\"root\":48,\"lo\":0,\"hi\":59},"
                           "{\"name\":\"HI\",\"group\":\"INST\",\"vel\":1,\"rr\":1,\"cat\":\"KEYS\",\"offset\":1000,\"len\":1000,\"rate\":44100,\"root\":72,\"lo\":60,\"hi\":127}]";
        std::vector<uint8_t> w(44 + 4000, 0);
        auto put32 = [&](size_t o, uint32_t v) { for (int i = 0; i < 4; ++i) w[o + size_t(i)] = uint8_t(v >> (8 * i)); };
        auto put16 = [&](size_t o, uint32_t v) { for (int i = 0; i < 2; ++i) w[o + size_t(i)] = uint8_t(v >> (8 * i)); };
        std::memcpy(w.data(), "RIFF", 4); put32(4, 36 + 4000); std::memcpy(w.data() + 8, "WAVEfmt ", 8); put32(16, 16); put16(20, 1); put16(22, 1);
        put32(24, 44100); put32(28, 88200); put16(32, 2); put16(34, 16); std::memcpy(w.data() + 36, "data", 4); put32(40, 4000);
        for (int i = 0; i < 2000; ++i) put16(44 + size_t(i) * 2, uint32_t(uint16_t(int16_t(i < 1000 ? 1000 : -2000))));
        check(z.loadLibrary(json, w.data(), w.size()) && std::fabs((*z.samples[1].data)[5] + 2000.f / 32768) < 1e-6f, "a 16-bit WAV library reads exactly");
        int rr = 0;
        check(z.pick(0, 40, 100, 1, rr, 0) == 0 && z.pick(0, 80, 100, 1, rr, 0) == 1 && z.pick(1, 59, 100, 1, rr, 0) == 0, "multi-zone: the key picks the zone");
        // a sample at its own rate, pitched by key: at its root and an octave up
        rig.song(patch(op("\"type\":\"SAMPLE\",\"sample\":" + std::to_string(b.find("GRAND PIANO")) + ",\"keytrack\":1,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":100}")));
        const int root = b.samples[size_t(b.find("GRAND PIANO"))].root;
        const auto x0 = rig.render(1.0, { { 0.0, 1, root, 100, 0 } });
        rig.song(patch(op("\"type\":\"SAMPLE\",\"sample\":" + std::to_string(b.find("GRAND PIANO")) + ",\"keytrack\":1,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":100}"))); // (again: no note before rings on)
        const auto x1 = rig.render(1.0, { { 0.0, 1, root + 12, 100, 0 } });
        const double p0 = pitchOf(x0, size_t(0.3 * SR), 8192, 40, 1000), p1 = pitchOf(x1, size_t(0.3 * SR), 8192, 40, 2000);
        std::printf("     GRAND PIANO at its root %.1f Hz, an octave up %.1f Hz (%+.1f cents)\n", p0, p1, cents(p1, p0 * 2));
        check(std::fabs(cents(p1, p0 * 2)) < 8, "a SAMPLE keytracks in tune");
        writeWav("s88_sample_organ.wav", x1);
    }
    // SAMPLE COARSE and ROOT (section 31): COARSE +12 an octave up; a ROOT an octave under the sample's own the same; both off: as before
    {
        const Bank& b = rig.studio.bank();
        const int si = b.find("GRAND PIANO"), root = b.samples[size_t(si)].root;
        auto organ = [&](const std::string& extra) { return patch(op("\"type\":\"SAMPLE\",\"sample\":" + std::to_string(si) + ",\"keytrack\":1" + extra + ",\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":100}")); };
        rig.song(organ(""));
        const auto x0 = rig.render(1.0, { { 0.0, 1, root, 100, 0 } });
        rig.song(organ(",\"coarse\":12"));
        const auto xc = rig.render(1.0, { { 0.0, 1, root, 100, 0 } });
        rig.song(organ(",\"root\":" + std::to_string(root - 12)));
        const auto xr = rig.render(1.0, { { 0.0, 1, root, 100, 0 } });
        const double p0 = pitchOf(x0, size_t(0.3 * SR), 8192, 40, 1000), pc = pitchOf(xc, size_t(0.3 * SR), 8192, 40, 2000), pr = pitchOf(xr, size_t(0.3 * SR), 8192, 40, 2000);
        std::printf("     GRAND PIANO at its root %.1f Hz, COARSE +12 %.1f Hz (%+.1f cents), ROOT an octave down %.1f Hz (%+.1f cents)\n", p0, pc, cents(pc, p0 * 2), pr, cents(pr, p0 * 2));
        check(std::fabs(cents(pc, p0 * 2)) < 8, "SAMPLE COARSE +12 plays an octave up");
        check(std::fabs(cents(pr, p0 * 2)) < 8, "SAMPLE ROOT an octave under its own: the key plays an octave up");
        // a chop the operator carries, BY KEY from its ROOT: slice 1 on the root, slice 2 above; past the slices, nothing
        const size_t len = b.samples[size_t(si)].length();
        const std::string sl = ",\"slices\":[0," + std::to_string(len / 4) + "," + std::to_string(len / 2) + "],\"slice\":-2,\"keytrack\":0,\"root\":60";
        const std::string chop = patch(op("\"type\":\"SAMPLE\",\"sample\":" + std::to_string(si) + sl + ",\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":100}"));
        auto key = [&](int n, double secs) { rig.song(chop); return rig.render(secs, { { 0.0, 1, n, 100, 0 } }); }; // (a fresh song: no note before rings on)
        const auto k0 = key(60, 0.3), k2 = key(62, 0.3), k3 = key(63, 0.3), kb = key(59, 0.3);
        std::printf("     BY KEY: C4 %.3f, D4 %.3f, D#4 %.4f, B3 %.4f\n", peakOf(k0), peakOf(k2), peakOf(k3), peakOf(kb));
        check(peakOf(k0) > 0.01 && peakOf(k2) > 0.01 && peakOf(k3) < peakOf(k0) * 0.01 && peakOf(kb) < peakOf(k0) * 0.01, "a chop BY KEY: a slice a key from the ROOT up, nothing past them");
        double slen[3];
        for (int k = 0; k < 3; ++k) { // each slice ends where the next starts (played whole, from its start)
            const auto y = key(60 + k, 1.5);
            const float pk = float(peakOf(y)); size_t last = 0; for (size_t i = 0; i < y.size(); ++i) if (std::fabs(y[i]) > pk * 0.05f) last = i;
            slen[k] = double(last) / SR;
        }
        const double want = double(len / 4) / b.samples[size_t(si)].rate;
        std::printf("     slice lengths %.3f %.3f %.3f s (a quarter: %.3f)\n", slen[0], slen[1], slen[2], want);
        check(std::fabs(slen[0] - want) < 0.02 && std::fabs(slen[1] - want) < 0.02, "each slice plays to the next one's start");
    }

    // ---------------------------------------------------------------- the choir
    {
        auto voiceOp = [](int choir, int harmony, int type) {
            return op("\"type\":\"VOICE\",\"choir\":" + std::to_string(choir) + ",\"harmony\":" + std::to_string(harmony) + ",\"voiceType\":" + std::to_string(type) +
                      ",\"detune\":12,\"env\":{\"a\":20,\"d\":500,\"s\":100,\"r\":200}");
        };
        // F0 and formants on a held AH
        rig.song(patch(voiceOp(1, 0, VT_TENOR), "\"speech\":{\"rate\":100,\"size\":100,\"vib\":0,\"glide\":35}"), 0, "ah");
        const auto x = rig.render(1.2, { { 0.0, 1, 45, 100, 0 }, { 1.0, 0, 45, 0, 0 } });
        writeWav("s88_choir_ah.wav", x);
        basic("choir AH", x, 0.05, 1.0);
        const double f0 = pitchOf(x, size_t(0.4 * SR), 8192, 60, 300);
        // (the harmonics' envelope's peaks, tests/Formants.h: an LPC of order 14 took the strong fundamental of the PULSE
        // glottis, spec 21, for a formant and merged F1 and F2)
        const auto fm = fmeas::formants(x, size_t(0.4 * SR), 16384, f0, SR);
        std::printf("     AH at A2: F0 %.2f Hz; formants:", f0);
        for (double f : fm) std::printf(" %.0f", f);
        std::printf("\n");
        // (a singer is never quite still: the middle of most of a second, not one moment of it)
        double held = 0;
        for (int i = 0; i < 5; ++i) held += pitchOf(x, size_t((0.25 + 0.12 * i) * SR), 8192, 60, 300) / 5;
        check(std::fabs(cents(held, 110)) < 10, "choir: the fundamental is the note");
        auto near = [&](double target, double tol) { for (double f : fm) if (std::fabs(f - target) < target * tol) return true; return false; };
        check(near(710, 0.15) && near(1100, 0.15) && near(2540, 0.1), "choir: AH's formants near 710, 1100 and 2540 Hz");
        // and IY
        rig.song(patch(voiceOp(1, 0, VT_TENOR), "\"speech\":{\"rate\":100,\"size\":100,\"vib\":0,\"glide\":35}"), 0, "ee");
        const auto y = rig.render(1.2, { { 0.0, 1, 45, 100, 0 }, { 1.0, 0, 45, 0, 0 } });
        const auto fy = fmeas::formants(y, size_t(0.4 * SR), 16384, pitchOf(y, size_t(0.4 * SR), 8192, 60, 300), SR);
        std::printf("     IY: formants:");
        for (double f : fy) std::printf(" %.0f", f);
        std::printf("\n");
        bool lo = false, hi = false;
        for (double f : fy) { lo = lo || std::fabs(f - 280) < 66; hi = hi || std::fabs(f - 2250) < 250; } // (66: the harmonics' 110 Hz apart)
        check(lo && hi, "choir: IY's formants near 280 and 2250 Hz");

        // words: spoken (SAY, one note), and sung (a note per word), alone and as four
        struct Sung { const char* name; const char* lyric; int choir, harmony, type, note; double wordSecs; bool say; };
        const Sung sung[] = {
            { "say_hello_world", "hello world", 1, 0, VT_TENOR, 45, 0, true },
            { "hello_world_1", "hello world", 1, 0, VT_TENOR, 45, 0.7, false },
            { "hello_world_4", "hello world", 4, 0, VT_TENOR, 45, 0.7, false },
            { "lyric_1", "listen to the rhythm of the river in the night", 1, 0, VT_TENOR, 50, 0.5, false },
            { "lyric_4", "listen to the rhythm of the river in the night", 4, 0, VT_TENOR, 50, 0.5, false },
            { "kyrie_4_unison", "kyrie eleison kyrie eleison", 4, HM_UNISON, VT_BASS, 50, 0.9, false },
            { "kyrie_4_octaves", "kyrie eleison kyrie eleison", 4, HM_OCTAVES, VT_TENOR, 50, 0.9, false },
        };
        for (const auto& s : sung) {
            // chant: one voice, legato from word to word (MONO), long vowels, a touch of breath
            const bool chant = std::string(s.name).rfind("kyrie", 0) == 0;
            std::string vo = voiceOp(s.choir, s.harmony, s.type);
            if (chant) vo.insert(vo.size() - 1, ",\"breath\":15");
            rig.song(patch(vo, std::string("\"speech\":{\"rate\":") + (chant ? "85" : "100") + ",\"size\":100,\"vib\":" + (chant ? "15" : "30") + ",\"glide\":35}"),
                     chant ? 1 : 0, s.lyric);
            std::vector<Rig::Ev> ev;
            const auto words = lyricWords(s.lyric);
            double secs = 0;
            if (s.say) { ev.push_back({ 0.05, 2, 0, 0, 0 }); secs = 3; }
            else {
                // a little tune: the chant moves by step, the others stay
                const int tune[] = { 0, 2, 0, -2, 0, 3, 2, 0, 0, -2 };
                for (size_t w = 0; w < words.size(); ++w) {
                    const double t = 0.05 + double(w) * s.wordSecs;
                    const int n = s.note + (chant ? tune[w % 10] : 0);
                    ev.push_back({ t, 1, n, 100, 0 });
                    ev.push_back({ t + s.wordSecs * (chant ? 1.02 : 0.8), 0, n, 0, 0 });
                }
                std::sort(ev.begin(), ev.end(), [](const Rig::Ev& a, const Rig::Ev& b) { return a.t < b.t || (a.t == b.t && a.on < b.on); });
                secs = 0.05 + double(words.size()) * s.wordSecs + 0.8;
            }
            double cpu = 0;
            const auto out = rig.render(secs, ev, &cpu);
            const std::string file = std::string("s88_choir_") + s.name + ".wav";
            writeWav(file, out);
            speechWavs.push_back(file);
            basic(std::string("choir ") + s.name, out, 0.05, 1.0);
            std::printf("     %s: %.2f%% of a core for one voice of %d singer(s)\n", s.name, cpu * 100, s.choir);
        }
    }

    // ---------------------------------------------------------------- the DAC: 16 bits clean, fewer bits and a lower rate gritty
    {
        const std::string sine = op("\"type\":\"OSC\",\"wave\":0,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":50}");
        double junk[3];
        const char* f[3] = { "\"bits\":16,\"rate\":0", "\"bits\":8,\"rate\":0", "\"bits\":16,\"rate\":3" };
        for (int k = 0; k < 3; ++k) {
            rig.song(patch(sine, f[k]));
            const auto x = rig.render(1.0, { { 0.0, 1, 69, 100, 0 } });
            junk[k] = inharmonicDb(x, size_t(0.2 * SR), 440);
            writeWav("s88_dac_" + std::to_string(k) + ".wav", x);
        }
        std::printf("     DAC: off-harmonic energy 16 bit FULL %.1f dB, 8 bit %.1f dB, 11K %.1f dB\n", junk[0], junk[1], junk[2]);
        check(junk[0] < -80 && junk[1] > junk[0] + 20 && junk[2] > junk[0] + 20, "the DAC is clean at 16 bits FULL and gritty when asked");
    }

    // ---------------------------------------------------------------- CPU: the demo, with a four-singer choir on every melodic track
    {
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.prepare(SR, 512);
        bool ok = false;
        Json song = Json::parse(readFile(ui + "/songs/river.json"), &ok);
        st.setSong(song);
        std::vector<float> L(512), R(512);
        auto run = [&](double secs) {
            st.setTransport(0, -1, -1, -1);
            st.command({ Command::Play });
            const auto t0 = std::chrono::steady_clock::now();
            for (int b = 0; b < int(secs * SR / 512); ++b) st.engine().process(L.data(), R.data(), nullptr, 512);
            const double c = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / secs;
            st.command({ Command::Stop });
            for (int b = 0; b < 100; ++b) st.engine().process(L.data(), R.data(), nullptr, 512);
            return c;
        };
        const double demo = run(10);
        // the singer with four
        Json s2 = song;
        Json& tr = s2.find("tracks")->at(6);
        Json& ops = tr.find("patch")->find("ops")->at(0);
        ops.set("choir", Json(4));
        st.setSong(s2);
        const double four = run(10);
        std::printf("     CPU: the demo %.2f%% of a core; with a 4-singer choir %.2f%%\n", demo * 100, four * 100);
        // (16%: the budget includes the MXA-88 since round 5, its trim and master section about half a percent)
        // (16.5% with song v3 and rev B together: measured 16.05-16.3%; the voices (renderVoice) are two thirds of it)
        // (13.5% since the SIMD voice engine, ISD-88 rev B phase 2: measured 11.3-11.4%, bit for bit the same sound)
        check(four < 0.135 * S88_CPU_SCALE, "the demo with a 4-singer choir runs under 13.5% of a core");
        // the worst case we promise: eight tracks, each singing with a choir of four
        std::string tracks;
        for (int t = 0; t < 8; ++t)
            tracks += std::string(t ? "," : "") + "{\"mode\":0,\"lyric\":\"listen to the river\",\"level\":60,\"patch\":{\"name\":\"V\",\"algo\":11,\"filter\":1,"
                      "\"ops\":[{\"type\":\"VOICE\",\"choir\":4,\"harmony\":1,\"env\":{\"a\":20,\"d\":500,\"s\":100,\"r\":200}}]}}";
        st.setSong("{\"v\":2,\"tracks\":[" + tracks + "],\"master\":70}");
        Engine& e = st.engine();
        st.engine().process(L.data(), R.data(), nullptr, 512);
        const auto t0 = std::chrono::steady_clock::now();
        const int blocks = int(4 * SR / 512);
        for (int b = 0; b < blocks; ++b) {
            if (b % int(SR / 512) == 0)
                for (int t = 0; t < 8; ++t) { e.noteOff(t, 48 + t); e.noteOn(t, 48 + t, 100); }
            e.process(L.data(), R.data(), nullptr, 512);
        }
        const double eight = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 4;
        std::printf("     CPU: eight tracks, each a 4-singer choir: %.2f%% of a core\n", eight * 100);
        check(eight < 0.16 * S88_CPU_SCALE, "eight 4-singer choirs at once run under 16% of a core");
    }

    } // (rest)

    // ---------------------------------------------------------------- every patch preset, at C3 and C5
    if (presetsOn) {
        const char* cd = std::getenv("S88_CONTENT");
        const std::string dir = cd != nullptr && *cd ? cd : ui;
        const std::string presets = readFile(dir + "/presets/patches.json");
        bool ok = false;
        const Json list = Json::parse(presets, &ok);
        if (ok && list.isArray() && list.size() > 0) {
            const std::string slib = readFile(dir + "/samples.json"), swav = readFile(dir + "/samples.wav");
            const std::string tj = readFile(dir + "/tables.json"), tw = readFile(dir + "/tables.wav");
            Rig pr(slib, swav);
            pr.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            int bad = 0, quiet = 0, loud = 0, offPitch = 0, n = 0;
            int idx = 0;
            for (const auto& item : list.items()) {
                if (idx++ % partN != partK) continue;
                const Json& p = item["patch"].isObject() ? item["patch"] : item;
                const std::string name = item["name"].str(p["name"].str("?")), cat = item["cat"].str("");
                // for a fair pitch, the routes to PITCH (vibrato, scoops) are taken out; the sound is otherwise the preset's
                Json pj = p;
                if (Json* mods = pj.find("mod")) for (auto& r : mods->items()) if (r["dst"].integer(0) == 1) r.set("amt", Json(0));
                pr.song(pj.dump(), 0, "la la", "");
                // pitched: it has a keytracked tonal operator that you hear
                const int algo = std::clamp(p["algo"].integer(11), 0, numAlgos - 1);
                bool pitched = false;
                for (int k = 0; k < 4; ++k) {
                    const Json& o = p["ops"][size_t(k)];
                    const std::string t = o["type"].str("OFF");
                    if (ALGOS[algo].out[k] && o["keytrack"].integer(1) && !o["fixed"].integer(0) &&
                        (t == "OSC" ? o["wave"].integer(0) < W_NOISE : t == "FM" || t == "TABLE" || t == "PD" || t == "PLUCK" || t == "SAMPLE"))
                        pitched = true;
                }
                for (int note : { 48, 72 }) {
                    ++n;
                    const auto x = pr.render(1.6, { { 0.0, 1, note, 100, 0 }, { 1.2, 0, note, 0, 0 } });
                    const Health h = health(x);
                    const double pk = peakOf(x);
                    char line[256];
                    std::string why;
                    if (h.bad || h.denormal) { ++bad; why = "NaN/denormal"; }
                    else if (pk < 0.005) { ++quiet; why = "silent"; }
                    else if (pk > 0.99) { ++loud; why = "clips"; }
                    else if (pitched && cat != "Texture" && !(cat == "Mallets" && item["group"].str("") != "Mallets")) {
                        const double f = pitchOf(x, size_t(0.15 * SR), 8192, 30, 2500), c = cents(f, noteHz(note));
                        const double oct = c - 1200 * std::round(c / 1200);
                        if (std::fabs(oct) > 30) { ++offPitch; std::snprintf(line, sizeof line, "off pitch %.0f Hz for %.0f", f, noteHz(note)); why = line; }
                    }
                    if (!why.empty()) std::printf("     preset %-20s %-8s at %d: %s (peak %.3f)\n", name.c_str(), cat.c_str(), note, why.c_str(), pk);
                }
            }
            std::printf("     presets: %d renders; %d bad, %d silent, %d clipping, %d off pitch\n", n, bad, quiet, loud, offPitch);
            check(bad == 0 && quiet == 0, "every patch preset sounds, finite, at C3 and C5");
        }
    }

    if (whisper != nullptr && *whisper) {
        std::string cmd = std::string(whisper);
        for (const auto& f : speechWavs) cmd += " " + f;
        std::printf("     transcribing: %s\n", cmd.c_str());
        std::fflush(stdout);
        const int rc = std::system(cmd.c_str());
        (void)rc;
    }

    std::printf("%s\n", failures ? "ISD-88 SOUND TEST FAILED" : "ISD-88 SOUND TEST PASSED");
    return failures ? 1 : 0;
}
