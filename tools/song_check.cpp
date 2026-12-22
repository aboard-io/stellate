// Loads every song in ui/songs/ and every preset in ui/presets/ through the engine's own loaders (src/stellate88) and
// checks that each names what the library and the table ROM hold: every SAMPLE operator's group, every TABLE
// operator's set. Then plays each song in SONG mode (up to 40 s) and checks it sounds, without NaN, each track that
// has clips in that time heard. Build and run (no JUCE needed):
//   c++ -std=c++17 -O2 -Isrc/stellate88 tools/song_check.cpp src/stellate88/{Json,Model,Samples,Fx,Engine,Studio,Tables,Phonemes,Speech,Drums,Synth}.cpp -o build/song_check
//   build/song_check ui
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Samples.h"
#include "../src/stellate88/Tables.h"
#include <cmath>
#include <cstdio>
#include <dirent.h>
#include <fstream>
#include <set>
#include <sstream>

using namespace s88;
static std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
static int failures = 0;
static void fail(const std::string& what) { std::printf("FAIL %s\n", what.c_str()); ++failures; }

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const std::string meta = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tmeta = readFile(ui + "/tables.json"), twav = readFile(ui + "/tables.wav");
    Studio studio;
    if (!studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size())) fail("library loads");
    if (!studio.loadTables(tmeta, reinterpret_cast<const uint8_t*>(twav.data()), twav.size())) fail("tables load");
    const Bank& bank = studio.bank();
    auto rom = loadTableRom(tmeta, reinterpret_cast<const uint8_t*>(twav.data()), twav.size());
    std::printf("%zu samples, %zu table sets\n", bank.samples.size(), rom ? rom->sets.size() : size_t(0));
    std::set<std::string> missing;
    auto checkOps = [&](const std::string& where, const Patch& p) {
        for (const Op& o : p.ops) {
            if (o.type == OP_SAMPLE && !o.sampleName.empty() && bank.findGroup(o.sampleName) < 0) missing.insert(where + ": sample " + o.sampleName);
            if (o.type == OP_TABLE && (!rom || !rom->find(o.table))) missing.insert(where + ": table " + o.table);
        }
    };
    // the presets
    for (const char* f : { "patches.json", "kits.json" }) {
        bool ok = false;
        const Json list = Json::parse(readFile(ui + "/presets/" + f), &ok);
        if (!ok) { fail(std::string("parse presets/") + f); continue; }
        int n = 0;
        for (const auto& e : list.items()) {
            ++n;
            if (e["patch"].isObject()) checkOps(std::string(f) + " " + e["name"].str(), patchFromJson(e["patch"]));
            if (e["kit"].isArray()) for (const auto& p : e["kit"].items()) checkOps(std::string(f) + " " + e["name"].str(), patchFromJson(p));
        }
        std::printf("presets/%s: %d\n", f, n);
    }
    // the songs
    studio.prepare(48000, 512);
    DIR* d = opendir((ui + "/songs").c_str());
    std::vector<std::string> files;
    for (dirent* e; d && (e = readdir(d));) { std::string n = e->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(n); }
    if (d) closedir(d);
    std::sort(files.begin(), files.end());
    for (const auto& f : files) {
        bool ok = false;
        const Json j = Json::parse(readFile(ui + "/songs/" + f), &ok);
        if (!ok) { fail("parse " + f); continue; }
        const int nt = int(j["tracks"].items().size());
        Song s = songFromJson(j);
        for (int t = 0; t < numTracks && t < nt; ++t) {
            checkOps(f + " track " + std::to_string(t), s.tracks[size_t(t)].patch);
            for (const auto& p : s.tracks[size_t(t)].kit) checkOps(f + " track " + std::to_string(t) + " kit", p);
        }
        if (nt > numTracks) std::printf("note %s: %d tracks, the engine holds %d: tracks %d.. are not played\n", f.c_str(), nt, numTracks, numTracks);
        if (!studio.setSong(j)) { fail("setSong " + f); continue; }
        Engine& e = studio.engine();
        std::vector<float> L(512), R(512);
        std::vector<std::vector<float>> tr(2 * numTracks, std::vector<float>(512));
        float* outs[2 * numTracks]; for (int c = 0; c < 2 * numTracks; ++c) outs[c] = tr[size_t(c)].data();
        e.process(L.data(), R.data(), outs, 512, nullptr, 0);
        studio.setTransport(1, -1, -1, -1);
        studio.command({ Command::Play });
        const double bpm = j["bpm"].num(120), secs = std::min(40.0, double(j["loop"].items()[1].num(4)) * 4 * 60 / bpm);
        double peak = 0, tp[numTracks] = {}; long bad = 0;
        for (int b = 0; b < int(secs * 48000 / 512); ++b) {
            e.process(L.data(), R.data(), outs, 512, nullptr, 0);
            for (int i = 0; i < 512; ++i) {
                if (!std::isfinite(L[size_t(i)])) ++bad;
                peak = std::max(peak, double(std::fabs(L[size_t(i)])));
                for (int c = 0; c < 2 * numTracks; ++c) tp[c / 2] = std::max(tp[c / 2], double(std::fabs(tr[size_t(c)][size_t(i)])));
            }
        }
        studio.command({ Command::Stop });
        const double barsPlayed = secs * bpm / 240;
        std::string quiet;
        for (int t = 0; t < std::min(nt, numTracks); ++t) {
            bool clipped = false;
            for (const auto& c : j["clips"].items()) if (int(c["t"].num(0)) == t && c["bar"].num(0) < barsPlayed) clipped = true;
            if (clipped && tp[t] < 1e-4 && !j["tracks"].items()[size_t(t)]["mute"].num(0)) quiet += " " + std::to_string(t);
        }
        std::printf("%-22s %2d tracks  %4.1f s  peak %.3f%s%s\n", f.c_str(), nt, secs, peak, bad ? "  NaN!" : "", quiet.empty() ? "" : ("  silent tracks:" + quiet).c_str());
        if (bad) fail(f + ": not finite");
        if (peak < 0.02 || peak > 4) fail(f + ": level");
        if (!quiet.empty()) fail(f + ": a track with clips is silent:" + quiet);
    }
    for (const auto& m : missing) fail("unresolved " + m);
    std::printf(failures ? "%d failures\n" : "all names resolve; every song plays\n", failures);
    return failures ? 1 : 0;
}
