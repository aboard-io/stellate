// The voices' cost, measured (roadmap 7, ENGINE-REVIEW change 10): each song file given rendered for SECS seconds from
// its start, best of three, in ns a sample. build/s88voicebench SECS a.json [b.json ...]
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

static std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

int main(int argc, char** argv) {
    if (argc < 3) { std::fprintf(stderr, "usage: s88voicebench SECS song.json ...\n"); return 2; }
    const double secs = std::atof(argv[1]);
    const std::string UI = S88_UI_DIR;
    const std::string lib = readFile(UI + "/samples.json"), wav = readFile(UI + "/samples.wav"), tj = readFile(UI + "/tables.json"), tw = readFile(UI + "/tables.wav");
    constexpr int BLOCK = 512;
    constexpr double SR = 48000;
    for (int a = 2; a < argc; ++a) {
        bool ok = false;
        const Json doc = Json::parse(readFile(argv[a]), &ok);
        if (!ok) { std::printf("%s: not JSON\n", argv[a]); continue; }
        double best = 1e30, sum = 0;
        for (int rep = 0; rep < 3; ++rep) {
            Studio st;
            st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
            st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            st.prepare(SR, BLOCK);
            st.setSong(doc, true);
            std::vector<float> L(BLOCK), R(BLOCK);
            st.engine().process(L.data(), R.data(), nullptr, BLOCK);
            st.setTransport(1, 0, 0, -1);
            st.command({ Command::Play });
            const int nb = int(secs * SR / BLOCK);
            double s = 0;
            const auto t0 = std::chrono::steady_clock::now();
            for (int b = 0; b < nb; ++b) { st.engine().process(L.data(), R.data(), nullptr, BLOCK); s += double(L[0]); }
            const double ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / (double(nb) * BLOCK);
            best = std::min(best, ns);
            sum = s;
        }
        std::printf("%-40s %8.1f ns a sample (%.0fx real time)  [%g]\n", argv[a], best, 1e9 / SR / best, sum);
    }
    return 0;
}
