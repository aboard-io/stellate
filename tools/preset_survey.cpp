// The factory's sounds measured, for the library (docs/PRESET-LIBRARY.md, tools/library.js): every patch and kit of
// ui/presets rendered through the engine alone and described in numbers. Nobody listens here.
//
//   build/s88survey [ui] [part K N] [--only NAME]... [--wav DIR]  > survey.jsonl     one JSON object a line, a preset each:
//     home       the note it is measured at (its `home`, else C3), a kit's pads in turn
//     lufs       the loudest 400 ms at home, velocity 100, held a second; peak: its largest sample (dBFS, before the master)
//     dc         the mean of the held note against its RMS; attack: ms to within 6 dB of its loudest 10 ms
//     hold       dB from the loudest 100 ms to the level after 1.9 s held; tail: ms after the key is let go to fall 40 dB
//     hz, cents  the pitch heard at home and its distance from the nearest octave of the key; clean: how periodic (0 a tone, 1 noise)
//     bright     the spectral centroid (Hz); soft, softBright: the same at velocity 30, as dB and as a ratio
//     keys       loudness at seven notes C1 to C7 (LUFS), and off: each one's distance from the key in cents (null: no pitch)
//     cpu        processor time against the sound's length, one voice held (a share of one core)
//     shape      24 bands by 4 moments, dB under the loudest: what `similar` compares
//     hash       FNV-1a of the 16-bit output: two presets with one hash are one sound
#include "../src/stellate88/MixConst.h"
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include "../tests/Pitch.h"
#include "preset_names.h"
#include <cstdio>
#include <cstring>
#include <ctime>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
struct Sound { std::vector<float> L, R, M; double cpu = 0; };

struct Rig {
    std::string lib, wav, tj, tw;
    // one note (or a kit's eight pads, 0.3 s apart) on one track, the master at unity and out of the way
    Sound render(const Json& item, int note, int vel, double hold, double after) const {
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, BLOCK);
        const bool kit = item["kit"].isArray();
        bool ok = false;
        Json song = Json::parse("{\"v\":5,\"name\":\"L\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100}],\"master\":" + std::to_string(100.0 / s88::MASTER_GAIN) + ","
                                "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
        Json& tr = song.find("tracks")->at(0);
        if (kit) { tr.set("mode", Json(3)); tr.set("kit", item["kit"]); }
        else { tr.set("mode", Json(0)); tr.set("patch", item["patch"]); tr.set("lyric", item["lyric"].isString() ? item["lyric"] : Json("la la la")); }
        st.setSong(song, true);
        Engine& e = st.engine();
        Sound o;
        std::vector<float> L(BLOCK), R(BLOCK);
        for (int b = 0; b < 4; ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
        auto run = [&](double secs) {
            for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
                e.process(L.data(), R.data(), nullptr, BLOCK);
                for (int i = 0; i < BLOCK; ++i) { o.L.push_back(L[size_t(i)]); o.R.push_back(R[size_t(i)]); o.M.push_back(0.5f * (L[size_t(i)] + R[size_t(i)])); }
            }
        };
        const std::clock_t c0 = std::clock();
        if (kit) for (int p = 0; p < 8; ++p) { e.noteOn(0, p, vel); run(0.3); }
        else { e.noteOn(0, note, vel); run(hold); }
        o.cpu = double(std::clock() - c0) / CLOCKS_PER_SEC / (double(o.M.size()) / SR);
        if (!kit) e.noteOff(0, note);
        run(after);
        return o;
    }
};
double loud(const Sound& s) { return meas::loudness(s.L, s.R, SR).momentaryMax; }
double rmsDb(const std::vector<float>& x, size_t a, size_t n) {
    double e = 0; size_t k = 0;
    for (size_t i = a; i < std::min(a + n, x.size()); ++i, ++k) e += double(x[i]) * x[i];
    return k ? 10 * std::log10(e / double(k) + 1e-20) : -200;
}
constexpr int BANDS = 24, FFT = 2048;
// the power in each of 24 bands (40 Hz to 16 kHz) over n samples from a, and the centroid
double bandsOf(const std::vector<float>& x, size_t a, size_t n, double* out) {
    for (int b = 0; b < BANDS; ++b) out[b] = 0;
    double num = 0, den = 0;
    for (size_t s = a; s + FFT <= std::min(a + n, x.size()); s += FFT / 2) {
        std::vector<std::complex<double>> f(FFT);
        for (size_t i = 0; i < FFT; ++i) f[i] = double(x[s + i]) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / FFT));
        meas::fft(f);
        for (int k = 1; k < FFT / 2; ++k) {
            const double hz = k * SR / FFT, p = std::norm(f[size_t(k)]);
            num += hz * p; den += p;
            const int b = int(std::floor(BANDS * std::log(hz / 40) / std::log(400.0)));
            if (b >= 0 && b < BANDS) out[b] += p;
        }
    }
    return den > 0 ? num / den : 0;
}
// the pitch heard: the middle one of the voiced frames after the attack; false: none
bool pitchOf(const std::vector<float>& m, double secs, double& hz, double& ap) {
    const std::vector<float> x(m.begin() + long(std::min(m.size(), size_t(0.08 * SR))), m.begin() + long(std::min(m.size(), size_t(secs * SR))));
    const auto fr = pitch::track(x, SR, 0.03, 0.06, 30, 4500, 0.35, -70);
    std::vector<double> h, a;
    for (const auto& f : fr) if (f.hz > 0) { h.push_back(f.hz); a.push_back(f.ap); }
    ap = a.empty() ? 1 : pitch::pct(a, 50);
    if (h.size() * 3 < fr.size() || h.empty()) return false;
    hz = pitch::pct(h, 50);
    return true;
}
double fromKey(double hz, int key) { double c = 100 * (pitch::midiOf(hz) - key); return c - 1200 * std::round(c / 1200); }
} // namespace

int main(int argc, char** argv) {
    std::string ui = "ui";
    int K = 0, N = 1;
    std::vector<std::string> only;
    std::string wavDir;
    for (int i = 1; i < argc; ++i) {
        if (!std::strcmp(argv[i], "part") && i + 2 < argc) { K = std::atoi(argv[i + 1]); N = std::max(1, std::atoi(argv[i + 2])); i += 2; }
        else if (!std::strcmp(argv[i], "--only") && i + 1 < argc) only.push_back(argv[++i]);
        else if (!std::strcmp(argv[i], "--wav") && i + 1 < argc) wavDir = argv[++i];
        else ui = argv[i];
    }
    const Rig rig { readFile(ui + "/samples.json"), readFile(ui + "/samples.wav"), readFile(ui + "/tables.json"), readFile(ui + "/tables.wav") };
    int at = 0;
    for (const char* file : { "patches", "kits" }) {
        bool ok = false;
        const Json list = Json::parse(readFile(ui + "/presets/" + file + ".json"), &ok);
        for (const auto& item : list.items()) {
            const std::string name = item["name"].str("?");
            if (at++ % N != K) continue;
            if (!only.empty() && std::none_of(only.begin(), only.end(), [&](const std::string& n) { return presetIs(item, n); })) continue;
            const bool kit = item["kit"].isArray();
            const int home = int(item["home"].num(48));
            const Sound s = rig.render(item, home, 100, 2.0, 1.5);
            if (!wavDir.empty()) { // (the held note as raw 32-bit floats, mono, for a closer look)
                std::ofstream f(wavDir + "/" + name + ".f32", std::ios::binary);
                f.write(reinterpret_cast<const char*>(s.M.data()), std::streamsize(s.M.size() * sizeof(float)));
            }
            Json o = Json::object();
            auto r = [](double v, double q = 100) { return Json(std::round(v * q) / q); };
            o.set("kind", Json(std::string(file))); o.set("name", Json(name)); o.set("home", Json(home));
            o.set("lufs", r(loud(s)));
            double pk = 0, dc = 0;
            for (size_t i = 0; i < s.L.size(); ++i) { pk = std::max(pk, double(std::max(std::fabs(s.L[i]), std::fabs(s.R[i])))); dc += s.M[i]; }
            o.set("peak", r(20 * std::log10(pk + 1e-10)));
            dc /= double(s.M.size());
            o.set("dc", r(20 * std::log10(std::fabs(dc) + 1e-10) - rmsDb(s.M, 0, s.M.size())));
            const size_t ten = size_t(SR / 100), held = kit ? s.M.size() : size_t(1.99 * SR);
            double top = -200, top100 = -200;
            for (size_t a = 0; a + ten <= held; a += ten) top = std::max(top, rmsDb(s.M, a, ten));
            for (size_t a = 0; a + 10 * ten <= held; a += 5 * ten) top100 = std::max(top100, rmsDb(s.M, a, 10 * ten));
            for (size_t a = 0; a + ten <= held; a += ten) if (rmsDb(s.M, a, ten) > top - 6) { o.set("attack", Json(double(a) / SR * 1000)); break; }
            if (!kit) {
                o.set("hold", r(rmsDb(s.M, size_t(1.85 * SR), 10 * ten) - top100, 10));
                const double from = rmsDb(s.M, size_t(1.9 * SR), 5 * ten);
                double tail = 1500;
                for (size_t a = size_t(2.0 * SR); a + ten <= s.M.size(); a += ten) if (rmsDb(s.M, a, ten) < from - 40) { tail = (double(a) / SR - 2.0) * 1000; break; }
                o.set("tail", r(tail, 1));
            }
            double hz = 0, ap = 1;
            if (!kit && pitchOf(s.M, 1.8, hz, ap)) { o.set("hz", r(hz)); o.set("cents", r(fromKey(hz, home), 10)); }
            o.set("clean", r(ap));
            double b[BANDS];
            const double cen = bandsOf(s.M, 0, held, b);
            o.set("bright", r(cen, 1));
            if (!kit) {
                const Sound q = rig.render(item, home, 30, 1.0, 0.1);
                const double qc = bandsOf(q.M, 0, size_t(SR), b), c1 = bandsOf(s.M, 0, size_t(SR), b);
                o.set("soft", r(loud(q) - loud(s), 10)); o.set("softBright", r(c1 > 0 ? qc / c1 : 1));
                Json keys = Json::array(), off = Json::array();
                for (int n = 24; n <= 96; n += 12) {
                    const Sound k = rig.render(item, n, 100, 0.7, 0.1);
                    keys.push(r(loud(k), 10));
                    double h2 = 0, a2 = 1;
                    if (pitchOf(k.M, 0.7, h2, a2)) off.push(r(fromKey(h2, n), 10)); else off.push(Json());
                }
                o.set("keys", keys); o.set("off", off);
            }
            o.set("cpu", r(s.cpu, 10000));
            // four moments: the attack, the note settled, held, let go (a kit: its pads two by two)
            Json shape = Json::array();
            std::vector<double> all;
            static const double FROM[4] = { 0, 0.12, 0.9, 2.0 }, LEN[4] = { 0.12, 0.5, 0.9, 0.6 };
            for (int m = 0; m < 4; ++m) {
                bandsOf(s.M, size_t((kit ? m * 0.6 : FROM[m]) * SR), size_t((kit ? 0.6 : LEN[m]) * SR), b);
                for (int j = 0; j < BANDS; ++j) all.push_back(10 * std::log10(b[j] / ((kit ? 0.6 : LEN[m]) * SR) + 1e-20));
            }
            const double mx = *std::max_element(all.begin(), all.end());
            for (double v : all) shape.push(r(std::max(-80.0, v - mx), 1));
            o.set("shape", shape);
            uint64_t h = 1469598103934665603ull;
            for (size_t i = 0; i < s.L.size(); ++i) for (float x : { s.L[i], s.R[i] }) { const auto q = uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))); h = (h ^ (q & 0xFF)) * 1099511628211ull; h = (h ^ (q >> 8)) * 1099511628211ull; }
            char hx[20]; std::snprintf(hx, sizeof hx, "%016llx", (unsigned long long)h);
            o.set("hash", Json(std::string(hx)));
            std::printf("%s\n", o.dump().c_str()); std::fflush(stdout);
        }
    }
    return 0;
}
