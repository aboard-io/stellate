// Golden renders: every preset (a short phrase) and every demo song (8 bars) through the whole engine, the output
// quantised to 16 bits and hashed, against tests/golden/*.txt. No change to the sound is ever silent: when one is
// meant, run with S88_UPDATE_GOLDEN=1 to write the new hashes and commit them with the change (README: "Golden
// renders"). The hashes are of this platform's floating point (they are made and checked on the same machine type).
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <cstdlib>
#include <dirent.h>
#include <fstream>
#include <iterator>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

struct Hash { // FNV-1a, 64 bits, over the 16-bit samples
    uint64_t h = 1469598103934665603ull;
    void add(float x) {
        const auto q = uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767)));
        h = (h ^ (q & 0xFF)) * 1099511628211ull;
        h = (h ^ (q >> 8)) * 1099511628211ull;
    }
    std::string hex() const { char b[20]; std::snprintf(b, sizeof b, "%016llx", (unsigned long long)h); return b; }
};

std::map<std::string, std::string> readGolden(const std::string& path) {
    std::map<std::string, std::string> m;
    std::ifstream f(path);
    std::string line;
    while (std::getline(f, line)) {
        const auto tab = line.rfind('\t');
        if (line.empty() || line[0] == '#' || tab == std::string::npos) continue;
        m[line.substr(0, tab)] = line.substr(tab + 1);
    }
    return m;
}
void writeGolden(const std::string& path, const std::map<std::string, std::string>& m, const char* about) {
    std::ofstream f(path);
    f << "# " << about << "\n# name<TAB>FNV-1a 64 of the 16-bit output (tests/s88golden.cpp; S88_UPDATE_GOLDEN=1 rewrites)\n";
    for (const auto& kv : m) f << kv.first << '\t' << kv.second << '\n';
}

struct Out { std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK); Hash h; std::vector<float> all; };
// S88_GOLDEN_DUMP=<dir>: also write every render as raw float32 stereo (<dir>/<name>.f32), to compare two builds
// sample by sample (tools/golden_diff.py)
const char* dumpDir = std::getenv("S88_GOLDEN_DUMP");
void run(Engine& e, Out& o, int blocks) {
    for (int b = 0; b < blocks; ++b) {
        e.process(o.L.data(), o.R.data(), nullptr, BLOCK);
        for (int i = 0; i < BLOCK; ++i) {
            o.h.add(o.L[size_t(i)]);
            o.h.add(o.R[size_t(i)]);
            if (dumpDir != nullptr) { o.all.push_back(o.L[size_t(i)]); o.all.push_back(o.R[size_t(i)]); }
        }
    }
}
void dump(const std::string& name, const Out& o) {
    if (dumpDir == nullptr) return;
    std::string fn;
    for (char c : name) fn += (std::isalnum(static_cast<unsigned char>(c)) || c == '.' || c == '-') ? c : '_';
    std::ofstream f(std::string(dumpDir) + "/" + fn + ".f32", std::ios::binary);
    f.write(reinterpret_cast<const char*>(o.all.data()), std::streamsize(o.all.size() * sizeof(float)));
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR, dir = S88_GOLDEN_DIR;
    const bool update = std::getenv("S88_UPDATE_GOLDEN") != nullptr && *std::getenv("S88_UPDATE_GOLDEN") == '1';
    // (`part K N`: every Nth preset and every Nth song from the Kth, so ctest runs them in N parts side by side; each part
    // compares its own names against the goldens, and the first one finds those that are gone. No arguments: all of them, as an
    // update must be)
    const int partN = argc > 3 && std::string(argv[1]) == "part" ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;
    if (update && partN > 1) { std::printf("S88_UPDATE_GOLDEN writes every golden: run s88golden whole\n"); return 1; }
    std::map<std::string, int> place; // (the presets and the songs are counted apart: a song costs as much as thirty presets)
    int presetsSeen = 0, songsSeen = 0;
    auto mine = [&](const std::string& name) { const auto it = place.find(name); return (it == place.end() ? 0 : it->second % partN) == partK; };
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    std::map<std::string, std::string> presets, songs;

    // ---------------------------------------------------------------- presets: a phrase each (a fresh engine, so nothing carries over)
    auto renderPreset = [&](const Json& item, bool simd, Out& o) {
        bool ok = false;
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, BLOCK);
        const bool kit = item["kit"].isArray();
        Json song = Json::parse("{\"v\":5,\"name\":\"G\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":80}],\"master\":85}", &ok);
        Json& tr = song.find("tracks")->at(0);
        if (kit) { tr.set("mode", Json(3)); tr.set("kit", item["kit"]); }
        else { tr.set("mode", Json(0)); tr.set("patch", item["patch"]); tr.set("lyric", Json("la la la")); }
        st.setSong(song);
        Engine& e = st.engine();
        e.setSimd(simd);
        run(e, o, 1);
        // the phrase: C3 E3 G3 C4 a quarter second each (a kit: its eight pads, 0.15 s apart), then the tail
        const int step = kit ? int(0.15 * SR / BLOCK) : int(0.25 * SR / BLOCK);
        const int notes = kit ? 8 : 4;
        static const int PITCH[4] = { 48, 52, 55, 60 };
        for (int k = 0; k < notes; ++k) {
            const int n = kit ? k : PITCH[k];
            e.noteOn(0, n, 100);
            run(e, o, step);
            if (!kit) e.noteOff(0, n);
        }
        run(e, o, int(0.4 * SR / BLOCK));
    };
    std::vector<std::pair<std::string, Json>> items;
    for (const char* file : { "patches.json", "kits.json" }) {
        bool ok = false;
        const Json list = Json::parse(readFile(ui + "/presets/" + file), &ok);
        for (const auto& item : list.items()) {
            const bool kit = item["kit"].isArray();
            const std::string name = std::string(kit ? "kit " : "patch ") + item["name"].str("?");
            place.emplace(name, presetsSeen++);
            if (!mine(name)) continue;
            items.push_back({ name, item });
            Out o;
            renderPreset(item, true, o);
            presets[name] = o.h.hex();
            dump(name, o);
        }
    }
    // ---------------------------------------------------------------- the demo songs: 8 bars from the top
    std::vector<std::string> files;
    DIR* d = opendir((ui + "/songs").c_str());
    for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(n); }
    if (d) closedir(d);
    std::sort(files.begin(), files.end());
    for (const auto& f : files) place.emplace(f, songsSeen++);
    files.erase(std::remove_if(files.begin(), files.end(), [&](const std::string& f) { return !mine(f); }), files.end());
    // simd: the SIMD voice engine (the default) or the scalar reference (Engine::setSimd)
    auto renderSong = [&](const std::string& f, bool simd, Out& o) {
        Studio st;
        st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st.prepare(SR, BLOCK);
        bool ok = false;
        const Json song = Json::parse(readFile(ui + "/songs/" + f), &ok);
        st.setSong(song);
        if (song["machine"]["gm"].integer(0)) { // (the song asks for THE GM CARD, section 58: the screen puts it in)
            const std::string gj = readFile(ui + "/cards/gm.json"), gb = readFile(ui + "/cards/gm.bin");
            st.loadCard("GM", gj, reinterpret_cast<const uint8_t*>(gb.data()), gb.size());
        }
        Engine& e = st.engine();
        e.setSimd(simd);
        run(e, o, 1);
        st.setTransport(1, 0, 0, -1);
        st.command({ Command::Play });
        run(e, o, int(8 * 4 * 60 / song["bpm"].num(120) * SR / BLOCK));
    };
    for (const auto& f : files) {
        Out o;
        renderSong(f, true, o);
        songs[f] = o.h.hex();
        dump(f, o);
    }

    if (update) {
        writeGolden(dir + "/presets.txt", presets, "every preset in ui/presets (patches.json, kits.json): a phrase each");
        writeGolden(dir + "/songs.txt", songs, "every song in ui/songs: 8 bars from the top, SONG mode");
        std::printf("golden renders written: %zu presets, %zu songs\n", presets.size(), songs.size());
        return 0;
    }
    int fails = 0;
    auto compare = [&](const char* what, const std::map<std::string, std::string>& now, const std::string& path) {
        auto want = readGolden(path);
        for (auto it = want.begin(); it != want.end();) it = mine(it->first) ? std::next(it) : want.erase(it);
        int changed = 0, added = 0, gone = 0;
        for (const auto& kv : now) {
            const auto it = want.find(kv.first);
            if (it == want.end()) { ++added; std::printf("     new     %s\t%s\n", kv.first.c_str(), kv.second.c_str()); }
            else if (it->second != kv.second) { ++changed; std::printf("     changed %s\n", kv.first.c_str()); }
        }
        for (const auto& kv : want) if (!now.count(kv.first)) { ++gone; std::printf("     gone    %s\n", kv.first.c_str()); }
        const bool ok = changed == 0 && added == 0 && gone == 0;
        std::printf("%s %s: %zu rendered, %d changed, %d new, %d gone\n", ok ? "ok  " : "FAIL", what, now.size(), changed, added, gone);
        if (!ok) ++fails;
    };
    compare("golden presets", presets, dir + "/presets.txt");
    // the SIMD voice engine against the scalar reference, every song: the same samples, bit for bit
    {
        int differ = 0;
        for (const auto& f : files) {
            Out o;
            renderSong(f, false, o);
            if (o.h.hex() != songs[f]) { ++differ; std::printf("     differs %s\n", f.c_str()); }
        }
        for (const auto& it : items) {
            Out o;
            renderPreset(it.second, false, o);
            if (o.h.hex() != presets[it.first]) { ++differ; std::printf("     differs %s\n", it.first.c_str()); }
        }
        std::printf("%s the SIMD voice engine matches the scalar reference bit for bit: %zu songs, %zu presets, %d differ\n", differ ? "FAIL" : "ok  ", files.size(), items.size(), differ);
        if (differ) ++fails;
    }
    compare("golden songs", songs, dir + "/songs.txt");
    if (fails) std::printf("the sound changed: if that was meant, S88_UPDATE_GOLDEN=1 build/s88golden and commit tests/golden\n");
    std::printf("%s\n", fails ? "GOLDEN TEST FAILED" : "GOLDEN TEST PASSED");
    return fails ? 1 : 0;
}
