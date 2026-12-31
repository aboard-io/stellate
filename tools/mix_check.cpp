// The demo songs' mix, measured: each track's short-term loudness (RMS over 400 ms windows, in dB below full scale,
// the median of the windows it plays in) and its transient peak-to-RMS (crest), over the whole song in SONG mode; and
// whether one part dominates (louder than the median of the others by more than 6 dB). Built by CMake as s88mixcheck:
//   build/s88mixcheck ui/songs/river.json [more songs ...]
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;
static std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    constexpr double SR = 48000;
    constexpr int B = 512, WIN = int(0.4 * SR / B); // blocks a window
    int dominated = 0;
    for (int a = 1; a < argc; ++a) {
        Studio st;
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, B);
        bool ok = false;
        const Json song = Json::parse(readFile(argv[a]), &ok);
        if (!ok) { std::printf("%s: not JSON\n", argv[a]); continue; }
        st.setSong(song, true);
        st.setTransport(1, 0, 0, 100);
        const Song s = songFromJson(song);
        const int nt = s.nTracks;
        std::vector<float> L(B), R(B);
        std::vector<std::vector<float>> outs(size_t(2 * numTracks), std::vector<float>(B));
        float* op[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) op[c] = outs[size_t(c)].data();
        st.engine().process(L.data(), R.data(), op, B);
        st.command({ Command::Play });
        const double secs = std::min(240.0, double(s.loop[1]) * 4 * 60 / s.bpm);
        const int blocks = int(secs * SR / B);
        std::vector<std::vector<double>> win(static_cast<size_t>(nt)); // each window's mean square, per track
        std::vector<double> acc(size_t(nt), 0), peak(size_t(nt), 0), all2(size_t(nt), 0);
        std::vector<long> heard(size_t(nt), 0);
        double used = 0;
        for (int b = 0; b < blocks; ++b) {
            const auto c0 = std::chrono::steady_clock::now();
            st.engine().process(L.data(), R.data(), op, B);
            used += std::chrono::duration<double>(std::chrono::steady_clock::now() - c0).count();
            for (int t = 0; t < nt; ++t)
                for (int i = 0; i < B; ++i) {
                    const double x = 0.5 * (double(outs[size_t(2 * t)][size_t(i)]) + outs[size_t(2 * t + 1)][size_t(i)]);
                    acc[size_t(t)] += x * x;
                    peak[size_t(t)] = std::max(peak[size_t(t)], std::fabs(x));
                }
            if ((b + 1) % WIN == 0)
                for (int t = 0; t < nt; ++t) { win[size_t(t)].push_back(acc[size_t(t)] / (WIN * B)); acc[size_t(t)] = 0; }
        }
        std::printf("%s (%s, %.0f s): the engine %.1f%% of a core (48 kHz, %d-sample blocks, the track outputs on)\n", argv[a], s.name.c_str(), secs, used / secs * 100, B);
        std::vector<double> loud(size_t(nt), -120);
        for (int t = 0; t < nt; ++t) {
            std::vector<double> w;
            double sum = 0;
            for (double m : win[size_t(t)]) if (m > 1e-5) { w.push_back(10 * std::log10(m)); sum += m; } // (playing: above -50 dB)
            if (w.empty()) { std::printf("  %-12s silent\n", s.tracks[size_t(t)].name.c_str()); continue; }
            std::sort(w.begin(), w.end());
            loud[size_t(t)] = w[w.size() / 2];
            const double rms = std::sqrt(sum / double(w.size()));
            std::printf("  %-12s %6.1f dB short-term (median of %3zu windows), peak %6.1f dB, crest %5.1f dB\n", s.tracks[size_t(t)].name.c_str(), loud[size_t(t)], w.size(),
                        20 * std::log10(std::max(1e-9, peak[size_t(t)])), 20 * std::log10(peak[size_t(t)] / std::max(1e-9, rms)));
        }
        for (int t = 0; t < nt; ++t) {
            if (loud[size_t(t)] <= -119) continue;
            std::vector<double> others;
            for (int u = 0; u < nt; ++u) if (u != t && loud[size_t(u)] > -119) others.push_back(loud[size_t(u)]);
            if (others.empty()) continue;
            std::sort(others.begin(), others.end());
            const double med = others[others.size() / 2];
            if (loud[size_t(t)] > med + 6) { std::printf("  ! %s dominates: %.1f dB over the others' median\n", s.tracks[size_t(t)].name.c_str(), loud[size_t(t)] - med); ++dominated; }
        }
    }
    return dominated ? 1 : 0;
}
