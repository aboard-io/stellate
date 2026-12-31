// A song's tempo at its ends, 1 and 1000 (Tempo.h BPM_MIN, BPM_MAX), and thrown about between them while everything that
// is timed by the beat plays: every insert and send with a synced time, every transition, the loops, a resampling, a curve
// from 1000 to 1 and back in two bars. No sample that is no number or too loud, no memory asked for in a block, and the
// sanitizers' tests build this too (S88_FUZZ: tests/fuzz/fuzz.cmake).
//   s88bpm [seconds each, 6] [seed] [song.json ...]     (songs: these in place of the racks made here)
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Tempo.h"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); std::fflush(stdout); if (!ok) ++failures; }
struct Dice {
    uint64_t s;
    uint32_t next() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return uint32_t(s >> 11); }
    int upTo(int n) { return n > 0 ? int(next() % uint32_t(n)) : 0; }
    double one() { return next() / 4294967296.0; }
};
const char* const MODES[] = { "STUTTER", "SLOWDOWN", "SPEED UP", "HALF TIME", "DOUBLE TIME", "REVERSE", "SHUFFLE", "SCRATCH", "GATE", "BUILD", "ECHO OUT", "FILTER DROP", "PICKUP", "AUTO", "CHOPPER", "SPLICER",
                              "BRAKE", "BOUNCE", "BACKSPIN", "VAPOUR", "TRIPWIRE", "RATCHET", "TAKEOFF", "BREATH", "DROPIFY" };
constexpr int numModes = int(sizeof MODES / sizeof MODES[0]);
std::string num(double x) { char b[40]; std::snprintf(b, sizeof b, "%.6g", x); return b; }

// eight tracks of a long note and a ratchet, each through three inserts: the next ones in the table each time
std::string racks(Dice& d, int& next, bool curve) {
    std::string t, sec;
    for (int k = 0; k < 8; ++k) {
        std::string ins;
        for (int i = 0; i < 3; ++i, ++next) {
            if (next % INS_COUNT == INS_USER) ++next;
            ins += std::string(i ? "," : "") + "{\"type\":\"" + INSERT_NAMES[next % INS_COUNT] + "\",\"on\":1,\"mode\":" + std::to_string(d.upTo(5)) + ",\"mix\":" + std::to_string(20 + d.upTo(80)) + ",\"p\":[";
            for (int p = 0; p < 7; ++p) ins += std::string(p ? "," : "") + std::to_string(d.upTo(2) ? d.upTo(9) : d.upTo(101));
            ins += "]}";
        }
        t += std::string(k ? "," : "") + "{\"name\":\"T\",\"mode\":0,\"level\":50,\"sends\":[40,40,40],\"inserts\":[" + ins + "],\"patch\":{\"filter\":0,\"level\":70,\"ops\":[{\"type\":\"OSC\",\"wave\":" + std::to_string(k % 4)
           + ",\"level\":80,\"env\":{\"a\":20,\"d\":400,\"s\":80,\"r\":50}}]},\"patterns\":[{\"len\":16,\"notes\":[{\"s\":0,\"n\":" + std::to_string(40 + 5 * k) + ",\"l\":16,\"v\":90},{\"s\":4,\"n\":" + std::to_string(52 + 5 * k) + ",\"l\":2,\"v\":90,\"r\":" + std::to_string(1 + d.upTo(8)) + "}]}]}";
    }
    for (int k = 0; k < 12; ++k) sec += std::string(k ? "," : "") + "{\"scene\":\"s\",\"bars\":" + std::to_string(1 + d.upTo(3)) + ",\"transition\":{\"beats\":" + std::to_string(1 + d.upTo(8)) + ",\"mode\":\"" + MODES[d.upTo(numModes)] + "\",\"amount\":100}}";
    std::string fx;
    for (int k = 0; k < 3; ++k) fx += std::string(k ? "," : "") + "{\"level\":60,\"inserts\":[{\"type\":\"" + INSERT_NAMES[INS_FUZZLAB + d.upTo(7)] + "\",\"p\":[" + std::to_string(d.upTo(101)) + "," + std::to_string(d.upTo(80)) + ",50,50],\"sync\":1,\"div\":" + std::to_string(d.upTo(numEchoSync)) + "}]}";
    return "{\"v\":5,\"name\":\"R\",\"bpm\":120,\"swing\":" + std::to_string(50 + d.upTo(25)) + ",\"mix\":{\"limiter\":1},\"tracks\":[" + t + "],\"buses\":[" + fx + "],\"scenes\":[{\"id\":\"s\",\"pats\":[0,0,0,0,0,0,0,0]}],\"sections\":[" + sec + "]"
         + (curve ? ",\"tempo\":[{\"bar\":0,\"bpm\":1000,\"to\":\"LINE\"},{\"bar\":1,\"bpm\":1,\"to\":\"EARLY\"},{\"bar\":1.25,\"bpm\":1000,\"to\":\"LINE\"},{\"bar\":6,\"bpm\":90,\"to\":\"LATE\"},{\"bar\":9,\"bpm\":700,\"to\":\"HOLD\"}]" : "") + "}";
}

struct Rig {
    Studio st;
    std::vector<float> L = std::vector<float>(512), R = std::vector<float>(512);
    float peak = 0; bool bad = false; size_t allocs = 0;
    explicit Rig(const std::string& song) { st.prepare(SR, 512); check(st.setSong(song), "the song is read"); st.idle(); st.setTransport(1, 0, 0, -1); }
    Json call(const std::string& cmd, const std::string& args) { bool ok = false; const Json j = Json::parse(args, &ok); if (!ok) { std::printf("bad args %s\n", args.c_str()); std::exit(2); } bool h = false; Json r = st.call(cmd, j, h); if (!h) { std::printf("no command %s\n", cmd.c_str()); std::exit(2); } return r; }
    void run(double secs, int n = 128) {
        for (long left = long(secs * SR); left > 0; left -= n) {
            { s88test::ScopedNoAlloc guard; st.engine().process(L.data(), R.data(), nullptr, n); allocs += size_t(guard.allocCount()); }
            for (int i = 0; i < n; ++i) { if (!std::isfinite(L[size_t(i)]) || !std::isfinite(R[size_t(i)])) bad = true; peak = std::max(peak, std::fabs(L[size_t(i)])); }
            if ((left / n) % 12 == 0) st.idle();
        }
    }
};
} // namespace

int main(int argc, char** argv) {
    const double secs = argc > 1 ? std::atof(argv[1]) : 6;
    Dice d { uint64_t(argc > 2 ? std::atoi(argv[2]) : 1) * 0x9E3779B97F4A7C15ull | 1 };
    for (int k = 0; k < 40; ++k) d.next();
    std::vector<std::string> songs;
    for (int i = 3; i < argc; ++i) { std::ifstream f(argv[i], std::ios::binary); std::stringstream s; s << f.rdbuf(); songs.push_back(s.str()); }
    int next = d.upTo(INS_COUNT);
    if (songs.empty()) for (int k = 0; k < 4; ++k) songs.push_back(racks(d, next, k % 2 == 1));
    for (const auto& song : songs) {
        Rig b(song);
        b.run(0.3); b.call("play", "[]"); b.run(0.2); b.allocs = 0;
        double bpm = 120; int changes = 0;
        for (double t = 0; t < secs; ++changes) {
            const double len = 0.02 + d.one() * 0.5, what = d.one();
            bpm = std::exp(d.one() * std::log(BPM_MAX));
            if (d.upTo(12) == 0) bpm = d.upTo(2) ? BPM_MIN : BPM_MAX;
            if (what < 0.55) b.call("setValues", "[[[[\"bpm\"]," + num(bpm) + "]]]");
            else if (what < 0.65) b.call("locate", "[{\"bar\":" + std::to_string(d.upTo(20)) + "}]");
            else if (what < 0.7) { b.call("stop", "[]"); b.run(0.05); b.call("play", "[]"); }
            else if (what < 0.8) b.call("loop", "[" + std::to_string(d.upTo(4)) + ",\"" + (const char*[]) { "CYCLE", "REC", "PLAY", "DUB", "STOP", "HALF", "DOUBLE", "REVERSE", "REPHASE", "UNDO", "CLEAR" }[d.upTo(11)] + "\"]");
            else if (what < 0.85) b.call("startResample", "[" + std::to_string(d.upTo(2) - 1) + "," + std::to_string(1 + d.upTo(8)) + "]");
            else if (what < 0.95) b.call("setValues", "[[[[\"buses\"," + std::to_string(d.upTo(3)) + ",\"inserts\",0,\"div\"]," + std::to_string(d.upTo(numEchoSync)) + "]]]");
            else { b.st.setSong(song); b.st.idle(); }
            b.run(len, 64 << d.upTo(3)); t += len;
        }
        check(!b.bad && b.peak < 4, std::to_string(changes) + " changes of tempo and place: every sample a number, the loudest " + num(b.peak));
        check(b.allocs == 0, "no memory asked for in a block (" + std::to_string(b.allocs) + ")");
        b.call("stop", "[]"); b.run(0.1);
        check(Json::parse(b.st.statusJson(false))["transport"]["playing"].num(1) == 0, "Stop stops it");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
