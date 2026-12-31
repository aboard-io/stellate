// SMART MIX's rule against the meter: SMART MIX works a part's loudness out from its notes alone (SmartMix.h: it makes no
// sound). Here each song is played, each track metered (BS.1770, gated, so while it plays), and the two compared. One
// number for every part is taken off first, since only the balance matters: what is left is how many LU a part lands from
// where the rule believes it is.
//   build/s88smartaudit ui/songs/*.json        (docs/SIGNAL-CHAIN.md has the result; a tool, not a test)
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <map>
#include <sstream>

using namespace s88;
static std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
static double at(std::vector<double> v, double q) { std::sort(v.begin(), v.end()); return v.empty() ? 0 : v[size_t(q * double(v.size() - 1) + 0.5)]; }

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    constexpr double SR = 48000;
    constexpr int B = 512;
    std::vector<double> all;
    std::map<int, std::vector<double>> roles;
    for (int a = 1; a < argc; ++a) {
        bool ok = false;
        const Json song = Json::parse(readFile(argv[a]), &ok);
        if (!ok) continue;
        Studio st;
        st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, B);
        st.setSong(song, true);
        st.setTransport(1, 0, 0, 100);
        const Song s = songFromJson(song);
        const double secs = std::min(60.0, double(s.loop[1]) * 4 * 60 / s.bpm);
        const smart::Parts parts = smart::analyze(s, secs);
        std::vector<float> L(B), R(B);
        std::vector<std::vector<float>> outs(size_t(2 * numTracks), std::vector<float>(B));
        std::vector<float*> op;
        for (auto& o : outs) op.push_back(o.data());
        std::vector<meas::LoudnessMeter> m(size_t(s.nTracks), meas::LoudnessMeter(SR));
        for (int b = 0; b < 8; ++b) { st.engine().process(L.data(), R.data(), op.data(), B); st.idle(); }
        st.command({ Command::Play });
        for (int b = 0; b < int(secs * SR / B); ++b) {
            st.engine().process(L.data(), R.data(), op.data(), B);
            for (int t = 0; t < s.nTracks; ++t) m[size_t(t)].push(op[size_t(2 * t)], op[size_t(2 * t + 1)], B);
        }
        std::vector<double> off;
        std::vector<int> who;
        for (int t = 0; t < s.nTracks && t < int(parts.tracks.size()); ++t) {
            const smart::Part& p = parts.tracks[size_t(t)];
            const double lufs = m[size_t(t)].result().integrated;
            if (!p.sounds || lufs < -60) continue;
            off.push_back(lufs - p.ruleDb); who.push_back(t);
        }
        if (off.size() < 2) continue;
        const double mid = at(off, 0.5);
        std::printf("%s\n", argv[a]);
        for (size_t k = 0; k < off.size(); ++k) {
            const Track& tr = s.tracks[size_t(who[k])];
            const int role = parts.tracks[size_t(who[k])].role;
            std::printf("  %-14s %-6s %+6.1f LU from where the rule has it\n", tr.name.c_str(), ROLE_NAMES[role], off[k] - mid);
            all.push_back(std::fabs(off[k] - mid)); roles[role].push_back(off[k] - mid);
        }
    }
    std::printf("\n%zu parts: half are within %.1f LU of where the rule has them, nine in ten within %.1f, the worst %.1f\n", all.size(), at(all, 0.5), at(all, 0.9), at(all, 1));
    for (auto& r : roles) std::printf("  %-6s %3zu parts: the middle one %+5.1f LU, from %+5.1f to %+5.1f (one in ten outside each)\n", ROLE_NAMES[r.first], r.second.size(), at(r.second, 0.5), at(r.second, 0.1), at(r.second, 0.9));
    return 0;
}
