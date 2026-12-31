// Casting, heard (docs/STELLATE88.md 27): a band song rendered through the engine, the whole mix to a WAV file, and its
// singer's own output measured: its pitch (the median F0 of its voiced frames), and how rough it is (the mean
// aperiodicity of its loud frames, YIN's d' at the period: 0 a clean periodic voice, toward 1 noise and irregular
// periods; and the spectral flatness from 300 Hz to 5 kHz: a growl's breath, drive and subharmonics fill the spectrum
// between the harmonics).
//   build/s88cast render <song.json> <out.wav> [seconds] [ui]   the mix (and <out>.voice.wav, the singer alone)
//   build/s88cast voice <song.json> [seconds] [ui]              one line of JSON: track, f0, voiced, ap, flat
// tools/cast_render_check.js (ctest s88cast) builds DEATH METAL and GRAND OPERA and holds them to it.
#include "../src/stellate88/Studio.h"
#include "../tests/Pitch.h"
#include "../tests/Loudness.h"
#include <cstdio>
#include <cstring>
#include <complex>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
const double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

void writeWav(const std::string& path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t n = uint32_t(L.size()), bytes = n * 4;
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (uint32_t i = 0; i < n; ++i) for (float x : { L[i], R[i] }) { const float c = std::max(-1.f, std::min(1.f, x)); u16(uint16_t(int16_t(std::lround(c * 32767)))); }
}

struct Render { std::vector<float> L, R; std::vector<std::vector<float>> tl, tr; };
Render render(const std::string& ui, const Json& song, double secs) {
    Studio st;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    st.setSong(song, true);
    Engine& e = st.engine();
    const int nt = int(song["tracks"].size());
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
    Render r;
    r.tl.resize(size_t(nt)); r.tr.resize(size_t(nt));
    e.process(L.data(), R.data(), outs, BLOCK);
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        e.process(L.data(), R.data(), outs, BLOCK);
        r.L.insert(r.L.end(), L.begin(), L.end()); r.R.insert(r.R.end(), R.begin(), R.end());
        for (int t = 0; t < nt && 2 * t + 1 < 32; ++t) {
            r.tl[size_t(t)].insert(r.tl[size_t(t)].end(), to[size_t(2 * t)].begin(), to[size_t(2 * t)].end());
            r.tr[size_t(t)].insert(r.tr[size_t(t)].end(), to[size_t(2 * t + 1)].begin(), to[size_t(2 * t + 1)].end());
        }
    }
    return r;
}
// the singer: the track whose role is VOICE, else the first with a VOICE operator
int singerOf(const Json& song) {
    const int nt = int(song["tracks"].size());
    for (int t = 0; t < nt; ++t) if (song["tracks"][t]["role"].str("") == "VOICE") return t;
    for (int t = 0; t < nt; ++t) for (const auto& o : song["tracks"][t]["patch"]["ops"].items()) if (o["type"].str("") == "VOICE") return t;
    return -1;
}
struct Rough { double f0 = 0, voiced = 0, ap = 0, flat = 0; };
Rough measure(const std::vector<float>& x) {
    Rough out;
    const auto fr = pitch::track(x, SR, 0.01, 0.043, 50, 1800, 0.6, -55);
    double top = -200;
    for (const auto& f : fr) top = std::max(top, f.db);
    std::vector<double> hz; double aps = 0; int loud = 0;
    for (const auto& f : fr) {
        if (f.db < top - 25) continue;
        ++loud; aps += f.ap;
        if (f.hz > 0) hz.push_back(f.hz);
    }
    std::sort(hz.begin(), hz.end());
    out.f0 = hz.empty() ? 0 : hz[hz.size() / 2];
    out.voiced = loud ? double(hz.size()) / loud : 0;
    out.ap = loud ? aps / loud : 1;
    // the spectral flatness (geometric over arithmetic mean of the power, 300 Hz..5 kHz), over the loud frames
    const size_t N = 4096;
    double fsum = 0; int fn = 0;
    for (size_t a = 0; a + N <= x.size(); a += N) {
        double e = 0; for (size_t i = 0; i < N; ++i) e += double(x[a + i]) * x[a + i];
        if (10 * std::log10(e / N + 1e-20) < top - 25) continue;
        std::vector<std::complex<double>> b(N);
        for (size_t i = 0; i < N; ++i) b[i] = double(x[a + i]) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)));
        meas::fft(b);
        double lg = 0, ar = 0; int k = 0;
        for (size_t i = size_t(300.0 * N / SR); i < size_t(5000.0 * N / SR); ++i) { const double p = std::norm(b[i]) + 1e-20; lg += std::log(p); ar += p; ++k; }
        fsum += std::exp(lg / k) / (ar / k); ++fn;
    }
    out.flat = fn ? fsum / fn : 0;
    return out;
}
} // namespace

int main(int argc, char** argv) {
    const std::string mode = argc > 1 ? argv[1] : "";
    bool ok = false;
    if (mode == "render" && argc > 3) {
        const double secs = argc > 4 ? std::atof(argv[4]) : 40;
        const std::string ui = argc > 5 ? argv[5] : "ui";
        Json song = Json::parse(readFile(argv[2]), &ok);
        if (!ok) { std::printf("can't read %s\n", argv[2]); return 1; }
        Render r = render(ui, song, secs);
        writeWav(argv[3], r.L, r.R);
        const int t = singerOf(song);
        if (t >= 0) writeWav(std::string(argv[3]) + ".voice.wav", r.tl[size_t(t)], r.tr[size_t(t)]);
        std::printf("%s: %.1f s%s\n", argv[3], secs, t >= 0 ? " (and the singer alone)" : "");
        return 0;
    }
    if (mode == "voice" && argc > 2) {
        const double secs = argc > 3 ? std::atof(argv[3]) : 40;
        const std::string ui = argc > 4 ? argv[4] : "ui";
        Json song = Json::parse(readFile(argv[2]), &ok);
        if (!ok) { std::printf("{\"error\":\"can't read\"}\n"); return 1; }
        const int t = singerOf(song);
        if (t < 0) { std::printf("{\"error\":\"no singer\"}\n"); return 1; }
        Render r = render(ui, song, secs);
        std::vector<float> m(r.tl[size_t(t)].size());
        for (size_t i = 0; i < m.size(); ++i) m[i] = 0.5f * (r.tl[size_t(t)][i] + r.tr[size_t(t)][i]);
        const Rough x = measure(m);
        std::printf("{\"track\":%d,\"f0\":%.1f,\"voiced\":%.3f,\"ap\":%.3f,\"flat\":%.4f}\n", t, x.f0, x.voiced, x.ap, x.flat);
        return 0;
    }
    std::printf("usage: s88cast render <song.json> <out.wav> [seconds] [ui] | s88cast voice <song.json> [seconds] [ui]\n");
    return 1;
}
