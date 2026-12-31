// The ISD-88's budget against the songs (docs/STELLATE88.md section 22): plays each song (ui/songs/*.json, or the files
// named) through the engine in SONG mode, start to end, with a pool too big to run out, and reports the slots its voices
// take: the peak, the 99th percentile of the blocks, the time over a limit of 256; then plays it again
// under that limit and counts the notes it takes.
//   build/s88budget [ui] [song.json ...]
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cstdio>
#include <dirent.h>
#include <fstream>
#include <sstream>

using namespace s88;
static std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

static constexpr int LIMIT = 256;
struct Run { int peak = 0, p99 = 0; double over = 0; uint32_t stolen = 0; double secs = 0; int at[numTracks] = {}; int bar = 0; };

static Run play(Studio& studio, const Json& j, int pool) {
    Run r;
    Engine& e = studio.engine();
    e.poolOverride = pool;
    studio.setSong(j, true);
    constexpr int B = 512;
    std::vector<float> L(B), R(B);
    e.process(L.data(), R.data(), nullptr, B, nullptr, 0);
    studio.setTransport(1, -1, -1, -1);
    studio.command({ Command::Play });
    double bars = 0;
    for (const auto& x : j["sections"].items()) bars += x["bars"].num(1) * x["repeat"].num(1);
    r.secs = std::min(600.0, std::max(4.0, bars) * 4 * 60 / j["bpm"].num(120)) + 2;
    std::vector<int> used;
    const Status s0 = e.status();
    uint32_t base = 0;
    for (int t = 0; t < numTracks; ++t) base += s0.stolen[t];
    for (int b = 0; b < int(r.secs * 48000 / B); ++b) {
        e.process(L.data(), R.data(), nullptr, B, nullptr, 0);
        const Status s = e.status();
        used.push_back(s.slots);
        if (s.slots > r.peak) { r.peak = s.slots; r.bar = s.bar; for (int t = 0; t < numTracks; ++t) r.at[t] = s.pool[t]; }
        if (s.slots > LIMIT) r.over += double(B) / 48000;
    }
    const Status s = e.status();
    for (int t = 0; t < numTracks; ++t) r.stolen += s.stolen[t];
    r.stolen -= base;
    studio.command({ Command::Stop });
    std::sort(used.begin(), used.end());
    r.p99 = used.empty() ? 0 : used[used.size() * 99 / 100];
    return r;
}

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const std::string meta = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tmeta = readFile(ui + "/tables.json"), twav = readFile(ui + "/tables.wav");
    Studio studio;
    studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    studio.loadTables(tmeta, reinterpret_cast<const uint8_t*>(twav.data()), twav.size());
    studio.prepare(48000, 512);
    std::vector<std::string> files;
    for (int i = 2; i < argc; ++i) files.push_back(argv[i]);
    if (files.empty()) {
        DIR* d = opendir((ui + "/songs").c_str());
        for (dirent* e; d && (e = readdir(d));) { std::string n = e->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(ui + "/songs/" + n); }
        if (d) closedir(d);
        std::sort(files.begin(), files.end());
    }
    std::printf("a limit of %d operators\n%-40s %6s %6s %8s %8s\n", LIMIT, "song", "peak", "p99", "over s", "stolen");
    for (const auto& f : files) {
        bool ok = false;
        const Json j = Json::parse(readFile(f), &ok);
        if (!ok) { std::printf("%s: does not parse\n", f.c_str()); continue; }
        const Run big = play(studio, j, 100000), per = play(studio, j, LIMIT);
        const std::string name = f.substr(f.find_last_of('/') + 1);
        std::printf("%-40s %6d %6d %8.1f %8u   at bar %d:", name.c_str(), big.peak, big.p99, big.over, per.stolen, big.bar + 1);
        for (int t = 0; t < numTracks; ++t) std::printf(" %d", big.at[t]);
        std::printf("\n");
    }
    return 0;
}
