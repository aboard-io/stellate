// The engine as a DAW's: what docs/ENGINE-MODERN.md quotes. No pass or fail here (s88limits, s88mpe and the goldens are
// the tests): every number is printed as "M <key> <value>", so two runs diff cleanly.
//   s88figures           everything but the songs
//   s88figuressongs      which songs the pool of slots and the effects' cycles change: each rendered as it is and with a free pool
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <dirent.h>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
void M(const std::string& key, double v) { std::printf("M %s %.4g\n", key.c_str(), v); }
double db(double x) { return 20 * std::log10(std::max(x, 1e-12)); }
double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

const char* const SAW = "{\"algo\":11,\"filter\":1,\"cut\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":80,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":50}}]}";
const char* const SINE = "{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":50}}]}";

std::string song(int tracks, const char* patch, const std::string& extra = "") {
    std::string s = "{\"v\":4,\"name\":\"S\",\"bpm\":120,\"master\":80,\"tracks\":[";
    for (int t = 0; t < tracks; ++t) s += std::string(t ? "," : "") + "{\"name\":\"T\",\"mode\":0,\"level\":80,\"patch\":" + patch + "}";
    return s + "],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0}" + extra + "}";
}
struct Rig {
    Studio st;
    double sr; int block;
    std::vector<float> L, R;
    Rig(double sr_, int block_) : sr(sr_), block(block_), L(size_t(block_)), R(size_t(block_)) { st.prepare(sr, block); }
    void run(double secs, std::vector<float>* out = nullptr) {
        for (int b = 0; b < int(secs * sr / block); ++b) {
            st.engine().process(L.data(), R.data(), nullptr, block);
            if (out) out->insert(out->end(), L.begin(), L.end());
        }
    }
};
double rms(const std::vector<float>& x) { double s = 0; for (float v : x) s += double(v) * v; return std::sqrt(s / double(std::max<size_t>(1, x.size()))); }
// what is left of x once its best-fitting sine at hz is taken out, against the sine, dB
double residual(const std::vector<float>& x, double hz, double sr) {
    double sc = 0, ss = 0, n = double(x.size());
    for (size_t i = 0; i < x.size(); ++i) { const double w = 2 * PI * hz * double(i) / sr; sc += x[i] * std::cos(w); ss += x[i] * std::sin(w); }
    sc *= 2 / n; ss *= 2 / n;
    double e = 0;
    for (size_t i = 0; i < x.size(); ++i) { const double w = 2 * PI * hz * double(i) / sr, d = x[i] - sc * std::cos(w) - ss * std::sin(w); e += d * d; }
    return db(std::sqrt(e / n) / std::sqrt((sc * sc + ss * ss) / 2));
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    if (argc > 1 && std::strcmp(argv[1], "songs") == 0) {
        const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
        std::vector<std::string> files;
        DIR* d = opendir((ui + "/songs").c_str());
        for (dirent* en; d && (en = readdir(d));) { const std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(n); }
        if (d) closedir(d);
        std::sort(files.begin(), files.end());
        int changed = 0;
        for (const auto& f : files) {
            bool ok = false;
            const Json song = Json::parse(readFile(ui + "/songs/" + f), &ok);
            std::vector<float> out[2];
            uint32_t stolen = 0; int peak = 0, bypassed = 0;
            for (int free = 0; free < 2; ++free) {
                Rig r(48000, 256);
                r.st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
                r.st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
                r.st.prepare(48000, 256);
                r.st.setSong(song);
                if (free) r.st.engine().poolOverride = 1 << 24;
                r.st.setTransport(1, 0, 0, -1);
                r.st.command({ Command::Play });
                for (int b = 0; b < 160; ++b) {
                    r.run(0.1, &out[free]);
                    const Status s = r.st.engine().status();
                    if (free) peak = std::max(peak, s.slots); else { stolen = 0; for (auto x : s.stolen) stolen += x; bypassed = std::max(bypassed, s.dspBypassed); }
                }
            }
            double e = 0; for (size_t i = 0; i < out[0].size(); ++i) e = std::max(e, double(std::fabs(out[0][i] - out[1][i])));
            changed += e > 0;
            std::printf("%-28s stolen %4u, slots asked %5d, inserts bypassed %d, largest difference %.1f dBFS\n", f.c_str(), stolen, peak, bypassed, db(e));
        }
        M("songs.changedByFreePool", changed);
        return 0;
    }
    // ---- the converters: a held sine, what is not the sine; and the floor under a silent voice
    for (const char* dac : { "CLEAN", "PERIOD", "8-BIT" }) {
        Rig r(48000, 256);
        r.st.setSong(song(1, SINE, std::string(",\"machine\":{\"dac\":\"") + dac + "\"}"));
        r.run(0.1);
        r.st.engine().noteOn(0, 69, 100);
        r.run(0.5);
        std::vector<float> x; r.run(2, &x);
        M(std::string("converter.") + dac + ".residualDb", residual(x, 440, 48000));
        r.st.engine().noteOff(0, 69);
    }
    // ---- the mix in floating point: a track 40 dB down with the master up again, against the same at unity
    {
        std::vector<float> x[2];
        for (int k = 0; k < 2; ++k) {
            Rig r(48000, 256);
            std::string s = song(1, SINE, std::string(",\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0,\"gain\":") + (k ? "-24" : "0") + "}");
            r.st.setSong(s);
            r.run(0.1); r.st.engine().noteOn(0, 69, 100); r.run(0.5); r.run(2, &x[k]);
        }
        M("mix.quiet.residualDb", residual(x[1], 440, 48000));
    }
    // ---- the processor: a voice, tracks, sample rates and block sizes (percent of one core, real time)
    auto load = [&](int tracks, int voices, double sr, int block) {
        Rig r(sr, block);
        r.st.setSong(song(tracks, SAW));
        r.st.engine().poolOverride = 1 << 24;
        r.run(0.1);
        for (int t = 0; t < tracks; ++t) for (int v = 0; v < voices; ++v) r.st.engine().noteOn(t, 36 + v * 2, 90);
        r.run(0.2);
        double best = 1e9;
        for (int k = 0; k < 5; ++k) { const double t0 = now(); r.run(1); best = std::min(best, now() - t0); }
        return best * 100;
    };
    M("cpu.idle8", load(8, 0, 48000, 128));
    M("cpu.tracksMax.idle", load(numTracks, 0, 48000, 128));
    M("cpu.voices64", load(8, 8, 48000, 128));
    M("cpu.voices256", load(8, 32, 48000, 128));
    M("cpu.tracksMax.voices8", load(numTracks, 8, 48000, 128));
    M("cpu.voices64.block32", load(8, 8, 48000, 32));
    M("cpu.voices64.block512", load(8, 8, 48000, 512));
    M("cpu.voices64.96k", load(8, 8, 96000, 128));
    M("engine.tracks", numTracks);
    M("engine.bytes", double(sizeof(Engine)));
    M("engine.voicesATrack", numVoices);
    return 0;
}
