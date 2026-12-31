// The singing voice, rendered for the ear (spec section 21): build/s88sing [ui dir] <what> <out.wav> ...
//   phrase <engine KLATT|TUBE|FOF> <voice SOPRANO|TENOR|BASS> <out.wav>   a sung phrase ("ave maria"), one singer
//   english <engine> <voice> <out.wav>                                    the same tune to "listen to the rhythm of the river in
//                                                                         the night" (for a speech recogniser)
//   speak <engine> <voice> <out.wav>                                      that, two steps a word at 100 bpm
//   growl <engine> <out.wav>                                              a death metal growl: E2, GROWL, FRY, EFFORT 95
//   choir <engine> <out.wav>                                               the same phrase, four singers in a triad
//   cpu                                                                  each engine's cost, native (tools/sing_cpu.mjs: WASM)
//   song <name> <seconds> <out.wav>                                       a demo song from the top (ui/songs/<name>.json)
// Stereo, 48 kHz, 16 bits. The JSON it writes is read by an older engine too (it ignores what it does not know), so the
// same command renders the before and the after.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
void writeWav(const std::string& path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(L.size() * 4);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (size_t i = 0; i < L.size(); ++i) {
        u16(uint16_t(int16_t(std::lround(std::clamp(L[i], -1.f, 1.f) * 32767))));
        u16(uint16_t(int16_t(std::lround(std::clamp(R[i], -1.f, 1.f) * 32767))));
    }
}
int engineOf(const std::string& s) { return s == "TUBE" ? 1 : s == "FOF" ? 2 : 0; }
} // namespace

int main(int argc, char** argv) {
    int a = 1;
    std::string ui = "ui";
    if (argc > 1 && std::ifstream(std::string(argv[1]) + "/samples.json")) ui = argv[a++];
    if (argc - a < 1) { std::fprintf(stderr, "s88sing [ui] phrase|english|speak|choir|song|cpu ...\n"); return 2; }
    const std::string what = argv[a++];
    Studio st;
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    if (what == "cpu") { // each engine: a POLY track holding an 8-note chord, 1 and 4 singers a voice, 4 s, best of 3
        static const char* const ENG[3] = { "KLATT", "TUBE", "FOF" };
        std::printf("native CPU of the singing voice: an 8-note chord held, 4 s, %% of one core (best of 3), block %d\n", BLOCK);
        for (int e = 0; e < 3; ++e) for (int singers : { 1, 4 }) {
            std::string notes;
            for (int k = 0; k < 8; ++k) notes += std::string(k ? "," : "") + "{\"s\":0,\"n\":" + std::to_string(48 + k * 3) + ",\"l\":64,\"v\":100}";
            const std::string song = "{\"v\":5,\"name\":\"CPU\",\"bpm\":120,\"tracks\":[{\"name\":\"V\",\"mode\":0,\"level\":80,\"lyric\":\"ah\",\"patch\":{\"name\":\"V\",\"algo\":11,\"filter\":0,"
                                     "\"ops\":[{\"type\":\"VOICE\",\"level\":100,\"choir\":" + std::to_string(singers) + ",\"engine\":" + std::to_string(e) + ",\"env\":{\"a\":20,\"d\":500,\"s\":100,\"r\":300}}]},"
                                     "\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + notes + "]}]}]}";
            double best = 1e9;
            std::vector<float> l(BLOCK), r(BLOCK);
            for (int rep = 0; rep < 3; ++rep) {
                st.setSong(song, true);
                st.command({ Command::Play });
                for (int b = 0; b < int(0.3 * SR / BLOCK); ++b) st.engine().process(l.data(), r.data(), nullptr, BLOCK);
                const auto t0 = std::chrono::steady_clock::now();
                for (int b = 0; b < int(4 * SR / BLOCK); ++b) st.engine().process(l.data(), r.data(), nullptr, BLOCK);
                best = std::min(best, std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 4);
                st.command({ Command::Stop });
            }
            std::printf("   %-6s 8 voices x %d singer%s %6.2f%%  (%.3f%% a singer)\n", ENG[e], singers, singers > 1 ? "s" : " ", best * 100, best * 100 / (8 * singers));
        }
        return 0;
    }
    std::string out;
    double secs = 8;
    if (what == "song") {
        const std::string name = argv[a++];
        secs = std::atof(argv[a++]);
        out = argv[a++];
        if (!st.setSong(readFile(ui + "/songs/" + name + ".json"), true)) { std::fprintf(stderr, "no song %s\n", name.c_str()); return 1; }
    } else {
        const int eng = engineOf(argv[a++]);
        int vt = 1, base = 57;
        if (what == "phrase" || what == "english" || what == "speak") {
            const std::string v = argv[a++];
            vt = v == "SOPRANO" ? 3 : v == "BASS" ? 0 : 1;
            base = v == "SOPRANO" ? 72 : v == "BASS" ? 45 : 57;
        }
        const bool growl = what == "growl"; // (a death metal growl: a long tract, pressed and loud, GROWL and FRY, no vibrato)
        if (growl) { vt = 0; base = 40; }
        out = argv[a++];
        const int singers = what == "choir" ? 4 : 1, harmony = what == "choir" ? 3 : 0;
        char op[512];
        std::snprintf(op, sizeof op, "{\"type\":\"VOICE\",\"level\":100,\"choir\":%d,\"harmony\":%d,\"voiceType\":%d,\"engine\":%d,\"env\":{\"a\":30,\"d\":500,\"s\":100,\"r\":400}%s}", singers, harmony, vt, eng,
                      growl ? ",\"len\":19,\"rd\":0.45,\"effort\":95,\"growl\":85,\"fry\":35,\"singRing\":40,\"breath\":20,\"scoop\":5,\"overshoot\":10,\"vibReg\":100" : "");
        // "a-ve ma-ri-a, gra-ti-a ple-na": a phrase over an octave, legato on a MONO track, at 72 bpm
        const int mel[] = { 0, 2, 4, 7, 5, 4, 2, 4, 2, 0 };
        int len[] = { 4, 4, 4, 4, 8, 4, 4, 4, 4, 12 };
        std::string notes;
        int s = 2;
        const bool fast = what == "speak" || growl; // (two steps a word at 100 bpm: near speech, for a recogniser)
        for (int i = 0; i < 10; ++i) { if (fast) len[i] = 2; notes += std::string(i ? "," : "") + "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(base + mel[i]) + ",\"l\":" + std::to_string(len[i]) + ",\"v\":100}"; s += len[i]; }
        const std::string song = "{\"v\":5,\"name\":\"SING\",\"bpm\":" + std::string(fast ? "100" : "72") + ",\"key\":0,\"scale\":\"MAJOR\",\"master\":85,\"tracks\":[{\"name\":\"V\",\"mode\":1,\"level\":90,\"pan\":0,\"sends\":[25],"
                                 "\"lyric\":\"" + std::string(what != "phrase" ? "listen to the rhythm of the river in the night" : "ave maria gratia plena") + "\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":0,\"speech\":{\"rate\":100,\"size\":100,\"vib\":" + std::string(growl ? "0" : "40") + ",\"glide\":35},\"ops\":[" +
                                 std::string(op) + "]},\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + notes + "]}]}],\"buses\":[{\"level\":60,\"inserts\":[{\"type\":\"VERBLAB\",\"mix\":100}]}]}";
        if (!st.setSong(song, true)) { std::fprintf(stderr, "bad song\n"); return 1; }
        secs = 60.0 / (fast ? 100 : 72) / 4 * (s + 4) + 1.5;
    }
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    std::vector<float> L, R, l(BLOCK), r(BLOCK);
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        st.engine().process(l.data(), r.data(), nullptr, BLOCK);
        st.idle();
        L.insert(L.end(), l.begin(), l.end());
        R.insert(R.end(), r.begin(), r.end());
    }
    writeWav(out, L, R);
    double pk = 0;
    for (size_t i = 0; i < L.size(); ++i) pk = std::max(pk, double(std::max(std::fabs(L[i]), std::fabs(R[i]))));
    std::printf("%s: %.1f s, peak %.2f\n", out.c_str(), secs, pk);
    return 0;
}
