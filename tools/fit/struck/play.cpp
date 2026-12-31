// A preset, or a patch in a file, played through the whole engine: single notes to raw float files for hear.py, or a
// passage to one. Build and run: tools/fit/struck/play.sh. stdin, a line each:
//   note OUT.f32 PRESET|@patch.json KEY VEL HELD SECS
//   score OUT.f32 PRESET|@patch.json SECS  T,KEY,VEL,DUR  T,KEY,VEL,DUR ...
#include "../../../src/stellate88/MixConst.h"
#include "../../../src/stellate88/Studio.h"
#include "../../preset_names.h"
#include "../../../src/stellate88/AcousticModels.h"
#include <algorithm>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
using namespace s88;
static std::string slurp(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
struct Ev { double t; int key, vel; bool on; };
int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const std::string lib = slurp(ui + "/samples.json"), wav = slurp(ui + "/samples.wav"), tj = slurp(ui + "/tables.json"), tw = slurp(ui + "/tables.wav");
    bool ok = false;
    const Json all = Json::parse(slurp(ui + "/presets/patches.json"), &ok);
    std::string row;
    while (std::getline(std::cin, row)) {
        std::istringstream in(row);
        std::string what, out, name;
        in >> what >> out;
        in >> std::ws;
        if (in.peek() == '"') { in.get(); std::getline(in, name, '"'); } else in >> name;
        if (name[0] == '#') { // (the five-sine voices this work replaced: #43 the tine piano .. #54 the vibraphone, their presets' settings)
            struct N { double t, h; int k, v; };
            std::vector<N> notes; double secs = 0;
            if (what == "note") { N n { 0, 0, 0, 0 }; in >> n.k >> n.v >> n.h >> secs; notes.push_back(n); }
            else { in >> secs; std::string e; while (in >> e) { N n; if (std::sscanf(e.c_str(), "%lf,%d,%d,%lf", &n.t, &n.k, &n.v, &n.h) == 4) notes.push_back(n); } }
            std::vector<float> y(size_t(secs * 48000));
            for (const N& n : notes) {
                port::PhysParams pp; pp.id = std::atoi(name.c_str() + 1); pp.hz = 440 * std::pow(2., (n.k - 69) / 12.); pp.sr = 48000; pp.vel = float(n.v) / 127; pp.held = true;
                pp.p1 = pp.p2 = pp.p4 = 56.f / 127; pp.p3 = pp.p5 = 52.f / 127; pp.p6 = 0;
                const size_t at = size_t(n.t * 48000);
                auto run = [&](auto& a) { a.start(pp); for (size_t i = 0; at + i < y.size(); ++i) { if (i % 64 == 0) { pp.held = double(i) < n.h * 48000; a.block(pp, 64); } y[at + i] += a.tick(); } };
                if (pp.id <= 45) { acoustic::AcousticEpVoice a; run(a); } else { acoustic::AcousticFluteMalletVoice a; run(a); }
            }
            FILE* f = std::fopen(out.c_str(), "wb"); std::fwrite(y.data(), 4, y.size(), f); std::fclose(f);
            continue;
        }
        Json patch;
        if (name[0] == '@') patch = Json::parse(slurp(name.substr(1)), &ok);
        else for (const auto& p : all.items()) if (presetIs(p, name)) patch = p["patch"];
        if (!patch.isObject()) { std::fprintf(stderr, "no %s\n", name.c_str()); return 1; }
        std::vector<Ev> ev; double secs = 0;
        if (what == "note") { int k, v; double h; in >> k >> v >> h >> secs; ev = { { 0, k, v, true }, { h, k, 0, false } }; }
        else { in >> secs; std::string e; while (in >> e) { double t, d; int k, v; if (std::sscanf(e.c_str(), "%lf,%d,%d,%lf", &t, &k, &v, &d) == 4) { ev.push_back({ t, k, v, true }); ev.push_back({ t + d, k, 0, false }); } } }
        std::stable_sort(ev.begin(), ev.end(), [](const Ev& a, const Ev& b) { return a.t < b.t || (a.t == b.t && a.on < b.on); });
        constexpr int B = 32;
        auto st = std::make_unique<Studio>();
        st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st->prepare(48000, B);
        Json song = Json::parse("{\"v\":5,\"name\":\"L\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100,\"mode\":0}],\"master\":" + std::to_string(100.0 / s88::MASTER_GAIN) + ",\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
        song.find("tracks")->at(0).set("patch", patch);
        st->setSong(song, true);
        Engine& e = st->engine();
        std::vector<float> L(B), R(B), y;
        for (int i = 0; i < 16; ++i) e.process(L.data(), R.data(), nullptr, B);
        size_t at = 0;
        const int n = int(secs * 48000);
        for (int i = 0; i < n; i += B) {
            while (at < ev.size() && ev[at].t * 48000 <= i) { if (ev[at].on) e.noteOn(0, ev[at].key, ev[at].vel); else e.noteOff(0, ev[at].key); ++at; }
            e.process(L.data(), R.data(), nullptr, B);
            for (int k = 0; k < B; ++k) y.push_back(what == "score" ? L[size_t(k)] : 0.5f * (L[size_t(k)] + R[size_t(k)]));
            if (what == "score") y.insert(y.end(), R.begin(), R.end());
        }
        FILE* f = std::fopen(out.c_str(), "wb"); std::fwrite(y.data(), 4, y.size(), f); std::fclose(f);
    }
}
