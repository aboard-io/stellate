// PLUCK LAB: a factory preset played through the whole engine, as the machine plays it. engineplay UI NAME SECONDS [kit] < notes
// (a line: time key velocity length) -> float32 mono on stdout. NAME a patch's, or a kit's (its keys the pads 0 to 7)
#include "../../src/stellate88/MixConst.h"
#include "../../src/stellate88/Studio.h"
#include "../preset_names.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>
using namespace s88;
static std::string read(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
int main(int argc, char** argv) {
    if (argc < 4) return 1;
    const std::string ui = argv[1], name = argv[2]; const double secs = std::atof(argv[3]); const bool kit = argc > 4; bool ok = false;
    const std::string lib = read(ui + "/samples.json"), wav = read(ui + "/samples.wav"), tj = read(ui + "/tables.json"), tw = read(ui + "/tables.wav");
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size()); st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    constexpr int N = 64; st->prepare(48000, N);
    Json list = Json::parse(read(ui + (kit ? "/presets/kits.json" : "/presets/patches.json")), &ok);
    Json song = Json::parse("{\"v\":5,\"name\":\"L\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100}],\"master\":" + std::to_string(100.0 / s88::MASTER_GAIN) + ",\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
    bool found = false;
    for (auto& i : list.items()) if (presetIs(i, name)) { Json& t = song.find("tracks")->at(0); t.set("mode", Json(kit ? 3 : 0)); t.set(kit ? "kit" : "patch", i[kit ? "kit" : "patch"]); found = true; }
    if (!found) { std::fprintf(stderr, "no %s\n", name.c_str()); return 2; }
    st->setSong(song, true); Engine& e = st->engine();
    struct Ev { double t; int key, vel; }; std::vector<Ev> ev; double t, l; int k, v;
    while (std::scanf("%lf %d %d %lf", &t, &k, &v, &l) == 4) { ev.push_back({ t, k, v }); ev.push_back({ t + l, k, 0 }); }
    std::stable_sort(ev.begin(), ev.end(), [](const Ev& a, const Ev& b) { return a.t < b.t; });
    std::vector<float> L(N), R(N); for (int i = 0; i < 40; ++i) e.process(L.data(), R.data(), nullptr, N);
    size_t at = 0;
    for (int b = 0; b < int(secs * 48000 / N); ++b) {
        while (at < ev.size() && ev[at].t * 48000 <= double(b) * N) { if (ev[at].vel) e.noteOn(0, ev[at].key, ev[at].vel); else e.noteOff(0, ev[at].key); ++at; }
        e.process(L.data(), R.data(), nullptr, N);
        for (int i = 0; i < N; ++i) { const float y = .5f * (L[size_t(i)] + R[size_t(i)]); std::fwrite(&y, 4, 1, stdout); }
    }
}
