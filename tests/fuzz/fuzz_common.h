// What the STELLATE 88 fuzzers share: the library and ROM read once, a deterministic dice from the input, and the
// check that what came out of the engine is sound (finite, in bounds). Built with libFuzzer (S88_FUZZ, see
// CMakeLists.txt and tests/fuzz/fuzz.cmake).
#pragma once
#include "../../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

namespace fz {

inline std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
}

// FNV-1a: the input's own dice, so a run replays
inline uint64_t hash(const uint8_t* d, size_t n) {
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < n; ++i) { h ^= d[i]; h *= 1099511628211ull; }
    return h;
}
struct Dice {
    uint64_t s;
    explicit Dice(uint64_t seed) : s(seed | 1) {}
    uint32_t next() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return uint32_t(s >> 11); }
    int upTo(int n) { return n > 0 ? int(next() % uint32_t(n)) : 0; }
};

// the real library and ROM (so SAMPLE and TABLE operators have something to play), loaded once
inline s88::Studio& studio(int block = 256) {
    static std::unique_ptr<s88::Studio> st = [block] {
        auto s = std::make_unique<s88::Studio>();
        const std::string ui = S88_UI_DIR;
        const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
        s->loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
        s->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        s->prepare(48000, block);
        return s;
    }();
    return *st;
}

// the takes a song's clips play: 1 stereo at the engine's rate over two parts, 2 at 44.1 kHz, 3 only a few frames
// (put back if the song before let them go)
inline void takes(s88::Studio& st) {
    const struct { int id, rate; size_t n; } want[] = { { 1, 48000, 70000 }, { 2, 44100, 30000 }, { 3, 96000, 5 } };
    for (const auto& w : want) {
        if (st.media().find(w.id) != nullptr) continue;
        std::vector<float> x(w.n * 2);
        for (size_t i = 0; i < w.n; ++i) { const double e = std::exp(-double(i % 6000) / 900); x[i * 2] = float(0.7 * e * std::sin(double(i) * 0.03)); x[i * 2 + 1] = float(-0.5 * e * std::sin(double(i) * 0.011)); }
        s88::Json m = s88::Json::object(); m.set("name", "FUZZ"); m.set("bpm", 120.0); m.set("rate", double(w.rate)); m.set("float", 1);
        if (st.takePut(w.id, m, x.data(), w.n) != w.id) { std::fprintf(stderr, "take %d not put in\n", w.id); std::abort(); }
    }
}

// a block out of the engine must be finite and in bounds (the limiter holds the master under 1)
inline void checkAudio(const float* L, const float* R, int n, const char* where) {
    for (int i = 0; i < n; ++i)
        if (!std::isfinite(L[i]) || !std::isfinite(R[i]) || std::fabs(L[i]) > 4 || std::fabs(R[i]) > 4) {
            std::fprintf(stderr, "%s: bad sample %d: %g %g\n", where, i, double(L[i]), double(R[i]));
            std::abort();
        }
}

// a few blocks, with MIDI from the dice on every channel: notes, bends, controllers (incl. sustain, glide, all off)
inline void playBlocks(s88::Studio& st, Dice& d, int blocks, int n = 256) {
    static float L[4096], R[4096];
    for (int b = 0; b < blocks; ++b) {
        s88::MidiEvent ev[8];
        const int k = d.upTo(6);
        for (int i = 0; i < k; ++i) {
            static const uint8_t types[] = { 0x90, 0x90, 0x90, 0x80, 0x80, 0xE0, 0xB0 };
            static const uint8_t ccs[] = { 1, 5, 64, 65, 120, 121, 123, 7 };
            const uint8_t ty = types[d.upTo(7)];
            ev[i].offset = d.upTo(n);
            ev[i].status = uint8_t(ty | d.upTo(16));
            ev[i].d1 = uint8_t(ty == 0xB0 ? ccs[d.upTo(8)] : d.upTo(128));
            ev[i].d2 = uint8_t(d.upTo(128));
        }
        std::sort(ev, ev + k, [](const s88::MidiEvent& a, const s88::MidiEvent& b) { return a.offset < b.offset; });
        st.engine().process(L, R, nullptr, n, ev, k);
        checkAudio(L, R, n, "process");
        st.idle();
    }
}

// back to quiet between inputs, so one input does not leave notes ringing into the next
inline void settle(s88::Studio& st) {
    st.command({ s88::Command::Stop });
    st.command({ s88::Command::AllOff });
    st.command({ s88::Command::ClearLive });
    static float L[256], R[256];
    for (int b = 0; b < 2; ++b) { st.engine().process(L, R, nullptr, 256); st.idle(); }
}

} // namespace fz
